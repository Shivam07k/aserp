import express from 'express';
import type { Router } from 'express';
import { isAuthError } from './auth/auth-errors.js';
import { requireSession, requestIdMiddleware } from './auth/auth-middleware.js';
import { sessionRouter } from './modules/session/routes.js';
import type { AuthDependencies } from './auth/types.js';

export type AppModules = {
  settings?: Router;
  items?: Router;
  parties?: Router;
  units?: Router;
  categories?: Router;
  godowns?: Router;
  transporters?: Router;
  hsn?: Router;
  documents?: Router;
  stock?: Router;
  accounts?: Router;
  reports?: Router;
  users?: Router;
  dashboard?: Router;
  ledgers?: Router;
  gst?: Router;
  print?: Router;
  customFields?: Router;
  permissions?: Router;
};

const defaultDependencies: AuthDependencies = {
  tokenVerifier: { verify: async () => { throw new Error('auth dependencies are not configured'); } },
  userResolver: { resolveFresh: async () => null },
  companyResolver: { resolveSingle: async () => null },
  rightsVersionProvider: { current: () => '0' }
};

export function createApp(dependencies: AuthDependencies = defaultDependencies, modules: AppModules = {}) {
  const app = express();
  const webOrigin = process.env.WEB_ORIGIN ?? 'http://localhost:4173';
  app.use((request, response, next) => { response.setHeader('access-control-allow-origin', webOrigin); response.setHeader('access-control-allow-headers', 'content-type, authorization'); response.setHeader('access-control-allow-methods', 'GET,POST,PATCH,OPTIONS'); if (request.method === 'OPTIONS') return response.sendStatus(204); next(); });
  app.use(express.json());
  app.use(requestIdMiddleware);
  app.get('/health', (_request, response) => {
    response.json({ status: 'ok' });
  });
  app.use('/api/v1/session', requireSession(dependencies), sessionRouter(dependencies.rightsVersionProvider));
  if (modules.settings) app.use('/api/v1/settings', requireSession(dependencies), modules.settings);
  if (modules.items) app.use('/api/v1/masters/items', requireSession(dependencies), modules.items);
  if (modules.parties) app.use('/api/v1/masters/parties', requireSession(dependencies), modules.parties);
  if (modules.units) app.use('/api/v1/masters/units', requireSession(dependencies), modules.units);
  if (modules.categories) app.use('/api/v1/masters/categories', requireSession(dependencies), modules.categories);
  if (modules.godowns) app.use('/api/v1/masters/godowns', requireSession(dependencies), modules.godowns);
  if (modules.transporters) app.use('/api/v1/masters/transporters', requireSession(dependencies), modules.transporters);
  if (modules.hsn) app.use('/api/v1/masters/hsn', requireSession(dependencies), modules.hsn);
  if (modules.documents) app.use('/api/v1/documents', requireSession(dependencies), modules.documents);
  if (modules.stock) app.use('/api/v1/stock', requireSession(dependencies), modules.stock);
  if (modules.accounts) app.use('/api/v1/accounts', requireSession(dependencies), modules.accounts);
  if (modules.reports) app.use('/api/v1/reports', requireSession(dependencies), modules.reports);
  if (modules.users) app.use('/api/v1/users', requireSession(dependencies), modules.users);
  if (modules.dashboard) app.use('/api/v1/dashboard', requireSession(dependencies), modules.dashboard);
  if (modules.ledgers) app.use('/api/v1/accounts/ledgers', requireSession(dependencies), modules.ledgers);
  if (modules.gst) app.use('/api/v1/gst', requireSession(dependencies), modules.gst);
  if (modules.print) app.use('/api/v1/print', requireSession(dependencies), modules.print);
  if (modules.customFields) app.use('/api/v1/custom-fields', requireSession(dependencies), modules.customFields);
  if (modules.permissions) app.use('/api/v1/permissions', requireSession(dependencies), modules.permissions);
  app.use((error: unknown, request: express.Request, response: express.Response, next: express.NextFunction) => {
    if (response.headersSent) return next(error);
    if (isAuthError(error)) {
      const requestId = (request as express.Request & { requestId?: string }).requestId ?? 'unknown';
      return response.status(error.status).json({ error: { code: error.code, message: error.message, requestId } });
    }
    return response.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred', requestId: (request as express.Request & { requestId?: string }).requestId ?? 'unknown' } });
  });
  return app;
}
