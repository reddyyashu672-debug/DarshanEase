import { motion } from 'framer-motion';
import { Suspense, lazy, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner';
import Canvas3DBoundary from '../components/Canvas3DBoundary';
import LoadingSpinner from '../components/LoadingSpinner';
import { useLanguage } from '../hooks/useLanguage';
import { getErrorMessage } from '../services/api';
import { fetchTempleDetails } from '../services/templeService';
import { resolveImageUrl } from '../utils/formatters';
import { supportsWebGL } from '../utils/webgl';

const TempleStage3DCanvas = lazy(() =>
  import('../components/three/TempleStage3DCanvas')
);

export default function TempleExplore3DPage() {
  const { t } = useLanguage();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const [temple, setTemple] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [webglSupported] = useState(() => supportsWebGL());

  useEffect(() => {
    let active = true;
    fetchTempleDetails(id)
      .then((data) => {
        if (!active) return;
        setTemple(data.temple);
        setError('');
      })
      .catch((err) => {
        if (active) {
          setError(getErrorMessage(err, t('explore3d.loadError')));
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
        <LoadingSpinner message={t('explore3d.loadingDepth')} />
      </div>
    );
  }

  if (error || !temple) {
    return (
      <div className="container py-5">
        <AlertBanner message={error || t('explore3d.notFound')} />
        <Link to="/temples" className="btn btn-de-primary">
          {t('common.backToDirectory')}
        </Link>
      </div>
    );
  }

  const rawIdx = Number(searchParams.get('img'));
  const images = temple.images || [];
  const safeIdx =
    Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx < images.length ? rawIdx : 0;
  const activePhotoUrl = images[safeIdx] ? resolveImageUrl(images[safeIdx]) : '';

  const fallback2D = (
    <div className="container py-5">
      <div className="card de-card rounded-4 overflow-hidden">
        {activePhotoUrl && (
          <img
            src={activePhotoUrl}
            alt={temple.name}
            className="de-temple-detail-img"
          />
        )}
        <div className="p-4">
          <div className="alert alert-info small mb-3">
            {t('explore3d.webglUnavailable')}
          </div>
          <h1 className="h3 fw-bold mb-2" style={{ color: 'var(--de-maroon)' }}>
            {temple.name}
          </h1>
          <p className="text-secondary mb-3">{temple.description}</p>
          <Link to={`/temples/${temple._id}`} className="btn btn-de-primary">
            <i className="bi bi-arrow-left me-1" aria-hidden="true" />
            {t('explore3d.backToDestination')}
          </Link>
        </div>
      </div>
    </div>
  );

  if (!webglSupported) {
    return fallback2D;
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.35 }}
    >
      <Canvas3DBoundary fallback={fallback2D}>
        <Suspense
          fallback={
            <div className="py-5 bg-dark text-light text-center" style={{ minHeight: '70vh' }}>
              <LoadingSpinner message={t('explore3d.loadingExperience', { name: temple.name })} />
            </div>
          }
        >
          <TempleStage3DCanvas temple={temple} imageUrl={activePhotoUrl} />
        </Suspense>
      </Canvas3DBoundary>
    </motion.div>
  );
}
