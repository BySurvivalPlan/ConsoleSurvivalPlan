import { storage } from "./storage";
import { formatReportNumber } from "./report-number";

export interface OrderPdfData {
  reportNumber: string;
  order: {
    id: string;
    orderType: string;
    status: string;
    fullAddress: string;
    city: string;
    buildingNumber: string;
    totalPrice: string;
    paymentMethod: string;
    createdAt: string;
  };
  service: { nameAr: string; nameEn: string } | null;
  customer: {
    name: string | null;
    phone: string;
    email: string | null;
    address: string | null;
  } | null;
  technician: { name: string } | null;
  formResponse?: {
    completedAt: string | null;
    answers: Record<string, unknown>;
    notes?: Record<string, string>;
    images?: Record<string, string[]>;
    questions: { id: string; labelAr: string; labelEn: string }[];
  };
}

export const MAX_IMAGES_PER_QUESTION = 10;
export const FORM_RESPONSE_IMAGE_PREFIX = "/public-objects/form-responses/";

export function isFormResponseImagePath(path: string): boolean {
  return (
    path.startsWith(FORM_RESPONSE_IMAGE_PREFIX) &&
    !path.includes("..") &&
    !path.includes("?")
  );
}

export function parseAnswerImages(
  raw: string | null | undefined,
): Record<string, string[]> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const images: Record<string, string[]> = {};
    for (const [key, value] of Object.entries(parsed)) {
      const list = Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
      const paths = list
        .filter((item): item is string => typeof item === "string" && isFormResponseImagePath(item.trim()))
        .map((item) => item.trim())
        .slice(0, MAX_IMAGES_PER_QUESTION);
      if (paths.length > 0) images[key] = paths;
    }
    return images;
  } catch {
    return {};
  }
}

export function parseAnswerNotes(
  raw: string | null | undefined,
): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const notes: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string" && value.trim()) {
        notes[key] = value.trim();
      }
    }
    return notes;
  } catch {
    return {};
  }
}

function toIso(value: Date | string | null | undefined): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString();
}

export async function buildOrderPdfData(
  orderId: string,
): Promise<OrderPdfData | null> {
  const order = await storage.getCustomerOrder(orderId);
  if (!order) return null;

  const service = await storage.getService(order.serviceId);
  const customer = await storage.getCustomer(order.customerId);
  const formResponse = await storage.getFormResponseByOrderId(orderId);

  let technician = null;
  let questions: { id: string; labelAr: string; labelEn: string }[] = [];
  let answers: Record<string, unknown> = {};

  if (formResponse) {
    technician = formResponse.technicianId
      ? await storage.getUser(formResponse.technicianId)
      : null;
    if (service) {
      questions = await storage.listQuestionsByFormId(service.formId);
    }
    try {
      answers = JSON.parse(formResponse.answers);
    } catch {
      answers = {};
    }
  } else if (order.technicianId) {
    technician = await storage.getUser(order.technicianId);
  }

  const reportId = formResponse?.id || order.id;
  const reportDate = formResponse?.completedAt || order.createdAt;

  return {
    reportNumber: formatReportNumber(order.orderType, reportId, reportDate),
    order: {
      id: order.id,
      orderType: order.orderType,
      status: order.status,
      fullAddress: order.fullAddress,
      city: order.city,
      buildingNumber: order.buildingNumber,
      totalPrice: order.totalPrice,
      paymentMethod: order.paymentMethod,
      createdAt: toIso(order.createdAt),
    },
    service: service
      ? { nameAr: service.nameAr, nameEn: service.nameEn }
      : null,
    customer: customer
      ? {
          name: customer.name,
          phone: customer.phone,
          email: customer.email,
          address: customer.address,
        }
      : null,
    technician: technician ? { name: technician.name } : null,
    formResponse: formResponse
      ? {
          completedAt: toIso(formResponse.completedAt),
          answers,
          notes: parseAnswerNotes(formResponse.notes),
          images: parseAnswerImages(formResponse.images),
          questions,
        }
      : undefined,
  };
}
