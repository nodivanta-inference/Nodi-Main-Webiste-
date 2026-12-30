/**
 * Reproducible Automated Verification Suites for Nodivanta Q1 Build
 *   Suite A (P11): TwinWaters Synthetic Water-Balance Arithmetic & Edge Cases
 *                  (evaluates actual production computeWaterBalance from ../script.js)
 *   Suite B (P01, P02, P07): Isolated Enquiry POST Handler Mock Integration Tests
 *
 * Run with:
 *   node enquiry-backend/test-suites.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createEnquiryServer, ALLOWED_TOPICS, ALLOWED_SECTORS } from './server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

function loadProductionWaterBalance() {
  const scriptSource = fs.readFileSync(path.join(repoRoot, 'script.js'), 'utf8');
  const stubEl = {
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {},
    setAttribute() {},
    removeAttribute() {},
    querySelector() { return null; },
    querySelectorAll() { return []; }
  };
  const sandbox = {
    window: {
      scrollY: 0,
      location: { search: '', href: '' },
      addEventListener() {},
      requestAnimationFrame(fn) { fn(); },
      matchMedia() { return { matches: false, addEventListener() {} }; }
    },
    document: {
      documentElement: stubEl,
      body: { style: {} },
      getElementById() { return null; },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      addEventListener() {}
    },
    URLSearchParams,
    navigator: {},
    AbortController,
    setTimeout,
    clearTimeout,
    fetch: async () => ({ ok: false })
  };
  vm.createContext(sandbox);
  vm.runInContext(scriptSource, sandbox);
  assert.ok(sandbox.window.NodivantaWaterBalance, 'window.NodivantaWaterBalance must be exported by script.js');
  return sandbox.window.NodivantaWaterBalance.computeWaterBalance;
}

async function runTests() {
  let passed = 0;
  const check = (name, fn) => {
    fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  };
  const checkAsync = async (name, fn) => {
    await fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  };

  console.log('=== Suite A: TwinWaters Synthetic Water-Balance Arithmetic (P11) ===');
  const computeWaterBalance = loadProductionWaterBalance();

  check('Default synthetic baseline (1000 m³ inflow, 820 m³ authorised -> 180 m³, 18%)', () => {
    const r = computeWaterBalance('1000', '820');
    assert.equal(r.valid, true);
    assert.equal(r.residual, 180);
    assert.equal(r.sharePct, 18);
    assert.equal(r.exceedsInflow, false);
  });

  check('Required secondary check (1000 m³ inflow, 900 m³ authorised -> 100 m³, 10%)', () => {
    const r = computeWaterBalance(1000, 900);
    assert.equal(r.valid, true);
    assert.equal(r.residual, 100);
    assert.equal(r.sharePct, 10);
    assert.equal(r.exceedsInflow, false);
  });

  check('Zero inflow suppresses percentage share (0, 0 -> 0 m³, sharePct: null)', () => {
    const r = computeWaterBalance('0', '0');
    assert.equal(r.valid, true);
    assert.equal(r.residual, 0);
    assert.equal(r.sharePct, null);
    assert.equal(r.exceedsInflow, false);
  });

  check('Zero inflow with positive authorised consumption flags reconciliation issue without NaN', () => {
    const r = computeWaterBalance('0', '45');
    assert.equal(r.valid, true);
    assert.equal(r.residual, -45);
    assert.equal(r.sharePct, null);
    assert.equal(r.exceedsInflow, true);
  });

  check('Consumption exceeding inflow is never silently clipped (800, 950 -> -150 m³, exceedsInflow: true)', () => {
    const r = computeWaterBalance('800', '950');
    assert.equal(r.valid, true);
    assert.equal(r.residual, -150);
    assert.equal(r.sharePct, -18.8);
    assert.equal(r.exceedsInflow, true);
  });

  check('Negative inflow or negative consumption is rejected cleanly', () => {
    assert.equal(computeWaterBalance('-10', '820').valid, false);
    assert.equal(computeWaterBalance('1000', '-1').valid, false);
  });

  check('Empty, whitespace, NaN and non-finite inputs are rejected cleanly', () => {
    assert.equal(computeWaterBalance('', '820').valid, false);
    assert.equal(computeWaterBalance('1000', '   ').valid, false);
    assert.equal(computeWaterBalance('NaN', '100').valid, false);
    assert.equal(computeWaterBalance('Infinity', '100').valid, false);
    assert.equal(computeWaterBalance('abc', '100').valid, false);
  });

  console.log('\n=== Suite B: Isolated Enquiry POST Handler Mock Integration (P01, P02, P07) ===');
  let shouldFailTransport = false;
  let nextDeliveryStatus = 'accepted_queued';
  const capturedEnvelopes = [];

  const { server, getOperationalLogs } = createEnquiryServer({
    silent: true,
    rateLimitMax: 12,
    rateLimitWindowMs: 60_000,
    transport: async (envelope) => {
      if (shouldFailTransport) {
        throw new Error('Simulated upstream SMTP/API timeout');
      }
      capturedEnvelopes.push(envelope);
      return { deliveryStatus: nextDeliveryStatus };
    }
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await checkAsync('Health endpoint responds without exposing secrets', async () => {
      const res = await fetch(`${baseUrl}/healthz`);
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.status, 'ok');
    });

    await checkAsync('GET /api/enquiries is rejected with HTTP 405 (prevents query-string GET submissions)', async () => {
      const res = await fetch(`${baseUrl}/api/enquiries?email=leak@example.org`);
      assert.equal(res.status, 405);
    });

    await checkAsync('POST with query parameters is rejected with HTTP 400 (zero PII in URLs)', async () => {
      const res = await fetch(`${baseUrl}/api/enquiries?name=Alice`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      assert.equal(res.status, 400);
    });

    await checkAsync('Valid TwinWaters pilot submission returns HTTP 202 accepted_queued & preserves topic + sector', async () => {
      const res = await fetch(`${baseUrl}/api/enquiries`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Origin': 'http://127.0.0.1:8767'
        },
        body: JSON.stringify({
          name: 'Dr Amina Uwase',
          organisation: 'Synthetic Municipal Utility (Test Only)',
          email: 'amina.test@example.org',
          topic: 'TwinWaters',
          sector: 'Water & Infrastructure',
          message: 'Synthetic verification test for bounded single-zone water balance assessment.',
          website_url: ''
        })
      });
      assert.equal(res.status, 202);
      assert.equal(res.headers.get('access-control-allow-origin'), 'http://127.0.0.1:8767');
      const body = await res.json();
      assert.equal(body.ok, true);
      assert.equal(body.deliveryStatus, 'accepted_queued');
      assert.equal(body.topic, 'TwinWaters');
      assert.equal(body.sector, 'Water & Infrastructure');
      assert.match(body.referenceId, /^NDV-\d{8}-[0-9A-F]{6}$/);
      assert.equal(capturedEnvelopes.length, 1);
      assert.equal(capturedEnvelopes[0].topic, 'TwinWaters');
    });

    await checkAsync('Confirmed upstream transport returns HTTP 200 delivered (distinguished from queued)', async () => {
      nextDeliveryStatus = 'delivered';
      const res = await fetch(`${baseUrl}/api/enquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Prof. Samuel Okello',
          organisation: 'Synthetic Polytechnic Faculty (Test Only)',
          email: 'okello.test@example.ac.ug',
          topic: 'Grading Box',
          sector: 'Education & Assessment',
          message: 'Synthetic verification test for offline examination script workflow.'
        })
      });
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.deliveryStatus, 'delivered');
      assert.equal(body.topic, 'Grading Box');
      assert.equal(body.sector, 'Education & Assessment');
      nextDeliveryStatus = 'accepted_queued';
    });

    await checkAsync('Incomplete submission returns HTTP 400 with fieldErrors map', async () => {
      const res = await fetch(`${baseUrl}/api/enquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: '',
          organisation: '',
          email: 'not-an-email',
          topic: 'TwinWaters',
          sector: 'Water & Infrastructure',
          message: ''
        })
      });
      assert.equal(res.status, 400);
      const body = await res.json();
      assert.ok(body.fieldErrors.name);
      assert.ok(body.fieldErrors.organisation);
      assert.ok(body.fieldErrors.email);
      assert.ok(body.fieldErrors.message);
    });

    await checkAsync('Overlong message (>3000 chars) and unlisted topic are rejected with HTTP 400', async () => {
      const res = await fetch(`${baseUrl}/api/enquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Test Reviewer',
          organisation: 'Synthetic Org',
          email: 'reviewer@example.org',
          topic: 'Invented Topic Not On Allowlist',
          sector: 'Cross-Sector / General',
          message: 'x'.repeat(3005)
        })
      });
      assert.equal(res.status, 400);
      const body = await res.json();
      assert.ok(body.fieldErrors.type);
      assert.ok(body.fieldErrors.message);
    });

    await checkAsync('Honeypot field triggers HTTP 400 ABUSE_DETECTED without invoking mail transport', async () => {
      const beforeCount = capturedEnvelopes.length;
      const res = await fetch(`${baseUrl}/api/enquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Automated Bot',
          organisation: 'Bot Corp',
          email: 'bot@example.org',
          topic: 'Discovery & Assessment',
          sector: 'Cross-Sector / General',
          message: 'Spam payload',
          website_url: 'https://spam.invalid'
        })
      });
      assert.equal(res.status, 400);
      const body = await res.json();
      assert.equal(body.code, 'ABUSE_DETECTED');
      assert.equal(capturedEnvelopes.length, beforeCount);
    });

    await checkAsync('Simulated transport failure returns HTTP 502 retryable=true, and subsequent retry succeeds', async () => {
      shouldFailTransport = true;
      const failRes = await fetch(`${baseUrl}/api/enquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Retry Tester',
          organisation: 'Synthetic Lab',
          email: 'retry@example.org',
          topic: 'Nodivanta Praxis',
          sector: 'Specialist Professional Practice',
          message: 'Testing transport failure and clean retry.'
        })
      });
      assert.equal(failRes.status, 502);
      const failBody = await failRes.json();
      assert.equal(failBody.retryable, true);

      shouldFailTransport = false;
      const retryRes = await fetch(`${baseUrl}/api/enquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Retry Tester',
          organisation: 'Synthetic Lab',
          email: 'retry@example.org',
          topic: 'Nodivanta Praxis',
          sector: 'Specialist Professional Practice',
          message: 'Testing transport failure and clean retry.'
        })
      });
      assert.equal(retryRes.status, 202);
    });

    await checkAsync('Operational logs exclude PII (zero names, emails or message bodies logged)', async () => {
      const serializedLogs = JSON.stringify(getOperationalLogs());
      assert.ok(!serializedLogs.includes('amina.test@example.org'), 'Email must never appear in operational logs');
      assert.ok(!serializedLogs.includes('Dr Amina Uwase'), 'Name must never appear in operational logs');
      assert.ok(!serializedLogs.includes('Synthetic verification test'), 'Message body must never appear in operational logs');
    });

    await checkAsync('Allow-lists cover all 18 expected topics and 10 expected sectors', async () => {
      assert.equal(ALLOWED_TOPICS.size, 18);
      assert.equal(ALLOWED_SECTORS.size, 10);
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  // Separate quick rate-limit burst verification (limit = 2)
  const rlServerObj = createEnquiryServer({
    silent: true,
    rateLimitMax: 2,
    rateLimitWindowMs: 60_000
  });
  await new Promise((resolve) => rlServerObj.server.listen(0, '127.0.0.1', resolve));
  const rlPort = rlServerObj.server.address().port;
  try {
    await checkAsync('Per-IP rate limiter returns HTTP 429 with Retry-After on burst traffic', async () => {
      const sample = JSON.stringify({
        name: 'Burst Check',
        organisation: 'Synthetic Org',
        email: 'burst@example.org',
        topic: 'Discovery & Assessment',
        sector: 'Cross-Sector / General',
        message: 'Rate limit verification.'
      });
      const r1 = await fetch(`http://127.0.0.1:${rlPort}/api/enquiries`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: sample });
      const r2 = await fetch(`http://127.0.0.1:${rlPort}/api/enquiries`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: sample });
      const r3 = await fetch(`http://127.0.0.1:${rlPort}/api/enquiries`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: sample });
      assert.equal(r1.status, 202);
      assert.equal(r2.status, 202);
      assert.equal(r3.status, 429);
      assert.ok(Number(r3.headers.get('retry-after')) >= 1);
    });
  } finally {
    await new Promise((resolve) => rlServerObj.server.close(resolve));
  }

  console.log(`\nALL ${passed} AUTOMATED TESTS PASSED (0 live emails sent).`);
}

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
