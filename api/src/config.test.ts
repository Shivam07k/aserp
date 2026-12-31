import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.js';

describe('loadConfig', () => {
  it('uses Render PORT in production and requires SUPABASE_URL', () => {
    expect(loadConfig({ NODE_ENV: 'production', DATABASE_URL: 'postgres://db', SUPABASE_URL: 'https://example.supabase.co', PORT: '10000' }).port).toBe(10000);
    expect(() => loadConfig({ NODE_ENV: 'production', DATABASE_URL: 'postgres://db' })).toThrow('SUPABASE_URL is required in production');
  });

  it('falls back to API_PORT locally', () => {
    expect(loadConfig({ API_PORT: '3001' }).port).toBe(3001);
  });
});
