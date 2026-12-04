import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import http from 'node:http';
import { Fhir } from 'fhir-tool';
import { createApp } from '../server/app.js';
import { buildDocument } from '../server/document.js';
import { HelseIdClient, IntegrationError } from '../server/helseid.js';
import { exampleTask, validateTask } from '../shared/task.js';

const subject = '12345678901', actor = '12345678902';
function formTask() {
  const task = exampleTask();
  task.owner.identifier.value = subject;
  task.instantiatesUri = 'https://test.example.org/start?id=opaque';
  return task;
}
test('the external form Task does not contain catalogue or embedded-form pointers', () => {
  const task = formTask();
  assert.deepEqual(task.focus, { type: 'Questionnaire' });
  assert.deepEqual(validateTask(task), []);
  task.focus.identifier = { system: 'https://example.org', value: 'x' };
  task.meta.tag = [{ system: 'http://helsenorge.no/fhir/questionnaire-embedding-instructions', code: '1' }];
  assert.deepEqual(validateTask(task).map(x => x.path), ['focus', 'meta.tag']);
});
test('launch URLs cannot carry common secrets, personal identifiers, or fragments', () => {
  for (const url of [
    'http://test.example.org/start', 'https://user:password@test.example.org/start',
    'https://test.example.org/start#secret', 'https://test.example.org/start?access_token=opaque',
    'https://test.example.org/start?a=%31%32%33%34%35%36%37%38%39%30%31',
    'https://test.example.org/12345678901',
  ]) assert.ok(validateTask({ ...formTask(), instantiatesUri: url }).some(x => x.severity === 'error' && x.path === 'instantiatesUri'));
  assert.ok(!validateTask({ ...formTask(), instantiatesUri: 'https://test.example.org/12345678-1234-1234-1234-123456789012' }).some(x => x.path === 'instantiatesUri'));
});
test('final PDF copy has correct Task business link, patient and separate representative', () => {
  const task = formTask();
  task.id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'; // deliberately different
  const { document, pdf } = buildDocument(task, { answer: 'yes', performer: actor }, '2026-12-04T19:00:00Z');
  assert.equal(document.docStatus, 'final');
  assert.equal(document.subject.identifier.value, subject);
  assert.equal(document.author[0].identifier.value, actor);
  assert.deepEqual(document.context.related, [{ type: 'Task', identifier: task.identifier[0] }]);
  assert.equal(document.content[0].attachment.data, pdf);
  assert.equal(document.content[0].attachment.size, Buffer.from(pdf,'base64').length);
  const raw = Buffer.from(pdf, 'base64').toString('utf8');
  assert.match(raw, /^%PDF-1\.4/);
  assert.match(raw, /Testsvar: Ja/);
  assert.equal(raw.includes(subject) || raw.includes(actor), false);
  const xref = Number(/startxref\n(\d+)/.exec(raw)[1]);
  assert.equal(raw.slice(xref, xref + 4), 'xref');
  const validation = new Fhir().validate(document, { errorOnUnexpected: true, skipCodeValidation: true });
  assert.equal(validation.valid, true, JSON.stringify(validation.messages));
});
test('Skjema DPoP proof uses only the fixed Skjema target and response does not echo the PDF', async () => {
  let called;
  const client = new HelseIdClient({}, async (url, options) => {
    called = { url, options };
    return Response.json({ resourceType: 'DocumentReference', content: [{ attachment: { data: 'do-not-echo' } }] }, { status: 201 });
  });
  client.getToken = async () => ({ value: 'synthetic-token' });
  client.proof = async (url, method, _nonce, token) => {
    assert.equal(method, 'POST'); assert.equal(token, 'synthetic-token'); assert.match(url, /\/skjema\/v1\/DocumentReference$/); return 'synthetic-proof';
  };
  const doc = buildDocument(formTask(), { answer: 'yes', performer: '' }).document;
  const result = await client.sendDocument(doc, 'synthetic-correlation', 'test02');
  assert.equal(called.url, 'https://eksternapi.hn2.test.nhn.no/skjema/v1/DocumentReference');
  assert.equal(called.options.headers.Authorization, 'DPoP synthetic-token');
  assert.equal(called.options.headers.DPoP, 'synthetic-proof');
  assert.equal(called.options.redirect, 'error');
  assert.deepEqual(JSON.parse(called.options.body), doc);
  assert.equal(result.body, null);
  await assert.rejects(client.sendDocument(doc, 'test', 'prod'), /Test01/);
});
async function fixture(t, documentSend = async () => ({ ok: true, status: 201 })) {
  let app;
  const server = http.createServer((req, res) => app(req, res));
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const docs = [];
  app = createApp({ origin, launchOrigins: { test02: 'https://test.example.org' },
    client: { status: () => ({ configured: true }), sendTask: async () => ({ ok: true, status: 201 }) },
    documentClient: { status: () => ({ configured: true }), sendDocument: async (...args) => { docs.push(args); return documentSend(...args); } },
  });
  const cfg = await fetch(origin + '/api/config');
  const cookie = cfg.headers.get('set-cookie').split(';')[0];
  const { csrf } = await cfg.json();
  const post = (path, body) => fetch(origin + path, { method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': csrf, cookie, origin },
    body: JSON.stringify(body), signal: AbortSignal.timeout(3000),
  });
  return { post, docs };
}
test('local preparation works without live Task and sending is bound to confirmed environment, UUID and recipient', async t => {
  const { post, docs } = await fixture(t);
  const task = formTask();
  const body = { task, answer: 'yes', performer: '', environment: 'test02', confirmTestData: true };
  const send = data => post('/api/documents/send', { ...body, ...data });
  assert.equal((await post('/api/documents/preview', { ...body, task: exampleTask() })).status, 200);
  assert.equal((await send()).status, 409);
  const wrongOrigin = { ...task, instantiatesUri: 'https://another.example.org/start' };
  assert.equal((await post('/api/tasks/send', { ...body, task: wrongOrigin })).status, 400);
  assert.equal((await post('/api/tasks/send', body)).status, 200);
  assert.equal((await send({ environment: 'test01' })).status, 409);
  assert.equal((await send({ task: { ...task, owner: { ...task.owner, identifier: { ...task.owner.identifier, value: actor } } } })).status, 409);
  assert.equal((await send({ confirmTestData: false })).status, 400);
  assert.equal((await send()).status, 200);
  assert.equal(docs.length, 1);
  assert.equal(docs[0][0].context.related[0].identifier.value, task.identifier[0].value);
  assert.equal((await send()).status, 409);
});
test('uncertain PDF delivery must not be repeated', async t => {
  const { post, docs } = await fixture(t, async () => { throw new IntegrationError('Ukjent levering', 502, 'delivery_unknown'); });
  const body = { task: formTask(), answer: 'yes', performer: '', environment: 'test02', confirmTestData: true };
  assert.equal((await post('/api/tasks/send', body)).status, 200);
  assert.equal((await post('/api/documents/send', body)).status, 502);
  assert.equal((await post('/api/documents/send', body)).status, 409);
  assert.equal(docs.length, 1);
});
