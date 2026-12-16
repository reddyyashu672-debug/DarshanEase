import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner';
import LoadingSpinner from '../components/LoadingSpinner';
import PaymentMethodSelector from '../components/PaymentMethodSelector';
import { useLanguage } from '../hooks/useLanguage';
import { getErrorMessage } from '../services/api';
import {
  fetchAvailablePaymentMethods,
  fetchBookingById,
  markBookingPaymentFailed,
  retryBookingPayment,
  verifyBookingPass,
  verifyBookingPayment,
} from '../services/bookingService';
import {
  downloadBookingPdf,
  generateBookingQrDataUrl,
  isPassIssued,
} from '../utils/bookingPdf';
import { formatCurrency, formatDate } from '../utils/formatters';
import { openRazorpayTestCheckout } from '../utils/razorpayCheckout';

export default function BookingConfirmationPage() {
  const { id } = useParams();
  const location = useLocation();
  const { t, languageInfo, translateBookingStatus, translateDarshanType } = useLanguage();

  const [booking, setBooking] = useState(location.state?.booking || null);
  const [gatewayInfo, setGatewayInfo] = useState(null);
  const [selectedMethod, setSelectedMethod] = useState(
    location.state?.booking?.payment?.preferredMethod || 'all'
  );
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [verifyingQr, setVerifyingQr] = useState(false);
  const [verifyResult, setVerifyResult] = useState(null);
  const [loading, setLoading] = useState(!location.state?.booking);
  const [error, setError] = useState('');
  const [paymentMessage, setPaymentMessage] = useState('');
  const [retryingPayment, setRetryingPayment] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchBookingById(id),
      fetchAvailablePaymentMethods().catch(() => null),
    ])
      .then(([fetched, methodsData]) => {
        if (!active) return;
        setBooking(fetched);
        if (fetched?.payment?.preferredMethod) {
          setSelectedMethod(fetched.payment.preferredMethod);
        }
        if (methodsData) setGatewayInfo(methodsData);
      })
      .catch((err) => {
        if (active) {
          setError(getErrorMessage(err, t('confirmation.notFound')));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, t]);

  const passIssued = isPassIssued(booking);

  useEffect(() => {
    let active = true;
    if (!passIssued) {
      return undefined;
    }

    generateBookingQrDataUrl(booking)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [booking, passIssued]);

  const handleDownloadPdf = async () => {
    if (!booking || !passIssued || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      await downloadBookingPdf(booking);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to generate PDF pass.'));
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleVerifyQr = async () => {
    if (!booking || !passIssued || verifyingQr) return;
    setVerifyingQr(true);
    try {
      const res = await verifyBookingPass({
        qrPayload: booking.qrPayload,
        bookingCode: booking.bookingCode,
        verificationRef: booking.verificationToken,
      });
      setVerifyResult(res);
    } catch (err) {
      setVerifyResult({
        valid: false,
        reason: getErrorMessage(err, 'Unable to verify QR pass.'),
      });
    } finally {
      setVerifyingQr(false);
    }
  };

  const handleRetryPayment = async () => {
    if (!booking || retryingPayment) return;
    setError('');
    setPaymentMessage('');
    setRetryingPayment(true);
    try {
      const retryResult = await retryBookingPayment(booking._id, {
        preferredPaymentMethod: selectedMethod,
      });
      setBooking(retryResult.booking);

      await openRazorpayTestCheckout({
        paymentOrder: retryResult.paymentOrder,
        booking: retryResult.booking,
        preferredMethod: selectedMethod,
        onSuccess: async (rzpResponse) => {
          try {
            const verified = await verifyBookingPayment(booking._id, rzpResponse);
            setBooking(verified.booking);
            setPaymentMessage(t('confirmation.verifiedToast'));
          } catch (verifyErr) {
            setError(
              getErrorMessage(verifyErr, t('booking.errors.verifyFailed'))
            );
          } finally {
            setRetryingPayment(false);
          }
        },
        onFailure: async (rzpError) => {
          try {
            const updated = await markBookingPaymentFailed(booking._id, {
              cancelled: false,
              code: rzpError?.code || 'PAYMENT_FAILED',
              reason: rzpError?.description || 'Test payment failed in Razorpay Checkout.',
            });
            setBooking(updated);
          } catch {
            // Preserve current screen state
          }
          setError(rzpError?.description || t('booking.errors.paymentFailed'));
          setRetryingPayment(false);
        },
        onDismiss: async () => {
          try {
            const updated = await markBookingPaymentFailed(booking._id, {
              cancelled: true,
              reason: 'Payment modal closed before completion.',
            });
            setBooking(updated);
          } catch {
            // Preserve current screen state
          }
          setError(t('booking.errors.paymentCancelled'));
          setRetryingPayment(false);
        },
      });
    } catch (err) {
      setError(getErrorMessage(err, t('booking.errors.paymentFailed')));
      setRetryingPayment(false);
    }
  };

  if (loading) {
    return (
      <div className="container py-5">
        <LoadingSpinner message={t('confirmation.loading')} />
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="container py-5">
        <AlertBanner message={error || t('confirmation.notFound')} />
        <Link to="/bookings" className="btn btn-de-primary">
          {t('confirmation.goToBookings')}
        </Link>
      </div>
    );
  }

  const isFree = booking.isFreeBooking || Number(booking.totalAmount) === 0;
  const isPendingOrFailed = ['PendingPayment', 'PaymentFailed'].includes(booking.status);
  const placeLocation = [
    booking.temple?.location?.city,
    booking.temple?.location?.state,
    booking.temple?.location?.country,
  ]
    .filter(Boolean)
    .join(', ');

  const headerStyle =
    booking.status === 'Cancelled'
      ? { background: '#6c757d' }
      : booking.status === 'PaymentFailed'
        ? { background: 'linear-gradient(90deg, #7f1d1d, #b91c1c)' }
        : booking.status === 'PendingPayment'
          ? { background: 'linear-gradient(90deg, #92400e, #b45309)' }
          : { background: 'linear-gradient(90deg, var(--de-maroon-dark), var(--de-maroon))' };

  const headerIcon =
    booking.status === 'Cancelled'
      ? 'bi-x-circle-fill'
      : booking.status === 'PaymentFailed'
        ? 'bi-exclamation-triangle-fill text-warning'
        : booking.status === 'PendingPayment'
          ? 'bi-hourglass-split text-warning'
          : 'bi-check-circle-fill text-warning';

  const headerTitle =
    booking.status === 'Cancelled'
      ? t('confirmation.titleCancelled')
      : booking.status === 'PaymentFailed'
        ? t('confirmation.titlePaymentFailed')
        : booking.status === 'PendingPayment'
          ? t('confirmation.titlePendingPayment')
          : isFree
            ? t('confirmation.titleFreeConfirmed')
            : t('confirmation.titlePaidConfirmed');

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-lg-9">
          <AlertBanner type="success" message={paymentMessage} onClose={() => setPaymentMessage('')} />
          <AlertBanner message={error} onClose={() => setError('')} />

          <div className="card de-card rounded-4 overflow-hidden">
            <div className="p-4 text-center text-white" style={headerStyle}>
              <i className={`bi ${headerIcon} fs-1 mb-2 d-block`} aria-hidden="true" />
              <h1 className="h3 fw-bold mb-1">{headerTitle}</h1>
              <p className="mb-0 small opacity-90">
                {t('confirmation.uniqueBookingId')}{' '}
                <strong dir="ltr">{booking.bookingCode}</strong>
                {booking.verificationToken && passIssued && (
                  <span>
                    {' '}
                    &bull; {t('confirmation.verificationRef')}{' '}
                    <strong dir="ltr">{booking.verificationToken}</strong>
                  </span>
                )}
              </p>
            </div>

            <div className="p-4 p-md-5">
              {isPendingOrFailed && (
                <div className="alert alert-warning rounded-3 mb-4 p-3 p-md-4">
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
                    <div className="small">
                      <strong>
                        {booking.status === 'PaymentFailed'
                          ? t('confirmation.testFailedNote')
                          : t('confirmation.awaitingVerifyNote')}
                      </strong>
                      {booking.payment?.failureReason && (
                        <div className="text-muted mt-1">{booking.payment.failureReason}</div>
                      )}
                      <div className="text-muted mt-1">{t('confirmation.passLockNote')}</div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-warning fw-semibold text-dark"
                      disabled={retryingPayment}
                      onClick={handleRetryPayment}
                    >
                      <i className="bi bi-credit-card me-2" aria-hidden="true" />
                      {retryingPayment
                        ? t('confirmation.openingRazorpay')
                        : t('confirmation.completePaymentBtn', {
                            amount: formatCurrency(booking.totalAmount),
                          })}
                    </button>
                  </div>

                  <div className="bg-white rounded-3 p-3 border">
                    <PaymentMethodSelector
                      gatewayInfo={gatewayInfo}
                      selectedMethod={selectedMethod}
                      onSelectMethod={setSelectedMethod}
                      disabled={retryingPayment}
                      compact
                    />
                  </div>
                </div>
              )}

              <div className="row g-4 align-items-center mb-4">
                <div className="col-md-8">
                  <div className="row g-4">
                    <div className="col-sm-6">
                      <h2 className="h6 text-uppercase text-muted fw-bold mb-2">
                        {t('confirmation.sacredPlaceAndSlot')}
                      </h2>
                      <p className="fw-bold fs-5 mb-1" style={{ color: 'var(--de-maroon)' }}>
                        {booking.temple?.name}
                      </p>
                      <p className="small text-muted mb-2">{placeLocation}</p>
                      <div className="small d-grid gap-1">
                        <div>
                          <strong>{t('confirmation.categoryLabel')}</strong> {booking.darshanService?.name} (
                          <span
                            className={`badge ${
                              booking.darshanType === 'VIP'
                                ? 'de-badge-vip'
                                : 'de-badge-normal'
                            }`}
                          >
                            {translateDarshanType(booking.darshanType)}
                          </span>
                          )
                        </div>
                        <div>
                          <strong>{t('confirmation.bookingModeLabel')}</strong>{' '}
                          <span
                            className={`badge ${
                              isFree ? 'bg-success' : 'bg-info text-dark'
                            }`}
                          >
                            {isFree ? t('confirmation.freeMode') : t('confirmation.paidMode')}
                          </span>
                        </div>
                        <div>
                          <strong>{t('confirmation.visitDateLabel')}</strong>{' '}
                          {formatDate(booking.darshanDate, languageInfo.locale)}
                        </div>
                        <div>
                          <strong>{t('confirmation.timeSlotLabel')}</strong> {booking.timeSlot}
                        </div>
                        <div>
                          <strong>{t('confirmation.visitorsLabel')}</strong> {booking.ticketQuantity}
                        </div>
                      </div>
                    </div>

                    <div className="col-sm-6">
                      <h2 className="h6 text-uppercase text-muted fw-bold mb-2">
                        {t('confirmation.visitorDetailsTitle')}
                      </h2>
                      <div className="small d-grid gap-1">
                        <div>
                          <strong>{t('confirmation.nameLabel')}</strong> {booking.devoteeDetails?.fullName}
                        </div>
                        <div>
                          <strong>{t('confirmation.emailLabel')}</strong>{' '}
                          <span dir="ltr">{booking.devoteeDetails?.email}</span>
                        </div>
                        <div>
                          <strong>{t('confirmation.phoneLabel')}</strong>{' '}
                          <span dir="ltr">{booking.devoteeDetails?.phone}</span>
                        </div>
                        {booking.devoteeDetails?.age && (
                          <div>
                            <strong>{t('confirmation.ageLabel')}</strong> {booking.devoteeDetails.age}
                          </div>
                        )}
                        <div>
                          <strong>{t('confirmation.idProofLabel')}</strong>{' '}
                          {t(`booking.idProofs.${booking.devoteeDetails?.idProofType}`) ||
                            booking.devoteeDetails?.idProofType}
                          {booking.devoteeDetails?.idProofNumber
                            ? ` (${booking.devoteeDetails.idProofNumber})`
                            : ''}
                        </div>
                        <div>
                          <strong>{t('confirmation.bookingStatusLabel')}</strong>{' '}
                          <span
                            className={`badge ${
                              booking.status === 'Confirmed'
                                ? 'bg-success'
                                : booking.status === 'PendingPayment'
                                  ? 'bg-warning text-dark'
                                  : booking.status === 'PaymentFailed'
                                    ? 'bg-danger'
                                    : booking.status === 'Cancelled'
                                      ? 'bg-secondary'
                                      : 'bg-primary'
                            }`}
                          >
                            {translateBookingStatus(booking.status)}
                          </span>
                        </div>
                        <div>
                          <strong>{t('confirmation.paymentStatusLabel')}</strong>{' '}
                          <span className="fw-semibold">
                            {isFree
                              ? translateBookingStatus('NotRequiredFree')
                              : translateBookingStatus(booking.payment?.paymentStatus || 'Pending')}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="col-md-4 text-center">
                  <div className="p-3 rounded-4 border bg-white d-inline-block w-100">
                    {passIssued ? (
                      <>
                        {qrDataUrl ? (
                          <img
                            src={qrDataUrl}
                            alt={`QR pass ${booking.bookingCode}`}
                            style={{ width: '168px', height: '168px' }}
                          />
                        ) : (
                          <div
                            className="d-flex align-items-center justify-content-center text-muted small mx-auto"
                            style={{ width: '168px', height: '168px' }}
                          >
                            {t('confirmation.generatingQr')}
                          </div>
                        )}
                        <div className="small fw-semibold mt-2" style={{ color: 'var(--de-maroon)' }}>
                          {t('confirmation.gateVerificationQr')}
                        </div>
                        <div className="text-muted mb-2" style={{ fontSize: '0.72rem' }} dir="ltr">
                          {booking.bookingCode}
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-success w-100 de-no-print"
                          onClick={handleVerifyQr}
                          disabled={verifyingQr}
                        >
                          <i className="bi bi-qr-code-scan me-1" aria-hidden="true" />
                          {verifyingQr ? t('confirmation.verifyingQrBtn') : t('confirmation.verifyQrBtn')}
                        </button>
                        {verifyResult && (
                          <div
                            className={`small mt-2 p-2 rounded-2 ${
                              verifyResult.valid
                                ? 'bg-success-subtle text-success-emphasis'
                                : 'bg-danger-subtle text-danger-emphasis'
                            }`}
                            role="status"
                          >
                            {verifyResult.reason}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="py-4 px-2 text-muted small">
                        <i className="bi bi-lock-fill fs-2 d-block mb-2 text-secondary" aria-hidden="true" />
                        <strong className="d-block text-dark mb-1">
                          {t('confirmation.qrPassLocked')}
                        </strong>
                        {t('confirmation.qrLockHint')}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-3 border bg-white mb-4">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h2 className="h6 text-uppercase text-muted fw-bold mb-0">
                    {isFree
                      ? t('confirmation.freeBreakdownTitle')
                      : t('confirmation.paidBreakdownTitle')}
                  </h2>
                  <span className={`badge ${isFree ? 'bg-success' : 'bg-light text-dark border'}`}>
                    {isFree
                      ? t('common.freeEntry')
                      : `${t('confirmation.statusPrefix')} ${translateBookingStatus(
                          booking.payment?.paymentStatus || 'Pending'
                        )}`}
                  </span>
                </div>

                {isFree ? (
                  <div className="d-flex justify-content-between fw-bold">
                    <span style={{ color: 'var(--de-maroon)' }}>{t('booking.totalPayable')}</span>
                    <span className="text-success">
                      {t('common.free')} ({formatCurrency(0)})
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="d-flex justify-content-between small mb-2">
                      <span>
                        {t('confirmation.ticketsRow', {
                          unit: formatCurrency(booking.pricePerTicket),
                          qty: booking.ticketQuantity,
                        })}
                      </span>
                      <span>{formatCurrency(booking.subtotal)}</span>
                    </div>
                    <div className="d-flex justify-content-between small mb-2">
                      <span>{t('confirmation.convenienceRow')}</span>
                      <span>{formatCurrency(booking.convenienceCharge)}</span>
                    </div>
                    <div className="d-flex justify-content-between fw-bold border-top pt-2 mt-2">
                      <span style={{ color: 'var(--de-maroon)' }}>
                        {booking.payment?.paymentStatus === 'Paid'
                          ? t('confirmation.totalPaid')
                          : t('confirmation.totalAmount')}
                      </span>
                      <span style={{ color: 'var(--de-maroon)' }}>
                        {formatCurrency(booking.totalAmount)}
                      </span>
                    </div>
                    {(booking.payment?.methodLabel ||
                      booking.payment?.razorpayOrderId ||
                      booking.payment?.razorpayPaymentId) && (
                      <div className="small text-muted border-top mt-2 pt-2 d-flex flex-wrap gap-3">
                        {booking.payment?.methodLabel && (
                          <span>
                            <strong>{t('confirmation.paymentMethodRow')}</strong>{' '}
                            {booking.payment.methodLabel}
                          </span>
                        )}
                        {booking.payment?.razorpayOrderId && (
                          <span dir="ltr">
                            {t('confirmation.orderId')} {booking.payment.razorpayOrderId}
                          </span>
                        )}
                        {booking.payment?.razorpayPaymentId && (
                          <span dir="ltr">
                            {t('confirmation.paymentId')} {booking.payment.razorpayPaymentId}
                          </span>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="d-flex flex-wrap gap-2 justify-content-between de-no-print">
                <div className="d-flex flex-wrap gap-2">
                  {passIssued && (
                    <>
                      <button
                        type="button"
                        className="btn btn-de-primary"
                        onClick={handleDownloadPdf}
                        disabled={downloadingPdf}
                      >
                        <i className="bi bi-file-earmark-pdf me-1" aria-hidden="true" />
                        {downloadingPdf
                          ? t('confirmation.preparingPdf')
                          : t('confirmation.downloadPdfBtn')}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        onClick={() => window.print()}
                      >
                        <i className="bi bi-printer me-1" aria-hidden="true" />
                        {t('common.print')}
                      </button>
                    </>
                  )}
                </div>

                <div className="d-flex flex-wrap gap-2">
                  <Link to="/bookings" className="btn btn-de-outline">
                    {t('nav.myBookings')}
                  </Link>
                  <Link to="/temples" className="btn btn-light border">
                    {t('common.exploreDirectory')}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
