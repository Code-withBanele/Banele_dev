export interface ContactFormData {
  name: string;
  email: string;
  company: string;
  projectType: string;
  timeline: string;
  budget: string;
  message: string;
  phone?: string;
  website?: string;
}

export interface LeadAttribution {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  landingPageUrl: string;
  referrerUrl?: string;
  submittedAt: string;
}

export interface LeadSubmissionResponse {
  ok: boolean;
  message: string;
  leadId?: string;
  correlationId?: string;
  captureStatus?: string;
}

export function createSubmissionGuard() {
  let inFlight = false;
  return {
    begin(): boolean {
      if (inFlight) return false;
      inFlight = true;
      return true;
    },
    end(): void {
      inFlight = false;
    },
  };
}

export function createUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, '0'));
  return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex.slice(6, 8).join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10).join('')}`;
}

export function getSubmissionFingerprint(form: ContactFormData): string {
  return JSON.stringify({
    name: form.name.trim(),
    email: form.email.trim(),
    company: form.company.trim(),
    projectType: form.projectType.trim(),
    timeline: form.timeline.trim(),
    budget: form.budget.trim(),
    message: form.message.trim(),
  });
}

export const CONTACT_LIMITS = {
  name: 100,
  email: 254,
  company: 150,
  message: 3000,
} as const;

export function validateContactForm(form: ContactFormData): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.name.trim()) errors.name = 'Please enter your name.';
  else if (form.name.trim().length > CONTACT_LIMITS.name) errors.name = `Name must be ${CONTACT_LIMITS.name} characters or fewer.`;

  const email = form.email.trim();
  if (!email) errors.email = 'Please enter your email address.';
  else if (email.length > CONTACT_LIMITS.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!form.message.trim()) errors.message = 'Please tell me about your project.';
  else if (form.message.trim().length > CONTACT_LIMITS.message) {
    errors.message = `Message must be ${CONTACT_LIMITS.message} characters or fewer.`;
  }

  if (form.company.trim().length > CONTACT_LIMITS.company) {
    errors.company = `Company must be ${CONTACT_LIMITS.company} characters or fewer.`;
  }
  return errors;
}

export function captureAttribution(
  context: { currentUrl: string; referrer: string; search: string },
  now: Date = new Date(),
): LeadAttribution {
  const params = new URLSearchParams(context.search);
  const first = (key: string) => {
    const value = params.get(key)?.trim();
    return value ? value : undefined;
  };
  const referrer = context.referrer.trim();

  return {
    ...(first('utm_source') ? { utmSource: first('utm_source') } : {}),
    ...(first('utm_medium') ? { utmMedium: first('utm_medium') } : {}),
    ...(first('utm_campaign') ? { utmCampaign: first('utm_campaign') } : {}),
    ...(first('utm_content') ? { utmContent: first('utm_content') } : {}),
    ...(first('utm_term') ? { utmTerm: first('utm_term') } : {}),
    landingPageUrl: context.currentUrl,
    ...(referrer ? { referrerUrl: referrer } : {}),
    submittedAt: now.toISOString(),
  };
}

export async function submitContactLead(
  form: ContactFormData,
  attribution: LeadAttribution,
  idempotencyKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<LeadSubmissionResponse> {
  let response: Response;
  try {
    response = await fetchImpl('/api/leads', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({
        name: form.name.trim(),
        email: form.email.trim(),
        company: form.company.trim(),
        projectType: form.projectType.trim(),
        timeline: form.timeline.trim(),
        budget: form.budget.trim(),
        message: form.message.trim(),
        ...(form.phone?.trim() ? { phone: form.phone.trim() } : {}),
        ...(form.website?.trim() ? { website: form.website.trim() } : {}),
        ...attribution,
      }),
    });
  } catch {
    throw new Error('Network request failed.');
  }

  let payload: {
    ok?: unknown;
    success?: unknown;
    message?: unknown;
    leadId?: unknown;
    correlationId?: unknown;
    captureStatus?: unknown;
    data?: unknown;
  } & { [key: string]: unknown };
  try {
    payload = await response.json();
  } catch {
    return {
      ok: false,
      message: 'The lead service returned an invalid response. Please try again.',
    };
  }

  if (response.ok && (payload.ok === true || payload.success === true)) {
    let leadId: string | undefined =
      typeof payload.leadId === 'string' ? payload.leadId : undefined;
    let captureStatus =
      typeof payload.captureStatus === 'string' ? payload.captureStatus : undefined;
    if (payload.data && typeof payload.data === 'object') {
      const data = payload.data as Record<string, unknown>;
      if (!leadId && typeof data.leadId === 'string') leadId = data.leadId;
      if (!captureStatus && typeof data.captureStatus === 'string') captureStatus = data.captureStatus;
    }
    return {
      ok: true,
      message: typeof payload.message === 'string' ? payload.message : 'Inquiry received.',
      ...(leadId ? { leadId } : {}),
      ...(captureStatus ? { captureStatus } : {}),
      ...(typeof payload.correlationId === 'string' ? { correlationId: payload.correlationId } : {}),
    };
  }

  return {
    ok: false,
    message: typeof payload.message === 'string'
      ? payload.message
      : 'Unable to submit your inquiry right now. Please try again or use WhatsApp.',
  };
}
