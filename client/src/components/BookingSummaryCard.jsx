import { useLanguage } from '../hooks/useLanguage';
import { formatCurrency } from '../utils/formatters';
import { PAYMENT_METHOD_LABELS } from '../utils/razorpayCheckout';

export default function BookingSummaryCard({
  templeName,
  service,
  ticketQuantity,
  darshanDate,
  timeSlot,
  preferredPaymentMethod = 'all',
}) {
  const { t, translateDarshanType, translatePaymentMethodLabel } = useLanguage();
  const pricePerTicket = service ? Number(service.price) || 0 : 0;
  const isFreeBooking = Boolean(service) && pricePerTicket === 0;
  const qty = Number(ticketQuantity) || 1;
  const feePercent = !service || isFreeBooking ? 0 : Number(service.convenienceFeePercent ?? 5);

  const subtotal = Number((pricePerTicket * qty).toFixed(2));
  const convenienceCharge = isFreeBooking
    ? 0
    : Number(((subtotal * feePercent) / 100).toFixed(2));
  const totalAmount = Number((subtotal + convenienceCharge).toFixed(2));

  return (
    <aside className="card de-card rounded-4 p-4 sticky-lg-top" style={{ top: '5.5rem' }}>
      <div className="d-flex justify-content-between align-items-center gap-2 mb-3">
        <h3 className="h5 fw-bold mb-0" style={{ color: 'var(--de-maroon)' }}>
          {t('booking.summaryTitle')}
        </h3>
        {service && (
          <span className={`badge rounded-pill ${isFreeBooking ? 'bg-success' : 'bg-warning text-dark'}`}>
            {isFreeBooking ? t('booking.freePass') : t('booking.paidPass')}
          </span>
        )}
      </div>

      <dl className="row small mb-3">
        <dt className="col-5 text-muted">{t('booking.templeLabel')}</dt>
        <dd className="col-7 fw-medium text-end">{templeName}</dd>

        <dt className="col-5 text-muted">{t('booking.darshanLabel')}</dt>
        <dd className="col-7 fw-medium text-end">
          {service
            ? `${service.name} (${translateDarshanType(service.type)})`
            : t('common.notSelected')}
        </dd>

        <dt className="col-5 text-muted">{t('booking.dateLabel')}</dt>
        <dd className="col-7 fw-medium text-end">
          {darshanDate || t('common.notSelected')}
        </dd>

        <dt className="col-5 text-muted">{t('booking.timeSlotLabel')}</dt>
        <dd className="col-7 fw-medium text-end">
          {timeSlot || t('common.notSelected')}
        </dd>

        {!isFreeBooking && service && (
          <>
            <dt className="col-5 text-muted">{t('booking.paymentMethodLabel')}</dt>
            <dd className="col-7 fw-medium text-end">
              {translatePaymentMethodLabel(
                preferredPaymentMethod,
                PAYMENT_METHOD_LABELS[preferredPaymentMethod] || 'Razorpay Checkout'
              )}
            </dd>
          </>
        )}
      </dl>

      <hr className="my-3" />

      {isFreeBooking ? (
        <div className="alert alert-success-subtle border border-success-subtle small rounded-3 py-2 px-3 mb-3">
          <i className="bi bi-patch-check-fill text-success me-2" aria-hidden="true" />
          {t('booking.freeEntryBanner')}
        </div>
      ) : (
        <>
          <div className="d-flex justify-content-between small mb-2">
            <span className="text-muted">
              {t('booking.ticketFare', { unit: formatCurrency(pricePerTicket), qty })}
            </span>
            <span className="fw-semibold">{formatCurrency(subtotal)}</span>
          </div>

          <div className="d-flex justify-content-between small mb-3">
            <span className="text-muted">
              {t('booking.convenienceCharges', { percent: feePercent })}
            </span>
            <span className="fw-semibold">{formatCurrency(convenienceCharge)}</span>
          </div>
        </>
      )}

      <div className="d-flex justify-content-between align-items-center pt-3 border-top">
        <span className="fw-bold fs-6" style={{ color: 'var(--de-maroon)' }}>
          {t('booking.totalPayable')}
        </span>
        <strong
          className={`fs-4 ${isFreeBooking ? 'text-success' : ''}`}
          style={isFreeBooking ? undefined : { color: 'var(--de-maroon)' }}
        >
          {isFreeBooking ? `${t('common.free')} (${formatCurrency(0)})` : formatCurrency(totalAmount)}
        </strong>
      </div>

      {!isFreeBooking && service && (
        <div className="mt-3 p-2 rounded-3 bg-light border small text-muted">
          <i className="bi bi-shield-check me-1 text-primary" aria-hidden="true" />
          {t('booking.razorpayNote')}
        </div>
      )}
    </aside>
  );
}
