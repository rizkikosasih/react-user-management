export interface ApiErrorPayload {
  message?: string;
  validations?: Record<string, string>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly validations?: Record<string, string>;
  readonly requestId?: string;

  constructor(
    status: number,
    message: string,
    options?: {
      validations?: Record<string, string>;
      requestId?: string;
    }
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.validations = options?.validations;
    this.requestId = options?.requestId;
  }
}

export interface ApiSingleResponse<T> {
  data: T;
}
