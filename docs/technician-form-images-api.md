# Form Item Photos — Mobile Handoff

This document is for the mobile app team. The technician can attach **up to 10 photos** to every form question. Photos are optional. Existing answers and notes are unchanged. Old reports without photos still work.

Do not put photo URLs inside `answers`. Send them in a separate `images` object.

---

## Technician app UI

Under **every** question, add an optional multi-photo control:

- Label: **صور**
- Never required, even if the question is required
- The technician can add, preview, and remove photos before submit
- Maximum **10** photos per question
- Questions with no photos are omitted from `images`

---

## Upload one photo

Call this once for each photo, before submit. No auth header (same pattern as submit report).

### 1. Request an upload URL

```
POST /api/mobile/customer-orders/:orderId/images/upload
Content-Type: application/json
```

```json
{
  "technicianId": "<technician-id>",
  "fileName": "photo.jpg"
}
```

**Success `200`**

```json
{
  "uploadURL": "https://<api-host>/api/mobile/form-images/<token>"
}
```

`uploadURL` is on this API. It expires in 15 minutes. Do not send the bytes to Google Cloud or any other host.

| Status | When |
|--------|------|
| `400` | Missing `technicianId` or `fileName` |
| `403` | Order is not assigned to this technician |
| `404` | Order not found |
| `503` | `SEAWEEDFS_FILER_URL` is not set on the server |

### 2. Upload the file bytes

```
PUT <uploadURL>
Content-Type: image/jpeg
```

Send the raw image bytes as the body. Do not send JSON.

### 3. Turn the upload URL into a public path

```
POST /api/mobile/customer-orders/:orderId/images/normalize
Content-Type: application/json
```

```json
{
  "technicianId": "<technician-id>",
  "uploadUrl": "<the uploadURL from step 1>"
}
```

**Success `200`**

```json
{
  "publicPath": "/public-objects/form-responses/<id>.jpg"
}
```

Keep `publicPath`. That is what you send on submit. Call this only after the `PUT` succeeds. If the file was not uploaded yet, the response is `400` `{ "error": "Upload the image before normalizing" }`.

Repeat steps 1–3 for every photo.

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
  },
  "images": {
    "<questionId>": [
      "/public-objects/form-responses/a.jpg",
      "/public-objects/form-responses/b.jpg"
    ]
  }
}
```

| Field | Required | Notes |
|-------|----------|--------|
| `answers` | yes | Same shape as today. Do **not** put photo URLs inside answer values. |
| `notes` | no | Unchanged. |
| `images` | no | `{ [questionId]: string[] }`. Each string is a `publicPath` from normalize. Omit the question, send `[]`, or omit `images` when there are no photos. A single string is accepted as one photo. More than 10 paths for one question are dropped. |
| `technicianId` | yes | Unchanged |

Invalid `images` (array or non-object) → `400` `{ "error": "Images must be an object" }`.

Paths that are not `/public-objects/form-responses/...` are ignored.

Old clients that send only `answers` and `notes` still work.

---

## Report

`GET /api/mobile/orders/:orderId/report` now includes:

```json
{
  "answers": { "<questionId>": "لا" },
  "notes": { "<questionId>": "الباب مكسور" },
  "images": {
    "<questionId>": [
      "/public-objects/form-responses/a.jpg",
      "/public-objects/form-responses/b.jpg"
    ]
  }
}
```

`images` is `{}` when there are none.

Show every path in `images[questionId]` under that answer. Load each path as an image URL on the same server (for example `https://<api-host>/public-objects/form-responses/a.jpg`).

---

## Checklist for mobile

**Technician app**

- [ ] Optional **صور** control on every question (max 10)
- [ ] For each photo: upload URL → `PUT` bytes → normalize → keep `publicPath`
- [ ] Submit `images` next to `answers` and `notes` (do not change `answers` shape)
- [ ] Display every photo when viewing a submitted report

**Customer app**

- [ ] If the customer sees the report, show every photo under the answer
- [ ] No upload work
