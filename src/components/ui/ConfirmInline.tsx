import { Button } from './Button';

export interface ConfirmInlineProps {
  message?: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Accessible inline confirmation control that works identically in standard
 * browsers and sandboxed iframes where native window.confirm() is suppressed.
 */
export function ConfirmInline({
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  ariaLabel,
  disabled = false,
  className = '',
}: ConfirmInlineProps) {
  return (
    <div
      role="group"
      aria-label={ariaLabel ?? message ?? confirmLabel}
      className={`inline-flex flex-wrap items-center gap-2 ${className}`}
    >
      {message && <span className="text-xs text-[#991B1B] font-medium">{message}</span>}
      <Button variant="danger" size="sm" onClick={onConfirm} disabled={disabled}>
        {confirmLabel}
      </Button>
      <Button variant="ghost" size="sm" onClick={onCancel} disabled={disabled}>
        {cancelLabel}
      </Button>
    </div>
  );
}
