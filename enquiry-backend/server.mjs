/**
 * Nodivanta Isolated Enquiry HTTP/HTTPS POST Handler (P01, P02, P07)
 *
 * Isolated from the static GitHub Pages bundle so public pages remain 100% static
 * and contain zero credentials. Supports server-side validation, bounded lengths,
 * allow-listed initiatives and sectors, honeypot check, per-IP rate limiting,
 * PII-minimised operational logging, and pluggable mock / HTTPS mail transport.
 */

import http from 'node:http';
import https from 'node:https';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ALLOWED_TOPICS = new Set([
  'Discovery & Assessment',
  'Architecture & Design',
  'Prototype & Pilot',
  'Integration & Deployment',
  'Assurance & Stewardship',
  'TwinWaters',
  'Grading Box',
  'Nodivanta Praxis',
  'Local Language Model Hub',
  'Rwanda Data & Robotics Hub',
  'Builders & Challenges',
  'Skillfield & Technovation Fellowship',
  'Education, Industry & PPi Research',
  'Autonomous Systems & Axiom R&D',
  'Research Collaboration',
  'Capability Statement & Procurement',
  'Request Programme Updates',
  'Flagship Initiative',
  'Services & Knowledge Operations',
  'Procurement / Capability Statement',
  'General Enquiry',
  'Other Engineering Enquiry'
]);

export const ALLOWED_SECTORS = new Set([
  'Cross-Sector / General',
  'Education & Assessment',
  'Water & Infrastructure',
  'Agriculture & Food Systems',
  'Industrial Sensing',
  'Healthcare',
  'Energy & Microgrids',
  'Manufacturing & Logistics',
  'Services',
  'Specialist Professional Practice'
]);

const MAX_BODY_BYTES = 16 * 1024; // 16 KB hard payload ceiling
const EMAIL_RE = /^[^\s@<>()[\]\\.,;:\s@"]+(\.[^\s@<>()[\]\\.,;:\s@"]+)*@([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}$/;

function stripControlChars(val) {
  return String(val ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

export function validateEnquiryPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, status: 400, error: 'Request payload must be a JSON object.', fieldErrors: {} };
  }

  // Honeypot abuse check
  const honeypot = String(body.website_url ?? '').trim();
  if (honeypot.length > 0) {
    return {
      valid: false,
      status: 400,
      code: 'ABUSE_DETECTED',
      error: 'Automated submission rejected. If you are a human visitor, please email nodivanta@gmail.com directly.',
      fieldErrors: {}
    };
  }

  const name = stripControlChars(body.name);
  const organisation = stripControlChars(body.organisation);
  const rawEmail = String(body.email ?? '').trim();
  const topic = stripControlChars(body.topic);
  const sector = stripControlChars(body.sector);
  const message = String(body.message ?? '').replace(/\u0000/g, '').trim();

  const fieldErrors = {};

  if (!name) {
    fieldErrors.name = 'Enter your full name.';
  } else if (name.length > 120) {
    fieldErrors.name = 'Name must be 120 characters or fewer.';
  }

  if (!organisation) {
    fieldErrors.organisation = 'Enter your organisation or institution.';
  } else if (organisation.length > 160) {
    fieldErrors.organisation = 'Organisation must be 160 characters or fewer.';
  }

  if (!rawEmail) {
    fieldErrors.email = 'Enter your work email address.';
  } else if (rawEmail.length > 160 || /[\r\n]/.test(rawEmail) || !EMAIL_RE.test(rawEmail)) {
    fieldErrors.email = 'Enter a valid work email address.';
  }

  if (!topic || !ALLOWED_TOPICS.has(topic)) {
    fieldErrors.type = 'Select a valid service, flagship initiative or research topic.';
  }

  if (!sector || !ALLOWED_SECTORS.has(sector)) {
    fieldErrors.sector = 'Select a valid operating sector.';
  }

  if (!message) {
    fieldErrors.message = 'Describe your operational context, constraints or enquiry.';
  } else if (message.length > 3000) {
    fieldErrors.message = 'Message must be 3,000 characters or fewer.';
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      valid: false,
      status: 400,
      code: 'VALIDATION_ERROR',
      error: 'Please correct the highlighted fields and resubmit.',
      fieldErrors
    };
  }

  return {
    valid: true,
    sanitised: {
      name,
      organisation,
      email: rawEmail,
      topic,
      sector,
      message
    }
  };
}

