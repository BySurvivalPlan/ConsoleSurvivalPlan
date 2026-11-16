# Technician "On the Way" — Mobile Handoff

This document is for the mobile app team. The backend now supports a technician action: **متوجه إلى العميل الآن**. When the technician taps it, the server notifies the customer with **الفني في طريقه إليك** (or with the technician name if available).

No mobile UI was added in this repo. The technician and customer apps need to call / handle this API.

---

## What the backend does

1. Technician app calls `POST /api/mobile/customer-orders/:orderId/on-the-way`.
2. Server checks that this technician is assigned to the order.
3. If the order is already `on_the_way`, it returns success and **does not notify again**.
4. Otherwise it sets order status to `on_the_way`.
5. It sends a **Firebase push** to the customer.
6. If the customer has **no** `notificationToken`, it sends an **SMS** fallback.

The request does **not** fail if push/SMS fails. The order status is still updated.

---

## New order status

`on_the_way` was added to the existing status list.

Lifecycle:

```
pending → confirmed → on_the_way → in_progress → completed
```

Also possible: `cancelled` at any unfinished step.

| Status        | Arabic            | English      |
|---------------|-------------------|--------------|
| `pending`     | قيد الانتظار      | Pending      |
| `confirmed`   | مؤكد              | Confirmed    |
| `on_the_way`  | متوجه إلى العميل  | On the way   |
| `in_progress` | قيد التنفيذ       | In Progress  |
| `completed`   | مكتمل             | Completed    |
| `cancelled`   | ملغي              | Cancelled    |

Show this status on both technician and customer order screens.

---

## Technician app

### Button

- Label: **متوجه إلى العميل الآن**
- Place it on the assigned order details screen.

**Show the button when all are true:**

- The logged-in technician is assigned to the order (`order.technicianId` matches).
- Status is `pending`, `confirmed`, or `in_progress`.

**Hide or disable the button when:**

- Status is `on_the_way` — show **تم إشعار العميل** instead (disabled).
- Status is `completed` or `cancelled`.
- The order is not assigned to this technician.

On tap: disable immediately to prevent double-tap, call the endpoint, then:

- Success: keep disabled and show **تم إشعار العميل**.
- `alreadyNotified: true`: same as success (already sent).
- Failure: re-enable and show the error message.

Do **not** send the notification from the phone. Always call the server.

### Endpoint

```
POST /api/mobile/customer-orders/:orderId/on-the-way
Content-Type: application/json
```

No auth header (same pattern as submit report).

**Request body**

```json
{
  "technicianId": "<technician-user-id>"
}
```

**Success `200` — first time**

```json
{
  "id": "order-id",
  "customerId": "...",
  "serviceId": "...",
  "technicianId": "...",
  "status": "on_the_way",
  "alreadyNotified": false
}
```

(Full order fields are returned; `alreadyNotified` is extra.)

**Success `200` — already sent**

Same order payload with:

```json
{
  "status": "on_the_way",
  "alreadyNotified": true
}
```

Do not treat this as an error. The customer was already notified.

**Errors**

| Status | When | Example body |
|--------|------|----------------|
| `400`  | Missing `technicianId` | `{ "error": "Technician ID is required" }` |
| `400`  | Order is `completed` or `cancelled` | `{ "error": "Cannot mark on the way for a completed or cancelled order" }` |
| `403`  | Technician is not assigned to this order | `{ "error": "This order is not assigned to you" }` |
| `403`  | Invalid technician | `{ "error": "Invalid technician" }` |
| `404`  | Order not found | `{ "error": "Order not found" }` |
| `500`  | Server error | `{ "error": "Server error" }` |

### Example

```bash
curl -X POST "https://<API_HOST>/api/mobile/customer-orders/<ORDER_ID>/on-the-way" \
  -H "Content-Type: application/json" \
  -d "{\"technicianId\":\"<TECHNICIAN_ID>\"}"
```

Existing technician orders list is unchanged:

```
GET /api/mobile/technician/:technicianId/orders
```

After a successful on-the-way call, that list will show `status: "on_the_way"` for the order.

---

## Customer app

### Push notification (Firebase)

The customer receives this when they have a registered `notificationToken`:

| Field | Value |
|-------|--------|
| Title | `النجاة` |
| Body  | `الفني {name} في طريقه إليك` if the technician has a name, otherwise `الفني في طريقه إليك` |

**Data payload** (all strings):

```json
{
  "orderId": "<order-id>",
  "technicianId": "<technician-id>",
  "technicianName": "<technician-name-or-empty>",
  "action": "on_the_way"
}
```

On tap / in the notification handler:

- If `action == "on_the_way"`, open that order (`orderId`).
- Refresh the order so the UI shows status `on_the_way`.

### SMS fallback

If the customer has **no** notification token, they get an SMS instead, for example:

```
الفني أحمد في طريقه إليك

📋 رقم الطلب: <order-id>
Order ID: <order-id>

النجاة - Al-Najat
```

No extra customer-app work is required for SMS.

### Order list / details

When listing customer orders (`GET /api/mobile/orders/:customerId`), handle the new status:

- Badge / label: **متوجه إلى العميل** / **On the way**
- Optional copy: **الفني في طريقه إليك**

---

## Admin dashboard (already done)

The admin **Customer Orders** page now shows and filters `on_the_way` as **متوجه إلى العميل** / **On the way**. No mobile work needed there.

---

## Checklist for mobile

**Technician app**

- [ ] Add button **متوجه إلى العميل الآن** on assigned, unfinished orders
- [ ] Call `POST /api/mobile/customer-orders/:orderId/on-the-way` with `{ technicianId }`
- [ ] After success or `alreadyNotified: true`, show **تم إشعار العميل** and hide/disable the button
- [ ] Hide the button for `completed` and `cancelled`
- [ ] Display status `on_the_way` in the order list

**Customer app**

- [ ] Handle FCM `action: "on_the_way"` and open `orderId`
- [ ] Show status `on_the_way` as **متوجه إلى العميل**
- [ ] Confirm customers still register a `notificationToken` (otherwise they only get SMS)
