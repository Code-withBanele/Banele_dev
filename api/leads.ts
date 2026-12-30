import { randomUUID } from 'node:crypto';
import { createVeltrixClient, getVeltrixConfig, type LeadPayload } from '../src/lib/veltrix.ts';

export const MAX_REQUEST_BYTES = 16 * 1024;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isRequestOversized(body: unknown, contentLength?: string): boolean {
  const declaredLength = Number(contentLength);
  if (Number.isFinite(declaredLength) && declaredLength > 0 && declaredLength > MAX_REQUEST_BYTES) {
    return true;
  }
  if (body === undefined || body === null) return false;
  return Buffer.byteLength(typeof body === 'string' ? body : JSON.stringify(body), 'utf8') > MAX_REQUEST_BYTES;
}

export function isSameOriginRequest(req: any): boolean {
  const headers = req.headers ?? {};
  const secFetchSite = getHeader(req, 'sec-fetch-site')?.toLowerCase();
  if (secFetchSite === 'cross-site') return false;

  const origin = getHeader(req, 'origin');
  if (!origin) return secFetchSite !== 'cross-site';

  try {
    const originUrl = new URL(origin);
    const host = getHeader(req, 'x-forwarded-host')?.split(',')[0]?.trim()
      || getHeader(req, 'host');
    if (!host || originUrl.host !== host) return false;

    const forwardedProtocol = getHeader(req, 'x-forwarded-proto')?.split(',')[0]?.trim();
    if (forwardedProtocol && originUrl.protocol !== `${forwardedProtocol}:`) return false;
    return true;
  } catch {
    return false;
  }
}

const text = (value: unknown, max: number): string | undefined =>
  typeof value === 'string' ? value.trim().slice(0, max) : undefined;

export function normalizeLeadRequest(body: unknown): LeadPayload | null {
  if (!body || typeof body !== 'object') return null;
  const input = body as Record<string, unknown>;
  const name = text(input.name, 100);
  const email = text(input.email, 254);
  const message = text(input.message, 3000);
  if (!name || !email || !message) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;

  const submittedAt = text(input.submittedAt, 64);
  if (submittedAt && !Number.isFinite(Date.parse(submittedAt))) return null;

  return {
    name,
    email,
    message,
    ...(text(input.company, 150) ? { company: text(input.company, 150) } : {}),
    ...(text(input.phone, 40) ? { phone: text(input.phone, 40) } : {}),
    ...(text(input.projectType, 100) ? { projectType: text(input.projectType, 100) } : {}),
    ...(text(input.timeline, 100) ? { timeline: text(input.timeline, 100) } : {}),
    ...(text(input.budget, 100) ? { budget: text(input.budget, 100) } : {}),
    ...(text(input.website, 2048) ? { website: text(input.website, 2048) } : {}),
    ...(text(input.landingPageUrl, 2048) ? { landingPageUrl: text(input.landingPageUrl, 2048) } : {}),
    ...(text(input.referrerUrl, 2048) ? { referrerUrl: text(input.referrerUrl, 2048) } : {}),
    ...(text(input.utmSource, 200) ? { utmSource: text(input.utmSource, 200) } : {}),
    ...(text(input.utmMedium, 200) ? { utmMedium: text(input.utmMedium, 200) } : {}),
    ...(text(input.utmCampaign, 200) ? { utmCampaign: text(input.utmCampaign, 200) } : {}),
    ...(text(input.utmContent, 200) ? { utmContent: text(input.utmContent, 200) } : {}),
    ...(text(input.utmTerm, 200) ? { utmTerm: text(input.utmTerm, 200) } : {}),
    ...(submittedAt ? { submittedAt } : {}),
  };
}

function getHeader(req: any, name: string): string | undefined {
  const value = req.headers?.[name.toLowerCase()];
  if (Array.isArray(value)) return value[0];
  return typeof value === 'string' ? value : undefined;
}

