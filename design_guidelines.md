# Admin Dashboard Design Guidelines

## Design Approach

**Selected Framework:** Material Design with Ant Design patterns
**Justification:** Enterprise admin dashboards require proven, scalable UI patterns. Material Design provides strong visual hierarchy and interaction models while Ant Design offers specialized components for data-heavy applications. This combination ensures professional appearance with optimal usability for bilingual, information-dense interfaces.

## Typography System

**Primary Font:** Inter (via Google Fonts CDN)
**Secondary Font:** Cairo (for Arabic text support)

**Hierarchy:**
- Page Titles: text-3xl font-bold (32px)
- Section Headers: text-xl font-semibold (20px)
- Card Titles: text-lg font-medium (18px)
- Body Text: text-base font-normal (16px)
- Table Headers: text-sm font-semibold (14px)
- Table Data: text-sm font-normal (14px)
- Labels: text-sm font-medium (14px)
- Helper Text: text-xs (12px)

**RTL Support:** Use `dir="rtl"` attribute for Arabic, `dir="ltr"` for English. Font-family switches automatically based on language context.

## Layout System

**Spacing Primitives:** Tailwind units of 2, 4, 6, and 8 for consistency
- Component padding: p-4 to p-6
- Section margins: mb-6 to mb-8
- Card spacing: p-6
- Form field spacing: space-y-4
- Grid gaps: gap-4 to gap-6

**Container Structure:**
- Sidebar Navigation: Fixed width 256px (w-64)
- Main Content Area: Full remaining width with max-w-7xl container
- Page Padding: px-6 py-8 for main content
- Card Containers: Rounded corners (rounded-lg), shadow-md elevation

## Component Library

### Navigation
**Sidebar Navigation:**
- Fixed left sidebar (280px width)
- Collapsible menu groups with icons from Heroicons
- Active state indication with subtle background
- User profile section at bottom with avatar, name, role badge
- Logout button prominently placed

**Top Bar:**
- Height: h-16
- Contains: breadcrumb navigation, language toggle (AR/EN), notification bell, user menu
- Sticky positioning (sticky top-0)

### Dashboard Components

**Stat Cards (4-column grid on desktop):**
- Grid layout: grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6
- Each card: rounded-lg shadow-md p-6
- Structure: Icon (large, 48px), Label (text-sm), Value (text-3xl font-bold), Change indicator with arrow
- Bilingual labels displayed based on selected language

**Charts Section:**
- Use Chart.js library via CDN
- Bar charts for department activity (horizontal for easier Arabic label reading)
- Pie charts for order status distribution
- Height: h-80 for primary charts
- Responsive grid: grid-cols-1 lg:grid-cols-2 gap-6

### Data Tables

**Table Structure:**
- Full-width tables with horizontal scroll on mobile
- Sticky header row
- Alternating row backgrounds for readability
- Row height: py-3 px-4
- Action buttons: Icon buttons (edit, delete, view) aligned right for LTR, left for RTL
- Pagination at bottom: Items per page selector, page numbers, total count
- Search bar above table with filter dropdowns

**Bilingual Table Headers:**
- Display both Arabic and English labels with proper alignment
- Sort indicators that flip for RTL

### Forms

**Form Layout:**
- Two-column grid on desktop: grid-cols-1 lg:grid-cols-2 gap-6
- Full-width for complex inputs (text areas, file uploads)
- Bilingual input fields presented as separate fields with clear labels:
  - "Name (Arabic)" / "الاسم بالعربية"
  - "Name (English)" / "Name in English"

**Input Components:**
- Height: h-10 for text inputs
- Padding: px-4 py-2
- Border radius: rounded-md
- Labels above inputs with required asterisk (*)
- Helper text below in text-xs
- Error states with validation messages

**Buttons:**
- Primary actions: px-6 py-2.5 rounded-md font-medium
- Secondary actions: Outlined style
- Icon buttons for table actions: w-8 h-8 rounded-md
- Loading states with spinner

### Dynamic Form Builder

**Question Builder Interface:**
- Left panel: Question types palette (text, number, dropdown, table, signature, image upload)
- Center panel: Live form preview
- Right panel: Question properties editor
- Drag handle indicators for reordering
- Question cards with type badge, bilingual title preview, edit/delete actions

### Cards & Panels

**Standard Card:**
- rounded-lg shadow-md structure
- Header with title (text-lg font-semibold) and action buttons
- Body with p-6 padding
- Optional footer with actions or metadata

**Report Detail Card:**
- Sections: Client Information, Visit Details, Questions & Answers
- Each section as collapsible accordion
- Question responses displayed in bilingual format
- Signature display: max-w-xs image
- Table responses: Full-width responsive tables

### Authentication

**Login Page:**
- Centered card design: max-w-md mx-auto
- Logo at top (h-12)
- Form fields with generous spacing (space-y-6)
- Remember me checkbox
- Forgot password link aligned right (LTR), left (RTL)
- Full-width login button
- Clean, distraction-free layout with subtle background pattern

## Bilingual Implementation Strategy

**Language Toggle:**
- Prominent switch in top bar
- Updates entire interface direction (RTL/LTR)
- Persists language preference

**Data Entry:**
- All user-facing content requires dual entry (Arabic + English)
- Forms display both fields side-by-side on desktop, stacked on mobile
- Clear visual separation with field labels
- Validation ensures both languages are filled when required

**Content Display:**
- Show content in currently selected language
- Admin can preview both languages via toggle
- Tables show language based on global setting

## Icons & Assets

**Icon Library:** Heroicons (outline style) via CDN
- Navigation icons: 24px (w-6 h-6)
- Action icons: 20px (w-5 h-5)
- Stat card icons: 48px (w-12 h-12)

**Images:**
No hero sections required for admin dashboard. Focus on functional UI.

**User Avatars:**
- Circular design (rounded-full)
- Sizes: Small (w-8 h-8), Medium (w-10 h-10), Large (w-16 h-16)
- Fallback to initials on solid background

## Responsive Breakpoints

- Mobile: < 768px (single column layouts, hamburger menu)
- Tablet: 768px - 1024px (2-column grids, visible sidebar)
- Desktop: > 1024px (full multi-column layouts, expanded sidebar)

## Interaction Patterns

**Loading States:**
- Skeleton screens for tables during data fetch
- Spinner overlay for form submissions
- Progressive loading for dashboard charts

**Empty States:**
- Centered illustrations with message and CTA
- "No reports yet" → "Create First Report" button
- "No users found" → "Add New User" action

**Confirmation Dialogs:**
- Modal overlays for destructive actions
- Clear warning text
- Confirm/Cancel buttons with proper emphasis

This design creates a professional, highly functional admin dashboard optimized for bilingual data management with exceptional usability for Arabic and English users.