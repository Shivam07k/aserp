declare module 'pg' {
  export interface QueryResult<Row = Record<string, unknown>> { rows: Row[]; rowCount: number; }
  export interface PoolClient {
    query<Row = Record<string, unknown>>(text: string, values?: unknown[]): Promise<QueryResult<Row>>;
    release(error?: Error): void;
  }
  export interface PoolConfig { connectionString?: string; max?: number; idleTimeoutMillis?: number; }
  export class Pool {
    constructor(config?: PoolConfig);
    connect(): Promise<PoolClient>;
    query<Row = Record<string, unknown>>(text: string, values?: unknown[]): Promise<QueryResult<Row>>;
    end(): Promise<void>;
  }
  const pg: { Pool: typeof Pool };
  export default pg;
}
