import { AuthError } from './auth-errors.js';
import type { RequestPrincipal, RightAction, RightPolicyResolver } from './types.js';

export function requireRight(
  principal: RequestPrincipal,
  resource: string,
  action: RightAction,
  policies: RightPolicyResolver
): void {
  if (!policies.allows(principal, resource, action)) throw new AuthError('RIGHT_FORBIDDEN');
}
