export type UserRole =
  | 'customer'
  | 'super_admin'
  | 'product_manager'
  | 'order_manager'
  | 'inventory_manager';

export type AdminPermission =
  | 'dashboard:read'
  | 'products:read'
  | 'products:write'
  | 'categories:read'
  | 'categories:write'
  | 'inventory:read'
  | 'inventory:write'
  | 'orders:read'
  | 'orders:write'
  | 'payments:read'
  | 'payments:refund'
  | 'shipping:read'
  | 'shipping:write'
  | 'auctions:read'
  | 'auctions:write'
  | 'customers:read'
  | 'customers:write'
  | 'coupons:read'
  | 'coupons:write'
  | 'reviews:read'
  | 'reviews:write'
  | 'homepage:read'
  | 'homepage:write'
  | 'digital_assets:read'
  | 'digital_assets:write'
  | 'reports:read'
  | 'settings:read'
  | 'settings:write'
  | 'roles:manage'
  | 'audit_logs:read';

export const ADMIN_ROLES: UserRole[] = [
  'super_admin',
  'product_manager',
  'order_manager',
  'inventory_manager',
];

const ROLE_PERMISSIONS: Record<UserRole, AdminPermission[]> = {
  customer: [],
  super_admin: [
    'dashboard:read',
    'products:read',
    'products:write',
    'categories:read',
    'categories:write',
    'inventory:read',
    'inventory:write',
    'orders:read',
    'orders:write',
    'payments:read',
    'payments:refund',
    'shipping:read',
    'shipping:write',
    'auctions:read',
    'auctions:write',
    'customers:read',
    'customers:write',
    'coupons:read',
    'coupons:write',
    'reviews:read',
    'reviews:write',
    'homepage:read',
    'homepage:write',
    'digital_assets:read',
    'digital_assets:write',
    'reports:read',
    'settings:read',
    'settings:write',
    'roles:manage',
    'audit_logs:read',
  ],
  product_manager: [
    'dashboard:read',
    'products:read',
    'products:write',
    'categories:read',
    'categories:write',
    'reviews:read',
    'reviews:write',
    'homepage:read',
    'homepage:write',
    'digital_assets:read',
    'digital_assets:write',
    'auctions:read',
    'auctions:write',
    'coupons:read',
    'coupons:write',
  ],
  order_manager: [
    'dashboard:read',
    'orders:read',
    'orders:write',
    'payments:read',
    'payments:refund',
    'shipping:read',
    'shipping:write',
    'customers:read',
    'coupons:read',
    'reports:read',
  ],
  inventory_manager: [
    'dashboard:read',
    'products:read',
    'inventory:read',
    'inventory:write',
    'orders:read',
    'reports:read',
  ],
};

export const isAdminRole = (role: string): boolean => {
  return ADMIN_ROLES.includes(role as UserRole);
};

export const hasPermission = (role: string, permission: AdminPermission): boolean => {
  const perms = ROLE_PERMISSIONS[role as UserRole];
  if (!perms) return false;
  return perms.includes(permission);
};

export const getRolePermissions = (role: string): AdminPermission[] => {
  return ROLE_PERMISSIONS[role as UserRole] || [];
};