function generateReferenceId() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `NDV-${datePart}-${randPart}`;
}

export function createEnquiryServer(config = {}) {
  const allowedOrigins = new Set(
    (config.allowedOrigins || (process.env.ALLOWED_ORIGINS || 'http://127.0.0.1:8767,http://localhost:8767,https://nodivanta-inference.github.io').split(','))
      .map((o) => o.trim())
      .filter(Boolean)
  );
  const rateLimitMax = Number(config.rateLimitMax ?? process.env.RATE_LIMIT_MAX ?? 8);
  const rateLimitWindowMs = Number(config.rateLimitWindowMs ?? process.env.RATE_LIMIT_WINDOW_MS ?? 15 * 60 * 1000);
  const transportMode = config.transportMode || process.env.TRANSPORT_MODE || 'mock';
  const operationalLogs = [];

  // Default mock transport (never sends external live email)
  const sendTransport = config.transport || (async (envelope) => {
    if (transportMode === 'mock') {
      return { deliveryStatus: config.mockDeliveryStatus || 'accepted_queued' };
    }
    if (transportMode === 'webhook_https') {
      const apiUrl = process.env.MAIL_API_URL;
      const apiToken = process.env.MAIL_API_TOKEN;
      const recipient = process.env.ENQUIRY_TO_EMAIL || 'nodivanta@gmail.com';
      const sender = process.env.ENQUIRY_FROM_EMAIL;
      if (!apiUrl || !apiToken || !sender) {
        throw new Error('Server mail transport credentials are not configured.');
      }
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: sender,
          to: recipient,
          reply_to: envelope.email,
          subject: `[Nodivanta Enquiry ${envelope.referenceId}] ${envelope.topic} | ${envelope.sector}`,
          text: [
            `Reference: ${envelope.referenceId}`,
            `Timestamp (UTC): ${envelope.receivedAt}`,
            `Topic / Initiative: ${envelope.topic}`,
            `Operating Sector: ${envelope.sector}`,
            `Name: ${envelope.name}`,
            `Organisation: ${envelope.organisation}`,
            `Work Email: ${envelope.email}`,
            '',
            'Operational context & enquiry:',
            envelope.message
          ].join('\n')
        })
      });
      if (!res.ok) {
        throw new Error(`Mail transport provider returned HTTP ${res.status}`);
      }
      return { deliveryStatus: 'delivered' };
    }
    throw new Error(`Unsupported TRANSPORT_MODE: ${transportMode}`);
  });

  // Per-IP sliding window state
  const ipBuckets = new Map();
  const checkRateLimit = (ip) => {
    const now = Date.now();
    const recent = (ipBuckets.get(ip) || []).filter((ts) => now - ts < rateLimitWindowMs);
    if (recent.length >= rateLimitMax) {
      const retryAfterSec = Math.max(1, Math.ceil((rateLimitWindowMs - (now - recent[0])) / 1000));
      return { allowed: false, retryAfterSec };
    }
    recent.push(now);
    ipBuckets.set(ip, recent);
    return { allowed: true, retryAfterSec: 0 };
  };

  // PII-minimised operational logger (never records name, email, or message text)
  const recordLog = (entry) => {
    const safeEntry = {
      ts: new Date().toISOString(),
      referenceId: entry.referenceId || null,
      status: entry.status,
      code: entry.code,
      topic: entry.topic || null,
      sector: entry.sector || null,
      deliveryStatus: entry.deliveryStatus || null
    };
    operationalLogs.push(safeEntry);
    if (config.silent !== true) {
      console.log(JSON.stringify(safeEntry));
    }
  };

  const setCorsAndSecurityHeaders = (req, res) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
    res.setHeader('Access-Control-Max-Age', '600');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
  };

  const sendJson = (res, statusCode, data) => {
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(data));
  };

  const requestListener = (req, res) => {
    setCorsAndSecurityHeaders(req, res);

    const urlObj = new URL(req.url || '/', 'http://localhost');

    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    if (req.method === 'GET' && urlObj.pathname === '/healthz') {
      sendJson(res, 200, { status: 'ok', transportMode });
      return;
    }

    if (urlObj.pathname !== '/api/enquiries') {
      sendJson(res, 404, { error: 'Not found.' });
      return;
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST, OPTIONS');
      sendJson(res, 405, { error: 'Method not allowed. Enquiries must be submitted via HTTPS POST; query-string GET submissions are rejected.' });
      return;
    }

    // Reject if personal data was mistakenly appended to URL query parameters
    if (urlObj.search && urlObj.search.length > 1) {
      recordLog({ status: 400, code: 'QUERY_PARAMETERS_REJECTED' });
      sendJson(res, 400, { error: 'Query parameters are not permitted on POST /api/enquiries.' });
      return;
    }

    const clientIp = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').split(',')[0].trim();
    const rl = checkRateLimit(clientIp);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      recordLog({ status: 429, code: 'RATE_LIMITED' });
      sendJson(res, 429, {
        error: `Too many requests from this network. Please wait ${rl.retryAfterSec} seconds or email nodivanta@gmail.com directly.`
      });
      return;
    }

    let totalBytes = 0;
    let abortedTooLarge = false;
    const chunks = [];

    req.on('data', (chunk) => {
      if (abortedTooLarge) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        abortedTooLarge = true;
        recordLog({ status: 413, code: 'PAYLOAD_TOO_LARGE' });
        sendJson(res, 413, { error: 'Payload exceeds 16 KB limit. Keep enquiry summaries concise and do not attach confidential data.' });
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', async () => {
      if (abortedTooLarge) return;

      let parsed;
      try {
        parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      } catch {
        recordLog({ status: 400, code: 'INVALID_JSON' });
        sendJson(res, 400, { error: 'Malformed JSON body.' });
        return;
      }

      const check = validateEnquiryPayload(parsed);
      if (!check.valid) {
        recordLog({ status: check.status, code: check.code || 'VALIDATION_ERROR' });
        sendJson(res, check.status, {
          error: check.error,
          code: check.code,
          fieldErrors: check.fieldErrors
        });
        return;
      }

      const referenceId = generateReferenceId();
      const envelope = {
        referenceId,
        receivedAt: new Date().toISOString(),
        ...check.sanitised
      };

      try {
        const result = await sendTransport(envelope);
        const deliveryStatus = result && result.deliveryStatus === 'delivered' ? 'delivered' : 'accepted_queued';
        const httpStatus = deliveryStatus === 'delivered' ? 200 : 202;

        recordLog({
          referenceId,
          status: httpStatus,
          code: 'ENQUIRY_ACCEPTED',
          topic: envelope.topic,
          sector: envelope.sector,
          deliveryStatus
        });

        sendJson(res, httpStatus, {
          ok: true,
          referenceId,
          deliveryStatus,
          topic: envelope.topic,
          sector: envelope.sector,
          message: deliveryStatus === 'delivered'
            ? 'Enquiry delivered to mail transport.'
            : 'Enquiry accepted and queued for review (delivery not yet confirmed).'
        });
      } catch {
        recordLog({
          referenceId,
          status: 502,
          code: 'TRANSPORT_FAILURE',
          topic: envelope.topic,
          sector: envelope.sector,
          deliveryStatus: 'failed'
        });
        sendJson(res, 502, {
          error: 'Temporary mail transport failure. Your enquiry was not delivered; please retry or email nodivanta@gmail.com directly.',
          code: 'TRANSPORT_FAILURE',
          retryable: true
        });
      }
    });
  };

  const tlsCertPath = config.tlsCertPath || process.env.TLS_CERT_PATH;
  const tlsKeyPath = config.tlsKeyPath || process.env.TLS_KEY_PATH;

  const server = (tlsCertPath && tlsKeyPath)
    ? https.createServer({
        cert: fs.readFileSync(tlsCertPath),
        key: fs.readFileSync(tlsKeyPath)
      }, requestListener)
    : http.createServer(requestListener);

  return { server, getOperationalLogs: () => [...operationalLogs] };
}

// CLI entrypoint when executed directly (`node enquiry-backend/server.mjs`)
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const port = Number(process.env.PORT || 8788);
  const host = process.env.HOST || '127.0.0.1';
  const mockStatus = process.env.MOCK_DELIVERY_STATUS || 'accepted_queued';
  const { server } = createEnquiryServer({ mockDeliveryStatus: mockStatus });
  server.listen(port, host, () => {
    console.log(`Nodivanta enquiry server listening on http://${host}:${port}/api/enquiries (mode=${process.env.TRANSPORT_MODE || 'mock'})`);
  });
}
