import { isSafeHttpOrRelativeUrl } from './sanitize';

export const DEFAULT_WHATSAPP_LINK = 'https://wa.link/iyy808';
const RESOLVED_PERSONAL_WHATSAPP_BASE =
  'https://api.whatsapp.com/send?phone=5521992530940';

export function resolveWhatsAppLink(url?: string | null): string {
  if (url && isSafeHttpOrRelativeUrl(url) && !url.startsWith('/')) {
    return url.trim();
  }
  return DEFAULT_WHATSAPP_LINK;
}

export function buildAutoMessageWhatsAppUrl(
  baseOrDispatchUrl: string | null | undefined,
  messageText: string
): string {
  const cleanCandidate = resolveWhatsAppLink(baseOrDispatchUrl);
  const trimmedMsg = (messageText || '').trim();

  try {
    const parsed = new URL(cleanCandidate);

    if (
      parsed.hostname.includes('whatsapp.com') ||
      parsed.hostname.includes('wa.me')
    ) {
      if (trimmedMsg) {
        parsed.searchParams.set('text', trimmedMsg);
      }
      return parsed.toString();
    }

    // wa.link shortlinks drop query parameters during 301 redirect;
    // when running without server redirect resolution, target its resolved personal WhatsApp endpoint directly.
    if (cleanCandidate === DEFAULT_WHATSAPP_LINK) {
      const target = new URL(RESOLVED_PERSONAL_WHATSAPP_BASE);
      if (trimmedMsg) {
        target.searchParams.set('text', trimmedMsg);
      }
      return target.toString();
    }
  } catch {
    // Fall back cleanly below
  }

  const fallbackTarget = new URL(RESOLVED_PERSONAL_WHATSAPP_BASE);
  if (trimmedMsg) {
    fallbackTarget.searchParams.set('text', trimmedMsg);
  }
  return fallbackTarget.toString();
}
