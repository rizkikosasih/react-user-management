import { describe, expect, it } from 'vitest';
import { getApiBaseUrl, normalizeBaseUrl } from '../../src/config/env';
import {
  ROLE_PERMISSIONS,
  canChangeUserPassword,
  canDeleteUser,
  canEditUser,
  canEditUserRole,
  canReadUser,
  canRestoreUser,
  hasPermission
} from '../../src/config/permissions';
import type { PublicUser } from '../../src/types/auth';

const adminActor: PublicUser = {
  id: 1,
  username: 'admin.utama',
  name: 'Admin Utama',
  role: 'admin',
  created_by: null,
  updated_by: null,
  created_at: '2026-12-10T00:00:00.000Z',
  updated_at: '2026-12-10T00:00:00.000Z',
  deleted_at: null
};

const regularActor: PublicUser = {
  id: 12,
  username: 'budi.santoso',
  name: 'Budi Santoso',
  role: 'user',
  created_by: 1,
  updated_by: null,
  created_at: '2026-12-10T00:00:00.000Z',
  updated_at: '2026-12-10T00:00:00.000Z',
  deleted_at: null
};

describe('env configuration', () => {
  it('normalizes empty and slash-only base URLs to default prefix', () => {
    expect(normalizeBaseUrl(undefined)).toBe('/api/v1');
    expect(normalizeBaseUrl('')).toBe('/api/v1');
    expect(normalizeBaseUrl('   ')).toBe('/api/v1');
    expect(normalizeBaseUrl('///')).toBe('/api/v1');
  });

  it('strips trailing slashes from custom base URLs', () => {
    expect(normalizeBaseUrl('http://127.0.0.1:4000/api/v1///')).toBe(
      'http://127.0.0.1:4000/api/v1'
    );
    expect(normalizeBaseUrl('/api/v1/')).toBe('/api/v1');
  });

  it('exposes non-empty API base URL', () => {
    expect(getApiBaseUrl().length).toBeGreaterThan(0);
  });
});

describe('FGAC permissions matrix', () => {
  it('grants complete user management permissions to admin', () => {
    expect(ROLE_PERMISSIONS.admin.size).toBe(13);
    expect(hasPermission('admin', 'users:list')).toBe(true);
    expect(hasPermission('admin', 'users:summary')).toBe(true);
    expect(hasPermission('admin', 'users:export')).toBe(true);
    expect(hasPermission('admin', 'users:create')).toBe(true);
    expect(hasPermission('admin', 'users:edit:role')).toBe(true);
    expect(hasPermission('admin', 'users:delete:any')).toBe(true);
    expect(hasPermission('admin', 'users:restore:any')).toBe(true);
  });

  it('restricts regular user role to self permissions only', () => {
    expect(ROLE_PERMISSIONS.user.size).toBe(3);
    expect(hasPermission('user', 'users:read:own')).toBe(true);
    expect(hasPermission('user', 'users:edit:own')).toBe(true);
    expect(hasPermission('user', 'users:password:own')).toBe(true);
    expect(hasPermission('user', 'users:list')).toBe(false);
    expect(hasPermission('user', 'users:edit:role')).toBe(false);
    expect(hasPermission('user', 'users:delete:any')).toBe(false);
    expect(hasPermission('user', 'users:restore:any')).toBe(false);
  });

  it('evaluates read, edit, role, and password guards accurately', () => {
    expect(canReadUser(adminActor, 99)).toBe(true);
    expect(canReadUser(regularActor, 12)).toBe(true);
    expect(canReadUser(regularActor, 99)).toBe(false);

    expect(canEditUser(adminActor, 99)).toBe(true);
    expect(canEditUser(regularActor, 12)).toBe(true);
    expect(canEditUser(regularActor, 99)).toBe(false);

    expect(canEditUserRole(adminActor)).toBe(true);
    expect(canEditUserRole(regularActor)).toBe(false);

    expect(canChangeUserPassword(adminActor, 99)).toBe(true);
    expect(canChangeUserPassword(regularActor, 12)).toBe(true);
    expect(canChangeUserPassword(regularActor, 99)).toBe(false);
  });

  it('prevents admin from deleting own account or soft-deleted targets while allowing active deletion of others', () => {
    expect(canDeleteUser(adminActor, 1)).toBe(false);
    expect(canDeleteUser(adminActor, 12)).toBe(true);
    expect(canDeleteUser(adminActor, 12, null)).toBe(true);
    expect(canDeleteUser(adminActor, 12, '2026-12-10T00:00:00.000Z')).toBe(false);
    expect(canDeleteUser(regularActor, 1)).toBe(false);
    expect(canDeleteUser(regularActor, 12)).toBe(false);
  });

  it('allows only admin to restore soft-deleted users and hides restore for active users', () => {
    expect(
      canRestoreUser(adminActor, {
        ...adminActor,
        id: 12,
        role: 'user',
        deleted_at: '2026-12-10T00:00:00.000Z'
      })
    ).toBe(true);
    expect(
      canRestoreUser(adminActor, {
        ...adminActor,
        id: 12,
        role: 'user',
        deleted_at: null
      })
    ).toBe(false);
    expect(
      canRestoreUser(regularActor, {
        ...adminActor,
        id: 12,
        role: 'user',
        deleted_at: '2026-12-10T00:00:00.000Z'
      })
    ).toBe(false);
  });
});
