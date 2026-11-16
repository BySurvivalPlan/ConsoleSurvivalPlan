# Pending Order Reminders — Mobile Handoff

This document is for the mobile app team. The backend now reminds a technician if they have assigned orders and have not started them.

There is **no new technician API**. Handle the Firebase push and open the assigned-orders list.

---

## When a reminder is sent

The server reminds only if **all** of these are true:

- The order is assigned to the technician
- Status is `pending` or `confirmed` (they have not pressed **متوجه إلى العميل الآن**, started work, completed, or cancelled)
- First reminder: **3 hours** after assign
- Second reminder: **24 hours** after the first
- Then it **stops** (max 2 reminders per order)

Several unresponded orders for the same technician become **one** notification, not one per order.

Reminders stop automatically when the technician:

- Marks **متوجه إلى العميل الآن** (`on_the_way`)
- Moves the order to `in_progress`
- Submits the report (`completed`)

---

## Push notification

| Field | Value |
|-------|--------|
| Title | `تذكير بالطلبات` |
| Body  | `لديك طلب واحد بانتظار الرد` if count is 1, otherwise `لديك {n} طلبات بانتظار الرد` |

**Data** (all strings):

```json
{
  "action": "pending_orders_reminder",
  "count": "3"
}
```

On tap / in the handler:

- If `action == "pending_orders_reminder"`, open the technician’s assigned-orders list
- Refresh `GET /api/mobile/technician/:technicianId/orders`

Do **not** require the technician to call a new endpoint.

---

## Checklist for mobile

**Technician app**

- [ ] Handle FCM `action: "pending_orders_reminder"`
- [ ] Open the assigned-orders list and refresh
- [ ] No new create/edit API

**Customer app**

- [ ] No work
