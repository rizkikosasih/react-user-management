import type { PublicUser, Role } from '../types/auth';

export type Permission =
  | 'users:list'
  | 'users:summary'
  | 'users:export'
  | 'users:read:any'
  | 'users:read:own'
  | 'users:create'
  | 'users:edit:any'
  | 'users:edit:own'
  | 'users:edit:role'
  | 'users:password:any'
  | 'users:password:own'
  | 'users:delete:any'
  | 'users:restore:any';

export const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  admin: new Set<Permission>([
    'users:list',
    'users:summary',
    'users:export',
    'users:read:any',
    'users:read:own',
    'users:create',
    'users:edit:any',
    'users:edit:own',
    'users:edit:role',
    'users:password:any',
    'users:password:own',
    'users:delete:any',
    'users:restore:any'
  ]),
  user: new Set<Permission>(['users:read:own', 'users:edit:own', 'users:password:own'])
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

export function canReadUser(actor: PublicUser, targetId: number): boolean {
  if (hasPermission(actor.role, 'users:read:any')) {
    return true;
  }
  return hasPermission(actor.role, 'users:read:own') && actor.id === targetId;
}

export function canEditUser(actor: PublicUser, targetId: number): boolean {
  if (hasPermission(actor.role, 'users:edit:any')) {
    return true;
  }
  return hasPermission(actor.role, 'users:edit:own') && actor.id === targetId;
}

export function canEditUserRole(actor: PublicUser): boolean {
  return hasPermission(actor.role, 'users:edit:role');
}

export function canChangeUserPassword(actor: PublicUser, targetId: number): boolean {
  if (hasPermission(actor.role, 'users:password:any')) {
    return true;
  }
  return hasPermission(actor.role, 'users:password:own') && actor.id === targetId;
}

export function canDeleteUser(
  actor: PublicUser,
  targetId: number,
  deletedAt?: string | null
): boolean {
  if (deletedAt !== undefined && deletedAt !== null) {
    return false;
  }
  return hasPermission(actor.role, 'users:delete:any') && actor.id !== targetId;
}

export function canRestoreUser(actor: PublicUser, targetUser: PublicUser): boolean {
  return hasPermission(actor.role, 'users:restore:any') && targetUser.deleted_at !== null;
}
