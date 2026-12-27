export interface ClipboardCopyResult {
  ok: boolean;
  method: 'clipboard' | 'fallback' | 'failed';
}

/**
 * Copies text to the clipboard using the async Clipboard API when available,
 * with a hidden-textarea execCommand('copy') fallback for restricted iframes.
 * Never throws or silently swallows failures — always reports ok/method.
 */
export async function copyTextToClipboard(text: string): Promise<ClipboardCopyResult> {
  if (typeof text !== 'string') {
    return { ok: false, method: 'failed' };
  }

  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      await navigator.clipboard.writeText(text);
      return { ok: true, method: 'clipboard' };
    }
  } catch {
    // Fall through to execCommand fallback below.
  }

  try {
    if (typeof document === 'undefined' || !document.body) {
      return { ok: false, method: 'failed' };
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied =
      typeof document.execCommand === 'function' ? document.execCommand('copy') : false;
    textarea.remove();
    return copied ? { ok: true, method: 'fallback' } : { ok: false, method: 'failed' };
  } catch {
    return { ok: false, method: 'failed' };
  }
}
