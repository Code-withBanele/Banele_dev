export interface VeltrixConfig {
  baseUrl: string;
  endpoint: string;
  credential: string;
  timeoutMs: number;
}

export type LeadPayload = {
  name: string;
  email: string;
  message: string;
  company?: string;
  phone?: string;
  projectType?: string;
  timeline?: string;
  budget?: string;
  website?: string;
  landingPageUrl?: string;
  referrerUrl?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  submittedAt?: string;
};

export type VeltrixSubmitResult =
  | {
      ok: true;
      status: 201 | 200;
      leadId: string;
      captureStatus: string;
      sourceId: string;
      correlationId: string;
      receivedAt: string;
    }
  | {
      ok: false;
      status: number;
      code: string;
      message: string;
      correlationId: string;
    };

export interface VeltrixClient {
  submitLead(
    payload: LeadPayload,
    idempotencyKey: string,
    correlationId: string,
  ): Promise<VeltrixSubmitResult>;
}

export function getVeltrixConfig(env: Record<string, string | undefined>): VeltrixConfig | null {
  const baseUrl = env.VELTRIX_BASE_URL?.trim().replace(/\/+$/, '');
  const credential = env.VELTRIX_SOURCE_CREDENTIAL?.trim();
  if (!baseUrl || !credential) return null;

  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return null;

  const parsedTimeout = Number(env.VELTRIX_API_TIMEOUT_MS);
  const timeoutMs = Number.isFinite(parsedTimeout) && parsedTimeout >= 1000 && parsedTimeout <= 30000
    ? parsedTimeout
    : 10000;

  return {
    baseUrl,
    endpoint: `${baseUrl}/api/v1/inbound/banele-dev/leads`,
    credential,
    timeoutMs,
  };
}

export function createVeltrixClient(
  config: VeltrixConfig,
  fetchImpl: typeof fetch = fetch,
): VeltrixClient {
  return {
    async submitLead(payload, idempotencyKey, correlationId) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), config.timeoutMs);
      try {
        const response = await fetchImpl(config.endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.credential}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': idempotencyKey,
            'X-Correlation-ID': correlationId,
          },
          body: JSON.stringify(payload),
          redirect: 'error',
          signal: controller.signal,
        });
        const responseCorrelationId =
          response.headers.get('x-correlation-id')?.trim() || correlationId;

        const contentType = response.headers.get('content-type') ?? '';
        let raw: unknown = null;
        if (contentType.toLowerCase().includes('application/json')) {
          try {
            raw = await response.json();
          } catch {
            raw = null;
          }
        }
        if (!raw || typeof raw !== 'object') {
          if (!response.ok) {
            const codes: Record<number, string> = {
              400: 'INVALID_REQUEST',
              401: 'AUTHENTICATION_FAILED',
              403: 'SOURCE_UNAUTHORIZED',
              404: 'ENDPOINT_NOT_FOUND',
              405: 'METHOD_NOT_ALLOWED',
              409: 'IDEMPOTENCY_CONFLICT',
              413: 'REQUEST_TOO_LARGE',
              415: 'UNSUPPORTED_MEDIA_TYPE',
              422: 'VALIDATION_FAILED',
              429: 'RATE_LIMITED',
              500: 'UPSTREAM_ERROR',
              503: 'SERVICE_UNAVAILABLE',
            };
            return {
              ok: false,
              status: response.status,
              code: codes[response.status] ?? 'UPSTREAM_ERROR',
              message: 'The lead service could not process the request.',
              correlationId: responseCorrelationId,
            };
          }
          return {
            ok: false,
            status: 502,
            code: 'MALFORMED_UPSTREAM_RESPONSE',
            message: 'The lead service returned an invalid response.',
            correlationId: responseCorrelationId,
          };
        }

        const body = raw as Record<string, unknown>;
        if (
          (response.status === 201 || response.status === 200)
          && body.success === true
          && body.data
          && typeof body.data === 'object'
        ) {
          const data = body.data as Record<string, unknown>;
          if (
            typeof data.leadId === 'string'
            && typeof data.captureStatus === 'string'
            && typeof data.sourceId === 'string'
            && typeof data.receivedAt === 'string'
          ) {
            const upstreamCorrelationId =
              responseCorrelationId !== correlationId
                ? responseCorrelationId
                : typeof data.correlationId === 'string' && data.correlationId.trim()
                  ? data.correlationId
                  : correlationId;
            return {
              ok: true,
              status: response.status,
              leadId: data.leadId,
              captureStatus: data.captureStatus,
              sourceId: data.sourceId,
              correlationId: upstreamCorrelationId,
              receivedAt: data.receivedAt,
            };
          }
        }

        if (body.success === false && body.error && typeof body.error === 'object') {
          const error = body.error as Record<string, unknown>;
          const code = typeof error.code === 'string' ? error.code : 'UPSTREAM_ERROR';
          const message = typeof error.message === 'string'
            ? error.message
            : 'The lead service could not process the request.';
          const upstreamCorrelationId =
            responseCorrelationId !== correlationId
              ? responseCorrelationId
              : typeof body.correlationId === 'string' && body.correlationId.trim()
                ? body.correlationId
                : correlationId;
          return {
            ok: false,
            status: response.status,
            code,
            message,
            correlationId: upstreamCorrelationId,
          };
        }

        if (!response.ok) {
          const codes: Record<number, string> = {
            400: 'INVALID_REQUEST',
            401: 'AUTHENTICATION_FAILED',
            403: 'SOURCE_UNAUTHORIZED',
            404: 'ENDPOINT_NOT_FOUND',
            405: 'METHOD_NOT_ALLOWED',
            409: 'IDEMPOTENCY_CONFLICT',
            413: 'REQUEST_TOO_LARGE',
            415: 'UNSUPPORTED_MEDIA_TYPE',
            422: 'VALIDATION_FAILED',
            429: 'RATE_LIMITED',
            500: 'UPSTREAM_ERROR',
            503: 'SERVICE_UNAVAILABLE',
          };
          return {
            ok: false,
            status: response.status,
            code: codes[response.status] ?? 'UPSTREAM_ERROR',
            message: 'The lead service could not process the request.',
            correlationId: responseCorrelationId,
          };
        }
        return {
          ok: false,
          status: 502,
          code: 'MALFORMED_UPSTREAM_RESPONSE',
          message: 'The lead service returned an invalid response.',
          correlationId: responseCorrelationId,
        };
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          return {
            ok: false,
            status: 504,
            code: 'UPSTREAM_TIMEOUT',
            message: 'The lead service timed out.',
            correlationId,
          };
        }
        return {
          ok: false,
          status: 502,
          code: 'UPSTREAM_UNAVAILABLE',
          message: 'The lead service is temporarily unavailable.',
          correlationId,
        };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
