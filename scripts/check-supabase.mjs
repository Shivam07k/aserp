import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const localSupabase = join(process.cwd(), 'node_modules', '.bin', process.platform === 'win32' ? 'supabase.cmd' : 'supabase');
const supabaseCommand = existsSync(localSupabase) ? localSupabase : (process.platform === 'win32' ? 'supabase.cmd' : 'supabase');
const checks = [
  ['supabase --version', supabaseCommand, ['--version']],
  ['docker info', 'docker', ['info']]
];

for (const [label, command, args] of checks) {
  const result = spawnSync(command, args, { stdio: 'ignore', shell: process.platform === 'win32' });
  if (result.error || result.status !== 0) {
    console.error(`BLOCKED_EXTERNAL_PREREQUISITE: ${label}`);
    process.exit(2);
  }
}
