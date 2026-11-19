import crypto from "crypto";
import type { Request } from "express";
import type { OrderPdfData } from "./report-data";

/**
 * Short, signed public links for customer reports / invoices sent by SMS.
 *
 * Old links used a full JWT in the query string (~280 chars), which is long
 * for an Arabic (UCS-2) SMS and served a raw PDF that many Android phones /
 * SMS in-app browsers can't display. New links look like:
 *   https://host/r/<orderId>/<exp36>.<sig>
 * and open a mobile HTML page with a button to view/download the PDF.
 */

const LINK_TTL_SECONDS = 7 * 24 * 60 * 60;

function secret(): string {
  return (
    process.env.REPORT_JWT_SECRET || process.env.DATABASE_URL || "report-secret"
  );
}

function sign(orderId: string, exp: number): string {
  return crypto
    .createHmac("sha256", secret())
    .update(`report:${orderId}:${exp}`)
    .digest("base64url")
    .slice(0, 22);
}

export function createReportLinkToken(
  orderId: string,
  ttlSeconds = LINK_TTL_SECONDS,
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  return `${exp.toString(36)}.${sign(orderId, exp)}`;
}

export type ReportLinkCheck = "ok" | "invalid" | "expired";

export function verifyReportLinkToken(
  orderId: string,
  token: string,
): ReportLinkCheck {
  const match = /^([0-9a-z]{1,10})\.([A-Za-z0-9_-]{22})$/.exec(token || "");
  if (!match) return "invalid";
  const exp = parseInt(match[1], 36);
  if (!Number.isFinite(exp)) return "invalid";
  const expected = Buffer.from(sign(orderId, exp));
  const given = Buffer.from(match[2]);
  if (
    expected.length !== given.length ||
    !crypto.timingSafeEqual(expected, given)
  ) {
    return "invalid";
  }
  if (exp < Math.floor(Date.now() / 1000)) return "expired";
  return "ok";
}

export function publicBaseUrl(req: Request): string {
  const fromEnv = (process.env.APP_URL || "").trim().replace(/\/+$/, "");
  if (fromEnv) return fromEnv;
  return `${req.protocol}://${req.get("host")}`;
}

export function buildReportLink(req: Request, orderId: string): string {
  return `${publicBaseUrl(req)}/r/${encodeURIComponent(orderId)}/${createReportLinkToken(orderId)}`;
}

// ---------- HTML page ----------

function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const STATUS_AR: Record<string, string> = {
  pending: "قيد الانتظار",
  confirmed: "مؤكد",
  on_the_way: "متوجه إلى العميل",
  in_progress: "قيد التنفيذ",
  completed: "مكتمل",
  cancelled: "ملغي",
  pending_report: "بانتظار التقرير",
};

const PAYMENT_AR: Record<string, string> = {
  cash_on_delivery: "الدفع عند الاستلام",
  cash: "نقداً",
  card: "بطاقة",
  transfer: "تحويل",
};

const ORDER_TYPE_AR: Record<string, string> = {
  buy: "شراء",
  maintenance: "صيانة",
  technician_initiated: "تقرير فني",
};

function formatDate(value: string | null | undefined): string {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
}

function row(label: string, value: unknown): string {
  return `<div class="row"><span class="l">${esc(label)}</span><span class="v">${esc(value || "-")}</span></div>`;
}

function page(title: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${esc(title)}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;font-family:Tahoma,"Segoe UI",Arial,sans-serif;background:#f3f5f7;color:#1b1f24;line-height:1.6}
  .wrap{max-width:560px;margin:0 auto;padding:20px 16px 40px}
  .card{background:#fff;border-radius:14px;padding:18px;margin-bottom:14px;box-shadow:0 1px 3px rgba(0,0,0,.07)}
  .head{display:flex;align-items:center;gap:12px}
  .head img{width:48px;height:48px}
  h1{font-size:20px;margin:0}
  .sub{color:#667;font-size:14px}
  h2{font-size:16px;margin:0 0 10px;border-bottom:1px solid #e6e8eb;padding-bottom:8px}
  .row{display:flex;justify-content:space-between;gap:12px;padding:6px 0;font-size:15px}
  .l{color:#667}
  .v{font-weight:600;text-align:left;direction:auto}
  .total .v{font-size:20px;color:#0a7d3b}
  .btn{display:block;text-align:center;text-decoration:none;font-size:17px;font-weight:700;padding:14px;border-radius:12px;margin-top:10px}
  .primary{background:#0a7d3b;color:#fff}
  .secondary{background:#fff;color:#0a7d3b;border:2px solid #0a7d3b}
  .msg{text-align:center;padding:40px 18px}
</style>
</head>
<body><div class="wrap">${body}</div></body>
</html>`;
}

export function renderReportLinkError(kind: "expired" | "invalid" | "notfound"): string {
  const text =
    kind === "expired"
      ? "انتهت صلاحية هذا الرابط. يرجى التواصل معنا لإرسال رابط جديد."
      : kind === "notfound"
        ? "لم يتم العثور على الطلب."
        : "الرابط غير صحيح.";
  return page("سيرفايفل بلان", `<div class="card msg"><h1>${esc(text)}</h1></div>`);
}

export function renderReportLinkPage(data: OrderPdfData, pdfPath: string): string {
  const { order, service, customer, technician, formResponse, reportNumber } = data;
  const showInvoice =
    order.orderType === "buy" ||
    (Number.isFinite(Number(order.totalPrice)) && Number(order.totalPrice) > 0);

  const invoice = showInvoice
    ? `<div class="card"><h2>بيانات الفاتورة</h2>
        <div class="total">${row("المبلغ", `${order.totalPrice} ر.س`)}</div>
        ${row("طريقة الدفع", PAYMENT_AR[order.paymentMethod] || order.paymentMethod)}
      </div>`
    : "";

  const body = `
    <div class="card head">
      <img src="/r-assets/logo.png" alt="" onerror="this.style.display='none'">
      <div><h1>تقرير الخدمة والفاتورة</h1><div class="sub">رقم التقرير: ${esc(reportNumber)}</div></div>
    </div>
    <div class="card">
      <h2>بيانات الطلب</h2>
      ${row("اسم العميل", customer?.name)}
      ${row("الخدمة", service?.nameAr || service?.nameEn)}
      ${row("نوع الطلب", ORDER_TYPE_AR[order.orderType] || order.orderType)}
      ${row("الحالة", STATUS_AR[order.status] || order.status)}
      ${row("التاريخ", formatDate(formResponse?.completedAt || order.createdAt))}
      ${row("الفني", technician?.name)}
      ${row("المدينة", order.city)}
    </div>
    ${invoice}
    <a class="btn primary" href="${esc(pdfPath)}">عرض التقرير والفاتورة (PDF)</a>
    <a class="btn secondary" href="${esc(pdfPath)}?download=1">تحميل ملف PDF</a>`;

  return page(`تقرير ${reportNumber}`, body);
}
