# Technician Support Tickets — Mobile Handoff

This document is for the mobile app team. The backend now lets a technician request help or file a complaint. Admins and managers see tickets in the dashboard and can reply. The technician gets a push when there is a reply.

The customer app is **out of scope**.

---

## What the backend does

1. Technician app creates a ticket with type `help` or `complaint`.
2. Server saves it as `open`.
3. Active **admin** and **manager** users get a Firebase push.
4. Admin replies and/or changes status in the dashboard.
5. The technician gets a Firebase push: **تم الرد على طلب الدعم**.
6. Technician app can list its own tickets, including `adminReply`.

There is **no** new image upload API. `imageUrl` is an optional URL string if the technician app already has a photo URL.

---

## Technician app UI

Add **طلب مساعدة أو رفع شكوى** in two places:

1. **Menu / profile** — always available.
2. **Order details** — same form, with `orderId` already set.

Form fields:

- Type: **مساعدة** (`help`) or **شكوى** (`complaint`)
- Message (required)
- Related order (optional; prefilled from order screen)
- Photo URL (optional)

After submit, show **تم إرسال الطلب** and keep a list of this technician’s tickets.

Do **not** send this to a personal WhatsApp. Always call the server.

---

## Create ticket

```
POST /api/mobile/technician/:technicianId/support-tickets
Content-Type: application/json
```

No auth header (same pattern as submit report / on-the-way).

**Request body**

```json
{
  "type": "help",
  "message": "العميل غير موجود والباب مغلق",
  "orderId": "optional-order-id",
  "imageUrl": "optional-image-url"
}
```

| Field | Required | Notes |
|-------|----------|--------|
| `type` | yes | `help` or `complaint` |
| `message` | yes | Non-empty text |
| `orderId` | no | If sent, the order must exist and be assigned to this technician |
| `imageUrl` | no | URL only; this repo does not upload files |

**Success `201`**

```json
{
  "id": "ticket-id",
  "technicianId": "...",
  "orderId": null,
  "type": "help",
  "message": "العميل غير موجود والباب مغلق",
  "imageUrl": null,
  "status": "open",
  "adminReply": null,
  "createdAt": "2026-08-23T17:00:00.000Z",
  "resolvedAt": null
}
```

**Errors**

| Status | When |
|--------|------|
| `400` | Missing/invalid `type` or empty `message` |
| `403` | User is not a technician, or `orderId` is not assigned to them |
| `404` | Technician or order not found |
| `500` | Server error |

### Example

```bash
curl -X POST "https://<API_HOST>/api/mobile/technician/<TECHNICIAN_ID>/support-tickets" \
  -H "Content-Type: application/json" \
  -d "{\"type\":\"help\",\"message\":\"العميل غير موجود والباب مغلق\"}"
```

---

## List tickets

```
GET /api/mobile/technician/:technicianId/support-tickets
```

Returns that technician’s tickets, newest first, including `adminReply` and `status`.

---

## Statuses and types

| `type` | Arabic | English |
|--------|--------|---------|
| `help` | مساعدة | Help |
| `complaint` | شكوى | Complaint |

| `status` | Arabic | English |
|----------|--------|---------|
| `open` | مفتوح | Open |
| `in_progress` | قيد المعالجة | In progress |
| `resolved` | تم الحل | Resolved |

Show the admin reply when `adminReply` is not empty.

---

## Push notifications

**New ticket (admins / managers)**

| Field | Value |
|-------|--------|
| Title | `طلب دعم جديد` |
| Body | `{technicianName} - مساعدة` or `{technicianName} - شكوى` |

Data:

```json
{
  "ticketId": "<id>",
  "technicianId": "<id>",
  "type": "help",
  "action": "support_ticket"
}
```

The admin dashboard already opens these tickets. Mobile admin app is not required.

**Reply (technician)**

| Field | Value |
|-------|--------|
| Title | `النجاة` |
| Body | `تم الرد على طلب الدعم` |

Data:

```json
{
  "ticketId": "<id>",
  "action": "support_reply"
}
```

On tap: if `action == "support_reply"`, open that ticket (or refresh the tickets list).

---

## Checklist for mobile

**Technician app**

- [ ] Menu item **طلب مساعدة أو رفع شكوى**
- [ ] Same form from order details with `orderId` prefilled
- [ ] `POST /api/mobile/technician/:technicianId/support-tickets`
- [ ] `GET /api/mobile/technician/:technicianId/support-tickets`
- [ ] Show type, status, and `adminReply`
- [ ] Handle FCM `action: "support_reply"`

**Customer app**

- [ ] No work
