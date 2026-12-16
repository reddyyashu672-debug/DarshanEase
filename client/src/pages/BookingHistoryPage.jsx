import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner';
import LoadingSpinner from '../components/LoadingSpinner';
import { useLanguage } from '../hooks/useLanguage';
import { getErrorMessage } from '../services/api';
import { cancelDarshanBooking, fetchMyBookings } from '../services/bookingService';
import { isPassIssued, downloadBookingPdf } from '../utils/bookingPdf';
import { formatCurrency, formatDate } from '../utils/formatters';

export default function BookingHistoryPage() {
  const { t, languageInfo, translateBookingStatus, translateDarshanType } = useLanguage();
  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [cancellingId, setCancellingId] = useState('');
  const [downloadingId, setDownloadingId] = useState('');

  useEffect(() => {
    let active = true;
    fetchMyBookings(statusFilter ? { status: statusFilter } : {})
      .then((data) => {
        if (!active) return;
        setBookings(data.bookings || []);
        setError('');
      })
      .catch((err) => {
        if (active) {
          setError(getErrorMessage(err, t('history.loading')));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [statusFilter, t]);

  const handleCancel = async (bookingId) => {
    setFeedback('');
    setError('');
    setCancellingId(bookingId);
    try {
      const updated = await cancelDarshanBooking(bookingId);
      setFeedback(t('history.cancelledSuccess'));
      setBookings((prev) =>
        statusFilter && statusFilter !== updated.status
          ? prev.filter((item) => item._id !== bookingId)
          : prev.map((item) => (item._id === bookingId ? updated : item))
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to cancel booking.'));
    } finally {
      setCancellingId('');
    }
  };

  const handleDownloadPdf = async (booking) => {
    setDownloadingId(booking._id);
    try {
      await downloadBookingPdf(booking);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to generate PDF confirmation.'));
    } finally {
      setDownloadingId('');
    }
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'Confirmed':
        return 'bg-success';
      case 'PendingPayment':
        return 'bg-warning text-dark';
      case 'PaymentFailed':
        return 'bg-danger';
      case 'Cancelled':
        return 'bg-secondary';
      default:
        return 'bg-primary';
    }
  };

  return (
    <div className="container py-5">
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
        <div>
          <h1 className="fw-bold mb-2" style={{ color: 'var(--de-maroon)' }}>
            {t('history.title')}
          </h1>
          <div className="de-gold-divider" />
        </div>

        <div className="d-flex align-items-center gap-2">
          <label htmlFor="booking-status-filter" className="small fw-semibold text-muted">
            {t('history.filterLabel')}
          </label>
          <select
            id="booking-status-filter"
            className="form-select form-select-sm"
            style={{ width: 'auto' }}
            value={statusFilter}
            onChange={(e) => {
              setLoading(true);
              setStatusFilter(e.target.value);
            }}
          >
            <option value="">{t('history.allBookings')}</option>
            <option value="Confirmed">{translateBookingStatus('Confirmed')}</option>
            <option value="PendingPayment">{translateBookingStatus('PendingPayment')}</option>
            <option value="PaymentFailed">{translateBookingStatus('PaymentFailed')}</option>
            <option value="Cancelled">{translateBookingStatus('Cancelled')}</option>
            <option value="Completed">{translateBookingStatus('Completed')}</option>
          </select>
        </div>
      </div>

      <AlertBanner type="success" message={feedback} onClose={() => setFeedback('')} />
      <AlertBanner message={error} onClose={() => setError('')} />

      {loading ? (
        <LoadingSpinner message={t('history.loading')} />
      ) : bookings.length === 0 ? (
        <div className="card de-card rounded-4 p-5 text-center">
          <i className="bi bi-ticket-detailed fs-1 text-muted mb-2" aria-hidden="true" />
          <h2 className="h5 fw-bold" style={{ color: 'var(--de-maroon)' }}>
            {t('history.emptyTitle')}
          </h2>
          <p className="small text-muted mb-3">{t('history.emptyDesc')}</p>
          <Link to="/temples" className="btn btn-de-primary align-self-center">
            {t('history.exploreAndBook')}
          </Link>
        </div>
      ) : (
        <div className="row g-3">
          {bookings.map((booking) => {
            const isFree = booking.isFreeBooking || Number(booking.totalAmount) === 0;
            const passReady = isPassIssued(booking);
            const canRetryPayment =
              !isFree &&
              ['PendingPayment', 'PaymentFailed'].includes(booking.status);

            return (
              <div className="col-12" key={booking._id}>
                <article className="card de-card rounded-4 p-4">
                  <div className="row g-3 align-items-center">
                    <div className="col-lg-5">
                      <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                        <span className="badge bg-light text-dark border" dir="ltr">
                          {booking.bookingCode}
                        </span>
                        <span
                          className={`badge ${
                            isFree ? 'bg-success-subtle text-success-emphasis border border-success-subtle' : 'bg-info-subtle text-info-emphasis border border-info-subtle'
                          }`}
                        >
                          {isFree ? t('history.freePassBadge') : t('history.paidPassBadge')}
                        </span>
                        <span
                          className={`badge ${
                            booking.darshanType === 'VIP'
                              ? 'de-badge-vip'
                              : 'de-badge-normal'
                          }`}
                        >
                          {translateDarshanType(booking.darshanType)}
                        </span>
                        <span className={`badge ${getStatusBadgeClass(booking.status)}`}>
                          {translateBookingStatus(booking.status)}
                        </span>
                      </div>
                      <h2 className="h5 fw-bold mb-1" style={{ color: 'var(--de-maroon)' }}>
                        {booking.temple?.name}
                      </h2>
                      <p className="small text-muted mb-0">
                        <i className="bi bi-geo-alt me-1" aria-hidden="true" />
                        {[booking.temple?.location?.city, booking.temple?.location?.country]
                          .filter(Boolean)
                          .join(', ')}
                      </p>
                    </div>

                    <div className="col-sm-6 col-lg-3 small">
                      <div>
                        <strong>{t('history.dateLabel')}</strong>{' '}
                        {formatDate(booking.darshanDate, languageInfo.locale)}
                      </div>
                      <div>
                        <strong>{t('history.slotLabel')}</strong> {booking.timeSlot}
                      </div>
                      <div>
                        <strong>{t('history.visitorsLabel')}</strong> {booking.ticketQuantity} &bull;{' '}
                        {booking.devoteeDetails?.fullName}
                      </div>
                      {!isFree && booking.payment?.methodLabel && (
                        <div>
                          <strong>{t('history.methodLabel')}</strong> {booking.payment.methodLabel}
                        </div>
                      )}
                    </div>

                    <div className="col-sm-6 col-lg-2 text-lg-end">
                      <span className="d-block small text-muted">
                        {isFree
                          ? t('common.entryFee')
                          : booking.payment?.paymentStatus === 'Paid'
                            ? t('history.paidTestLabel')
                            : t('history.payableLabel')}
                      </span>
                      <strong
                        className={`fs-5 ${isFree ? 'text-success' : ''}`}
                        style={isFree ? undefined : { color: 'var(--de-maroon)' }}
                      >
                        {isFree ? t('common.free') : formatCurrency(booking.totalAmount)}
                      </strong>
                    </div>

                    <div className="col-lg-2 d-flex flex-lg-column gap-2 justify-content-end">
                      {passReady ? (
                        <>
                          <Link
                            to={`/bookings/${booking._id}/confirmation`}
                            className="btn btn-sm btn-de-outline"
                          >
                            {t('history.viewQrPass')}
                          </Link>
                          <button
                            type="button"
                            className="btn btn-sm btn-light border"
                            disabled={downloadingId === booking._id}
                            onClick={() => handleDownloadPdf(booking)}
                          >
                            <i className="bi bi-file-earmark-pdf me-1" aria-hidden="true" />
                            {downloadingId === booking._id
                              ? t('history.preparingPdf')
                              : t('history.pdfBtn')}
                          </button>
                        </>
                      ) : canRetryPayment ? (
                        <Link
                          to={`/bookings/${booking._id}/confirmation`}
                          className="btn btn-sm btn-warning text-dark fw-semibold"
                        >
                          <i className="bi bi-credit-card me-1" aria-hidden="true" />
                          {t('history.completePayment')}
                        </Link>
                      ) : (
                        <Link
                          to={`/bookings/${booking._id}/confirmation`}
                          className="btn btn-sm btn-outline-secondary"
                        >
                          {t('history.viewDetails')}
                        </Link>
                      )}

                      {['Confirmed', 'PendingPayment', 'PaymentFailed'].includes(booking.status) && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          disabled={cancellingId === booking._id}
                          onClick={() => handleCancel(booking._id)}
                        >
                          {cancellingId === booking._id
                            ? t('common.cancelling')
                            : t('common.cancel')}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
