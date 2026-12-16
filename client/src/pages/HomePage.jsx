import { motion } from 'framer-motion';
import { Suspense, lazy, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import heroBg from '../assets/banke-bihari-hero.jpg';
import AlertBanner from '../components/AlertBanner';
import Canvas3DBoundary from '../components/Canvas3DBoundary';
import CategorySection from '../components/CategorySection';
import LoadingSpinner from '../components/LoadingSpinner';
import ScrollReveal from '../components/ScrollReveal';
import SearchBar from '../components/SearchBar';
import TempleCard from '../components/TempleCard';
import TiltCard3D from '../components/TiltCard3D';
import { useLanguage } from '../hooks/useLanguage';
import { getErrorMessage } from '../services/api';
import {
  fetchMapTemples,
  fetchPopularDestinations,
  fetchSacredTaxonomy,
  fetchTemples,
} from '../services/templeService';
import { resolveImageUrl } from '../utils/formatters';
import { prefersReducedMotion, supportsWebGL } from '../utils/webgl';

const SacredGlobeCanvas = lazy(() => import('../components/three/SacredGlobeCanvas'));

export default function HomePage() {
  const { t } = useLanguage();
  const [featuredTemples, setFeaturedTemples] = useState([]);
  const [recentTemples, setRecentTemples] = useState([]);
  const [mapPlaces, setMapPlaces] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [taxonomy, setTaxonomy] = useState({ religions: [], categories: [] });
  const [countries, setCountries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [webglSupported] = useState(() => supportsWebGL());
  const [show3DGlobe, setShow3DGlobe] = useState(() => supportsWebGL() && !prefersReducedMotion());
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchTemples({ featured: 'true', limit: 6 }),
      fetchTemples({ sort: 'newest', limit: 3 }),
      fetchPopularDestinations(),
      fetchSacredTaxonomy(),
      fetchMapTemples({}),
    ])
      .then(([featuredData, recentData, destList, taxData, mapList]) => {
        if (!active) return;
        setFeaturedTemples(featuredData.temples || []);
        setCountries(featuredData.filters?.countries || []);
        setRecentTemples(recentData.temples || []);
        setDestinations(destList || []);
        setMapPlaces(mapList || []);
        setTaxonomy({
          religions: taxData?.religions || [],
          categories: taxData?.categories || [],
        });
      })
      .catch((err) => {
        if (active) {
          setError(getErrorMessage(err, t('home.loadError')));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [t]);

  const handleHeroSearch = ({ search, country }) => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (country) params.set('country', country);
    const qs = params.toString();
    navigate(qs ? `/temples?${qs}` : '/temples');
  };

  const fallbackHeroHighlights = (
    <div
      className="p-4 rounded-4 border border-warning border-opacity-50"
      style={{ backgroundColor: 'rgba(44, 15, 15, 0.78)' }}
    >
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h2 className="h5 text-warning mb-0">{t('home.highlightsTitle')}</h2>
        {webglSupported && (
          <button
            type="button"
            className="btn btn-sm btn-outline-warning py-0 px-2"
            onClick={() => setShow3DGlobe(true)}
          >
            {t('home.open3DGlobe')}
          </button>
        )}
      </div>
      <ul className="list-unstyled small mb-0 d-grid gap-2">
        <li>
          <i className="bi bi-check2-circle text-warning me-2" aria-hidden="true" />
          {t('home.highlightFaiths', { count: taxonomy.religions.length || 10 })}
        </li>
        <li>
          <i className="bi bi-check2-circle text-warning me-2" aria-hidden="true" />
          {t('home.highlightCountries', { count: destinations.length || 17 })}
        </li>
        <li>
          <i className="bi bi-check2-circle text-warning me-2" aria-hidden="true" />
          {t('home.highlightPasses')}
        </li>
      </ul>
    </div>
  );

  return (
    <>
      <section
        className="de-hero py-5"
        style={{
          backgroundImage: `linear-gradient(135deg, rgba(54, 12, 12, 0.78) 0%, rgba(80, 20, 20, 0.62) 55%, rgba(126, 54, 12, 0.54) 100%), url(${heroBg})`,
          backgroundPosition: 'center 38%',
          backgroundSize: 'cover',
          backgroundRepeat: 'no-repeat',
        }}
      >
        <div className="container py-4 py-md-5">
          <div className="row align-items-center gy-4">
            <div className="col-lg-7 de-hero-animate">
              <span className="badge rounded-pill de-hero-badge px-3 py-2 mb-3">
                <i className="bi bi-globe-central-south-asia me-1" aria-hidden="true" />
                {t('home.heroBadge')}
              </span>
              <h1 className="display-5 fw-bold mb-3">{t('home.heroTitle')}</h1>
              <p className="lead mb-4 opacity-90" style={{ maxWidth: '640px' }}>
                {t('home.heroSubtitle')}
              </p>

              <div style={{ maxWidth: '680px' }}>
                <SearchBar
                  countries={countries}
                  placeholder={t('home.heroSearchPlaceholder')}
                  buttonLabel={t('home.heroSearchBtn')}
                  onSearch={handleHeroSearch}
                />
              </div>

              <div className="d-flex flex-wrap gap-2 mt-3">
                <Link to="/temples/map" className="btn btn-sm btn-outline-warning text-light">
                  <i className="bi bi-map me-1" aria-hidden="true" />
                  {t('home.exploreMapBtn')}
                </Link>
                <Link to="/temples?bookableOnly=true" className="btn btn-sm btn-light text-dark">
                  <i className="bi bi-ticket-perforated me-1" aria-hidden="true" />
                  {t('home.onlineBookingBtn')}
                </Link>
              </div>
            </div>

            <div className="col-lg-5">
              {webglSupported && show3DGlobe ? (
                <Canvas3DBoundary fallback={fallbackHeroHighlights}>
                  <Suspense fallback={fallbackHeroHighlights}>
                    <SacredGlobeCanvas
                      places={mapPlaces}
                      height={360}
                      onFallbackTo2D={() => setShow3DGlobe(false)}
                    />
                  </Suspense>
                </Canvas3DBoundary>
              ) : (
                fallbackHeroHighlights
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Featured Places */}
      <section className="py-5">
        <div className="container">
          <ScrollReveal>
            <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
              <div>
                <h2 className="fw-bold mb-2" style={{ color: 'var(--de-maroon)' }}>
                  {t('home.featuredTitle')}
                </h2>
                <div className="de-gold-divider" />
              </div>
              <Link to="/temples" className="btn btn-de-outline rounded-3">
                {t('common.browseAllPlaces')}{' '}
                <i className="bi bi-arrow-right ms-1" aria-hidden="true" />
              </Link>
            </div>
          </ScrollReveal>

          <AlertBanner message={error} />

          {loading ? (
            <LoadingSpinner message={t('home.loadingFeatured')} />
          ) : featuredTemples.length === 0 ? (
            <div className="card de-card rounded-4 p-5 text-center">
              <p className="mb-3 text-muted">{t('home.noFeatured')}</p>
              <Link to="/temples" className="btn btn-de-primary align-self-center">
                {t('common.exploreDirectory')}
              </Link>
            </div>
          ) : (
            <div className="row g-4">
              {featuredTemples.map((temple, idx) => (
                <motion.div
                  className="col-md-6 col-lg-4"
                  key={temple._id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{ duration: 0.42, delay: Math.min(idx * 0.06, 0.3) }}
                >
                  <TempleCard temple={temple} />
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Explore by Religion & Category */}
      <CategorySection
        religions={taxonomy.religions}
        categories={taxonomy.categories}
      />

      {/* Popular Destinations (Explore by Location) */}
      {destinations.length > 0 && (
        <section className="py-5">
          <div className="container">
            <ScrollReveal>
              <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
                <div>
                  <h2 className="fw-bold mb-2" style={{ color: 'var(--de-maroon)' }}>
                    {t('home.locationsTitle')}
                  </h2>
                  <div className="de-gold-divider" />
                </div>
                <Link to="/temples/map" className="btn btn-sm btn-de-outline rounded-3">
                  <i className="bi bi-geo-alt me-1" aria-hidden="true" />
                  {t('home.openMapDiscovery')}
                </Link>
              </div>
            </ScrollReveal>

            <div className="row g-3">
              {destinations.slice(0, 12).map((dest, idx) => (
                <motion.div
                  className="col-6 col-md-4 col-lg-3"
                  key={dest.country}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{ duration: 0.38, delay: Math.min(idx * 0.04, 0.3) }}
                >
                  <TiltCard3D className="h-100" maxTiltX={6} maxTiltY={8}>
                    <Link
                      to={`/temples?country=${encodeURIComponent(dest.country)}`}
                      className="text-decoration-none d-block h-100"
                    >
                      <img
                        src={resolveImageUrl(dest.sampleImage)}
                        alt={dest.country}
                        style={{ height: '115px', width: '100%', objectFit: 'cover' }}
                        loading="lazy"
                      />
                      <div className="p-3">
                        <h3 className="h6 fw-bold mb-1" style={{ color: 'var(--de-maroon)' }}>
                          {dest.country}
                        </h3>
                        <div className="d-flex justify-content-between align-items-center small text-muted">
                          <span>
                            {dest.templeCount}{' '}
                            {dest.templeCount === 1 ? t('home.placeSingle') : t('home.placePlural')}
                          </span>
                          {dest.bookableCount > 0 && (
                            <span className="badge de-badge-normal">
                              {t('home.bookableCount', { count: dest.bookableCount })}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  </TiltCard3D>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Recently Added */}
      {recentTemples.length > 0 && (
        <section className="de-section-tint py-5">
          <div className="container">
            <ScrollReveal>
              <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
                <div>
                  <h2 className="fw-bold mb-2" style={{ color: 'var(--de-maroon)' }}>
                    {t('home.recentTitle')}
                  </h2>
                  <div className="de-gold-divider" />
                </div>
                <Link to="/temples?sort=newest" className="btn btn-sm btn-de-outline rounded-3">
                  {t('home.seeLatest')}
                </Link>
              </div>
            </ScrollReveal>
            <div className="row g-4">
              {recentTemples.map((temple, idx) => (
                <motion.div
                  className="col-md-6 col-lg-4"
                  key={temple._id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{ duration: 0.42, delay: idx * 0.06 }}
                >
                  <TempleCard temple={temple} />
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
