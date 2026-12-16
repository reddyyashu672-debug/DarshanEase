import { Link } from 'react-router-dom';
import { useLanguage } from '../hooks/useLanguage';

const CURRENT_YEAR = new Date().getFullYear();

export default function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="de-footer de-no-print py-4 mt-auto">
      <div className="container">
        <div className="row gy-3 align-items-center">
          <div className="col-md-6 text-center text-md-start">
            <h5 className="de-serif text-warning mb-1">{t('brand.name')}</h5>
            <p className="small mb-0">{t('brand.tagline')}</p>
          </div>
          <div className="col-md-6 text-center text-md-end">
            <div className="d-flex justify-content-center justify-content-md-end gap-3 flex-wrap small">
              <Link to="/" className="text-decoration-none text-warning-emphasis text-light">
                {t('footer.home')}
              </Link>
              <Link to="/temples" className="text-decoration-none text-light">
                {t('footer.exploreTemples')}
              </Link>
              <Link to="/ai-assistant" className="text-decoration-none text-light">
                {t('footer.aiAssistant')}
              </Link>
              <Link to="/bookings" className="text-decoration-none text-light">
                {t('footer.myBookings')}
              </Link>
              <Link to="/profile" className="text-decoration-none text-light">
                {t('footer.profile')}
              </Link>
            </div>
            <p className="small mb-0 mt-2 opacity-75">
              {t('brand.rights', { year: CURRENT_YEAR })}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
