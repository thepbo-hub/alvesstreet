export type CookieConsentStatus = 'accepted' | 'rejected' | null;

export interface CookieConsentRecord {
  status: Exclude<CookieConsentStatus, null>;
  updatedAt: string;
}

export const COOKIE_CONSENT_KEY = 'alves_street_cookie_consent_v1';

export function readCookieConsent(): CookieConsentRecord | null {
  try {
    const raw = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CookieConsentRecord>;
    if (parsed.status === 'accepted' || parsed.status === 'rejected') {
      return {
        status: parsed.status,
        updatedAt:
          typeof parsed.updatedAt === 'string'
            ? parsed.updatedAt
            : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCookieConsent(
  status: 'accepted' | 'rejected'
): CookieConsentRecord {
  const record: CookieConsentRecord = {
    status,
    updatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors cleanly
  }

  if (status === 'accepted') {
    initOptionalTrackingIfConsented();
  }
  return record;
}

/**
 * Central LGPD gate: no analytics, pixel or optional script is ever loaded
 * unless the visitor explicitly chooses "accepted".
 * Currently this site runs zero third-party analytics/pixels by design.
 */
export function initOptionalTrackingIfConsented(): void {
  const current = readCookieConsent();
  if (!current || current.status !== 'accepted') return;
  // Placeholder hook: optional non-essential analytics/pixel would only be
  // mounted dynamically here if explicitly configured in the future.
}
