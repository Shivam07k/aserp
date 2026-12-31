export interface AppConfig {
  port: number;
  databaseUrl: string;
  nodeEnv: 'development' | 'test' | 'production';
  webOrigin: string;
  jwtSecret?: string;
}

export function loadConfig(env = process.env): AppConfig {
  const nodeEnv = env.NODE_ENV === 'production' ? 'production' : env.NODE_ENV === 'test' ? 'test' : 'development';
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl && nodeEnv === 'production') throw new Error('DATABASE_URL is required in production');
  if (nodeEnv === 'production' && !env.SUPABASE_JWT_SECRET) throw new Error('SUPABASE_JWT_SECRET is required in production');
  const config: AppConfig = { port: Number(env.API_PORT ?? 3000), databaseUrl: databaseUrl ?? '', nodeEnv, webOrigin: env.WEB_ORIGIN ?? 'http://localhost:4173' };
  if (env.SUPABASE_JWT_SECRET) config.jwtSecret = env.SUPABASE_JWT_SECRET;
  return config;
}
