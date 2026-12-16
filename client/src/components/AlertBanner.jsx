export default function AlertBanner({ type = 'danger', message, onClose }) {
  if (!message) return null;

  const iconClass =
    type === 'success'
      ? 'bi-check-circle-fill'
      : type === 'warning'
        ? 'bi-exclamation-triangle-fill'
        : 'bi-exclamation-octagon-fill';

  return (
    <div
      className={`alert alert-${type} d-flex align-items-center justify-content-between gap-2 rounded-3`}
      role={type === 'danger' ? 'alert' : 'status'}
      aria-live="polite"
    >
      <div className="d-flex align-items-center gap-2">
        <i className={`bi ${iconClass}`} aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onClose && (
        <button
          type="button"
          className="btn-close"
          aria-label="Dismiss message"
          onClick={onClose}
        />
      )}
    </div>
  );
}
