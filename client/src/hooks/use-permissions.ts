import { useQuery } from "@tanstack/react-query";
import { 
  getPermissions, 
  hasPermission, 
  hasAnyPermission, 
  hasAllPermissions,
  getFeatureAccess,
  type UserRole,
  type Permission 
} from "@/lib/permissions";
import type { User } from "@shared/schema";

type UserWithoutPassword = Omit<User, 'password'>;

/**
 * Custom hook to access user permissions
 * 
 * Usage:
 * const { can, canAny, canAll, permissions, features } = usePermissions();
 * 
 * if (can('editUsers')) {
 *   // Show edit button
 * }
 */
export function usePermissions() {
  const { data: user } = useQuery<UserWithoutPassword>({
    queryKey: ["/api/auth/me"],
  });

  const role = (user?.role as UserRole) || 'technician';
  const permissions = getPermissions(role);
  const features = getFeatureAccess(role);

  /**
   * Check if the current user has a specific permission
   */
  const can = (permission: keyof Permission): boolean => {
    return hasPermission(role, permission);
  };

  /**
   * Check if the current user has any of the specified permissions
   */
  const canAny = (permissionList: (keyof Permission)[]): boolean => {
    return hasAnyPermission(role, permissionList);
  };

  /**
   * Check if the current user has all of the specified permissions
   */
  const canAll = (permissionList: (keyof Permission)[]): boolean => {
    return hasAllPermissions(role, permissionList);
  };

  /**
   * Check if user is admin
   */
  const isAdmin = role === 'admin';

  /**
   * Check if user is manager
   */
  const isManager = role === 'manager';

  /**
   * Check if user is technician
   */
  const isTechnician = role === 'technician';

  return {
    user,
    role,
    permissions,
    features,
    can,
    canAny,
    canAll,
    isAdmin,
    isManager,
    isTechnician,
  };
}
