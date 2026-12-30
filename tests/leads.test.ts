import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isRequestOversized,
  isSameOriginRequest,
  MAX_REQUEST_BYTES,
  normalizeLeadRequest,
} from '../api/leads.ts';
import { createVeltrixClient, getVeltrixConfig, type VeltrixConfig } from '../src/lib/veltrix.ts';

const validBody = {
  name: 'Banele',
  email: 'banele@example.com',
  company: 'Example',
  phone: '+27 123',
  projectType: 'Website development',
  timeline: 'As soon as possible',
  budget: 'To be discussed',
  message: 'A new project',
  landingPageUrl: 'https://banele.dev/contact',
  referrerUrl: 'https://google.com/',
  utmSource: 'google',
  utmMedium: 'cpc',
  utmCampaign: 'launch',
  utmContent: 'hero',
  utmTerm: 'web design',
  submittedAt: '2026-12-30T13:35:05.127Z',
};

const config: VeltrixConfig = {
  baseUrl: 'https://api.veltrix.example',
  endpoint: 'https://api.veltrix.example/api/v1/inbound/banele-dev/leads',
  credential: 'test-source-credential',
  timeoutMs: 100,
};

test('server validates and normalizes exact contract fields', () => {
  const normalized = normalizeLeadRequest(validBody);
  assert.ok(normalized);
  assert.equal(normalized?.utmSource, 'google');
  assert.equal(normalized?.landingPageUrl, 'https://banele.dev/contact');
  assert.equal(normalizeLeadRequest({ ...validBody, email: 'bad-email' }), null);
  assert.equal(normalizeLeadRequest({ ...validBody, name: ' ' }), null);
  assert.equal(normalizeLeadRequest({ ...validBody, message: '' }), null);
});

test('rejects submissions larger than 16 KiB before forwarding', () => {
  assert.equal(MAX_REQUEST_BYTES, 16 * 1024);
  assert.equal(isRequestOversized(validBody, String(MAX_REQUEST_BYTES + 1)), true);
  assert.equal(isRequestOversized({
    ...validBody,
    message: 'x'.repeat(MAX_REQUEST_BYTES),
  }), true);
  assert.equal(isRequestOversized(validBody), false);
});

test('allows same-origin requests and rejects cross-origin requests', () => {
  assert.equal(isSameOriginRequest({
    headers: {
      host: 'banele.dev',
      origin: 'https://banele.dev',
      'x-forwarded-proto': 'https',
    },
  }), true);
  assert.equal(isSameOriginRequest({
    headers: {
      host: 'banele.dev',
      origin: 'https://evil.example',
      'x-forwarded-proto': 'https',
    },
  }), false);
  assert.equal(isSameOriginRequest({
    headers: {
      host: 'banele.dev',
      'sec-fetch-site': 'cross-site',
    },
  }), false);
});

test('environment requires base URL and source credential', () => {
  assert.equal(getVeltrixConfig({}), null);
  assert.equal(getVeltrixConfig({
    VELTRIX_BASE_URL: 'http://api.veltrix.example',
    VELTRIX_SOURCE_CREDENTIAL: 'test',
  }), null);
  assert.ok(getVeltrixConfig({
    VELTRIX_BASE_URL: 'https://api.veltrix.example/',
    VELTRIX_SOURCE_CREDENTIAL: 'test',
  }));
});

test('accepts HTTP 201 new submission', async () => {
  const client = createVeltrixClient(config, (async () => new Response(JSON.stringify({
    success: true,
    data: {
      leadId: 'lead-123',
      captureStatus: 'RECEIVED',
      sourceId: 'source-123',
      correlationId: 'corr-123',
      receivedAt: '2026-12-30T13:35:05.127Z',
    },
  }), {
    status: 201,
    headers: {
      'Content-Type': 'application/json',
      'X-Correlation-ID': 'upstream-corr-201',
    },
  })) as typeof fetch);
  const result = await client.submitLead(normalizeLeadRequest(validBody)!, 'idem-1', 'corr-1');
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.status, 201);
    assert.equal(result.correlationId, 'upstream-corr-201');
  }
});