export default async function handler(req: any, res: any) {
  res.setHeader?.('Cache-Control', 'no-store');
  res.setHeader?.('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') {
    res.setHeader?.('Allow', 'POST');
    return res.status(405).json({
      ok: false,
      code: 'METHOD_NOT_ALLOWED',
      message: 'This endpoint accepts POST requests only.',
    });
  }

  if (!isSameOriginRequest(req)) {
    return res.status(403).json({
      ok: false,
      code: 'ORIGIN_NOT_ALLOWED',
      message: 'This request is not allowed.',
    });
  }

  const contentType = getHeader(req, 'content-type') ?? '';
  if (!contentType.toLowerCase().startsWith('application/json')) {
    return res.status(415).json({
      ok: false,
      code: 'UNSUPPORTED_MEDIA_TYPE',
      message: 'Please submit the form using JSON.',
    });
  }

  const contentLength = getHeader(req, 'content-length');
  if (isRequestOversized(req.body, contentLength)) {
    return res.status(413).json({
      ok: false,
      code: 'REQUEST_TOO_LARGE',
      message: 'The submitted inquiry is too large.',
    });
  }

  let body: unknown = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = null;
    }
  }

  if (typeof body === 'object' && body !== null) {
    const serializedLength = Buffer.byteLength(JSON.stringify(body), 'utf8');
    if (serializedLength > MAX_REQUEST_BYTES) {
      const correlationId = randomUUID();
      res.setHeader?.('X-Correlation-ID', correlationId);
      return res.status(413).json({
        ok: false,
        code: 'REQUEST_TOO_LARGE',
        message: 'The submitted inquiry is too large.',
        correlationId,
      });
    }
  }

  const payload = normalizeLeadRequest(body);
  if (!payload) {
    const correlationId = randomUUID();
    res.setHeader?.('X-Correlation-ID', correlationId);
    return res.status(400).json({
      ok: false,
      code: 'INVALID_REQUEST',
      message: 'Please provide valid name, email, message, and submission details.',
      correlationId,
    });
  }

  const correlationId = randomUUID();
  res.setHeader?.('X-Correlation-ID', correlationId);

  const config = getVeltrixConfig(process.env);
  if (!config) {
    return res.status(503).json({
      ok: false,
      code: 'CONFIGURATION_UNAVAILABLE',
      message: 'Lead capture is temporarily unavailable. Please use WhatsApp or try again later.',
      correlationId,
    });
  }

  const browserIdempotencyKey = getHeader(req, 'idempotency-key')?.trim();
  const idempotencyKey = browserIdempotencyKey && UUID_PATTERN.test(browserIdempotencyKey)
    ? browserIdempotencyKey
    : randomUUID();

  const result = await createVeltrixClient(config).submitLead(
    payload,
    idempotencyKey,
    correlationId,
  );

  if (result.ok) {
    res.setHeader?.('X-Correlation-ID', result.correlationId);
    return res.status(200).json({
      success: true,
      message: 'Inquiry received successfully.',
      leadId: result.leadId,
      captureStatus: result.captureStatus,
      sourceId: result.sourceId,
      correlationId: result.correlationId,
      receivedAt: result.receivedAt,
    });
  }

  res.setHeader?.('X-Correlation-ID', result.correlationId);

  const browserResponse = {
    400: ['INVALID_REQUEST', 'Please review the submitted details and try again.'],
    401: ['AUTHENTICATION_FAILED', 'Lead capture is temporarily unavailable. Please use WhatsApp.'],
    403: ['SOURCE_UNAUTHORIZED', 'Lead capture is temporarily unavailable. Please use WhatsApp.'],
    404: ['ENDPOINT_NOT_FOUND', 'Lead capture is temporarily unavailable. Please use WhatsApp.'],
    405: ['METHOD_NOT_ALLOWED', 'Lead capture is temporarily unavailable. Please use WhatsApp.'],
    409: ['IDEMPOTENCY_CONFLICT', 'This submission conflicts with a previous attempt. Please retry with unchanged details or reload the form.'],
    413: ['REQUEST_TOO_LARGE', 'The submitted inquiry is too large.'],
    415: ['UNSUPPORTED_MEDIA_TYPE', 'Please submit the form using JSON.'],
    422: ['VALIDATION_FAILED', 'Please review the highlighted details and try again.'],
    429: ['RATE_LIMITED', 'Too many submissions were received. Please wait before trying again.'],
    500: ['UPSTREAM_ERROR', 'The lead service encountered an error. Please try again shortly.'],
    503: ['SERVICE_UNAVAILABLE', 'Lead capture is temporarily unavailable. Please use WhatsApp or try again later.'],
    504: ['UPSTREAM_TIMEOUT', 'The lead service timed out. You can safely retry this same submission.'],
  } as Record<number, readonly [string, string]>;

  const status = result.status;
  const [code, message] = browserResponse[status] ?? [
    'SERVICE_UNAVAILABLE',
    'Lead capture is temporarily unavailable. Please use WhatsApp or try again later.',
  ];
  const statusCode = [400, 401, 403, 404, 405, 409, 413, 415, 422, 429, 500, 503, 504].includes(status)
    ? status
    : 502;
  return res.status(statusCode).json({
    ok: false,
    code,
    message,
    correlationId: result.correlationId,
  });
}
