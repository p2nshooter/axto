import test from 'node:test';
import assert from 'node:assert/strict';

const gql = (n) => async () => ({ ok: true, status: 200, json: async () => ({ data: { viewer: { accounts: [{ aiInferenceAdaptiveGroups: [{ sum: { totalNeurons: n } }] }] } } }) });

test('pengaman biaya AI: tolak bila pemakaian NYATA + perkiraan > batas; gagal baca = tolak; tanpa kredensial = tolak', async () => {
  process.env.AI_ACCOUNT_ID = 'acc'; process.env.AI_API_KEY = 'k'; process.env.AI_EMAIL = 'e';
  const J = await import(`../jatah-ai.mjs?${Date.now()}`);
  assert.equal(J.BATAS, 9000);
  // akun lama hari ini: 1,08 jt neuron → semua model ditolak
  await assert.rejects(J.izinAI('@cf/black-forest-labs/flux-2-klein-9b', { f: gql(1_084_090) }), /4006 daily free allocation/);
  const K = await import(`../jatah-ai.mjs?b${Date.now()}`);
  // 500 terpakai: klein-9b (±1.300) boleh 6× (500+6×1.300=8.300), ke-7 ditolak; FLUX.2 dev (±7.500) setelahnya ditolak
  for (let i = 0; i < 6; i += 1) await K.izinAI('@cf/black-forest-labs/flux-2-klein-9b', { f: gql(500) });
  await assert.rejects(K.izinAI('@cf/black-forest-labs/flux-2-klein-9b', { f: gql(500) }), /pengaman biaya/);
  await assert.rejects(K.izinAI('@cf/black-forest-labs/flux-2-dev', { f: gql(500) }), /4006/);
  const L = await import(`../jatah-ai.mjs?c${Date.now()}`);
  await assert.rejects(L.izinAI('@cf/black-forest-labs/flux-1-schnell', { f: async () => ({ ok: false, status: 403, json: async () => ({ errors: [{ message: 'not authorized' }] }) }) }), /tidak terbaca/);
  delete process.env.AI_ACCOUNT_ID; delete process.env.AI_API_KEY; delete process.env.CLOUDFLARE_ACCOUNT_ID; delete process.env.CLOUDFLARE_API_KEY;
  const M = await import(`../jatah-ai.mjs?d${Date.now()}`);
  await assert.rejects(M.izinAI('@cf/black-forest-labs/flux-1-schnell', { f: gql(0) }), /kredensial AI tidak ada/);
});
