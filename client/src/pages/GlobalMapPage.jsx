import { Suspense, lazy, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner';
import Canvas3DBoundary from '../components/Canvas3DBoundary';
import LoadingSpinner from '../components/LoadingSpinner';
import TempleMap from '../components/TempleMap';
import { useLanguage } from '../hooks/useLanguage';
import { getErrorMessage } from '../services/api';
import {
  fetchMapTemples,
  fetchNearbyPlaces,
  fetchSacredTaxonomy,
} from '../services/templeService';
import { supportsWebGL } from '../utils/webgl';

const PilgrimageGlobe3D = lazy(() => import('../components/three/PilgrimageGlobe3D'));

export default function GlobalMapPage() {
  const { t, translateReligion } = useLanguage();
  const [temples, setTemples] = useState([]);
  const [nearbyPlaces, setNearbyPlaces] = useState([]);
  const [religions, setReligions] = useState([]);
  const [filters, setFilters] = useState({
    search: '',
    religion: '',
    country: '',
    bookableOnly: '',
  });
  const [loading, setLoading] = useState(true);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [error, setError] = useState('');
  const [nearbyStatus, setNearbyStatus] = useState('');
  const [webglSupported] = useState(() => supportsWebGL());
  const [mapMode, setMapMode] = useState('2d');

  useEffect(() => {
    let active = true;
    Promise.all([fetchMapTemples({}), fetchSacredTaxonomy()])
      .then(([mapList, tax]) => {
        if (!active) return;
        setTemples(mapList || []);
        setReligions(tax?.religions || []);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Unable to load map locations.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleApplyMapFilters = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const list = await fetchMapTemples(filters);
      setTemples(list || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to filter map markers.'));
    } finally {
      setLoading(false);
    }
  };

  const handleFindNearby = () => {
    if (!navigator.geolocation) {
      setNearbyStatus(t('mapPage.geoUnsupported'));
      return;
    }

    setNearbyLoading(true);
    setNearbyStatus(t('mapPage.detectingLocation'));
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const list = await fetchNearbyPlaces({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            radiusKm: 500,
            religion: filters.religion,
            limit: 12,
          });
          setNearbyPlaces(list || []);
          setNearbyStatus(
            list && list.length > 0
              ? t('mapPage.nearbyFound', { count: list.length })
              : t('mapPage.nearbyNone')
          );
        } catch (err) {
          setNearbyStatus(getErrorMessage(err, 'Unable to fetch nearby sacred places.'));
        } finally {
          setNearbyLoading(false);
        }
      },
      () => {
        setNearbyLoading(false);
        setNearbyStatus(t('mapPage.geoDenied'));
      }
    );
  };

  return (
    <div className="container py-5">
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
        <div>
          <h1 className="fw-bold mb-2" style={{ color: 'var(--de-maroon)' }}>
            {t('mapPage.title')}
          </h1>
          <p className="text-muted mb-2">{t('mapPage.subtitle')}</p>
          <div className="de-gold-divider" />
        </div>

        <div className="d-flex flex-wrap gap-2">
          {webglSupported && (
            <div className="btn-group" role="group" aria-label="Map visualization mode">
              <button
                type="button"
                className={`btn ${mapMode === '2d' ? 'btn-de-primary' : 'btn-outline-secondary'}`}
                onClick={() => setMapMode('2d')}
              >
                <i className="bi bi-map me-1" aria-hidden="true" />
                {t('mapPage.twoDMap')}
              </button>
              <button
                type="button"
                className={`btn ${mapMode === '3d' ? 'btn-de-primary' : 'btn-outline-secondary'}`}
                onClick={() => setMapMode('3d')}
              >
                <i className="bi bi-globe2 me-1" aria-hidden="true" />
                {t('mapPage.threeDGlobe')}
              </button>
            </div>
          )}

          <button
            type="button"
            className="btn btn-de-saffron"
            onClick={handleFindNearby}
            disabled={nearbyLoading}
          >
            <i className="bi bi-crosshair me-1" aria-hidden="true" />
            {nearbyLoading ? t('mapPage.locating') : t('mapPage.findNearby')}
          </button>
        </div>
      </div>

      <search>
        <form
          onSubmit={handleApplyMapFilters}
          className="card de-card rounded-4 p-3 mb-4"
        >
          <div className="row g-2 align-items-end">
            <div className="col-md-4">
              <label htmlFor="map-search" className="form-label small fw-semibold">
                {t('mapPage.searchLabel')}
              </label>
              <input
                id="map-search"
                type="search"
                className="form-control"
                placeholder={t('mapPage.searchPlaceholder')}
                value={filters.search}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, search: e.target.value }))
                }
              />
            </div>

            <div className="col-sm-6 col-md-3">
              <label htmlFor="map-religion" className="form-label small fw-semibold">
                {t('mapPage.filterReligion')}
              </label>
              <select
                id="map-religion"
                className="form-select"
                value={filters.religion}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, religion: e.target.value }))
                }
              >
                <option value="">{t('common.allReligions')}</option>
                {religions.map((r) => (
                  <option key={r._id || r.name} value={r.name}>
                    {translateReligion(r.name)}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-sm-6 col-md-3">
              <div className="form-check mb-2">
                <input
                  id="map-bookable"
                  type="checkbox"
                  className="form-check-input"
                  checked={filters.bookableOnly === 'true'}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      bookableOnly: e.target.checked ? 'true' : '',
                    }))
                  }
                />
                <label htmlFor="map-bookable" className="form-check-label small fw-semibold">
                  {t('mapPage.bookableOnly')}
                </label>
              </div>
            </div>

            <div className="col-md-2">
              <button type="submit" className="btn btn-de-primary w-100">
                {t('mapPage.updateMap')}
              </button>
            </div>
          </div>
        </form>
      </search>

      <AlertBanner message={error} onClose={() => setError('')} />

      {nearbyStatus && (
        <div className="alert alert-info rounded-3 small mb-4" role="status">
          <i className="bi bi-geo-alt-fill me-2" aria-hidden="true" />
          {nearbyStatus}
        </div>
      )}

      {loading ? (
        <LoadingSpinner message={t('mapPage.loadingMap')} />
      ) : (
        <div className="row g-4">
          <div className={nearbyPlaces.length > 0 ? 'col-lg-8' : 'col-12'}>
            <p className="small text-muted mb-2">
              {t('mapPage.showingCount', { count: temples.length })}
            </p>
            {mapMode === '3d' && webglSupported ? (
              <Canvas3DBoundary fallback={<TempleMap temples={temples} height="560px" />}>
                <Suspense fallback={<LoadingSpinner message={t('mapPage.loadingGlobe')} />}>
                  <PilgrimageGlobe3D
                    temples={temples}
                    height="520px"
                    onFallbackTo2D={() => setMapMode('2d')}
                  />
                </Suspense>
              </Canvas3DBoundary>
            ) : (
              <TempleMap temples={temples} height="560px" />
            )}
          </div>

          {nearbyPlaces.length > 0 && (
            <div className="col-lg-4">
              <div className="card de-card rounded-4 p-3 h-100">
                <h2 className="h5 fw-bold mb-3" style={{ color: 'var(--de-maroon)' }}>
                  {t('mapPage.nearbyTitle')}
                </h2>
                <div className="d-grid gap-2" style={{ maxHeight: '500px', overflowY: 'auto' }}>
                  {nearbyPlaces.map((place) => (
                    <div key={place._id} className="p-3 rounded-3 border bg-white">
                      <div className="d-flex justify-content-between align-items-start gap-2">
                        <strong className="small" style={{ color: 'var(--de-maroon)' }}>
                          {place.name}
                        </strong>
                        <span className="badge bg-light text-dark border">
                          {place.distanceKm} km
                        </span>
                      </div>
                      <p className="small text-muted mb-2">
                        {translateReligion(place.religion)} &bull;{' '}
                        {[place.location?.city, place.location?.country].filter(Boolean).join(', ')}
                      </p>
                      <div className="d-flex gap-2">
                        <Link
                          to={`/temples/${place._id}`}
                          className="btn btn-sm btn-de-primary"
                        >
                          {t('common.details')}
                        </Link>
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${place.location?.latitude},${place.location?.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-sm btn-outline-secondary"
                        >
                          {t('common.directions')}
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
