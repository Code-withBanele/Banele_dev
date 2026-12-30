import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  captureAttribution,
  createSubmissionGuard,
  createUuid,
  getSubmissionFingerprint,
  submitContactLead,
  validateContactForm,
  type ContactFormData,
  type LeadAttribution,
} from '../src/lib/contactLead.ts';

const validForm: ContactFormData = {
  name: '  Banele  ',
  email: '  banele@example.com ',
  company: ' Example ',
  projectType: 'Website development',
  timeline: 'As soon as possible',
  budget: 'To be discussed',
  message: '  I need a new website.  ',
};

const attribution: LeadAttribution = {
  landingPageUrl: 'https://banele.dev/contact',
  submittedAt: '2026-12-30T13:35:05.127Z',
};

test('validates required fields and invalid email', () => {
  assert.deepEqual(validateContactForm(validForm), {});
  const errors = validateContactForm({
    name: '',
    email: 'not-an-email',
    company: '',
    projectType: '',
    timeline: '',
    budget: '',
    message: '',
  });
  assert.ok(errors.name);
  assert.ok(errors.email);
  assert.ok(errors.message);
});

test('captures camelCase attribution and omits unavailable values', () => {
  const result = captureAttribution({
    currentUrl: 'https://banele.dev/contact?utm_source=google&utm_campaign=launch',
    referrer: 'https://google.com/',
    search: '?utm_source=google&utm_campaign=launch',
  }, new Date('2026-12-30T13:35:05.127Z'));

  assert.equal(result.utmSource, 'google');
  assert.equal(result.utmCampaign, 'launch');
  assert.equal(result.utmMedium, undefined);
  assert.equal(result.referrerUrl, 'https://google.com/');
  assert.equal(result.submittedAt, '2026-12-30T13:35:05.127Z');

  const empty = captureAttribution({
    currentUrl: 'https://banele.dev/contact',
    referrer: '',
    search: '',
  });
  assert.equal(empty.utmSource, undefined);
  assert.equal(empty.referrerUrl, undefined);
});

test('submits flat VELTRIX fields and reuses the supplied idempotency key', async () => {
  const key = createUuid();
  let receivedBody: Record<string, unknown> | undefined;
  let receivedHeaders: Headers | undefined;
  const fetchMock = (async (_input: string | URL | Request, init?: RequestInit) => {
    receivedHeaders = new Headers(init?.headers);
    receivedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return new Response(JSON.stringify({
      success: true,
      data: {
        leadId: 'lead-123',
        captureStatus: 'RECEIVED',
        sourceId: 'banele-dev',
        correlationId: 'corr-123',
        receivedAt: '2026-12-30T13:35:05.127Z',
      },
    }), { status: 201, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;

  const result = await submitContactLead(validForm, attribution, key, fetchMock);
  assert.equal(result.ok, true);
  assert.equal(result.leadId, 'lead-123');
  assert.equal(receivedHeaders?.get('Idempotency-Key'), key);
  assert.equal(receivedBody?.utmSource, undefined);
  assert.equal(receivedBody?.name, 'Banele');
  assert.equal(receivedBody?.landingPageUrl, 'https://banele.dev/contact');
});

test('successful HTTP 200 replay is accepted', async () => {
  const fetchMock = (async () => new Response(JSON.stringify({
    success: true,
    data: {
      leadId: 'lead-123',
      captureStatus: 'RECEIVED',
      sourceId: 'banele-dev',
      correlationId: 'corr-123',
      receivedAt: '2026-12-30T13:35:05.127Z',
    },
  }), { status: 200, headers: { 'Content-Type': 'application/json' } })) as typeof fetch;

  const result = await submitContactLead(validForm, attribution, createUuid(), fetchMock);
  assert.equal(result.ok, true);
});

test('failed response preserves failure state', async () => {
  const fetchMock = (async () => new Response(JSON.stringify({
    ok: false,
    code: 'RATE_LIMITED',
    message: 'Too many submissions were received. Please wait before trying again.',
  }), { status: 429, headers: { 'Content-Type': 'application/json' } })) as typeof fetch;

  const result = await submitContactLead(validForm, attribution, createUuid(), fetchMock);
  assert.equal(result.ok, false);
  assert.match(result.message, /wait/i);
});

test('submission guard prevents duplicate requests', () => {
  const guard = createSubmissionGuard();
  assert.equal(guard.begin(), true);
  assert.equal(guard.begin(), false);
  guard.end();
  assert.equal(guard.begin(), true);
});

test('changed form contents receive a different logical submission fingerprint', () => {
  const original = getSubmissionFingerprint(validForm);
  const changed = getSubmissionFingerprint({
    ...validForm,
    message: 'A materially different project.',
  });
  assert.notEqual(original, changed);
  assert.equal(getSubmissionFingerprint(validForm), original);
});

test('browser source does not reference server credentials', () => {
  const contactSource = readFileSync(new URL('../src/app/components/ContactPage.tsx', import.meta.url), 'utf8');
  const leadSource = readFileSync(new URL('../src/lib/contactLead.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(contactSource + leadSource, /VELTRIX_SOURCE_CREDENTIAL|VELTRIX_BASE_URL|Authorization/i);
});
