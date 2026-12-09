import type { AuthDataResponse, AuthSession, LoginPayload } from '../types/auth';
import {
  notifySessionChange,
  refreshAccessTokenMutex,
  requestJson,
  requestVoid
} from './http-client';
import { clearAccessToken, setAccessToken } from './token-store';

export async function login(payload: LoginPayload): Promise<AuthSession> {
  const response = await requestJson<AuthDataResponse>('/auth/login', {
    method: 'POST',
    body: payload,
    skipAuthRefresh: true
  });
  setAccessToken(response.data.token, response.data.expiredAt);
  notifySessionChange(response.data);
  return response.data;
}

export function refreshSession(): Promise<AuthSession> {
  return refreshAccessTokenMutex();
}

export async function logout(): Promise<void> {
  try {
    await requestVoid('/auth/logout', {
      method: 'POST',
      skipAuthRefresh: true
    });
  } catch {
    clearAccessToken();
    return;
  }
  clearAccessToken();
}

export const authService = {
  login,
  refreshSession,
  logout
};
