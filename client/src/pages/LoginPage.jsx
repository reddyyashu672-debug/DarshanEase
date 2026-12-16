import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { getErrorMessage } from '../services/api';

const ROLE_HOME = {
  admin: '/admin/dashboard',
  organizer: '/organizer/dashboard',
  devotee: '/devotee/dashboard',
};

export default function LoginPage() {
  const { login } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = location.state?.from?.pathname;

  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setError('');
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const user = await login({
        email: formData.email.trim(),
        password: formData.password,
      });
      navigate(fromPath || ROLE_HOME[user.role] || '/devotee/dashboard', {
        replace: true,
      });
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-7 col-lg-5">
          <div className="card de-card rounded-4 p-4 p-md-5">
            <div className="text-center mb-4">
              <span className="badge rounded-pill de-badge-vip px-3 py-2 mb-2">
                {t('auth.loginBadge')}
              </span>
              <h1 className="h3 fw-bold mb-1" style={{ color: 'var(--de-maroon)' }}>
                {t('auth.loginTitle')}
              </h1>
              <p className="small text-muted mb-0">{t('auth.loginSubtitle')}</p>
            </div>

            <AlertBanner message={error} onClose={() => setError('')} />

            <form onSubmit={handleSubmit}>
              <div className="mb-3">
                <label htmlFor="login-email" className="form-label fw-semibold">
                  {t('auth.emailAddress')} <span className="text-danger">*</span>
                </label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  className="form-control"
                  autoComplete="email"
                  autoCapitalize="none"
                  dir="ltr"
                  spellCheck={false}
                  required
                  placeholder="you@example.com"
                  value={formData.email}
                  onChange={handleChange}
                />
              </div>

              <div className="mb-4">
                <label htmlFor="login-password" className="form-label fw-semibold">
                  {t('auth.password')} <span className="text-danger">*</span>
                </label>
                <div className="input-group">
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    className="form-control"
                    autoComplete="current-password"
                    required
                    minLength={6}
                    value={formData.password}
                    onChange={handleChange}
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    aria-pressed={showPassword}
                    aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    <i
                      className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-de-primary w-100 py-2 rounded-3"
                disabled={submitting}
              >
                {submitting ? t('auth.signingIn') : t('auth.signIn')}
              </button>
            </form>

            <p className="text-center small text-muted mt-4 mb-0">
              {t('auth.newToDarshanEase')}{' '}
              <Link to="/register" className="fw-semibold" style={{ color: 'var(--de-maroon)' }}>
                {t('auth.createAccountLink')}
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
