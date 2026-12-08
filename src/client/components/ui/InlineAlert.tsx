interface InlineAlertProps {
  variant?: "error" | "warning";
  message: string;
}

export function InlineAlert({ variant = "error", message }: InlineAlertProps) {
  return (
    <div
      className={`ui-alert ui-alert--${variant}`}
      role="alert"
      aria-live="assertive"
    >
      {message}
    </div>
  );
}
