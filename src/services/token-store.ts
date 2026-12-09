let accessToken: string | null = null;
let tokenExpiredAt: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function getTokenExpiredAt(): string | null {
  return tokenExpiredAt;
}

export function setAccessToken(token: string, expiredAt: string | null = null): void {
  accessToken = token;
  tokenExpiredAt = expiredAt;
}

export function clearAccessToken(): void {
  accessToken = null;
  tokenExpiredAt = null;
}
