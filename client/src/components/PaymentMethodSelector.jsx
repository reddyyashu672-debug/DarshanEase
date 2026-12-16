import { useLanguage } from '../hooks/useLanguage';

const DEFAULT_METHODS = [
  {
    id: 'all',
    label: 'All Supported Methods',
    subtitle: 'UPI, Debit/Credit Cards, Net Banking, Wallets & more in Razorpay',
    icon: 'bi-grid-fill',
    enabled: true,
  },
  {
    id: 'upi',
    label: 'UPI Payments',
    subtitle: 'PhonePe, Google Pay (GPay), Paytm, BHIM & UPI QR',
    apps: ['PhonePe', 'Google Pay', 'Paytm', 'BHIM UPI', 'Any UPI ID / QR'],
    icon: 'bi-upc-scan',
    enabled: true,
  },
  {
    id: 'debit_card',
    label: 'Debit Cards',
    subtitle: 'Visa, Mastercard, RuPay & Maestro Debit Cards',
    icon: 'bi-credit-card',
    enabled: true,
  },
  {
    id: 'credit_card',
    label: 'Credit Cards',
    subtitle: 'Visa, Mastercard, RuPay, Diners & Amex Credit Cards',
    icon: 'bi-credit-card-2-front',
    enabled: true,
  },
  {
    id: 'netbanking',
    label: 'Net Banking',
    subtitle: 'Major Indian banks (SBI, HDFC, ICICI, Axis, Kotak & more)',
    icon: 'bi-bank',
    enabled: true,
  },
  {
    id: 'wallet',
    label: 'Wallets & Other Methods',
    subtitle: 'Supported mobile wallets, EMI & Pay Later options',
    icon: 'bi-wallet2',
    enabled: true,
  },
];

export default function PaymentMethodSelector({
  gatewayInfo,
  selectedMethod,
  onSelectMethod,
  disabled = false,
  compact = false,
}) {
  const { t, translatePaymentMethodLabel, translatePaymentMethodSubtitle } = useLanguage();
  const configured = gatewayInfo ? gatewayInfo.configured : true;
  const methods = gatewayInfo?.methods?.length ? gatewayInfo.methods : DEFAULT_METHODS;

  return (
    <fieldset className={compact ? 'mb-3' : 'mb-4'} disabled={disabled}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <legend className={`${compact ? 'h6' : 'h5'} fw-bold mb-0`} style={{ color: 'var(--de-maroon)' }}>
          {compact ? t('payment.legendCompact') : t('payment.legendStep4')}
        </legend>
        <span
          className={`badge rounded-pill ${
            configured ? 'bg-info-subtle text-info-emphasis border border-info-subtle' : 'bg-warning-subtle text-warning-emphasis border border-warning-subtle'
          }`}
        >
          {configured ? t('payment.testModeVerified') : t('payment.testModePending')}
        </span>
      </div>

      {!configured && gatewayInfo?.message && (
        <div className="alert alert-warning small rounded-3 py-2 px-3 mb-3">
          <i className="bi bi-exclamation-triangle me-2" aria-hidden="true" />
          {gatewayInfo.message}
        </div>
      )}

      {configured && gatewayInfo?.source === 'razorpay_methods_api' && (
        <p className="small text-muted mb-3">
          {t('payment.liveMethodsNote')}
        </p>
      )}

      <div className="row g-2">
        {methods.map((method) => {
          const isChecked = selectedMethod === method.id;
          const isUnavailableInLiveAccount = configured && method.enabled === false;
          const label = translatePaymentMethodLabel(method.id, method.label);
          const subtitle = translatePaymentMethodSubtitle(method.id, method.subtitle);

          return (
            <div className={compact ? 'col-sm-6' : 'col-md-6'} key={method.id}>
              <label
                htmlFor={`pay-method-${method.id}`}
                className={`card de-choice-card rounded-3 p-3 h-100 d-block ${
                  isUnavailableInLiveAccount ? 'opacity-75 bg-light' : ''
                }`}
                style={{ cursor: isUnavailableInLiveAccount ? 'not-allowed' : 'pointer' }}
              >
                <div className="d-flex justify-content-between align-items-start gap-2">
                  <div className="form-check mb-0">
                    <input
                      className="form-check-input"
                      type="radio"
                      name="preferredPaymentMethod"
                      id={`pay-method-${method.id}`}
                      value={method.id}
                      checked={isChecked}
                      disabled={isUnavailableInLiveAccount || disabled}
                      onChange={() => onSelectMethod(method.id)}
                    />
                    <span className="fw-semibold ms-1" style={{ color: 'var(--de-maroon)' }}>
                      <i className={`bi ${method.icon || 'bi-wallet2'} me-1`} aria-hidden="true" />
                      {label}
                    </span>
                  </div>

                  {configured && (
                    <span
                      className={`badge rounded-pill ${
                        isUnavailableInLiveAccount ? 'bg-secondary-subtle text-secondary-emphasis' : 'bg-success-subtle text-success-emphasis'
                      }`}
                    >
                      {isUnavailableInLiveAccount ? t('payment.notEnabled') : t('payment.enabled')}
                    </span>
                  )}
                </div>

                <p className="small text-muted mb-0 mt-1">{subtitle}</p>

                {Array.isArray(method.apps) && method.apps.length > 0 && (
                  <div className="d-flex flex-wrap gap-1 mt-2">
                    {method.apps.slice(0, 5).map((app) => (
                      <span
                        key={app}
                        className="badge bg-light text-dark border fw-normal"
                        style={{ fontSize: '0.7rem' }}
                      >
                        {app}
                      </span>
                    ))}
                  </div>
                )}

                {method.banksCount > 0 && (
                  <div className="small text-secondary mt-2" style={{ fontSize: '0.75rem' }}>
                    {t('payment.banksEnabled', { count: method.banksCount })}
                    {method.sampleBanks?.length ? ` (${method.sampleBanks.slice(0, 3).join(', ')}...)` : ''}
                  </div>
                )}

                {Array.isArray(method.wallets) && method.wallets.length > 0 && (
                  <div className="small text-secondary mt-2" style={{ fontSize: '0.75rem' }}>
                    {t('payment.walletsLabel')} {method.wallets.join(', ')}
                    {method.emiEnabled ? ' • EMI' : ''}
                    {method.paylaterEnabled ? ' • Pay Later' : ''}
                  </div>
                )}
              </label>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
