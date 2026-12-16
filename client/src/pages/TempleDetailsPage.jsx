import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner';
import LoadingSpinner from '../components/LoadingSpinner';
import TempleMap from '../components/TempleMap';
import { useLanguage } from '../hooks/useLanguage';
import { getErrorMessage } from '../services/api';
import { fetchTempleDetails } from '../services/templeService';
import { formatCurrency, resolveImageUrl } from '../utils/formatters';
import { supportsWebGL } from '../utils/webgl';

export default function TempleDetailsPage() {
  const { t, translateReligion, translateCategory, translateDarshanType } = useLanguage();
  const { id } = useParams();
  const [temple, setTemple] = useState(null);
  const [services, setServices] = useState([]);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [webglSupported] = useState(() => supportsWebGL());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchTempleDetails(id)
      .then((data) => {
        if (!active) return;
        setTemple(data.temple);
        setServices(data.darshanServices || []);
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

  if (loading) {
    return (
      <div className="container py-5">
        <LoadingSpinner message={t('details.loadingProfile')} />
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

  const images =
    temple.images && temple.images.length > 0
      ? temple.images
      : ['/favicon.svg'];
  const mainImage = resolveImageUrl(images[activeImageIdx] || images[0]);
  const hasCoordinates =
    typeof temple.location?.latitude === 'number' &&
    typeof temple.location?.longitude === 'number';
  const hasTimings =
    temple.timings?.openingTime ||
    temple.timings?.closingTime ||
    temple.timings?.openingHoursRaw;
  const fullLocation = [
    temple.location?.address,
    temple.location?.city,
    temple.location?.state,
    temple.location?.country,
    temple.location?.pincode,
  ]
    .filter(Boolean)
    .join(', ');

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
          {temple.location?.country && (
            <li className="breadcrumb-item">
              <Link to={`/temples?country=${encodeURIComponent(temple.location.country)}`}>
                {temple.location.country}
              </Link>
            </li>
          )}
          <li className="breadcrumb-item active" aria-current="page">
            {temple.name}
          </li>
        </ol>
      </nav>

      {/* Community Privacy Notice */}
      {(temple.communityPrivacy?.isSensitiveLocation ||
        temple.communityPrivacy?.restrictedAccess) && (
        <div className="alert alert-warning rounded-4 border-warning mb-4" role="note">
          <h2 className="h6 fw-bold mb-1">
            <i className="bi bi-shield-exclamation me-2" aria-hidden="true" />
            {t('details.privacyTitle')}
          </h2>
          <p className="small mb-0">
            {temple.communityPrivacy.privacyNotice || t('details.privacyDefault')}
          </p>
        </div>
      )}

      {/* Stage 1 — Destination Photo Preview Card */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="card de-card rounded-4 overflow-hidden mb-4"
      >
        <div className="row g-0">
          <div className="col-lg-6 position-relative">
            {webglSupported ? (
              <Link
                to={`/temples/${temple._id}/3d?img=${activeImageIdx}`}
                className="d-block position-relative text-decoration-none"
                aria-label={`${temple.name} — ${t('details.spatial3D')}`}
                title={t('details.spatial3D')}
              >
                <img
                  src={mainImage}
                  alt={temple.name}
                  className="de-temple-detail-img h-100"
                />
                <div
                  className="position-absolute bottom-0 start-0 end-0 p-3 d-flex flex-wrap justify-content-between align-items-center gap-2"
                  style={{
                    background:
                      'linear-gradient(0deg, rgba(20, 8, 10, 0.86) 0%, rgba(20, 8, 10, 0.4) 65%, transparent 100%)',
                  }}
                >
                  <span className="badge rounded-pill de-hero-badge px-3 py-2">
                    <i className="bi bi-camera me-1" aria-hidden="true" />
                    {t('details.verifiedPhoto')}
                  </span>
                  <span className="btn btn-de-saffron btn-sm rounded-pill px-3 py-2 shadow">
                    <i className="bi bi-box me-1" aria-hidden="true" />
                    {t('details.spatial3D')}
                  </span>
                </div>
              </Link>
            ) : (
              <div className="position-relative">
                <img
                  src={mainImage}
                  alt={temple.name}
                  className="de-temple-detail-img h-100"
                />
                <div
                  className="position-absolute bottom-0 start-0 end-0 p-3 d-flex justify-content-between align-items-center gap-2"
                  style={{
                    background:
                      'linear-gradient(0deg, rgba(20, 8, 10, 0.86) 0%, rgba(20, 8, 10, 0.4) 65%, transparent 100%)',
                  }}
                >
                  <span className="badge rounded-pill de-hero-badge px-3 py-2">
                    {t('details.verifiedPhoto')}
                  </span>
                  <span className="badge bg-dark text-light border px-3 py-2">
                    {t('details.twoDModeBadge')}
                  </span>
                </div>
              </div>
            )}

            {images.length > 1 && (
              <div className="d-flex gap-2 p-2 bg-light border-top">
                {images.map((img, idx) => (
                  <button
                    key={img + idx}
                    type="button"
                    className={`btn p-0 border-2 ${
                      idx === activeImageIdx ? 'border-warning' : 'border-transparent'
                    }`}
                    onClick={() => setActiveImageIdx(idx)}
                  >
                    <img
                      src={resolveImageUrl(img)}
                      alt={`${temple.name} ${idx + 1}`}
                      style={{ width: '76px', height: '50px', objectFit: 'cover' }}
                      className="rounded"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="col-lg-6 p-4 p-md-5 d-flex flex-column justify-content-center">
            <div className="d-flex flex-wrap gap-2 mb-2">
              {temple.religion && (
                <span className="badge rounded-pill de-badge-vip px-3 py-2">
                  {translateReligion(temple.religion)}
                </span>
              )}
              {temple.category && (
                <span className="badge rounded-pill bg-light text-dark border px-3 py-2">
                  {translateCategory(temple.category)}
                </span>
              )}
              {temple.verificationStatus === 'verified' && (
                <span className="badge rounded-pill de-badge-normal px-3 py-2">
                  <i className="bi bi-patch-check-fill me-1" aria-hidden="true" />
                  {t('common.verified')}
                </span>
              )}
            </div>

            <h1 className="h2 fw-bold mb-2" style={{ color: 'var(--de-maroon)' }}>
              {temple.name}
            </h1>

            {(temple.deity || temple.tradition) && (
              <p className="small fw-semibold mb-3" style={{ color: 'var(--de-saffron-dark)' }}>
                {[temple.tradition, temple.deity].filter(Boolean).join(' • ')}
              </p>
            )}

            <p className="text-secondary mb-4">
              {temple.description || t('details.verifiedDescDefault')}
            </p>

            <div className="row g-3 small">
              <div className="col-sm-6">
                <div className="p-3 rounded-3 border bg-white h-100">
                  <strong className="d-block mb-1" style={{ color: 'var(--de-maroon)' }}>
                    <i className="bi bi-geo-alt-fill text-danger me-1" aria-hidden="true" />
                    {t('details.locationHeading')}
                  </strong>
                  <span>{fullLocation || t('details.locationFallback')}</span>
                </div>
              </div>

              <div className="col-sm-6">
                <div className="p-3 rounded-3 border bg-white h-100">
                  <strong className="d-block mb-1" style={{ color: 'var(--de-maroon)' }}>
                    <i className="bi bi-clock-fill text-warning me-1" aria-hidden="true" />
                    {t('details.visitingHours')}
                  </strong>
                  {hasTimings ? (
                    <>
                      {temple.timings.openingTime && (
                        <span className="d-block">
                          {temple.timings.openingTime} &ndash; {temple.timings.closingTime}
                        </span>
                      )}
                      {temple.timings.openingHoursRaw && (
                        <span className="d-block text-muted">
                          {temple.timings.openingHoursRaw}
                        </span>
                      )}
                      {temple.timings.morningSlot && (
                        <span className="d-block text-muted">
                          {t('details.morning')}: {temple.timings.morningSlot}
                        </span>
                      )}
                      {temple.timings.eveningSlot && (
                        <span className="d-block text-muted">
                          {t('details.evening')}: {temple.timings.eveningSlot}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-muted">{t('details.timingsFallback')}</span>
                  )}
                  {temple.timings?.weeklyHolidays?.length > 0 && (
                    <span className="d-block text-danger mt-1">
                      {t('details.closed')}: {temple.timings.weeklyHolidays.join(', ')}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* History, Guidelines, Accessibility, Contact & Map */}
      <div className="row g-4 mb-5">
        <div className="col-lg-7 d-grid gap-4">
          {temple.history && (
            <section className="card de-card rounded-4 p-4">
              <h2 className="h5 fw-bold mb-2" style={{ color: 'var(--de-maroon)' }}>
                {t('details.historyTitle')}
              </h2>
              <p className="mb-0 text-secondary">{temple.history}</p>
            </section>
          )}

          {(temple.visitorGuidelines || temple.bookingInstructions) && (
            <section className="card de-card rounded-4 p-4">
              <h2 className="h5 fw-bold mb-2" style={{ color: 'var(--de-maroon)' }}>
                {t('details.guidelinesTitle')}
              </h2>
              {temple.visitorGuidelines && (
                <p className="mb-2 text-secondary">{temple.visitorGuidelines}</p>
              )}
              {temple.bookingInstructions && (
                <p className="mb-0 small text-muted">
                  <strong>{t('details.bookingInstructions')}</strong> {temple.bookingInstructions}
                </p>
              )}
            </section>
          )}

          <section className="card de-card rounded-4 p-4">
            <h2 className="h5 fw-bold mb-3" style={{ color: 'var(--de-maroon)' }}>
              {t('details.accessibilityTitle')}
            </h2>
            <div className="d-flex flex-wrap gap-2 mb-3">
              {temple.accessibility?.wheelchairAccessible && (
                <span className="badge bg-light text-dark border px-3 py-2">
                  <i className="bi bi-person-wheelchair me-1" aria-hidden="true" />
                  {t('details.wheelchair')}
                </span>
              )}
              {temple.accessibility?.rampsOrElevators && (
                <span className="badge bg-light text-dark border px-3 py-2">
                  {t('details.rampsElevators')}
                </span>
              )}
              {temple.accessibility?.audioGuide && (
                <span className="badge bg-light text-dark border px-3 py-2">
                  {t('details.audioGuide')}
                </span>
              )}
              {temple.accessibility?.parkingAvailable && (
                <span className="badge bg-light text-dark border px-3 py-2">
                  {t('details.parking')}
                </span>
              )}
              {(temple.otherServices || []).map((svc) => (
                <span key={svc} className="badge de-badge-normal px-3 py-2">
                  {svc}
                </span>
              ))}
            </div>

            {temple.accessibility?.notes && (
              <p className="small text-muted mb-3">{temple.accessibility.notes}</p>
            )}

            <div className="small d-grid gap-1 text-secondary">
              {temple.officialWebsite && (
                <div>
                  <strong>{t('details.officialWebsite')}</strong>{' '}
                  <a href={temple.officialWebsite} target="_blank" rel="noreferrer">
                    {temple.officialWebsite}
                  </a>
                </div>
              )}
              {temple.contact?.phone && (
                <div>
                  <strong>{t('details.phone')}</strong>{' '}
                  <span dir="ltr">{temple.contact.phone}</span>
                </div>
              )}
              {temple.contact?.email && (
                <div>
                  <strong>{t('details.email')}</strong>{' '}
                  <span dir="ltr">{temple.contact.email}</span>
                </div>
              )}
              {temple.source?.name && (
                <div className="text-muted mt-1">
                  <strong>{t('details.sourceAttribution')}</strong> {temple.source.name}
                </div>
              )}
            </div>
          </section>
        </div>

        <div className="col-lg-5 d-grid gap-4">
          {/* Interactive Map Location + Directions */}
          <section className="card de-card rounded-4 p-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="h5 fw-bold mb-0" style={{ color: 'var(--de-maroon)' }}>
                {t('details.mapLocation')}
              </h2>
              {hasCoordinates && (
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${temple.location.latitude},${temple.location.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-sm btn-de-outline"
                >
                  <i className="bi bi-sign-turn-right me-1" aria-hidden="true" />
                  {t('common.getDirections')}
                </a>
              )}
            </div>

            {hasCoordinates ? (
              <TempleMap temples={[temple]} height="280px" singleZoom={14} />
            ) : (
              <p className="small text-muted mb-0">{t('details.noCoordinates')}</p>
            )}
          </section>

          {/* Darshan Categories & Online Booking Callout */}
          <section className="card de-card rounded-4 p-4">
            <h2 className="h5 fw-bold mb-3" style={{ color: 'var(--de-maroon)' }}>
              {t('details.passesHeading')}
            </h2>

            {temple.darshanAvailability && services.length > 0 ? (
              <>
                <div className="d-grid gap-2 mb-3">
                  {services.map((svc) => {
                    const isFree = Number(svc.price) === 0;
                    return (
                      <div
                        key={svc._id}
                        className="p-3 rounded-3 border bg-white d-flex justify-content-between align-items-center gap-2"
                      >
                        <div>
                          <div className="d-flex align-items-center gap-2">
                            <strong style={{ color: 'var(--de-maroon)' }}>
                              {svc.name}
                            </strong>
                            <span className={`badge rounded-pill ${isFree ? 'bg-success' : 'bg-warning text-dark'}`}>
                              {isFree ? t('common.free') : t('common.paid')}
                            </span>
                          </div>
                          <span className="small text-muted">
                            {translateDarshanType(svc.type)} &bull;{' '}
                            {t('details.durationMins', { mins: svc.durationMinutes })}
                            {isFree ? ` • ${t('details.noPaymentRequired')}` : ''}
                          </span>
                        </div>
                        <strong
                          className={`fs-5 ${isFree ? 'text-success' : ''}`}
                          style={isFree ? undefined : { color: 'var(--de-maroon)' }}
                        >
                          {isFree ? `${t('common.free')} (${formatCurrency(0)})` : formatCurrency(svc.price)}
                        </strong>
                      </div>
                    );
                  })}
                </div>

                <Link
                  to={`/temples/${temple._id}/book`}
                  className="btn btn-de-primary btn-lg w-100 rounded-3"
                >
                  <i className="bi bi-calendar2-check me-2" aria-hidden="true" />
                  {t('details.proceedToBook')}
                </Link>
              </>
            ) : (
              <div className="alert alert-light border small mb-0">
                <i className="bi bi-info-circle me-2 text-warning" aria-hidden="true" />
                {t('details.bookingDisabledNotice')}
                {temple.officialWebsite && (
                  <span>
                    {' '}
                    {t('details.visitOfficialPrefix')}{' '}
                    <a href={temple.officialWebsite} target="_blank" rel="noreferrer">
                      {t('details.visitOfficialLink')}
                    </a>{' '}
                    {t('details.visitOfficialSuffix')}
                  </span>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
