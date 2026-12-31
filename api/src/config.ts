export interface AppConfig {
  port: number;
  databaseUrl: string;
  nodeEnv: 'development' | 'test' | 'production';
  webOrigin: string;
}

export function loadConfig(env = process.env): AppConfig {
  const nodeEnv = env.NODE_ENV === 'production' ? 'production' : env.NODE_ENV === 'test' ? 'test' : 'development';
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl && nodeEnv === 'production') throw new Error('DATABASE_URL is required in production');
  if (nodeEnv === 'production' && !env.SUPABASE_URL) throw new Error('SUPABASE_URL is required in production');
  return { port: Number(env.PORT ?? env.API_PORT ?? 3000), databaseUrl: databaseUrl ?? '', nodeEnv, webOrigin: env.WEB_ORIGIN ?? 'http://localhost:4173' };
}
