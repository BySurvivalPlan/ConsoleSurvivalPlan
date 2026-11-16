/**
 * Role-based Access Control (RBAC) Configuration
 * 
 * This module defines permissions for different user roles in the system.
 * Roles: admin, manager, technician
 */

export type UserRole = 'admin' | 'manager' | 'technician';

export interface Permission {
  // Users Management
  viewUsers: boolean;
  createUsers: boolean;
  editUsers: boolean;
  deleteUsers: boolean;
  
  // Customers Management (Mobile App Users)
  viewCustomers: boolean;
  createCustomers: boolean;
  editCustomers: boolean;
  deleteCustomers: boolean;
  
  // Customer Orders Management (Mobile App Orders)
  viewCustomerOrders: boolean;
  assignCustomerOrders: boolean;
  editCustomerOrders: boolean;
  deleteCustomerOrders: boolean;
  
  // Orders/Departments Management
  viewOrders: boolean;
  createOrders: boolean;
  editOrders: boolean;
  deleteOrders: boolean;
  
  // Sub-Orders/Services Management
  viewSubOrders: boolean;
  createSubOrders: boolean;
  editSubOrders: boolean;
  deleteSubOrders: boolean;
  
  // Forms Management
  viewForms: boolean;
  createForms: boolean;
  editForms: boolean;
  deleteForms: boolean;
  
  // Reports Management
  viewReports: boolean;
  createReports: boolean;
  editReports: boolean;
  deleteReports: boolean;
  viewAllReports: boolean; // Admin/Manager can view all, technicians only their own
  
  // Sections Management
  viewSections: boolean;
  createSections: boolean;
  editSections: boolean;
  deleteSections: boolean;
  
  // Services Management
  viewServices: boolean;
  createServices: boolean;
  editServices: boolean;
  deleteServices: boolean;
  
  // Dashboard & Analytics
  viewDashboard: boolean;
  viewAnalytics: boolean;
  
  // System Settings
  viewSystemSettings: boolean;
  editSystemSettings: boolean;

  // Support Tickets
  viewSupportTickets: boolean;
}

/**
 * Permissions Configuration for Each Role
 */
