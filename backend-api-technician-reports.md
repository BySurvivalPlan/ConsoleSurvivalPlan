# Backend API Specification: Technician-Initiated Reports

**Purpose:** Implement backend APIs to support technician-initiated reports in the Employees Forms App. Technicians will be able to create reports proactively by selecting a customer and service, without waiting for a customer request.

**Send this document to Cursor (or backend developer) to implement the required APIs.**

---

## Context

The employees app currently allows technicians to fill reports only for orders that customers have requested. We need to support **technician-initiated reports** where:

1. Technician selects a customer from a list
2. Technician selects a service type
3. Backend creates an order/report
4. Technician fills the same dynamic form and submits (reuses existing form/submit flow)

**Base URL:** Same as existing API base (e.g. `https://api.example.com`)

**Auth:** Bearer token in `Authorization` header (same as existing endpoints)

**Content-Type:** `application/json`

---

## APIs to Implement

### 1. List Customers

**Purpose:** Return a list of customers so the technician can select one when creating a report.

| Field | Value |
|-------|-------|
| **URL** | `GET /mobile/customers` |
| **Alternative** | `GET /mobile/technician/:technicianId/customers` (if technician-scoped) |
| **Method** | GET |
| **Headers** | `Authorization: Bearer <token>` |

**Query params (optional):**
- `search` — filter by customer name or phone

**Response (200):** Array of customer objects

```json
[
  {
    "id": "1",
    "phone": "+9627XXXXXXXX",
    "name": "Osama Assaf",
    "email": "osama@example.com",
    "address": "Jordan, Amman",
    "status": "active",
    "createdAt": "2025-01-15T10:00:00Z"
  }
]
```

**Notes:**
- If technician-scoped: return only customers the technician has worked with or has access to
- If global: return all active customers
- Filter by `status: active` if applicable

---

### 2. List Services

**Purpose:** Return a list of services so the technician can select one when creating a report.

| Field | Value |
|-------|-------|
| **URL** | `GET /mobile/services` |
| **Method** | GET |
| **Headers** | `Authorization: Bearer <token>` |

**Response (200):** Array of service objects (same structure as embedded in orders)

```json
[
  {
    "id": "1",
    "nameAr": "خدمة الصيانة",
    "nameEn": "Maintenance Service",
    "descriptionAr": "...",
    "descriptionEn": "...",
    "imageUrl": "https://...",
    "iconUrl": "https://...",
    "sectionId": "1",
    "formId": "1",
    "status": "active"
  }
]
```

**Notes:**
- Return only services that have an associated form (`formId` not null) so reports can be filled
- Filter by `status: active` if applicable

---

### 3. Create Technician-Initiated Order

**Purpose:** Create an order (and underlying report) when the technician initiates a report. The created order will be used by the app to fetch the form and submit answers via existing endpoints.

| Field | Value |
|-------|-------|
| **URL** | `POST /mobile/technician-orders` |
| **Method** | POST |
| **Headers** | `Authorization: Bearer <token>`, `Content-Type: application/json` |

**Request Body:**

```json
{
  "customerId": "1",
  "serviceId": "2",
  "technicianId": "5",
  "fullAddress": "Jordan, Amman, Building 10",
  "visitDate": "2025-02-16T10:00:00Z"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| customerId | string | Yes | ID of the selected customer |
| serviceId | string | Yes | ID of the selected service |
| technicianId | string | Yes | ID of the logged-in technician |
| fullAddress | string | No | Override address (default: customer's address) |
| visitDate | string | No | Visit/report date (ISO 8601). Default: now |

**Response (201):** Order object (same structure as in `GET /mobile/technician/:technicianId/orders`)

```json
{
  "id": "123",
  "customerId": "1",
  "serviceId": "2",
  "technicianId": "5",
  "orderType": "technician_initiated",
  "fullAddress": "Jordan, Amman, Building 10",
  "city": "Amman",
  "buildingNumber": null,
  "latitude": null,
  "longitude": null,
  "paymentMethod": null,
  "totalPrice": null,
  "status": "pending_report",
  "createdAt": "2025-02-16T10:00:00Z",
  "service": {
    "id": "2",
    "nameAr": "خدمة الصيانة",
    "nameEn": "Maintenance Service",
    "formId": "1",
    ...
  },
  "customer": {
    "id": "1",
    "name": "Osama Assaf",
    "phone": "+9627XXXXXXXX",
    "email": "osama@example.com",
    "address": "Jordan, Amman",
    ...
  }
}
```

**Notes:**
- Set `orderType` to `"technician_initiated"` to distinguish from customer-requested orders
- Set `status` to `"pending_report"` so it appears in technician's order list
- **Must include** `service` and `customer` in response (same as existing order detail)
- The created order **must work** with existing endpoints:
  - `GET mobile/customer-orders/:orderId/form` — must return form for this order
  - `POST mobile/customer-orders/:orderId/submit` — must accept submissions for this order

**Error Responses:**
- `400` — Invalid customerId, serviceId, or technicianId
- `404` — Customer or service not found
- `403` — Technician not authorized

---

## Compatibility with Existing Endpoints

The created order must be compatible with these existing endpoints (no changes required if backend treats technician-initiated orders the same):

| Endpoint | Purpose |
|----------|---------|
| `GET mobile/customer-orders/:orderId/form` | Returns `order`, `service`, `form`, `questions` — must work for technician-initiated order IDs |
| `POST mobile/customer-orders/:orderId/submit` | Accepts `technicianId` and `answers` — must persist the report for technician-initiated orders |

---

## Summary

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/mobile/customers` | GET | List customers for selection |
| `/mobile/services` | GET | List services for selection |
| `/mobile/technician-orders` | POST | Create order + report (technician-initiated) |

---

## Flutter App Integration

After these APIs are implemented, the Flutter app will:

1. Call `GET /mobile/customers` and `GET /mobile/services` when the user opens "Create Report"
2. Call `POST /mobile/technician-orders` when the user selects customer + service and taps "Start"
3. Navigate to the existing Questions form with the returned order
4. Submit via existing `POST mobile/customer-orders/:orderId/submit`
