import { AuthError } from './auth-errors.js';
import type { AuthDependencies, RequestPrincipal } from './types.js';

export function readBearerToken(value: string | string[] | undefined): string {
  if (value === undefined) throw new AuthError('AUTH_REQUIRED');
  if (Array.isArray(value) || value.includes(',')) throw new AuthError('TOKEN_MALFORMED');
  const match = /^Bearer ([^\s]+)$/i.exec(value);
  if (!match) throw new AuthError('TOKEN_MALFORMED');
  return match[1]!;
}

export async function resolvePrincipal(
  authorization: string | string[] | undefined,
  requestId: string,
  dependencies: AuthDependencies
): Promise<RequestPrincipal> {
  const tokenValue = readBearerToken(authorization);
  let token;
  try {
    token = await dependencies.tokenVerifier.verify(tokenValue);
  } catch (error) {
    if (error instanceof AuthError && (error.code === 'TOKEN_EXPIRED' || error.code === 'TOKEN_INVALID')) throw error;
    throw new AuthError('TOKEN_INVALID');
  }

  const user = await dependencies.userResolver.resolveFresh(token.subject);
  if (!user) throw new AuthError('USER_NOT_FOUND');
  if (!user.active) throw new AuthError('USER_DISABLED');

  const company = await dependencies.companyResolver.resolveSingle(user);
  if (!company) throw new AuthError('COMPANY_SCOPE_INVALID');

  const principal: RequestPrincipal = { requestId, token, user, company };
  if (dependencies.rightsResolver) principal.rights = await dependencies.rightsResolver.resolve(principal);
  return principal;
}
