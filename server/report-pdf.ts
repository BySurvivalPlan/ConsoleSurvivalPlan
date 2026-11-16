import PDFDocument from "pdfkit";
import type { Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import bwipjs from "bwip-js";
import { cleanDisplayValue, containsArabic } from "./arabic-text";
import { renderRtlLine } from "./arabic-canvas";
import type { OrderPdfData } from "./report-data";
import { readFormResponseObject } from "./seaweed";

export type { OrderPdfData };

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function resolveAsset(...parts: string[]): string {
  const fromCwd = path.join(process.cwd(), ...parts);
  if (fs.existsSync(fromCwd)) return fromCwd;
  return path.join(__dirname, ...parts);
}

const LOGO_PATH = resolveAsset("attached_assets", "sp-logo.png");

const DEPARTMENT_TITLE: Record<string, string> = {
  buy: "قسم المبيعات",
  maintenance: "قسم الصيانة",
  technician_initiated: "تقرير فني",
};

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

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

async function buildBarcode(text: string): Promise<Buffer | null> {
  try {
    return await bwipjs.toBuffer({
      bcid: "code128",
      text,
      scale: 2,
      height: 12,
      includetext: true,
      textsize: 8,
    });
  } catch (error) {
    console.error("Barcode generation failed:", error);
    return null;
  }
}

function contentWidth(doc: any): number {
  return doc.page.width - doc.page.margins.left - doc.page.margins.right;
}

function ensureSpace(doc: any, needed: number) {
  const maxY = doc.page.height - doc.page.margins.bottom;
  if (doc.y + needed > maxY) {
    doc.addPage();
  }
}

function drawRtl(
  doc: any,
  text: string,
  x: number,
  y: number,
  width: number,
  fontSize: number,
  extra?: { align?: "right" | "left" | "center"; color?: string },
): number {
  const img = renderRtlLine({
    text,
    width,
    fontSize,
    align: extra?.align || "right",
    color: extra?.color,
  });
  doc.image(img.buffer, x, y, { width: img.width, height: img.height });
  return img.height;
}

function rtlLine(doc: any, text: string, fontSize = 12) {
  ensureSpace(doc, fontSize * 2.2);
  const left = doc.page.margins.left;
  const height = drawRtl(doc, text, left, doc.y, contentWidth(doc), fontSize);
  doc.y += height + 2;
}

function sectionTitle(doc: any, title: string) {
  doc.moveDown(0.25);
  rtlLine(doc, title, 14);
  doc
    .moveTo(doc.page.margins.left, doc.y)
    .lineTo(doc.page.width - doc.page.margins.right, doc.y);
  doc.strokeColor("#999").stroke();
  doc.moveDown(0.35);
}

function field(doc: any, label: string, value: string, color = "#111111") {
  ensureSpace(doc, 28);
  const left = doc.page.margins.left;
  const width = contentWidth(doc);
  const y = doc.y;
  const labelW = 170;
  const gap = 12;
  const valueW = width - labelW - gap;
  const display = cleanDisplayValue(value);
  const fontSize = 11;

  const labelH = drawRtl(
    doc,
    `${label}:`,
    left + valueW + gap,
    y,
    labelW,
    fontSize,
    { align: "right", color },
  );

  let valueH = fontSize + 6;
  if (containsArabic(display)) {
    valueH = drawRtl(doc, display, left, y, valueW, fontSize, {
      align: "right",
      color,
    });
  } else {
    doc.font("Helvetica").fontSize(fontSize).fillColor(color);
    doc.text(display, left, y + 2, { width: valueW, align: "left" });
    valueH = Math.max(valueH, doc.y - y);
  }

  doc.x = left;
  doc.y = y + Math.max(labelH, valueH) + 4;
}

async function embedReportImage(
  doc: InstanceType<typeof PDFDocument>,
  publicPath: string,
): Promise<void> {
  try {
    const file = await readFormResponseObject(publicPath);
    const buffer = file?.buffer;
    if (!buffer) return;
    const maxW = 240;
    const maxH = 180;
    const bottom = doc.page.height - doc.page.margins.bottom;
    if (doc.y + maxH > bottom) {
      doc.addPage();
    }
    const x = doc.page.margins.left;
    const y = doc.y;
    doc.image(buffer, x, y, { fit: [maxW, maxH] });
    doc.x = x;
    doc.y = y + maxH + 8;
  } catch (error) {
    console.error("Skip missing report image:", publicPath, error);
  }
}

function showInvoiceBlock(order: OrderPdfData["order"]): boolean {
  if (order.orderType === "buy") return true;
  const amount = Number(order.totalPrice);
  return Number.isFinite(amount) && amount > 0;
}

export async function generateOrderReportPdf(
  data: OrderPdfData,
  res: Response,
  options?: { download?: boolean },
): Promise<void> {
  const doc = new PDFDocument({ margin: 50, size: "A4" });
  const filename = `${data.reportNumber}.pdf`;
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader(
    "Content-Disposition",
    `${options?.download ? "attachment" : "inline"}; filename="${filename}"`,
  );
  doc.pipe(res);

  const { order, service, customer, technician, formResponse, reportNumber } =
    data;
  const topY = 40;

  if (fs.existsSync(LOGO_PATH)) {
    doc.image(LOGO_PATH, doc.page.width - doc.page.margins.right - 56, topY, {
      width: 56,
      height: 56,
    });
  }

  const barcode = await buildBarcode(reportNumber);
  if (barcode) {
    doc.image(barcode, doc.page.margins.left, topY, { width: 150 });
  }

  doc.y = topY + 70;
  rtlLine(doc, "تقرير الخدمة", 22);
  rtlLine(doc, DEPARTMENT_TITLE[order.orderType] || "تقرير فني", 14);
  doc.moveDown(0.4);

  sectionTitle(doc, "بيانات التقرير");
  field(doc, "رقم التقرير", reportNumber);
  field(doc, "اسم العميل", customer?.name || "-");
  field(doc, "اسم الفني", technician?.name || "-");
  field(
    doc,
    "التاريخ والوقت",
    formatDateTime(formResponse?.completedAt || order.createdAt),
  );
  field(doc, "نوع الطلب", ORDER_TYPE_AR[order.orderType] || order.orderType);
  field(doc, "الحالة", STATUS_AR[order.status] || order.status);
  field(doc, "الخدمة", service?.nameAr || service?.nameEn || "-");

  sectionTitle(doc, "الموقع");
  field(doc, "العنوان", order.fullAddress);
  field(doc, "المدينة", order.city);
  field(doc, "رقم المبنى", order.buildingNumber);
  if (customer?.phone) field(doc, "هاتف العميل", customer.phone);

  if (showInvoiceBlock(order)) {
    sectionTitle(doc, "بيانات الفاتورة");
    field(doc, "المبلغ", `${order.totalPrice} ر.س`);
    field(
      doc,
      "طريقة الدفع",
      PAYMENT_AR[order.paymentMethod] || order.paymentMethod || "-",
    );
  }

  sectionTitle(doc, "بيانات التقرير الكاملة");
  if (formResponse && formResponse.questions?.length > 0) {
    let wroteAnswer = false;
    for (const q of formResponse.questions) {
      const answer = formResponse.answers[q.id];
      const photos = formResponse.images?.[q.id] ?? [];
      const hasAnswer = answer !== undefined && answer !== null && answer !== "";
      if (!hasAnswer && photos.length === 0) continue;
      wroteAnswer = true;
      if (hasAnswer) {
        const valStr = Array.isArray(answer) ? answer.join("، ") : String(answer);
        field(doc, q.labelAr || q.labelEn, valStr);
      } else {
        field(doc, q.labelAr || q.labelEn, "-");
      }
      const note = formResponse.notes?.[q.id];
      if (note) {
        field(doc, "ملاحظة", note, "#444444");
      }
      for (const publicPath of photos) {
        await embedReportImage(doc, publicPath);
      }
    }
    if (!wroteAnswer) {
      rtlLine(doc, "لا توجد إجابات مسجلة في هذا التقرير.", 11);
    }
  } else {
    rtlLine(doc, "لم يتم إرسال التقرير بعد من الفني.", 11);
  }

  doc.moveDown(0.8);
  field(doc, "رقم الطلب", order.id.slice(0, 8), "#666666");

  doc.end();
}
