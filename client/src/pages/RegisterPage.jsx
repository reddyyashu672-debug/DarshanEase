import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { getErrorMessage } from '../services/api';

export default function RegisterPage() {
  const { register } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'devotee',
    organizationName: '',
    password: '',
    confirmPassword: '',
  });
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

    if (formData.password !== formData.confirmPassword) {
      setError(t('auth.passwordMismatch'));
      return;
    }

    setSubmitting(true);
    try {
      const user = await register({
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        role: formData.role,
        organizationName:
          formData.role === 'organizer' ? formData.organizationName.trim() : undefined,
        password: formData.password,
      });
      navigate(
        user.role === 'organizer' ? '/organizer/dashboard' : '/devotee/dashboard',
        { replace: true }
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to register. Please check your details.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-8 col-lg-6">
          <div className="card de-card rounded-4 p-4 p-md-5">
            <div className="text-center mb-4">
              <span className="badge rounded-pill de-badge-vip px-3 py-2 mb-2">
                {t('auth.registerBadge')}
              </span>
              <h1 className="h3 fw-bold mb-1" style={{ color: 'var(--de-maroon)' }}>
                {t('auth.registerTitle')}
              </h1>
              <p className="small text-muted mb-0">{t('auth.registerSubtitle')}</p>
            </div>

            <AlertBanner message={error} onClose={() => setError('')} />

            <form onSubmit={handleSubmit}>
              <fieldset className="mb-3">
                <legend className="form-label fw-semibold small mb-2">
                  {t('auth.accountType')} <span className="text-danger">*</span>
                </legend>
                <div className="row g-2">
                  <div className="col-6">
                    <label
                      htmlFor="role-devotee"
                      className="card de-choice-card rounded-3 p-2 d-flex flex-row align-items-center gap-2"
                    >
                      <input
                        id="role-devotee"
                        type="radio"
                        name="role"
                        value="devotee"
                        className="form-check-input m-0"
                        checked={formData.role === 'devotee'}
                        onChange={handleChange}
                      />
                      <span className="small fw-semibold">{t('auth.devoteeVisitor')}</span>
                    </label>
                  </div>
                  <div className="col-6">
                    <label
                      htmlFor="role-organizer"
                      className="card de-choice-card rounded-3 p-2 d-flex flex-row align-items-center gap-2"
                    >
                      <input
                        id="role-organizer"
                        type="radio"
                        name="role"
                        value="organizer"
                        className="form-check-input m-0"
                        checked={formData.role === 'organizer'}
                        onChange={handleChange}
                      />
                      <span className="small fw-semibold">{t('auth.templeOrganizer')}</span>
                    </label>
                  </div>
                </div>
              </fieldset>

              <div className="mb-3">
                <label htmlFor="reg-name" className="form-label fw-semibold">
                  {t('auth.fullName')} <span className="text-danger">*</span>
                </label>
                <input
                  id="reg-name"
                  name="name"
                  type="text"
                  className="form-control"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={80}
                  placeholder={t('auth.fullNamePlaceholder')}
                  value={formData.name}
                  onChange={handleChange}
                />
              </div>

              {formData.role === 'organizer' && (
                <div className="mb-3">
                  <label htmlFor="reg-org" className="form-label fw-semibold">
                    {t('auth.orgNameLabel')}
                  </label>
                  <input
                    id="reg-org"
                    name="organizationName"
                    type="text"
                    className="form-control"
                    maxLength={120}
                    placeholder={t('auth.orgNamePlaceholder')}
                    value={formData.organizationName}
                    onChange={handleChange}
                  />
                </div>
              )}

              <div className="row g-3 mb-3">
                <div className="col-md-7">
                  <label htmlFor="reg-email" className="form-label fw-semibold">
                    {t('auth.emailAddress')} <span className="text-danger">*</span>
                  </label>
                  <input
                    id="reg-email"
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
                <div className="col-md-5">
                  <label htmlFor="reg-phone" className="form-label fw-semibold">
                    {t('auth.mobileNumber')}
                  </label>
                  <input
                    id="reg-phone"
                    name="phone"
                    type="tel"
                    className="form-control"
                    autoComplete="tel"
                    inputMode="tel"
                    dir="ltr"
                    maxLength={20}
                    placeholder="e.g. 9876543210"
                    value={formData.phone}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div className="row g-3 mb-4">
                <div className="col-md-6">
                  <label htmlFor="reg-password" className="form-label fw-semibold">
                    {t('auth.password')} <span className="text-danger">*</span>
                  </label>
                  <div className="input-group">
                    <input
                      id="reg-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      className="form-control"
                      autoComplete="new-password"
                      required
                      minLength={6}
                      aria-describedby="reg-password-help"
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
                  <div id="reg-password-help" className="form-text">
                    {t('auth.passwordHelp')}
                  </div>
                </div>

                <div className="col-md-6">
                  <label htmlFor="reg-confirm-password" className="form-label fw-semibold">
                    {t('auth.confirmPassword')} <span className="text-danger">*</span>
                  </label>
                  <input
                    id="reg-confirm-password"
                    name="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    className="form-control"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={formData.confirmPassword}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-de-primary w-100 py-2 rounded-3"
                disabled={submitting}
              >
                {submitting
                  ? t('auth.creatingAccount')
                  : formData.role === 'organizer'
                    ? t('auth.registerOrganizerBtn')
                    : t('auth.registerDevoteeBtn')}
              </button>
            </form>

            <p className="text-center small text-muted mt-4 mb-0">
              {t('auth.alreadyHaveAccount')}{' '}
              <Link to="/login" className="fw-semibold" style={{ color: 'var(--de-maroon)' }}>
                {t('auth.signIn')}
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
