export type AuthErrorCode =
  | 'AUTH_REQUIRED'
  | 'TOKEN_MALFORMED'
  | 'TOKEN_INVALID'
  | 'TOKEN_EXPIRED'
  | 'USER_NOT_FOUND'
  | 'USER_DISABLED'
  | 'COMPANY_SCOPE_INVALID'
  | 'RIGHT_FORBIDDEN';

const statusByCode: Record<AuthErrorCode, number> = {
  AUTH_REQUIRED: 401,
  TOKEN_MALFORMED: 401,
  TOKEN_INVALID: 401,
  TOKEN_EXPIRED: 401,
  USER_NOT_FOUND: 401,
  USER_DISABLED: 403,
  COMPANY_SCOPE_INVALID: 403,
  RIGHT_FORBIDDEN: 403
};

const messageByCode: Record<AuthErrorCode, string> = {
  AUTH_REQUIRED: 'Authorization is required',
  TOKEN_MALFORMED: 'Authorization must use one Bearer token',
  TOKEN_INVALID: 'The access token is invalid',
  TOKEN_EXPIRED: 'The access token has expired',
  USER_NOT_FOUND: 'The authenticated user is not registered',
  USER_DISABLED: 'The authenticated user is disabled',
  COMPANY_SCOPE_INVALID: 'No valid company context is available',
  RIGHT_FORBIDDEN: 'The requested action is not allowed'
};

export class AuthError extends Error {
  readonly status: number;
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode) {
    super(messageByCode[code]);
    this.name = 'AuthError';
    this.status = statusByCode[code];
    this.code = code;
  }
}

export function isAuthError(error: unknown): error is AuthError {
  return error instanceof AuthError;
}