test('accepts HTTP 200 replay', async () => {
  const client = createVeltrixClient(config, (async () => new Response(JSON.stringify({
    success: true,
    data: {
      leadId: 'lead-123',
      captureStatus: 'RECEIVED',
      sourceId: 'source-123',
      correlationId: 'corr-123',
      receivedAt: '2026-12-30T13:35:05.127Z',
    },
  }), { status: 200, headers: { 'Content-Type': 'application/json' } })) as typeof fetch);
  const result = await client.submitLead(normalizeLeadRequest(validBody)!, 'idem-1', 'corr-1');
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.status, 200);
});

test('maps authentication, source, validation, conflict and rate-limit failures', async () => {
  for (const [upstreamStatus, expectedCode] of [
    [401, 'AUTHENTICATION_FAILED'],
    [403, 'SOURCE_UNAUTHORIZED'],
    [422, 'VALIDATION_FAILED'],
    [409, 'IDEMPOTENCY_CONFLICT'],
    [429, 'RATE_LIMITED'],
  ] as const) {
    const client = createVeltrixClient(config, (async () => new Response(JSON.stringify({
      success: false,
      error: { code: expectedCode, message: 'Safe upstream description' },
      correlationId: 'corr-123',
    }), { status: upstreamStatus, headers: { 'Content-Type': 'application/json' } })) as typeof fetch);
    const result = await client.submitLead(normalizeLeadRequest(validBody)!, 'idem-1', 'corr-1');
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.status, upstreamStatus);
      assert.equal(result.code, expectedCode);
    }
  }
});

test('handles timeout and unavailable upstream services', async () => {
  const timeoutClient = createVeltrixClient(config, (async () => {
    throw new DOMException('Aborted', 'AbortError');
  }) as typeof fetch);
  const timeout = await timeoutClient.submitLead(normalizeLeadRequest(validBody)!, 'idem-1', 'corr-1');
  assert.equal(timeout.ok, false);
  if (!timeout.ok) assert.equal(timeout.status, 504);

  const unavailableClient = createVeltrixClient(config, (async () => new Response('', { status: 503 })) as typeof fetch);
  const unavailable = await unavailableClient.submitLead(normalizeLeadRequest(validBody)!, 'idem-1', 'corr-1');
  assert.equal(unavailable.ok, false);
  if (!unavailable.ok) assert.equal(unavailable.status, 503);
});

test('rejects malformed upstream success and sends required headers', async () => {
  let receivedHeaders: Headers | undefined;
  const malformedClient = createVeltrixClient(config, (async (_input, init) => {
    receivedHeaders = new Headers(init?.headers);
    return new Response('not-json', { status: 200, headers: { 'Content-Type': 'text/plain' } });
  }) as typeof fetch);
  const malformed = await malformedClient.submitLead(normalizeLeadRequest(validBody)!, 'idem-stable', 'corr-stable');
  assert.equal(malformed.ok, false);
  assert.equal(receivedHeaders?.get('Authorization'), 'Bearer test-source-credential');
  assert.equal(receivedHeaders?.get('Idempotency-Key'), 'idem-stable');
  assert.equal(receivedHeaders?.get('X-Correlation-ID'), 'corr-stable');
});

test('retry uses the same idempotency key', async () => {
  const keys: string[] = [];
  const client = createVeltrixClient(config, (async (_input, init) => {
    keys.push(new Headers(init?.headers).get('Idempotency-Key') ?? '');
    return new Response(JSON.stringify({
      success: true,
      data: {
        leadId: 'lead-123',
        captureStatus: 'RECEIVED',
        sourceId: 'source-123',
        correlationId: 'corr-123',
        receivedAt: '2026-12-30T13:35:05.127Z',
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch);
  const payload = normalizeLeadRequest(validBody)!;
  await client.submitLead(payload, 'idem-retry', 'corr-1');
  await client.submitLead(payload, 'idem-retry', 'corr-2');
  assert.deepEqual(keys, ['idem-retry', 'idem-retry']);
});
