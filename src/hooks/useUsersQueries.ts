import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  changeUserPassword,
  createUser,
  deleteUser,
  exportUsersCsv,
  getUserById,
  getUsersSummary,
  listUsers,
  patchUser,
  replaceUser,
  restoreUser
} from '../services/user.service';
import type {
  ChangePasswordPayload,
  CreateUserPayload,
  DeleteUserPayload,
  PatchUserPayload,
  ReplaceUserPayload,
  UserExportQuery,
  UserListQuery
} from '../types/user';
import { downloadBlob } from '../utils/download';

export interface PatchUserVariables {
  id: number;
  payload: PatchUserPayload;
}

export interface ReplaceUserVariables {
  id: number;
  payload: ReplaceUserPayload;
}

export interface ChangeUserPasswordVariables {
  id: number;
  payload: ChangePasswordPayload;
}

export interface DeleteUserVariables {
  id: number;
  payload: DeleteUserPayload;
}

export const userQueryKeys = {
  all: ['users'] as const,
  lists: () => [...userQueryKeys.all, 'list'] as const,
  list: (query: UserListQuery = {}) => [...userQueryKeys.lists(), query] as const,
  summaries: () => [...userQueryKeys.all, 'summary'] as const,
  summary: () => [...userQueryKeys.summaries()] as const,
  details: () => [...userQueryKeys.all, 'detail'] as const,
  detail: (id: number) => [...userQueryKeys.details(), id] as const
};

export function useUsersList(query: UserListQuery = {}, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: userQueryKeys.list(query),
    queryFn: ({ signal }) => listUsers(query, signal),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true
  });
}

export function useUsersSummary(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: userQueryKeys.summary(),
    queryFn: ({ signal }) => getUsersSummary(signal),
    enabled: options?.enabled ?? true
  });
}

export function useUserDetail(id: number | null | undefined, options?: { enabled?: boolean }) {
  const isValidId = typeof id === 'number' && id > 0;
  return useQuery({
    queryKey: userQueryKeys.detail(isValidId ? id : 0),
    queryFn: ({ signal }) => {
      if (!isValidId) {
        throw new Error('ID pengguna tidak valid');
      }
      return getUserById(id, signal);
    },
    enabled: isValidId && (options?.enabled ?? true)
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateUserPayload) => createUser(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: userQueryKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: userQueryKeys.summaries() })
      ]);
    }
  });
}

export function usePatchUserProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: PatchUserVariables) => patchUser(id, payload),
    onSuccess: async (result, variables) => {
      queryClient.setQueryData(userQueryKeys.detail(variables.id), result);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: userQueryKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: userQueryKeys.summaries() }),
        queryClient.invalidateQueries({ queryKey: userQueryKeys.detail(variables.id) })
      ]);
    }
  });
}

export function useReplaceUserProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: ReplaceUserVariables) => replaceUser(id, payload),
    onSuccess: async (result, variables) => {
      queryClient.setQueryData(userQueryKeys.detail(variables.id), result);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: userQueryKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: userQueryKeys.summaries() }),
        queryClient.invalidateQueries({ queryKey: userQueryKeys.detail(variables.id) })
      ]);
    }
  });
}

export function useChangeUserPassword() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: ChangeUserPasswordVariables) => changeUserPassword(id, payload),
    onSuccess: async (_result, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: userQueryKeys.detail(variables.id) }),
        queryClient.invalidateQueries({ queryKey: userQueryKeys.lists() })
      ]);
    }
  });
}

export function useDeleteUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: DeleteUserVariables) => deleteUser(id, payload),
    onSuccess: async (_result, variables) => {
      queryClient.removeQueries({ queryKey: userQueryKeys.detail(variables.id) });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: userQueryKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: userQueryKeys.summaries() })
      ]);
    }
  });
}

export function useRestoreUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => restoreUser(id),
    onSuccess: async (result, id) => {
      queryClient.setQueryData(userQueryKeys.detail(id), result);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: userQueryKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: userQueryKeys.summaries() }),
        queryClient.invalidateQueries({ queryKey: userQueryKeys.detail(id) })
      ]);
    }
  });
}

export function useExportUsersCsv() {
  return useMutation({
    mutationFn: async (query?: UserExportQuery) => {
      const result = await exportUsersCsv(query);
      downloadBlob(result.blob, result.filename);
      return result;
    }
  });
}
