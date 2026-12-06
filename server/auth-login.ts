/**
 * Login input parsing and safe diagnostics.
 *
 * Diagnostics never include raw usernames, passwords, hashes, cookies or
 * session ids: only types, lengths, field names and booleans.
 */

export type LoginInputError =
  | "missing_body"
  | "missing_username"
  | "missing_password"
  | "invalid_type";

export type LoginInput =
  | { ok: true; username: string; trimmedUsername: string; password: string }
  | { ok: false; reason: LoginInputError };

function isBlank(value: unknown): boolean {
  return value === undefined || value === null || value === "";
}

export function parseLoginBody(body: unknown): LoginInput {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, reason: "missing_body" };
  }
  const { username, password } = body as Record<string, unknown>;
  if (isBlank(username)) return { ok: false, reason: "missing_username" };
  if (isBlank(password)) return { ok: false, reason: "missing_password" };
  if (typeof username !== "string" || typeof password !== "string") {
    return { ok: false, reason: "invalid_type" };
  }
  const trimmedUsername = username.trim();
  if (!trimmedUsername) return { ok: false, reason: "missing_username" };
  // The password is passed through untouched: spaces can be part of it.
  return { ok: true, username, trimmedUsername, password };
}

export function describeValue(value: unknown): { type: string; length?: number } {
  const type = value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
  return typeof value === "string" ? { type, length: value.length } : { type };
}

export function describeLoginBody(body: unknown): Record<string, unknown> {
  const isObject = !!body && typeof body === "object" && !Array.isArray(body);
  const fields = isObject ? (body as Record<string, unknown>) : {};
  const username = fields.username;
  return {
    bodyType: describeValue(body).type,
    // Field names only (never values) - shows e.g. "email" sent instead of "username".
    bodyFields: isObject ? Object.keys(fields).sort() : [],
    username: describeValue(username),
    usernameHasSurroundingWhitespace:
      typeof username === "string" && username !== username.trim(),
    password: describeValue(fields.password),
  };
}

export function logLoginStage(stage: string, details: Record<string, unknown>): void {
  console.log(`[LOGIN_DIAG] ${JSON.stringify({ stage, ...details })}`);
}
