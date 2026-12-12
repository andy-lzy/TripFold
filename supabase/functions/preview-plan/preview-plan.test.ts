import assert from 'node:assert/strict';
import { extractWithClaude, transcribeWithClaude } from './claude.ts';
import { createPreviewHandler } from './handler.ts';

const tripId = '00000000-0000-4000-8000-000000000001';
const days = [{ day_number: 1, date: '2026-11-01' }];
const lines = ['First day: visit the museum', 'Remember to pack a coat'];
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pWuAAAAAElFTkSuQmCC';

function request(authorization?: string, payload: { tripId: string; lines?: string[]; image?: string } = { tripId, lines }) {
  return new Request('http://localhost/functions/v1/preview-plan', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(authorization ? { authorization } : {}) },
    body: JSON.stringify(payload),
  });
}

Deno.test('the handler verifies edit access before invoking the model and filters unsupported assignments', async () => {
  let modelCalls = 0;
  const handler = createPreviewHandler({
    supabaseUrl: 'http://supabase.test', anonKey: 'public-test-key',
    send: async (url, options) => {
      assert.equal(new Headers(options?.headers).get('apikey'), 'public-test-key');
      const token = new Headers(options?.headers).get('authorization');
      if (String(url).endsWith('/rpc/has_trip_role')) {
        assert.deepEqual(JSON.parse(String(options?.body)), { p_trip_id: tripId, p_roles: ['owner', 'editor'] });
        return Response.json(token === 'Bearer editor');
      }
      assert.match(String(url), /trip_days\?trip_id=eq\./);
      assert.equal(token, 'Bearer editor');
      return Response.json(days);
    },
    extract: async (providedDays, text) => {
      modelCalls++;
      assert.deepEqual(providedDays, days);
      assert.deepEqual(text, lines);
      return [
        { line: 1, date: '2026-11-01', title: 'ignored', ticket: { title: 'Museum', confirmation: 'TEST42', amount: 25, currency: null, extra: 'ignored' } },
        { line: 2, date: '2026-12-12' },
        { line: 12, date: '2026-11-01' },
      ];
    },
    transcribe: () => Promise.reject(new Error('Unexpected screenshot request')),
  });
  assert.equal((await handler(request())).status, 401);
  assert.equal((await handler(request('Bearer viewer'))).status, 403);
  assert.equal(modelCalls, 0);
  const allowed = await handler(request('Bearer editor'));
  assert.equal(allowed.status, 200);
  assert.deepEqual(await allowed.json(), { assignments: [
    { line: 1, date: '2026-11-01', ticket: { title: 'Museum', confirmation: 'TEST42', amount: null, currency: null } },
  ] });
  assert.equal(modelCalls, 1);
});

Deno.test('screenshot requests require edit access, check the actual format, and return only transcription', async () => {
  let reads = 0;
  const handler = createPreviewHandler({
    supabaseUrl: 'http://supabase.test', anonKey: 'public-test-key',
    send: async (url, options) => {
      assert.ok(String(url).endsWith('/rpc/has_trip_role'));
      return Response.json(new Headers(options?.headers).get('authorization') === 'Bearer editor');
    },
    extract: () => Promise.reject(new Error('Unexpected text assignment')),
    transcribe: async (image) => {
      reads++;
      assert.deepEqual(image, { data: png, mediaType: 'image/png' });
      return '2026-11-01\nMuseum';
    },
  });
  assert.equal((await handler(request('Bearer viewer', { tripId, image: png }))).status, 403);
  assert.equal((await handler(request('Bearer editor', { tripId, image: btoa('not an image') }))).status, 415);
  assert.equal((await handler(request('Bearer editor', { tripId, image: 'A'.repeat(5_592_412) }))).status, 413);
  assert.equal(reads, 0);
  const response = await handler(request('Bearer editor', { tripId, image: png }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { text: '2026-11-01\nMuseum' });
  assert.equal(reads, 1);
});

Deno.test('Claude gets a structured extraction request containing calendar dates and numbered source lines', async () => {
  const assignments = [{ line: 1, date: '2026-11-01', ticket: { title: 'Museum', confirmation: 'TEST42', amount: '25.50', currency: 'USD' } }];
  const actual = await extractWithClaude('test-key', 'test-model', days, lines, async (url, options) => {
    assert.equal(url, 'https://api.anthropic.com/v1/messages');
    assert.equal(new Headers(options?.headers).get('x-api-key'), 'test-key');
    const body = JSON.parse(String(options?.body));
    assert.equal(body.model, 'test-model');
    assert.equal(body.output_config.format.type, 'json_schema');
    assert.deepEqual(body.output_config.format.schema.properties.assignments.items.properties.ticket.required,
      ['title', 'confirmation', 'amount', 'currency']);
    assert.deepEqual(JSON.parse(body.messages[0].content), { days, lines: lines.map((text, index) => ({ text, line: index + 1 })) });
    return Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ assignments }) }] });
  });
  assert.deepEqual(actual, assignments);
});

Deno.test('Claude receives the selected screenshot as inline image data for text transcription', async () => {
  const text = await transcribeWithClaude('test-key', 'test-model', { data: png, mediaType: 'image/png' }, async (url, options) => {
    assert.equal(url, 'https://api.anthropic.com/v1/messages');
    const body = JSON.parse(String(options?.body));
    assert.deepEqual(body.messages, [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: png } }] }]);
    assert.deepEqual(body.output_config.format.schema.required, ['text']);
    return Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ text: '2026-11-01\nWalk to the pier' }) }] });
  });
  assert.equal(text, '2026-11-01\nWalk to the pier');
});
