import { storage } from "./storage";
import { notificationService } from "./notification-service";

const FIRST_REMINDER_MS = 3 * 60 * 60 * 1000;
const NEXT_REMINDER_MS = 24 * 60 * 60 * 1000;
const INTERVAL_MS = 15 * 60 * 1000;

export interface PendingReminderResult {
  techniciansNotified: number;
  ordersUpdated: number;
}

function isEligible(lastRemindedAt: Date | null, createdAt: Date | null, reminderCount: number): boolean {
  const start = lastRemindedAt ?? createdAt;
  if (!start) return false;

  const elapsed = Date.now() - new Date(start).getTime();
  if (reminderCount === 0) return elapsed >= FIRST_REMINDER_MS;
  if (reminderCount === 1) return elapsed >= NEXT_REMINDER_MS;
  return false;
}

function shouldAdvanceReminder(result: { success: boolean; error?: string }): boolean {
  if (result.success) return true;
  const error = result.error || "";
  return (
    error.includes("token") ||
    error.includes("Token") ||
    error.includes("المستخدم غير موجود")
  );
}

export async function runPendingOrderReminders(): Promise<PendingReminderResult> {
  const orders = await storage.listAssignedUnrespondedOrders();
  const eligible = orders.filter((order) =>
    isEligible(order.lastRemindedAt, order.createdAt, order.reminderCount),
  );

  const byTechnician = new Map<string, typeof eligible>();
  for (const order of eligible) {
    if (!order.technicianId) continue;
    const list = byTechnician.get(order.technicianId) || [];
    list.push(order);
    byTechnician.set(order.technicianId, list);
  }

  let techniciansNotified = 0;
  let ordersUpdated = 0;

  for (const [technicianId, techOrders] of byTechnician) {
    const count = techOrders.length;
    const body =
      count === 1
        ? "لديك طلب واحد بانتظار الرد"
        : `لديك ${count} طلبات بانتظار الرد`;

    const result = await notificationService.sendNotificationToUser(
      technicianId,
      "تذكير بالطلبات",
      body,
      {
        action: "pending_orders_reminder",
        count: String(count),
      },
    );

    if (shouldAdvanceReminder(result)) {
      await storage.markOrdersReminded(techOrders.map((order) => order.id));
      ordersUpdated += count;
      if (result.success) {
        techniciansNotified += 1;
      }
    } else {
      console.error(
        `[Reminders] Failed to notify technician ${technicianId}:`,
        result.error,
      );
    }
  }

  if (ordersUpdated > 0 || techniciansNotified > 0) {
    console.log(
      `[Reminders] techniciansNotified=${techniciansNotified} ordersUpdated=${ordersUpdated}`,
    );
  }

  return { techniciansNotified, ordersUpdated };
}

export function startPendingOrderReminderJob(): void {
  console.log("[Reminders] Pending order reminder job started (every 15 minutes)");
  setInterval(() => {
    runPendingOrderReminders().catch((error) => {
      console.error("[Reminders] Job failed:", error);
    });
  }, INTERVAL_MS);
}
