import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner';
import BookingSummaryCard from '../components/BookingSummaryCard';
import DarshanServiceSelector from '../components/DarshanServiceSelector';
import LoadingSpinner from '../components/LoadingSpinner';
import PaymentMethodSelector from '../components/PaymentMethodSelector';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { getErrorMessage } from '../services/api';
import {
  createDarshanBooking,
  fetchAvailablePaymentMethods,
  markBookingPaymentFailed,
  retryBookingPayment,
  verifyBookingPayment,
} from '../services/bookingService';
import { fetchTempleDetails } from '../services/templeService';
import { formatCurrency, getTodayInputDate } from '../utils/formatters';
import { openRazorpayTestCheckout } from '../utils/razorpayCheckout';

const generateClientRequestId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

export default function BookingPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { t, translateReligion, translateCategory } = useLanguage();

  const [temple, setTemple] = useState(null);
  const [services, setServices] = useState([]);
  const [gatewayInfo, setGatewayInfo] = useState(null);
  const [preferredPaymentMethod, setPreferredPaymentMethod] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [darshanDate, setDarshanDate] = useState(getTodayInputDate());
  const [timeSlot, setTimeSlot] = useState('');
  const [ticketQuantity, setTicketQuantity] = useState(1);

  const [devoteeOverrides, setDevoteeOverrides] = useState({});
  const devoteeDetails = {
    fullName: devoteeOverrides.fullName ?? user?.name ?? '',
    email: devoteeOverrides.email ?? user?.email ?? '',
    phone: devoteeOverrides.phone ?? user?.phone ?? '',
    age: devoteeOverrides.age ?? '',
    idProofType: devoteeOverrides.idProofType ?? 'Aadhaar',
    idProofNumber: devoteeOverrides.idProofNumber ?? '',
  };

  const [bookingError, setBookingError] = useState('');
  const [paymentNotice, setPaymentNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [pendingBooking, setPendingBooking] = useState(null);

  // Prevents duplicate bookings from double-clicks or repeated submissions
  const submitLockRef = useRef(false);
  const clientRequestIdRef = useRef(generateClientRequestId());

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchTempleDetails(id),
      fetchAvailablePaymentMethods().catch(() => null),
    ])
      .then(([data, methodsData]) => {
        if (!active) return;
        setTemple(data.temple);
        if (methodsData) setGatewayInfo(methodsData);
        const list = data.darshanServices || [];
        setServices(list);
        if (list.length > 0) {
          setSelectedServiceId(list[0]._id);
          setTimeSlot(list[0].timeSlots?.[0] || '');
        }
        setError('');
      })
      .catch((err) => {
        if (active) {
          setError(getErrorMessage(err, t('details.loadError')));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, t]);

  const selectedService = useMemo(
    () => services.find((s) => s._id === selectedServiceId) || null,
    [services, selectedServiceId]
  );

  const isFreeSelection = Boolean(selectedService) && Number(selectedService.price) === 0;
  const estimatedTotal = useMemo(() => {
    if (!selectedService || Number(selectedService.price) === 0) return 0;
    const subtotal = Number(selectedService.price) * (Number(ticketQuantity) || 1);
    const fee = (subtotal * Number(selectedService.convenienceFeePercent ?? 5)) / 100;
    return Number((subtotal + fee).toFixed(2));
  }, [selectedService, ticketQuantity]);

  const handleSelectService = (service) => {
    setSelectedServiceId(service._id);
    setTimeSlot(service.timeSlots?.[0] || '');
    setBookingError('');
    setPaymentNotice('');
    setPendingBooking(null);
    clientRequestIdRef.current = generateClientRequestId();
  };

  const handleDetailChange = (e) => {
    setBookingError('');
    setDevoteeOverrides((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const launchPaymentCheckout = async (booking, paymentOrder) => {
    setPaymentNotice(t('booking.openingCheckout'));

    try {
      await openRazorpayTestCheckout({
        paymentOrder,
        booking,
        preferredMethod: preferredPaymentMethod,
        onSuccess: async (rzpResponse) => {
          setSubmitting(true);
          setPaymentNotice(t('booking.processingTestPayment'));
          try {
            const verified = await verifyBookingPayment(booking._id, rzpResponse);
            navigate(`/bookings/${verified.booking._id}/confirmation`, {
              state: { booking: verified.booking },
              replace: true,
            });
          } catch (verifyErr) {
            setPaymentNotice('');
            setBookingError(
              getErrorMessage(verifyErr, t('booking.errors.verifyFailed'))
            );
            setSubmitting(false);
            submitLockRef.current = false;
          }
        },
        onFailure: async (rzpError) => {
          try {
            const updated = await markBookingPaymentFailed(booking._id, {
              cancelled: false,
              code: rzpError?.code || 'PAYMENT_FAILED',
              reason: rzpError?.description || 'Test payment failed in Razorpay Checkout.',
            });
            setPendingBooking(updated);
          } catch {
            // Keep prior pending booking reference if update call also fails
          }
          setPaymentNotice('');
          setBookingError(rzpError?.description || t('booking.errors.paymentFailed'));
          setSubmitting(false);
          submitLockRef.current = false;
        },
        onDismiss: async () => {
          try {
            const updated = await markBookingPaymentFailed(booking._id, {
              cancelled: true,
              reason: 'Payment modal closed before completing checkout.',
            });
            setPendingBooking(updated);
          } catch {
            // Keep existing pending booking state for retry
          }
          setPaymentNotice('');
          setBookingError(t('booking.errors.paymentCancelled'));
          setSubmitting(false);
          submitLockRef.current = false;
        },
      });
    } catch (checkoutErr) {
      setPaymentNotice('');
      setBookingError(getErrorMessage(checkoutErr, t('booking.errors.paymentFailed')));
      setSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const handleRetryPendingPayment = async () => {
    if (!pendingBooking || submitLockRef.current || submitting) return;
    setBookingError('');
    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const retryResult = await retryBookingPayment(pendingBooking._id, {
        preferredPaymentMethod,
      });
      setPendingBooking(retryResult.booking);
      await launchPaymentCheckout(retryResult.booking, retryResult.paymentOrder);
    } catch (err) {
      setBookingError(getErrorMessage(err, t('booking.errors.paymentFailed')));
      setSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    if (submitLockRef.current || submitting) return;
    setBookingError('');
    setPaymentNotice('');

    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }

    if (!temple?.darshanAvailability || !selectedService) {
      setBookingError(t('booking.errors.notAvailable'));
      return;
    }

    if (!darshanDate || darshanDate < getTodayInputDate()) {
      setBookingError(t('booking.errors.futureDate'));
      return;
    }

    if (!timeSlot) {
      setBookingError(t('booking.errors.selectSlot'));
      return;
    }

    if (!devoteeDetails.fullName.trim() || !devoteeDetails.email.trim() || !devoteeDetails.phone.trim()) {
      setBookingError(t('booking.errors.visitorRequired'));
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const result = await createDarshanBooking({
        templeId: temple._id,
        darshanServiceId: selectedService._id,
        darshanDate,
        timeSlot,
        ticketQuantity: Number(ticketQuantity),
        devoteeDetails,
        preferredPaymentMethod: isFreeSelection ? undefined : preferredPaymentMethod,
        clientRequestId: clientRequestIdRef.current,
      });

      if (!result.requiresPayment) {
        navigate(`/bookings/${result.booking._id}/confirmation`, {
          state: { booking: result.booking },
          replace: true,
        });
        return;
      }

      setPendingBooking(result.booking);
      await launchPaymentCheckout(result.booking, result.paymentOrder);
    } catch (err) {
      setBookingError(getErrorMessage(err, t('booking.errors.verifyFailed')));
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="container py-5">
        <LoadingSpinner message={t('booking.loadingForm')} />
      </div>
    );
  }

  if (error || !temple) {
    return (
      <div className="container py-5">
        <AlertBanner message={error || t('details.notFound')} />
        <Link to="/temples" className="btn btn-de-primary">
          {t('common.backToDirectory')}
        </Link>
      </div>
    );
  }

  if (!temple.darshanAvailability || services.length === 0) {
    return (
      <div className="container py-5">
        <div className="card de-card rounded-4 p-4 p-md-5 text-center mx-auto" style={{ maxWidth: '640px' }}>
          <i className="bi bi-info-circle fs-1 text-warning mb-2" aria-hidden="true" />
          <h1 className="h4 fw-bold mb-2" style={{ color: 'var(--de-maroon)' }}>
            {t('booking.notEnabledTitle')}
          </h1>
          <p className="small text-muted mb-4">
            {t('booking.notEnabledDesc', { name: temple.name })}
          </p>
          <Link to={`/temples/${temple._id}`} className="btn btn-de-primary align-self-center">
            {t('booking.backToProfile')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container py-5">
      <nav aria-label="Breadcrumb" className="mb-3">
        <ol className="breadcrumb small">
          <li className="breadcrumb-item">
            <Link to="/">{t('nav.home')}</Link>
          </li>
          <li className="breadcrumb-item">
            <Link to="/temples">{t('nav.directory')}</Link>
          </li>
          <li className="breadcrumb-item">
            <Link to={`/temples/${temple._id}`}>{temple.name}</Link>
          </li>
          <li className="breadcrumb-item active" aria-current="page">
            {t('booking.breadcrumbBook')}
          </li>
        </ol>
      </nav>

      <div className="row g-4 align-items-start">
        <div className="col-lg-8">
          <div className="card de-card rounded-4 p-4 p-md-5">
            <div className="mb-4">
              <span className="badge rounded-pill de-badge-vip px-3 py-2 mb-2">
                {translateReligion(temple.religion)} &bull; {translateCategory(temple.category)}
              </span>
              <h1 className="h3 fw-bold mb-1" style={{ color: 'var(--de-maroon)' }}>
                {t('booking.heading', { name: temple.name })}
              </h1>
              <p className="small text-muted mb-0">
                {[temple.location?.city, temple.location?.state, temple.location?.country]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            </div>

            {temple.bookingInstructions && (
              <div className="alert alert-light border small mb-4">
                <strong>{t('booking.importantGuidelines')}</strong> {temple.bookingInstructions}
              </div>
            )}

            <AlertBanner message={bookingError} onClose={() => setBookingError('')} />
            <AlertBanner type="info" message={paymentNotice} />

            {pendingBooking && (
              <div className="alert alert-warning d-flex flex-wrap justify-content-between align-items-center gap-2 rounded-3 mb-4">
                <div className="small">
                  {t('booking.pendingBanner', { code: pendingBooking.bookingCode })}
                </div>
                <div className="d-flex gap-2">
                  <button
                    type="button"
                    className="btn btn-sm btn-warning fw-semibold text-dark"
                    disabled={submitting}
                    onClick={handleRetryPendingPayment}
                  >
                    {submitting ? t('booking.openingCheckout') : t('booking.retryTestPayment')}
                  </button>
                  <Link
                    to={`/bookings/${pendingBooking._id}/confirmation`}
                    className="btn btn-sm btn-outline-secondary"
                  >
                    {t('booking.bookingDetails')}
                  </Link>
                </div>
              </div>
            )}

            {!isAuthenticated && (
              <div className="alert alert-warning d-flex flex-wrap justify-content-between align-items-center gap-2 rounded-3 mb-4">
                <span className="small mb-0">{t('booking.signInNotice')}</span>
                <Link
                  to="/login"
                  state={{ from: location }}
                  className="btn btn-sm btn-de-primary"
                >
                  {t('booking.loginToContinue')}
                </Link>
              </div>
            )}

            <form onSubmit={handleBookingSubmit}>
              <DarshanServiceSelector
                services={services}
                selectedServiceId={selectedServiceId}
                onSelectService={handleSelectService}
              />

              <fieldset className="mb-4">
                <legend className="h5 fw-bold mb-3" style={{ color: 'var(--de-maroon)' }}>
                  {t('booking.step2Title')}
                </legend>
                <div className="row g-3">
                  <div className="col-md-4">
                    <label htmlFor="booking-date" className="form-label fw-semibold">
                      {t('booking.visitDate')} <span className="text-danger">*</span>
                    </label>
                    <input
                      id="booking-date"
                      name="darshanDate"
                      type="date"
                      className="form-control"
                      min={getTodayInputDate()}
                      required
                      value={darshanDate}
                      onChange={(e) => setDarshanDate(e.target.value)}
                    />
                  </div>

                  <div className="col-md-5">
                    <label htmlFor="booking-slot" className="form-label fw-semibold">
                      {t('booking.timeSlot')} <span className="text-danger">*</span>
                    </label>
                    <select
                      id="booking-slot"
                      name="timeSlot"
                      className="form-select"
                      required
                      value={timeSlot}
                      onChange={(e) => setTimeSlot(e.target.value)}
                    >
                      {(selectedService?.timeSlots || []).map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-md-3">
                    <label htmlFor="booking-qty" className="form-label fw-semibold">
                      {t('booking.visitors')} <span className="text-danger">*</span>
                    </label>
                    <select
                      id="booking-qty"
                      name="ticketQuantity"
                      className="form-select"
                      value={ticketQuantity}
                      onChange={(e) => setTicketQuantity(Number(e.target.value))}
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((qty) => (
                        <option key={qty} value={qty}>
                          {qty} {qty === 1 ? t('booking.visitorSingle') : t('booking.visitorPlural')}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </fieldset>

              <fieldset className="mb-4">
                <legend className="h5 fw-bold mb-3" style={{ color: 'var(--de-maroon)' }}>
                  {t('booking.step3Title')}
                </legend>
                <div className="row g-3">
                  <div className="col-md-6">
                    <label htmlFor="visitor-name" className="form-label fw-semibold">
                      {t('booking.primaryVisitorName')} <span className="text-danger">*</span>
                    </label>
                    <input
                      id="visitor-name"
                      name="fullName"
                      type="text"
                      className="form-control"
                      autoComplete="name"
                      required
                      minLength={2}
                      value={devoteeDetails.fullName}
                      onChange={handleDetailChange}
                    />
                  </div>

                  <div className="col-md-6">
                    <label htmlFor="visitor-email" className="form-label fw-semibold">
                      {t('booking.emailAddress')} <span className="text-danger">*</span>
                    </label>
                    <input
                      id="visitor-email"
                      name="email"
                      type="email"
                      className="form-control"
                      autoComplete="email"
                      dir="ltr"
                      required
                      value={devoteeDetails.email}
                      onChange={handleDetailChange}
                    />
                  </div>

                  <div className="col-md-4">
                    <label htmlFor="visitor-phone" className="form-label fw-semibold">
                      {t('booking.mobileNumber')} <span className="text-danger">*</span>
                    </label>
                    <input
                      id="visitor-phone"
                      name="phone"
                      type="tel"
                      className="form-control"
                      autoComplete="tel"
                      dir="ltr"
                      required
                      minLength={7}
                      value={devoteeDetails.phone}
                      onChange={handleDetailChange}
                    />
                  </div>

                  <div className="col-md-2">
                    <label htmlFor="visitor-age" className="form-label fw-semibold">
                      {t('booking.age')}
                    </label>
                    <input
                      id="visitor-age"
                      name="age"
                      type="number"
                      className="form-control"
                      min={1}
                      max={120}
                      value={devoteeDetails.age}
                      onChange={handleDetailChange}
                    />
                  </div>

                  <div className="col-md-3">
                    <label htmlFor="visitor-id-type" className="form-label fw-semibold">
                      {t('booking.idProofType')}
                    </label>
                    <select
                      id="visitor-id-type"
                      name="idProofType"
                      className="form-select"
                      value={devoteeDetails.idProofType}
                      onChange={handleDetailChange}
                    >
                      <option value="Aadhaar">{t('booking.idProofs.Aadhaar')}</option>
                      <option value="Passport">{t('booking.idProofs.Passport')}</option>
                      <option value="Voter ID">{t('booking.idProofs.Voter ID')}</option>
                      <option value="Driving License">{t('booking.idProofs.Driving License')}</option>
                      <option value="PAN">{t('booking.idProofs.PAN')}</option>
                    </select>
                  </div>

                  <div className="col-md-3">
                    <label htmlFor="visitor-id-num" className="form-label fw-semibold">
                      {t('booking.idNumber')}
                    </label>
                    <input
                      id="visitor-id-num"
                      name="idProofNumber"
                      type="text"
                      className="form-control"
                      placeholder={t('common.optional')}
                      value={devoteeDetails.idProofNumber}
                      onChange={handleDetailChange}
                    />
                  </div>
                </div>
              </fieldset>

              {!isFreeSelection && selectedService && (
                <PaymentMethodSelector
                  gatewayInfo={gatewayInfo}
                  selectedMethod={preferredPaymentMethod}
                  onSelectMethod={(method) => {
                    setPreferredPaymentMethod(method);
                    setBookingError('');
                  }}
                  disabled={submitting}
                />
              )}

              <button
                type={pendingBooking ? 'button' : 'submit'}
                className={`btn btn-lg w-100 rounded-3 ${
                  pendingBooking ? 'btn-warning text-dark fw-semibold' : 'btn-de-primary'
                }`}
                disabled={submitting || !selectedService}
                onClick={pendingBooking ? handleRetryPendingPayment : undefined}
              >
                {submitting
                  ? isFreeSelection
                    ? t('booking.confirmingFree')
                    : t('booking.processingTestPayment')
                  : !isAuthenticated
                    ? t('booking.signInToConfirm')
                    : pendingBooking
                      ? t('booking.retryAmount', {
                          amount: formatCurrency(pendingBooking.totalAmount),
                        })
                      : isFreeSelection
                        ? t('booking.confirmFreeBtn')
                        : t('booking.proceedPaymentBtn', {
                            amount: formatCurrency(estimatedTotal),
                          })}
              </button>
            </form>
          </div>
        </div>

        <div className="col-lg-4">
          <BookingSummaryCard
            templeName={temple.name}
            service={selectedService}
            ticketQuantity={ticketQuantity}
            darshanDate={darshanDate}
            timeSlot={timeSlot}
            preferredPaymentMethod={preferredPaymentMethod}
          />
        </div>
      </div>
    </div>
  );
}
