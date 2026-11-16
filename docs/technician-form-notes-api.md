# Form Item Notes — Mobile Handoff

This document is for the mobile app team. Each form question now has two optional notes:

1. **Hint** — written by admin in Form Builder. Show it under the question. Do not send it back on submit.
2. **Technician note** — optional comment the technician types next to the answer.

Existing answers are unchanged. Old reports without notes still work.

---

## 1. Admin hint (read only)

`GET /api/mobile/customer-orders/:orderId/form` already returns full question objects. Each question may now include:

```json
{
  "id": "question-id",
  "labelAr": "...",
  "labelEn": "...",
  "type": "text",
  "required": false,
  "noteAr": "تحقق من الباب الخلفي",
  "noteEn": "Check the back door"
}
```

`noteAr` / `noteEn` may be `null` or missing.

**UI**

- Under the question label, show `noteAr` if the app is Arabic, otherwise `noteEn`.
- If that language is empty, you may fall back to the other language.
- If both are empty, hide the hint.
- Style it as helper text, not as an input.
- Do not require the technician to acknowledge it.

---

## 2. Technician note (optional input)

Under **every** question, add an optional text field:

- Label: **ملاحظة**
- Never required, even if the question is required
- Hide nothing: always offer the field; the technician can leave it empty

---

## Submit

```
POST /api/mobile/customer-orders/:orderId/submit
Content-Type: application/json
```

```json
{
  "technicianId": "<technician-id>",
  "answers": {
    "<questionId>": "لا"
  },
  "notes": {
    "<questionId>": "الباب مكسور"
  }
}
```

| Field | Required | Notes |
|-------|----------|--------|
| `answers` | yes | Same shape as today. Do **not** wrap values as `{ value, note }`. |
| `notes` | no | Object of `{ [questionId]: string }`. Omit it, send `{}`, or omit empty strings. |
| `technicianId` | yes | Unchanged |

Invalid `notes` (array or non-object) → `400` `{ "error": "Notes must be an object" }`.

Old clients that send only `answers` still work.

---

## Report

Mobile `GET /api/mobile/orders/:orderId/report` now includes:

```json
{
  "answers": { "<questionId>": "لا" },
  "notes": { "<questionId>": "الباب مكسور" }
}
```

`notes` is `{}` when there are none.

When showing a submitted report in the technician or customer app, print the note under the answer if `notes[questionId]` exists.

---

## Checklist for mobile

**Technician app**

- [ ] Show `noteAr` / `noteEn` under the question label (hide if empty)
- [ ] Optional **ملاحظة** field on every item
- [ ] Submit `notes` next to `answers` (do not change `answers` shape)
- [ ] Display `notes` when viewing a submitted report

**Customer app**

- [ ] If the customer sees the report, show `notes` under each answer
- [ ] No form-filling work