export const rolePermissions: Record<UserRole, Permission> = {
  admin: {
    // Full access to all features
    viewUsers: true,
    createUsers: true,
    editUsers: true,
    deleteUsers: true,
    
    viewCustomers: true,
    createCustomers: true,
    editCustomers: true,
    deleteCustomers: true,
    
    viewCustomerOrders: true,
    assignCustomerOrders: true,
    editCustomerOrders: true,
    deleteCustomerOrders: true,
    
    viewOrders: true,
    createOrders: true,
    editOrders: true,
    deleteOrders: true,
    
    viewSubOrders: true,
    createSubOrders: true,
    editSubOrders: true,
    deleteSubOrders: true,
    
    viewForms: true,
    createForms: true,
    editForms: true,
    deleteForms: true,
    
    viewReports: true,
    createReports: true,
    editReports: true,
    deleteReports: true,
    viewAllReports: true,
    
    viewSections: true,
    createSections: true,
    editSections: true,
    deleteSections: true,
    
    viewServices: true,
    createServices: true,
    editServices: true,
    deleteServices: true,
    
    viewDashboard: true,
    viewAnalytics: true,
    
    viewSystemSettings: true,
    editSystemSettings: true,

    viewSupportTickets: true,
  },
  
  manager: {
    // Manager can view users but not create/edit/delete them
    viewUsers: true,
    createUsers: false,
    editUsers: false,
    deleteUsers: false,
    
    // Manager can view customers but not manage them
    viewCustomers: true,
    createCustomers: false,
    editCustomers: false,
    deleteCustomers: false,
    
    // Manager can view and assign customer orders but not delete them
    viewCustomerOrders: true,
    assignCustomerOrders: true,
    editCustomerOrders: true,
    deleteCustomerOrders: false,
    
    // Full access to orders and sub-orders
    viewOrders: true,
    createOrders: true,
    editOrders: true,
    deleteOrders: true,
    
    viewSubOrders: true,
    createSubOrders: true,
    editSubOrders: true,
    deleteSubOrders: true,
    
    // Full access to forms
    viewForms: true,
    createForms: true,
    editForms: true,
    deleteForms: true,
    
    // Can view and manage all reports
    viewReports: true,
    createReports: true,
    editReports: true,
    deleteReports: true,
    viewAllReports: true,
    
    // Full access to sections
    viewSections: true,
    createSections: true,
    editSections: true,
    deleteSections: true,
    
    // Full access to services
    viewServices: true,
    createServices: true,
    editServices: true,
    deleteServices: true,
    
    // Can view dashboard and analytics
    viewDashboard: true,
    viewAnalytics: true,
    
    // Can view but not edit system settings
    viewSystemSettings: true,
    editSystemSettings: false,

    viewSupportTickets: true,
  },
  
  technician: {
    // Technicians cannot manage users
    viewUsers: false,
    createUsers: false,
    editUsers: false,
    deleteUsers: false,
    
    // Technicians cannot view customers
    viewCustomers: false,
    createCustomers: false,
    editCustomers: false,
    deleteCustomers: false,
    
    // Technicians cannot view customer orders from admin panel
    viewCustomerOrders: false,
    assignCustomerOrders: false,
    editCustomerOrders: false,
    deleteCustomerOrders: false,
    
    // Read-only access to orders
    viewOrders: true,
    createOrders: false,
    editOrders: false,
    deleteOrders: false,
    
    // Read-only access to sub-orders
    viewSubOrders: true,
    createSubOrders: false,
    editSubOrders: false,
    deleteSubOrders: false,
    
    // Read-only access to forms
    viewForms: true,
    createForms: false,
    editForms: false,
    deleteForms: false,
    
    // Can create and view their own reports only
    viewReports: true,
    createReports: true,
    editReports: true, // Can edit their own reports
    deleteReports: false,
    viewAllReports: false, // Can only view their own reports
    
    // Read-only access to sections
    viewSections: true,
    createSections: false,
    editSections: false,
    deleteSections: false,
    
    // Read-only access to services
    viewServices: true,
    createServices: false,
    editServices: false,
    deleteServices: false,
    
    // Limited dashboard access
    viewDashboard: true,
    viewAnalytics: false,
    
    // No access to system settings
    viewSystemSettings: false,
    editSystemSettings: false,

    viewSupportTickets: false,
  },
};

/**
 * Get permissions for a specific role
 */
export function getPermissions(role: UserRole): Permission {
  return rolePermissions[role];
}

/**
 * Check if a role has a specific permission
 */
export function hasPermission(role: UserRole, permission: keyof Permission): boolean {
  return rolePermissions[role][permission];
}

/**
 * Check if a role has any of the specified permissions
 */
export function hasAnyPermission(role: UserRole, permissions: (keyof Permission)[]): boolean {
  return permissions.some(permission => hasPermission(role, permission));
}

/**
 * Check if a role has all of the specified permissions
 */
export function hasAllPermissions(role: UserRole, permissions: (keyof Permission)[]): boolean {
  return permissions.every(permission => hasPermission(role, permission));
}

/**
 * Feature access configuration - defines which features are visible in the UI
 */
export interface FeatureAccess {
  users: boolean;
  customers: boolean;
  customerOrders: boolean;
  orders: boolean;
  subOrders: boolean;
  forms: boolean;
  reports: boolean;
  sections: boolean;
  services: boolean;
  dashboard: boolean;
  analytics: boolean;
  settings: boolean;
  supportTickets: boolean;
}

/**
 * Get feature access for a specific role
 */
export function getFeatureAccess(role: UserRole): FeatureAccess {
  const permissions = getPermissions(role);
  
  return {
    users: permissions.viewUsers,
    customers: permissions.viewCustomers,
    customerOrders: permissions.viewCustomerOrders,
    orders: permissions.viewOrders,
    subOrders: permissions.viewSubOrders,
    forms: permissions.viewForms,
    reports: permissions.viewReports,
    sections: permissions.viewSections,
    services: permissions.viewServices,
    dashboard: permissions.viewDashboard,
    analytics: permissions.viewAnalytics,
    settings: permissions.viewSystemSettings,
    supportTickets: permissions.viewSupportTickets,
  };
}
