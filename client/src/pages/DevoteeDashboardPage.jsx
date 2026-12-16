import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner';
import LoadingSpinner from '../components/LoadingSpinner';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { getErrorMessage } from '../services/api';
import { fetchMyBookings } from '../services/bookingService';
import { formatCurrency, formatDate } from '../utils/formatters';

const DEFAULT_SUMMARY = {
  totalBookings: 0,
  upcomingCount: 0,
  totalTickets: 0,
  totalSpent: 0,
};

export default function DevoteeDashboardPage() {
  const { user } = useAuth();
  const { t, languageInfo, translateBookingStatus, translateDarshanType } = useLanguage();
  const [summary, setSummary] = useState(DEFAULT_SUMMARY);
  const [recentBookings, setRecentBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const loadDashboard = async () => {
      try {
        const data = await fetchMyBookings();
        if (!active) return;
        setSummary(data.summary || DEFAULT_SUMMARY);
        setRecentBookings((data.bookings || []).slice(0, 4));
      } catch (err) {
        if (active) {
          setError(getErrorMessage(err, 'Unable to load dashboard summary.'));
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="container py-5">
      <div className="card de-card rounded-4 p-4 p-md-5 mb-4">
        <div className="row align-items-center gy-3">
          <div className="col-md-8">
            <span className="badge rounded-pill de-badge-vip px-3 py-2 mb-2">
              {t('devoteeDashboard.badge')}
            </span>
            <h1 className="h2 fw-bold mb-1" style={{ color: 'var(--de-maroon)' }}>
              {t('devoteeDashboard.greeting', { name: user?.name || '' })}
            </h1>
            <p className="text-muted mb-0">{t('devoteeDashboard.subtitle')}</p>
          </div>
          <div className="col-md-4 text-md-end">
            <Link to="/temples" className="btn btn-de-primary px-4 py-2 rounded-3">
              <i className="bi bi-plus-circle me-1" aria-hidden="true" />
              {t('devoteeDashboard.bookNewDarshan')}
            </Link>
          </div>
        </div>
      </div>

      <AlertBanner message={error} onClose={() => setError('')} />

      {loading ? (
        <LoadingSpinner message={t('devoteeDashboard.loading')} />
      ) : (
        <>
          <div className="row g-3 mb-4">
            <div className="col-sm-6 col-lg-3">
              <div className="card de-card rounded-4 p-3 h-100">
                <span className="small text-muted">{t('devoteeDashboard.totalBookings')}</span>
                <strong className="fs-2" style={{ color: 'var(--de-maroon)' }}>
                  {summary.totalBookings}
                </strong>
              </div>
            </div>
            <div className="col-sm-6 col-lg-3">
              <div className="card de-card rounded-4 p-3 h-100">
                <span className="small text-muted">{t('devoteeDashboard.upcomingDarshans')}</span>
                <strong className="fs-2 text-success">{summary.upcomingCount}</strong>
              </div>
            </div>
            <div className="col-sm-6 col-lg-3">
              <div className="card de-card rounded-4 p-3 h-100">
                <span className="small text-muted">{t('devoteeDashboard.totalTickets')}</span>
                <strong className="fs-2" style={{ color: 'var(--de-saffron-dark)' }}>
                  {summary.totalTickets}
                </strong>
              </div>
            </div>
            <div className="col-sm-6 col-lg-3">
              <div className="card de-card rounded-4 p-3 h-100">
                <span className="small text-muted">{t('devoteeDashboard.totalContributions')}</span>
                <strong className="fs-2" style={{ color: 'var(--de-maroon)' }}>
                  {formatCurrency(summary.totalSpent)}
                </strong>
              </div>
            </div>
          </div>

          <div className="row g-4">
            <div className="col-lg-8">
              <div className="card de-card rounded-4 p-4 h-100">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h2 className="h5 fw-bold mb-0" style={{ color: 'var(--de-maroon)' }}>
                    {t('devoteeDashboard.recentBookings')}
                  </h2>
                  <Link to="/bookings" className="small fw-semibold">
                    {t('devoteeDashboard.viewAll')}
                  </Link>
                </div>

                {recentBookings.length === 0 ? (
                  <div className="text-center py-4">
                    <p className="text-muted small mb-3">{t('devoteeDashboard.noBookings')}</p>
                    <Link to="/temples" className="btn btn-sm btn-de-outline">
                      {t('devoteeDashboard.browseTemplesBtn')}
                    </Link>
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table align-middle mb-0">
                      <thead>
                        <tr className="small text-muted">
                          <th>{t('devoteeDashboard.colRef')}</th>
                          <th>{t('devoteeDashboard.colTemple')}</th>
                          <th>{t('devoteeDashboard.colDate')}</th>
                          <th>{t('devoteeDashboard.colType')}</th>
                          <th>{t('devoteeDashboard.colStatus')}</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {recentBookings.map((b) => (
                          <tr key={b._id} className="small">
                            <td className="fw-semibold" dir="ltr">{b.bookingCode}</td>
                            <td>{b.temple?.name}</td>
                            <td>{formatDate(b.darshanDate, languageInfo.locale)}</td>
                            <td>{translateDarshanType(b.darshanType)}</td>
                            <td>
                              <span
                                className={`badge ${
                                  b.status === 'Confirmed'
                                    ? 'bg-success'
                                    : b.status === 'Cancelled'
                                      ? 'bg-secondary'
                                      : 'bg-primary'
                                }`}
                              >
                                {translateBookingStatus(b.status)}
                              </span>
                            </td>
                            <td className="text-end">
                              <Link
                                to={`/bookings/${b._id}/confirmation`}
                                className="btn btn-sm btn-outline-secondary"
                              >
                                {t('common.details')}
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <div className="col-lg-4">
              <div className="card de-card rounded-4 p-4 h-100">
                <h2 className="h5 fw-bold mb-3" style={{ color: 'var(--de-maroon)' }}>
                  {t('devoteeDashboard.quickActions')}
                </h2>
                <div className="d-grid gap-2">
                  <Link to="/temples" className="btn btn-de-outline text-start">
                    <i className="bi bi-search me-2" aria-hidden="true" />
                    {t('devoteeDashboard.actionBrowse')}
                  </Link>
                  <Link to="/bookings" className="btn btn-de-outline text-start">
                    <i className="bi bi-ticket-perforated me-2" aria-hidden="true" />
                    {t('devoteeDashboard.actionHistory')}
                  </Link>
                  <Link to="/profile" className="btn btn-de-outline text-start">
                    <i className="bi bi-person-gear me-2" aria-hidden="true" />
                    {t('devoteeDashboard.actionProfile')}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
