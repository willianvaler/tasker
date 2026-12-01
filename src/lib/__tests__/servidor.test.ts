import { describe, expect, it } from '@jest/globals';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

// Os testes dos scripts do servidor (.mjs) rodam no `node --test`; daqui o `npm test` os chama
describe('scripts do servidor', () => {
  it('portão do /supabase e limitadores (scripts/supabase-gate.test.mjs)', () => {
    const root = join(__dirname, '..', '..', '..');
    const run = spawnSync(process.execPath, ['--test', 'scripts/supabase-gate.test.mjs'], {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, NODE_OPTIONS: '' },
    });
    if (run.status !== 0) console.error(run.stdout, run.stderr);
    expect(run.status).toBe(0);
  });
});
