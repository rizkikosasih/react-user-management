import type {
  ChangePasswordPayload,
  CreateUserPayload,
  DeleteUserPayload,
  PatchUserPayload,
  ReplaceUserPayload,
  UserDetailResponse,
  UserExportQuery,
  UserListQuery,
  UserListResponse,
  UserSummaryResponse
} from '../types/user';
import { requestBlob, requestJson, requestVoid, type BlobDownloadResult } from './http-client';

export function listUsers(query?: UserListQuery, signal?: AbortSignal): Promise<UserListResponse> {
  return requestJson<UserListResponse>('/users', {
    method: 'GET',
    query,
    signal
  });
}

export function getUsersSummary(signal?: AbortSignal): Promise<UserSummaryResponse> {
  return requestJson<UserSummaryResponse>('/users/summary', {
    method: 'GET',
    signal
  });
}

export function getUserById(id: number, signal?: AbortSignal): Promise<UserDetailResponse> {
  return requestJson<UserDetailResponse>(`/users/${id}`, {
    method: 'GET',
    signal
  });
}

export function createUser(payload: CreateUserPayload): Promise<UserDetailResponse> {
  return requestJson<UserDetailResponse>('/users', {
    method: 'POST',
    body: payload
  });
}

export function replaceUser(id: number, payload: ReplaceUserPayload): Promise<UserDetailResponse> {
  return requestJson<UserDetailResponse>(`/users/${id}`, {
    method: 'PUT',
    body: payload
  });
}

export function patchUser(id: number, payload: PatchUserPayload): Promise<UserDetailResponse> {
  return requestJson<UserDetailResponse>(`/users/${id}`, {
    method: 'PATCH',
    body: payload
  });
}

export function changeUserPassword(id: number, payload: ChangePasswordPayload): Promise<void> {
  return requestVoid(`/users/${id}/password`, {
    method: 'PUT',
    body: payload
  });
}

export function deleteUser(id: number, payload: DeleteUserPayload): Promise<void> {
  return requestVoid(`/users/${id}`, {
    method: 'DELETE',
    body: payload
  });
}

export function restoreUser(id: number): Promise<UserDetailResponse> {
  return requestJson<UserDetailResponse>(`/users/${id}/restore`, {
    method: 'POST'
  });
}

export function exportUsersCsv(
  query?: UserExportQuery,
  signal?: AbortSignal
): Promise<BlobDownloadResult> {
  return requestBlob('/users/export', {
    method: 'GET',
    query,
    signal
  });
}

export const userService = {
  listUsers,
  getUsersSummary,
  getUserById,
  createUser,
  replaceUser,
  patchUser,
  changeUserPassword,
  deleteUser,
  restoreUser,
  exportUsersCsv
};
