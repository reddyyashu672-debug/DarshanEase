import { useLanguage } from '../hooks/useLanguage';
import { formatCurrency } from '../utils/formatters';

export default function DarshanServiceSelector({
  services,
  selectedServiceId,
  onSelectService,
}) {
  const { t, translateDarshanType } = useLanguage();

  if (!services || services.length === 0) {
    return (
      <div className="alert alert-warning rounded-3">
        {t('booking.noServices')}
      </div>
    );
  }

  return (
    <fieldset className="mb-4">
      <legend className="h5 fw-bold mb-3" style={{ color: 'var(--de-maroon)' }}>
        {t('booking.step1Title')}
      </legend>
      <div className="row g-3">
        {services.map((service) => {
          const isChecked = selectedServiceId === service._id;
          const isVip = service.type === 'VIP';
          const isFree = Number(service.price) === 0;

          return (
            <div className="col-md-6" key={service._id}>
              <label
                htmlFor={`service-${service._id}`}
                className="card de-choice-card rounded-4 p-3 h-100 d-block"
              >
                <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                  <div className="form-check mb-0">
                    <input
                      className="form-check-input"
                      type="radio"
                      name="darshanServiceId"
                      id={`service-${service._id}`}
                      value={service._id}
                      checked={isChecked}
                      onChange={() => onSelectService(service)}
                    />
                    <span className="fw-bold ms-1" style={{ color: 'var(--de-maroon)' }}>
                      {service.name}
                    </span>
                  </div>
                  <div className="d-flex gap-1 flex-shrink-0">
                    <span
                      className={`badge rounded-pill ${
                        isFree ? 'bg-success' : 'bg-warning text-dark'
                      }`}
                    >
                      {isFree ? t('common.free') : t('common.paid')}
                    </span>
                    <span
                      className={`badge rounded-pill ${
                        isVip ? 'de-badge-vip' : 'de-badge-normal'
                      }`}
                    >
                      {translateDarshanType(service.type)}
                    </span>
                  </div>
                </div>

                {service.description && (
                  <p className="small text-secondary mb-3">{service.description}</p>
                )}

                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pt-2 border-top small">
                  <div>
                    {isFree ? (
                      <>
                        <strong className="fs-5 text-success">{t('common.free')}</strong>
                        <span className="text-muted"> ({t('details.noPaymentRequired')})</span>
                      </>
                    ) : (
                      <>
                        <strong className="fs-5" style={{ color: 'var(--de-maroon)' }}>
                          {formatCurrency(service.price)}
                        </strong>
                        <span className="text-muted"> {t('booking.perTicket')}</span>
                      </>
                    )}
                  </div>
                  <div className="text-muted">
                    <i className="bi bi-clock me-1" aria-hidden="true" />
                    {t('details.durationMins', { mins: service.durationMinutes || 60 })} &bull;{' '}
                    {t('booking.dailySlots', { count: service.availableSlots })}
                  </div>
                </div>
              </label>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
