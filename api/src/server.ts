import { createApp } from './app.js';
import { createDatabasePool } from './db/client.js';
import { createDatabasePolicies, createDocumentRepository, createLocalAuthDependencies, createMasterRepository, createLocalPolicies, createReportRepository, createSettingsRepository, createStockRepository, createUserRepository } from './local/dependencies.js';
import { documentRouter } from './modules/documents/routes.js';
import { accountsRouter } from './modules/accounts/routes.js';
import { masterRouter } from './modules/masters/routes.js';
import { reportRouter } from './modules/reports/routes.js';
import { settingsRouter } from './modules/settings/routes.js';
import { stockRouter } from './modules/stock/routes.js';
import { usersRouter } from './modules/users/routes.js';
import { dashboardRouter } from './modules/dashboard/routes.js';
import { ledgerRouter } from './modules/accounts/ledger-routes.js';
import { gstRouter } from './modules/gst/routes.js';
import { printRouter } from './modules/print/routes.js';
import { createPrintRepository } from './local/print.js';
import { createGstRepository, createLedgerRepository } from './local/ledger-gst.js';
import { createCustomFieldRepository } from './local/custom-fields.js';
import { createAccountingRepository } from './local/accounting.js';
import { customFieldsRouter } from './modules/custom-fields/routes.js';
import { permissionsRouter } from './modules/permissions/routes.js';
import { createPermissionRepository } from './local/permissions.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const port = config.port;
if (!config.databaseUrl) throw new Error('DATABASE_URL is required to start the API');
const pool = createDatabasePool();
const auth = createLocalAuthDependencies(pool);
const policies = config.nodeEnv === 'production' ? createDatabasePolicies() : createLocalPolicies();
const app = createApp(auth, {
  settings: settingsRouter(createSettingsRepository(pool), policies),
  items: masterRouter('items', createMasterRepository(pool, 'item'), policies),
  parties: masterRouter('parties', createMasterRepository(pool, 'party'), policies),
  units: masterRouter('units', createMasterRepository(pool, 'unit'), policies),
  categories: masterRouter('categories', createMasterRepository(pool, 'category'), policies),
  godowns: masterRouter('godowns', createMasterRepository(pool, 'godown'), policies),
  transporters: masterRouter('transporters', createMasterRepository(pool, 'transporter'), policies),
  hsn: masterRouter('hsn', createMasterRepository(pool, 'hsn'), policies),
  documents: documentRouter(createDocumentRepository(pool), policies),
  stock: stockRouter(createStockRepository(pool), policies),
  accounts: accountsRouter(createAccountingRepository(pool), policies),
  reports: reportRouter(createReportRepository(pool), policies),
  users: usersRouter(createUserRepository(pool), policies),
  dashboard: dashboardRouter(createReportRepository(pool), policies),
  ledgers: ledgerRouter(createLedgerRepository(pool), policies),
  gst: gstRouter(createGstRepository(pool), policies),
  print: printRouter(createPrintRepository(pool), policies),
  customFields: customFieldsRouter(createCustomFieldRepository(pool), policies),
  permissions: permissionsRouter(createPermissionRepository(pool), policies),
});

const host = config.nodeEnv === 'production' ? '0.0.0.0' : '127.0.0.1';
const server = app.listen(port, host, () => {
  console.log(`API listening on http://${host}:${port}`);
});

function shutdown(signal: string) {
  console.log(`Received ${signal}; shutting down`);
  server.close(async () => { await pool.end(); process.exit(0); });
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));
