import { createHash, createHmac, randomUUID } from "crypto";

const ALLOWED_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
  "heic",
  "heif",
]);

const FORM_RESPONSES_PREFIX = "form-responses/";
const UPLOAD_TTL_MS = 15 * 60 * 1000;

type PendingUpload = {
  publicPath: string;
  objectKey: string;
  expiresAt: number;
  complete: boolean;
};

const pendingUploads = new Map<string, PendingUpload>();

export function seaweedFilerUrl(): string | null {
  const raw = process.env.SEAWEEDFS_FILER_URL?.trim();
  if (!raw) return null;
  return raw.replace(/\/+$/, "");
}

function authHeaders(): Record<string, string> {
  const token = process.env.SEAWEEDFS_FILER_TOKEN?.trim();
  if (!token) return {};
  return { Authorization: `Bearer ${token}` };
}

function s3Credentials(): {
  accessKey: string;
  secretKey: string;
  region: string;
} | null {
  const accessKey = process.env.SEAWEEDFS_ACCESS_KEY?.trim();
  const secretKey = process.env.SEAWEEDFS_SECRET_KEY?.trim();
  if (!accessKey || !secretKey) return null;
  return {
    accessKey,
    secretKey,
    region: process.env.SEAWEEDFS_REGION?.trim() || "us-east-1",
  };
}

function sha256Hex(data: Buffer | string): string {
  return createHash("sha256").update(data).digest("hex");
}

function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac("sha256", key).update(data).digest();
}

function encodePath(pathname: string): string {
  return pathname
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

function signedRequestHeaders(
  method: string,
  url: string,
  body: Buffer,
  contentType: string,
): Record<string, string> {
  const extra = authHeaders();
  const creds = s3Credentials();
  if (!creds) {
    return { ...extra, "Content-Type": contentType };
  }
  const parsed = new URL(url);
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(body);
  const signedHeaderNames =
    "content-type;host;x-amz-content-sha256;x-amz-date";
  const canonicalHeaders = [
    `content-type:${contentType}`,
    `host:${parsed.host}`,
    `x-amz-content-sha256:${payloadHash}`,
    `x-amz-date:${amzDate}`,
    "",
  ].join("\n");
  const canonicalRequest = [
    method,
    encodePath(parsed.pathname),
    "",
    canonicalHeaders,
    signedHeaderNames,
    payloadHash,
  ].join("\n");
  const scope = `${dateStamp}/${creds.region}/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    sha256Hex(canonicalRequest),
  ].join("\n");
  const signingKey = hmac(
    hmac(hmac(hmac(`AWS4${creds.secretKey}`, dateStamp), creds.region), "s3"),
    "aws4_request",
  );
  const signature = createHmac("sha256", signingKey)
    .update(stringToSign)
    .digest("hex");
  return {
    ...extra,
    "Content-Type": contentType,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
    Authorization: `AWS4-HMAC-SHA256 Credential=${creds.accessKey}/${scope}, SignedHeaders=${signedHeaderNames}, Signature=${signature}`,
  };
}

export function extensionFromFileName(fileName: string): string {
  const ext = (fileName.split(".").pop() || "jpg")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  return ALLOWED_EXTENSIONS.has(ext) ? ext : "jpg";
}

export function contentTypeForExtension(ext: string): string {
  switch (ext) {
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "gif":
      return "image/gif";
    case "heic":
      return "image/heic";
    case "heif":
      return "image/heif";
    default:
      return "image/jpeg";
  }
}

function prunePendingUploads() {
  const now = Date.now();
  pendingUploads.forEach((item, token) => {
    if (item.expiresAt < now) pendingUploads.delete(token);
  });
}

export function createFormImageUpload(fileName: string): { token: string } {
  prunePendingUploads();
  const ext = extensionFromFileName(fileName);
  const objectKey = `${FORM_RESPONSES_PREFIX}${randomUUID()}.${ext}`;
  const token = randomUUID();
  pendingUploads.set(token, {
    publicPath: `/public-objects/${objectKey}`,
    objectKey,
    expiresAt: Date.now() + UPLOAD_TTL_MS,
    complete: false,
  });
  return { token };
}

export async function saveFormImage(
  token: string,
  body: Buffer,
  contentType?: string,
): Promise<string | null> {
  prunePendingUploads();
  const item = pendingUploads.get(token);
  if (!item || item.complete) return null;
  const filer = seaweedFilerUrl();
  if (!filer) {
    throw new Error("SEAWEEDFS_FILER_URL is not set");
  }
  const ext = item.objectKey.split(".").pop() || "jpg";
  const type =
    contentType && contentType.startsWith("image/")
      ? contentType.split(";")[0]
      : contentTypeForExtension(ext);
  const objectUrl = `${filer}/${item.objectKey}`;
  const response = await fetch(objectUrl, {
    method: "PUT",
    headers: signedRequestHeaders("PUT", objectUrl, body, type),
    body: new Uint8Array(body),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`SeaweedFS upload failed: ${response.status} ${text}`);
  }
  item.complete = true;
  return item.publicPath;
}

export function publicPathForUploadToken(token: string): string | null {
  prunePendingUploads();
  const item = pendingUploads.get(token);
  if (!item?.complete) return null;
  return item.publicPath;
}

export function tokenFromUploadUrl(uploadUrl: string): string | null {
  const match = uploadUrl.match(/\/api\/mobile\/form-images\/([^/?#]+)/);
  return match?.[1] ?? null;
}

function formResponseObjectKey(publicPathOrKey: string): string | null {
  let key = publicPathOrKey;
  if (key.startsWith("/public-objects/")) {
    key = key.slice("/public-objects/".length);
  }
  if (!key.startsWith(FORM_RESPONSES_PREFIX) || key.includes("..")) return null;
  return key;
}

export async function readFormResponseObject(
  publicPathOrKey: string,
): Promise<{ buffer: Buffer; contentType: string } | null> {
  const key = formResponseObjectKey(publicPathOrKey);
  const filer = seaweedFilerUrl();
  if (!key || !filer) return null;
  const objectUrl = `${filer}/${key}`;
  const response = await fetch(objectUrl, {
    headers: signedRequestHeaders(
      "GET",
      objectUrl,
      Buffer.alloc(0),
      "application/octet-stream",
    ),
  });
  if (!response.ok) return null;
  const bytes = Buffer.from(await response.arrayBuffer());
  const ext = key.split(".").pop() || "jpg";
  const contentType =
    response.headers.get("content-type") || contentTypeForExtension(ext);
  return { buffer: bytes, contentType };
}
