import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useLanguage } from '../hooks/useLanguage';
import ScrollReveal from './ScrollReveal';
import TiltCard3D from './TiltCard3D';

const RELIGION_ICONS = {
  Hinduism: 'bi-sun-fill',
  Christianity: 'bi-plus-lg',
  Islam: 'bi-moon-stars-fill',
  Sikhism: 'bi-brightness-high-fill',
  Buddhism: 'bi-flower1',
  Jainism: 'bi-gem',
  Judaism: 'bi-star-fill',
  Shinto: 'bi-signpost-split-fill',
  Taoism: 'bi-yin-yang',
  'Indigenous & Traditional': 'bi-globe-americas',
};

export default function CategorySection({ religions = [], categories = [] }) {
  const { t, translateReligion, translateCategory } = useLanguage();

  return (
    <section className="de-section-tint py-5">
      <div className="container">
        <ScrollReveal>
          <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
            <div>
              <h2 className="fw-bold mb-2" style={{ color: 'var(--de-maroon)' }}>
                {t('home.religionsTitle')}
              </h2>
              <div className="de-gold-divider" />
            </div>
            <Link to="/temples" className="btn btn-sm btn-de-outline rounded-3">
              {t('common.viewFullDirectory')}
            </Link>
          </div>
        </ScrollReveal>

        <div className="row g-3 mb-4">
          {religions.map((item, idx) => {
            const name = typeof item === 'string' ? item : item.name;
            const desc = typeof item === 'string' ? '' : item.description;
            const iconClass = RELIGION_ICONS[name] || 'bi-compass';

            return (
              <motion.div
                className="col-6 col-md-4 col-lg-3 col-xl"
                style={{ minWidth: '190px' }}
                key={name}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.38, delay: Math.min(idx * 0.04, 0.32) }}
              >
                <TiltCard3D className="h-100" maxTiltX={6} maxTiltY={8}>
                  <Link
                    to={`/temples?religion=${encodeURIComponent(name)}`}
                    className="p-3 h-100 text-decoration-none d-block"
                  >
                    <div className="d-flex align-items-center gap-2 mb-1">
                      <span
                        className="rounded-circle d-inline-flex align-items-center justify-content-center"
                        style={{
                          width: '36px',
                          height: '36px',
                          backgroundColor: 'rgba(217, 119, 6, 0.14)',
                          color: 'var(--de-maroon)',
                        }}
                      >
                        <i className={`bi ${iconClass}`} aria-hidden="true" />
                      </span>
                      <strong className="small" style={{ color: 'var(--de-maroon)' }}>
                        {translateReligion(name)}
                      </strong>
                    </div>
                    {desc && (
                      <p className="small text-muted mb-0" style={{ fontSize: '0.78rem' }}>
                        {desc}
                      </p>
                    )}
                  </Link>
                </TiltCard3D>
              </motion.div>
            );
          })}
        </div>

        {categories.length > 0 && (
          <ScrollReveal delay={0.1}>
            <div>
              <h3 className="h6 fw-bold text-uppercase text-muted mb-2">
                {t('home.browseCategoryTitle')}
              </h3>
              <div className="d-flex flex-wrap gap-2">
                {categories.map((cat) => {
                  const name = typeof cat === 'string' ? cat : cat.name;
                  return (
                    <Link
                      key={name}
                      to={`/temples?category=${encodeURIComponent(name)}`}
                      className="btn btn-sm btn-light border rounded-pill px-3"
                      style={{ color: 'var(--de-maroon)' }}
                    >
                      {translateCategory(name)}
                    </Link>
                  );
                })}
              </div>
            </div>
          </ScrollReveal>
        )}
      </div>
    </section>
  );
}
