import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import LanguageSelector from './LanguageSelector';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const { t, translateRole } = useLanguage();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="de-no-print sticky-top">
      <nav className="navbar navbar-expand-lg navbar-dark de-navbar shadow-sm">
        <div className="container">
          <Link className="navbar-brand fw-bold fs-4 d-flex align-items-center gap-2" to="/">
            <i className="bi bi-sun-fill text-warning" aria-hidden="true" />
            <span>{t('brand.name')}</span>
          </Link>

          <div className="d-flex align-items-center gap-2 order-lg-last ms-auto ms-lg-2">
            <LanguageSelector />
            <button
              className="navbar-toggler"
              type="button"
              data-bs-toggle="collapse"
              data-bs-target="#deNavbarContent"
              aria-controls="deNavbarContent"
              aria-expanded="false"
              aria-label={t('nav.toggleMenu')}
            >
              <span className="navbar-toggler-icon" />
            </button>
          </div>

          <div className="collapse navbar-collapse" id="deNavbarContent">
            <ul className="navbar-nav me-auto mb-2 mb-lg-0">
              <li className="nav-item">
                <NavLink className="nav-link" to="/" end>
                  {t('nav.home')}
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink className="nav-link" to="/temples" end>
                  {t('nav.directory')}
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink className="nav-link" to="/temples/map">
                  {t('nav.mapView')}
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink className="nav-link" to="/ai-assistant">
                  <i className="bi bi-stars me-1 text-warning" aria-hidden="true" />
                  {t('nav.aiAssistant')}
                </NavLink>
              </li>

              {isAuthenticated && user?.role === 'devotee' && (
                <li className="nav-item">
                  <NavLink className="nav-link" to="/devotee/dashboard">
                    {t('nav.dashboard')}
                  </NavLink>
                </li>
              )}

              {isAuthenticated && (user?.role === 'organizer' || user?.role === 'admin') && (
                <li className="nav-item">
                  <NavLink className="nav-link" to="/organizer/dashboard">
                    {t('nav.organizerPortal')}
                  </NavLink>
                </li>
              )}

              {isAuthenticated && user?.role === 'admin' && (
                <li className="nav-item">
                  <NavLink className="nav-link" to="/admin/dashboard">
                    {t('nav.adminConsole')}
                  </NavLink>
                </li>
              )}

              {isAuthenticated && (
                <li className="nav-item">
                  <NavLink className="nav-link" to="/bookings">
                    {t('nav.myBookings')}
                  </NavLink>
                </li>
              )}
            </ul>

            <div className="d-flex align-items-center gap-2 flex-wrap">
              {isAuthenticated ? (
                <>
                  <NavLink
                    to="/profile"
                    className="btn btn-sm btn-outline-warning text-light border-warning-subtle d-flex align-items-center gap-1"
                  >
                    <i className="bi bi-person-circle" aria-hidden="true" />
                    <span>{user?.name}</span>
                    <span className="badge bg-warning text-dark text-capitalize ms-1">
                      {translateRole(user?.role)}
                    </span>
                  </NavLink>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="btn btn-sm btn-light text-dark fw-semibold"
                  >
                    <i className="bi bi-box-arrow-right me-1" aria-hidden="true" />
                    {t('nav.logout')}
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" className="btn btn-sm btn-outline-light px-3">
                    {t('nav.login')}
                  </Link>
                  <Link to="/register" className="btn btn-sm btn-de-saffron px-3">
                    {t('nav.register')}
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>
    </header>
  );
}
