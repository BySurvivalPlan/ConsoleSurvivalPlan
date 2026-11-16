# Order Deadline (`dueAt`) — Mobile Handoff

This document is for the mobile app team. Admins can optionally set a deadline for the technician to complete an order. The field is **not required**. Many orders will have `dueAt: null`.

The technician app must display the deadline when it exists. The technician must **not** edit it.

---

## What the backend does

- `customer_orders` now has optional `dueAt` (ISO timestamp or `null`).
- Admin can set it when assigning a technician, or later without reassigning.
- Admin can clear it (send `null`).
- Nothing auto-cancels or changes status when the time passes.
- If a technician is assigned, they get a Firebase push on assign and on deadline change.

---

## Field on existing order APIs

`dueAt` is already included on technician order list — no new endpoint.

```
GET /api/mobile/technician/:technicianId/orders
```

Each order now includes:

```json
{
  "id": "order-id",
  "status": "confirmed",
  "dueAt": "2026-08-24T14:00:00.000Z"
}
```

or

```json
{
  "dueAt": null
}
```

`null` means **no deadline**. Hide the deadline row in that case.

---

## Technician UI

On the order card / details:

- If `dueAt` is not null, show **موعد الإنجاز** with a local-timezone format of `dueAt`.
- If `dueAt` is null, do not show a deadline.
- The technician cannot change `dueAt`.

**Overdue (compute on the client):**

```
dueAt != null
AND dueAt < now
AND status is not "completed"
AND status is not "cancelled"
```

If overdue, show a red badge **متأخر**.

Do not block “on the way” or submit-report just because the order is overdue.

---

## Push notifications

**Assigned to technician**

| Field | Value |
|-------|--------|
| Title | `تم تعيين طلب` |
| Body | `موعد الإنجاز: {formatted}` if a deadline is set, otherwise `تم تعيين طلب جديد لك` |

Data (all strings):

```json
{
  "orderId": "<order-id>",
  "dueAt": "<ISO or empty string>",
  "action": "order_assigned"
}
```

**Deadline changed**

| Field | Value |
|-------|--------|
| Title | `تحديث موعد الإنجاز` |
| Body | `موعد الإنجاز: {formatted}` or `تم إلغاء موعد الإنجاز` if cleared |

Data:

```json
{
  "orderId": "<order-id>",
  "dueAt": "<ISO or empty string>",
  "action": "due_at_updated"
}
```

On tap: open that `orderId` and refresh the order so `dueAt` is current.

---

## Checklist for mobile

**Technician app**

- [ ] Read `dueAt` from `GET /api/mobile/technician/:technicianId/orders`
- [ ] Show **موعد الإنجاز** only when `dueAt` is not null
- [ ] Show **متأخر** when overdue (see rule above)
- [ ] Do not offer a UI to edit `dueAt`
- [ ] Handle FCM `action: "order_assigned"` and `action: "due_at_updated"`

**Customer app**

- [ ] No work required for this feature
