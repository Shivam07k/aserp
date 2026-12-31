import { Router } from 'express';
import { getPrincipal } from '../../auth/auth-middleware.js';
import type { RightsVersionProvider } from '../../auth/types.js';

export function sessionRouter(rightsVersionProvider: RightsVersionProvider) {
  const router = Router();
  router.get('/', (request, response) => {
    const principal = getPrincipal(request);
    response.json({
      user: {
        id: principal.user.id,
        username: principal.user.username,
        displayName: principal.user.displayName
      },
      company: principal.company,
      rightsVersion: rightsVersionProvider.current()
    });
  });
  return router;
}
