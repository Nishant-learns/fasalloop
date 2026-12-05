import test from 'node:test';
import assert from 'node:assert/strict';
import healthHandler from '../api/health.js';
import parseOfferHandler from '../api/parse-offer.js';
import healthCaseHandler from '../api/health-case.js';
import askFieldHandler from '../api/ask-field.js';
import parseJournalHandler from '../api/parse-journal.js';
import explainDecisionHandler from '../api/explain-decision.js';

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

test('GET /api/health returns service readiness status', () => {
  const res = createMockRes();
  healthHandler({ method: 'GET' }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.service, 'FasalLoop API');
});

test('POST endpoints reject non-POST HTTP methods with 405', async () => {
  for (const handler of [parseOfferHandler, healthCaseHandler, askFieldHandler, parseJournalHandler, explainDecisionHandler]) {
    const res = createMockRes();
    await handler({ method: 'GET', body: {} }, res);
    assert.equal(res.statusCode, 405);
    assert.equal(res.body.error, 'Method not allowed');
  }
});

test('POST /api/parse-offer rejects empty requests and disallowed SVG MIME uploads', async () => {
  const emptyRes = createMockRes();
  await parseOfferHandler({ method: 'POST', body: {} }, emptyRes);
  assert.equal(emptyRes.statusCode, 400);

  const svgRes = createMockRes();
  await parseOfferHandler({ method: 'POST', body: { imageBase64: 'data:image/svg+xml;base64,PHN2Zz4=' } }, svgRes);
  assert.equal(svgRes.statusCode, 400);
  assert.match(svgRes.body.error, /Unsupported image type/);
});

test('POST /api/health-case rejects invalid comparison and empty initial payloads', async () => {
  const emptyRes = createMockRes();
  await healthCaseHandler({ method: 'POST', body: { mode: 'initial', notes: '   ', images: [] } }, emptyRes);
  assert.equal(emptyRes.statusCode, 400);

  const cmpRes = createMockRes();
  await healthCaseHandler({ method: 'POST', body: { mode: 'compare', initialImage: '' } }, cmpRes);
  assert.equal(cmpRes.statusCode, 400);
});

test('POST /api/ask-field, /api/parse-journal, and /api/explain-decision enforce required inputs', async () => {
  const askRes = createMockRes();
  await askFieldHandler({ method: 'POST', body: { question: '   ' } }, askRes);
  assert.equal(askRes.statusCode, 400);

  const journalRes = createMockRes();
  await parseJournalHandler({ method: 'POST', body: { text: '' } }, journalRes);
  assert.equal(journalRes.statusCode, 400);

  const explainRes = createMockRes();
  await explainDecisionHandler({ method: 'POST', body: {} }, explainRes);
  assert.equal(explainRes.statusCode, 400);
});
