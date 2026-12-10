import { isSafeHttpOrRelativeUrl } from './sanitize';

export const DEFAULT_WHATSAPP_LINK = 'https://wa.link/iyy808';

export function resolveWhatsAppLink(url?: string | null): string {
  if (url && isSafeHttpOrRelativeUrl(url) && !url.startsWith('/')) {
    return url.trim();
  }
  return DEFAULT_WHATSAPP_LINK;
}

export async function loadImageAsFile(
  url: string,
  filename: string
): Promise<File | null> {
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    const mimeType =
      blob.type && blob.type.startsWith('image/') ? blob.type : 'image/png';
    const ext =
      mimeType === 'image/jpeg'
        ? 'jpg'
        : mimeType === 'image/webp'
          ? 'webp'
          : 'png';
    const safeBase = filename.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]/g, '-');
    const finalName = `${safeBase || 'alves-street-peca'}.${ext}`;
    return new File([blob], finalName, { type: mimeType });
  } catch {
    return null;
  }
}

export function canShareFilesWithNavigator(
  files: File[],
  text: string
): boolean {
  if (
    files.length === 0 ||
    typeof navigator === 'undefined' ||
    typeof navigator.share !== 'function' ||
    typeof navigator.canShare !== 'function'
  ) {
    return false;
  }

  try {
    return navigator.canShare({ files, text });
  } catch {
    return false;
  }
}

export async function shareOrderViaNative(params: {
  title: string;
  text: string;
  files: File[];
}): Promise<'shared' | 'aborted' | 'unsupported'> {
  if (!canShareFilesWithNavigator(params.files, params.text)) {
    return 'unsupported';
  }

  try {
    await navigator.share({
      title: params.title,
      text: params.text,
      files: params.files,
    });
    return 'shared';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return 'aborted';
    }
    return 'unsupported';
  }
}

export function triggerFileDownload(
  file: File | null,
  fallbackUrl: string,
  filename: string
): void {
  const link = document.createElement('a');
  let objectUrl: string | null = null;

  if (file) {
    objectUrl = URL.createObjectURL(file);
    link.href = objectUrl;
    link.download = file.name || filename;
  } else {
    link.href = fallbackUrl;
    link.download = filename;
  }

  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  if (objectUrl) {
    window.setTimeout(() => URL.revokeObjectURL(objectUrl!), 1500);
  }
}

export async function copyOrderMessageToClipboard(
  text: string
): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
