import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { AuthError } from './auth-errors.js';
import { resolvePrincipal } from './verify-token.js';
import type { AuthDependencies, RequestPrincipal } from './types.js';

export function requestIdMiddleware(request: Request, response: Response, next: NextFunction) {
  const requestId = randomUUID();
  response.setHeader('x-request-id', requestId);
  Object.assign(request, { requestId });
  next();
}

export function requireSession(dependencies: AuthDependencies) {
  return async (request: Request, _response: Response, next: NextFunction) => {
    try {
      const requestId = (request as Request & { requestId: string }).requestId;
      const principal = await resolvePrincipal(request.headers.authorization, requestId, dependencies);
      Object.assign(request, { principal });
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function getPrincipal(request: Request): RequestPrincipal {
  const principal = (request as Request & { principal?: RequestPrincipal }).principal;
  if (!principal) throw new AuthError('AUTH_REQUIRED');
  return principal;
}
