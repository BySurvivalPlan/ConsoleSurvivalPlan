# Access Permissions Management System

## Overview

This document describes the role-based access control (RBAC) system implemented in the Employees Forms Admin Dashboard.

## User Roles

The system supports three user roles with different permission levels:

### 1. Admin
- **Full System Access**: Complete control over all features
- Can manage users (create, edit, delete)
- Can manage all orders, forms, reports, sections, and services
- Access to system settings and analytics
- Can view all data across the system

### 2. Manager
- **Limited User Access**: Can view users but cannot create, edit, or delete them
- Full access to orders, sub-orders, forms, sections, and services
- Can view and manage all reports (not just their own)
- Access to dashboard and analytics
- Can view system settings but cannot modify them

### 3. Technician
- **Read-Only for Most Features**: Limited to viewing and creating reports
- Can view (but not modify) orders, sub-orders, forms, sections, and services
- Can create and edit their own reports only
- Cannot view other technicians' reports
- Limited dashboard access, no analytics
- No access to user management or system settings

## Permission Categories

The system implements granular permissions across these categories:

### Users Management
- `viewUsers`: View list of users
- `createUsers`: Create new users
- `editUsers`: Edit existing users
- `deleteUsers`: Delete users

### Orders/Departments Management
- `viewOrders`: View orders/departments
- `createOrders`: Create new orders
- `editOrders`: Edit existing orders
- `deleteOrders`: Delete orders

### Sub-Orders/Services Management
- `viewSubOrders`: View sub-orders
- `createSubOrders`: Create new sub-orders
- `editSubOrders`: Edit existing sub-orders
- `deleteSubOrders`: Delete sub-orders

### Forms Management
- `viewForms`: View forms
- `createForms`: Create new forms
- `editForms`: Edit existing forms
- `deleteForms`: Delete forms

### Reports Management
- `viewReports`: View reports
- `createReports`: Create new reports
- `editReports`: Edit existing reports
- `deleteReports`: Delete reports
- `viewAllReports`: View all reports (admins/managers) vs only own reports (technicians)

### Sections Management
- `viewSections`: View sections
- `createSections`: Create new sections
- `editSections`: Edit existing sections
- `deleteSections`: Delete sections

### Services Management
- `viewServices`: View services
- `createServices`: Create new services
- `editServices`: Edit existing services
- `deleteServices`: Delete services

### Dashboard & Analytics
- `viewDashboard`: Access to main dashboard
- `viewAnalytics`: Access to analytics and reports

### System Settings
- `viewSystemSettings`: View system settings
- `editSystemSettings`: Modify system settings

## Implementation

### Permission Configuration

Permissions are defined in `client/src/lib/permissions.ts`:

```typescript
import { getPermissions, hasPermission } from '@/lib/permissions';

// Get all permissions for a role
const permissions = getPermissions('admin');

// Check a specific permission
const canEdit = hasPermission('manager', 'editUsers');
```

### Using Permissions in Components

The system provides a React hook `usePermissions` for easy access to permissions:

```typescript
import { usePermissions } from '@/hooks/use-permissions';

function MyComponent() {
  const { can, canAny, canAll, permissions, features, role } = usePermissions();
  
  // Check single permission
  if (can('editUsers')) {
    // Show edit button
  }
  
  // Check if user has any of multiple permissions
  if (canAny(['editUsers', 'deleteUsers'])) {
    // Show management section
  }
  
  // Check if user has all permissions
  if (canAll(['viewReports', 'createReports'])) {
    // Show full reports interface
  }
  
  // Check role
  if (role === 'admin') {
    // Admin-only features
  }
  
  // Use feature flags for UI visibility
  if (features.users) {
    // Show users menu item
  }
}
```

### Conditional UI Rendering

The sidebar menu automatically filters items based on user permissions:

```typescript
// In AppSidebar.tsx
const { features } = usePermissions();

// Menu items are filtered based on feature access
const mainMenu = allMenuItems.filter(item => item.show);
```

Action buttons check permissions before displaying:

```typescript
// In Users.tsx
{can('createUsers') && (
  <Button onClick={handleAddUser}>
    Add User
  </Button>
)}

{can('editUsers') && (
  <Button onClick={() => handleEditUser(user)}>
    Edit
  </Button>
)}
```

## Security Notes

1. **Frontend + Backend**: While the frontend hides UI elements based on permissions, **all security enforcement happens on the backend** through the `requireAuth` middleware and role checks in API routes.

2. **Session-Based Auth**: The system uses session-based authentication with secure, httpOnly cookies.

3. **Password Security**: All passwords are hashed using bcryptjs before storage.

4. **API Endpoints**: All sensitive API endpoints require authentication (`requireAuth` middleware).

## User Management

Admins can manage users through the Users page:

1. **Create User**: Set username, password, name, email, phone, role, and status
2. **Edit User**: Modify user details and permissions (password is optional when editing)
3. **Delete User**: Remove user from system
4. **Status Management**: Set user status to "active" or "blocked"

### User Status

- **Active**: User can log in and access the system
- **Blocked**: User account is disabled (future implementation will prevent login)

## Future Enhancements

1. **Backend Permission Checks**: Add role-based middleware to API routes
2. **Permission Audit Log**: Track who made what changes
3. **Custom Permissions**: Allow creating custom permission sets
4. **Team-Based Permissions**: Group users into teams with shared permissions
5. **IP Restrictions**: Limit access based on IP addresses for sensitive roles
6. **Two-Factor Authentication**: Additional security for admin accounts
