export interface EnvValidationReport {
  whatsappFallbackLink: string;
  supabaseConfigured: boolean;
  supabasePartial: boolean;
  supabaseInvalidSecretPrefix: boolean;
  supabaseMissingVars: string[];
}

const DEFAULT_WHATSAPP_FALLBACK_LINK = 'https://wa.link/iyy808';

export function resolveSafeWhatsAppLink(raw?: string | null): string {
  const candidate = (raw || '').trim();
  if (!candidate) return DEFAULT_WHATSAPP_FALLBACK_LINK;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Fall back to official store personal WhatsApp link
  }
  return DEFAULT_WHATSAPP_FALLBACK_LINK;
}

export function isValidSupabaseSecretKey(key: string | undefined): boolean {
  if (!key) return false;
  const trimmed = key.trim();
  return trimmed.startsWith('sb_secret_') && trimmed.length > 'sb_secret_'.length;
}

export function isValidSupabaseUrl(raw: string | undefined): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateEnvironment(): EnvValidationReport {
  const whatsappFallbackLink = resolveSafeWhatsAppLink(
    process.env.WHATSAPP_FALLBACK_LINK
  );

  const supabaseUrl = process.env.SUPABASE_URL?.trim() || '';
  const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY?.trim() || '';
  const supabaseBucket = process.env.SUPABASE_STORAGE_BUCKET?.trim() || '';

  const anySupabaseSet = Boolean(
    supabaseUrl || supabaseSecretKey || supabaseBucket
  );
  const supabaseMissingVars: string[] = [];

  if (!supabaseUrl) supabaseMissingVars.push('SUPABASE_URL');
  if (!supabaseSecretKey) supabaseMissingVars.push('SUPABASE_SECRET_KEY');
  if (!supabaseBucket) supabaseMissingVars.push('SUPABASE_STORAGE_BUCKET');

  const supabaseInvalidSecretPrefix = Boolean(
    supabaseSecretKey && !isValidSupabaseSecretKey(supabaseSecretKey)
  );

  const supabaseConfigured = Boolean(
    isValidSupabaseUrl(supabaseUrl) &&
      isValidSupabaseSecretKey(supabaseSecretKey) &&
      supabaseBucket
  );

  return {
    whatsappFallbackLink,
    supabaseConfigured,
    supabasePartial: anySupabaseSet && !supabaseConfigured,
    supabaseInvalidSecretPrefix,
    supabaseMissingVars,
  };
}
