import type { Role, PublicUser } from './auth';

export type UserSortField = 'id' | 'username' | 'name' | 'role' | 'created_at' | 'updated_at';
export type SortDirection = 'asc' | 'desc';
export type UserStatusFilter = 'active' | 'deleted' | 'all';

export interface UserFilterSortQuery {
  q?: string;
  role?: Role | '';
  status?: UserStatusFilter;
  createdFrom?: string;
  createdTo?: string;
  sortBy?: UserSortField;
  sortDir?: SortDirection;
}

export interface UserListQuery extends UserFilterSortQuery {
  page?: number;
  limit?: number;
}

export type UserExportQuery = UserFilterSortQuery;

export interface PaginationMeta {
  totalData: number;
  totalPage: number;
  currentPage: number;
  perPage: number;
}

export interface UserListResponse {
  data: PublicUser[];
  meta: PaginationMeta;
}

export interface UserSummaryItem {
  role: Role;
  total: number;
}

export interface UserSummaryResponse {
  data: UserSummaryItem[];
}

export interface UserDetailResponse {
  data: PublicUser;
}

export interface CreateUserPayload {
  name: string;
  username: string;
  password: string;
  confirm_password: string;
  role: Role;
}

export interface ReplaceUserPayload {
  name: string;
  username: string;
  role: Role;
}

export interface PatchUserPayload {
  name?: string;
  username?: string;
  role?: Role;
}

export interface ChangePasswordPayload {
  password: string;
  confirm_password: string;
}

export interface DeleteUserPayload {
  confirm_password: string;
}
