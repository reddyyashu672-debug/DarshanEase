import { Link } from 'react-router-dom';
import { useLanguage } from '../hooks/useLanguage';
import { formatCurrency, resolveImageUrl } from '../utils/formatters';
import TiltCard3D from './TiltCard3D';

export default function TempleCard({ temple }) {
  const { t, translateReligion, translateCategory, translateDarshanType } = useLanguage();
  const imageSrc = resolveImageUrl(temple.images?.[0]);
  const summary = temple.darshanSummary || {};
  const availableTypes = summary.availableTypes || [];
  const locationLine = [
    temple.location?.city,
    temple.location?.state,
    temple.location?.country,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <TiltCard3D as="article" className="h-100">
      <img
        src={imageSrc}
        alt={`${temple.name} - ${temple.location?.city || temple.location?.country || ''}`}
        className="de-temple-img"
        loading="lazy"
      />
      <div className="card-body d-flex flex-column p-4">
        <div className="d-flex flex-wrap gap-1 mb-2">
          {temple.religion && (
            <span className="badge rounded-pill bg-light text-dark border">
              {translateReligion(temple.religion)}
            </span>
          )}
          {temple.darshanAvailability ? (
            <span className="badge rounded-pill de-badge-normal">
              {t('common.onlineBooking')}
            </span>
          ) : (
            <span className="badge rounded-pill bg-secondary-subtle text-secondary-emphasis">
              {t('common.directoryInfo')}
            </span>
          )}
          {availableTypes.includes('VIP') && (
            <span className="badge rounded-pill de-badge-vip">
              {translateDarshanType('VIP')}
            </span>
          )}
        </div>

        <h3 className="h5 fw-bold mb-1" style={{ color: 'var(--de-maroon)' }}>
          {temple.name}
        </h3>

        {temple.deity ? (
          <p className="small fw-medium mb-1" style={{ color: 'var(--de-saffron-dark)' }}>
            <i className="bi bi-stars me-1" aria-hidden="true" />
            {temple.deity}
          </p>
        ) : (
          temple.category && (
            <p className="small fw-medium mb-1" style={{ color: 'var(--de-saffron-dark)' }}>
              <i className="bi bi-bank me-1" aria-hidden="true" />
              {translateCategory(temple.category)}
            </p>
          )
        )}

        <p className="small text-muted mb-2">
          <i className="bi bi-geo-alt-fill me-1 text-danger" aria-hidden="true" />
          {locationLine}
        </p>

        <p className="small text-secondary mb-3 flex-grow-1">
          {temple.description?.length > 110
            ? `${temple.description.slice(0, 110)}...`
            : temple.description || t('details.verifiedDescDefault')}
        </p>

        <div className="border-top pt-3 mt-auto d-flex justify-content-between align-items-center gap-2">
          <div>
            {temple.darshanAvailability &&
            summary.startingPrice !== null &&
            summary.startingPrice !== undefined ? (
              Number(summary.startingPrice) === 0 ? (
                <>
                  <span className="d-block small text-muted">{t('common.entryFee')}</span>
                  <strong className="fs-6 text-success">
                    {t('common.freeEntry')} ({formatCurrency(0)})
                  </strong>
                </>
              ) : (
                <>
                  <span className="d-block small text-muted">{t('common.startingFrom')}</span>
                  <strong className="fs-6" style={{ color: 'var(--de-maroon)' }}>
                    {formatCurrency(summary.startingPrice)}
                  </strong>
                </>
              )
            ) : (
              <>
                <span className="d-block small text-muted">{t('common.visitorGuide')}</span>
                <strong className="small" style={{ color: 'var(--de-maroon)' }}>
                  {t('common.detailsAndMap')}
                </strong>
              </>
            )}
          </div>
          <Link
            to={`/temples/${temple._id}`}
            className="btn btn-de-primary btn-sm px-3 py-2 rounded-3"
          >
            {temple.darshanAvailability ? t('common.viewAndBook') : t('common.explore')}
            <span className="visually-hidden"> {temple.name}</span>
          </Link>
        </div>
      </div>
    </TiltCard3D>
  );
}
