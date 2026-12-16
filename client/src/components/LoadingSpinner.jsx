import { useLanguage } from '../hooks/useLanguage';

export default function LoadingSpinner({ message }) {
  const { t } = useLanguage();
  return (
    <div className="text-center py-5" role="status" aria-live="polite">
      <div
        className="spinner-border"
        style={{ color: 'var(--de-maroon)', width: '2.5rem', height: '2.5rem' }}
        aria-hidden="true"
      />
      <p className="mt-3 mb-0 text-muted fw-medium">{message || t('common.loading')}</p>
    </div>
  );
}
