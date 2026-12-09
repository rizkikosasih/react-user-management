export type Role = 'admin' | 'user';

export interface PublicUser {
  id: number;
  username: string;
  name: string;
  role: Role;
  created_by: number | null;
  updated_by: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface AuthSession {
  token: string;
  user: PublicUser;
  expiredAt: string;
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface AuthDataResponse {
  data: AuthSession;
}

export type AuthStatus = 'bootstrapping' | 'authenticated' | 'unauthenticated';
