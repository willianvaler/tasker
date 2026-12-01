// Teste do portão e dos limitadores (S2, D393), pelo `node --test` (o Jest não lê .mjs com
// import.meta); o `npm test` roda este arquivo por src/lib/__tests__/servidor.test.ts.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { BOOKING_WRITES, WEATHER } from './rate-limit.mjs';
import { checkSupabase, FUNCTIONS } from './supabase-gate.mjs';
import { canonicalPath } from './url-path.mjs';

describe('canonicalPath', () => {
  for (const [raw, out] of [
    ['/rest/v1/rpc/%62ook_slot?x=1', '/rest/v1/rpc/book_slot'],
    ['/auth/v1/%61dmin', '/auth/v1/admin'],
    ['/functions/v1/weather', '/functions/v1/weather'],
    ['/storage/v1/object/public/a%20b.png', '/storage/v1/object/public/a b.png'],
  ])
    it(`${raw} → ${out}`, () => assert.equal(canonicalPath(raw), out));
  for (const raw of ['/x/%2561', '/a/%zz', '/storage/v1/object/a//b', '/a/%5Cb', '/a/%00'])
    it(`recusa ${raw}`, () => assert.equal(canonicalPath(raw), null));
});

describe('portão do /supabase', () => {
  it('a função weather está na lista e pede login', async () => {
    assert.ok(FUNCTIONS.includes('/functions/v1/weather'));
    assert.deepEqual(await checkSupabase('/functions/v1/weather', {}), [401, 'função pede login']);
    assert.deepEqual(await checkSupabase('/functions/v1/%77eather', {}), [401, 'função pede login']);
  });
  it('codificado não escapa do bloqueio', async () => {
    assert.equal((await checkSupabase('/rest/v1/rpc/%61utomation_hook_fire', {}))?.[0], 404);
    assert.equal((await checkSupabase('/auth/v1/%61dmin/users', {}))?.[0], 404);
    assert.equal((await checkSupabase('/functions/v1/outra', {}))?.[0], 404);
    assert.equal((await checkSupabase('/rest/v1/x%2561', {}))?.[0], 400);
    assert.equal(await checkSupabase('/rest/v1/tasks?select=*', {}), null);
  });
  it('limitadores casam com o caminho decodificado', () => {
    assert.ok(BOOKING_WRITES.test(canonicalPath('/supabase/rest/v1/rpc/%62ook_slot')));
    assert.ok(WEATHER.test(canonicalPath('/supabase/functions/v1/weather')));
  });
});
