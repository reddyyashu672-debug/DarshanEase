import { useState } from 'react';
import AlertBanner from '../components/AlertBanner';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { getErrorMessage } from '../services/api';
import { changeMyPassword, updateMyProfile } from '../services/authService';

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const { t, translateRole } = useLanguage();

  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
  });
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdErr, setPwdErr] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    setSavingProfile(true);
    try {
      const updated = await updateMyProfile({
        name: profileForm.name.trim(),
        phone: profileForm.phone.trim(),
      });
      updateUser(updated);
      setProfileMsg(t('profile.profileUpdated'));
    } catch (err) {
      setProfileErr(getErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPwdMsg('');
    setPwdErr('');

    if (passwordForm.newPassword !== passwordForm.confirmNewPassword) {
      setPwdErr(t('profile.passwordMismatch'));
      return;
    }

    setSavingPwd(true);
    try {
      await changeMyPassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPwdMsg(t('profile.passwordChanged'));
      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmNewPassword: '',
      });
    } catch (err) {
      setPwdErr(getErrorMessage(err, 'Failed to change password.'));
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="mb-4">
        <h1 className="fw-bold mb-2" style={{ color: 'var(--de-maroon)' }}>
          {t('profile.title')}
        </h1>
        <div className="de-gold-divider" />
      </div>

      <div className="row g-4">
        <div className="col-lg-6">
          <div className="card de-card rounded-4 p-4 h-100">
            <h2 className="h5 fw-bold mb-3" style={{ color: 'var(--de-maroon)' }}>
              {t('profile.personalInfo')}
            </h2>
            <AlertBanner type="success" message={profileMsg} onClose={() => setProfileMsg('')} />
            <AlertBanner message={profileErr} onClose={() => setProfileErr('')} />

            <form onSubmit={handleProfileSubmit}>
              <div className="mb-3">
                <label htmlFor="profile-email" className="form-label fw-semibold">
                  {t('profile.emailAddress')}
                </label>
                <input
                  id="profile-email"
                  type="email"
                  dir="ltr"
                  className="form-control bg-light"
                  value={user?.email || ''}
                  disabled
                  readOnly
                />
              </div>

              <div className="mb-3">
                <label htmlFor="profile-role" className="form-label fw-semibold">
                  {t('profile.accountRole')}
                </label>
                <input
                  id="profile-role"
                  type="text"
                  className="form-control bg-light text-capitalize"
                  value={translateRole(user?.role) || ''}
                  disabled
                  readOnly
                />
              </div>

              <div className="mb-3">
                <label htmlFor="profile-name" className="form-label fw-semibold">
                  {t('profile.fullName')} <span className="text-danger">*</span>
                </label>
                <input
                  id="profile-name"
                  name="name"
                  type="text"
                  className="form-control"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={80}
                  value={profileForm.name}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, name: e.target.value }))
                  }
                />
              </div>

              <div className="mb-4">
                <label htmlFor="profile-phone" className="form-label fw-semibold">
                  {t('profile.mobileNumber')}
                </label>
                <input
                  id="profile-phone"
                  name="phone"
                  type="tel"
                  dir="ltr"
                  className="form-control"
                  autoComplete="tel"
                  maxLength={20}
                  value={profileForm.phone}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, phone: e.target.value }))
                  }
                />
              </div>

              <button
                type="submit"
                className="btn btn-de-primary"
                disabled={savingProfile}
              >
                {savingProfile ? t('common.saving') : t('profile.saveProfile')}
              </button>
            </form>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="card de-card rounded-4 p-4 h-100">
            <h2 className="h5 fw-bold mb-3" style={{ color: 'var(--de-maroon)' }}>
              {t('profile.changePassword')}
            </h2>
            <AlertBanner type="success" message={pwdMsg} onClose={() => setPwdMsg('')} />
            <AlertBanner message={pwdErr} onClose={() => setPwdErr('')} />

            <form onSubmit={handlePasswordSubmit}>
              <div className="mb-3">
                <label htmlFor="current-password" className="form-label fw-semibold">
                  {t('profile.currentPassword')} <span className="text-danger">*</span>
                </label>
                <input
                  id="current-password"
                  name="currentPassword"
                  type="password"
                  className="form-control"
                  autoComplete="current-password"
                  required
                  value={passwordForm.currentPassword}
                  onChange={(e) =>
                    setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))
                  }
                />
              </div>

              <div className="mb-3">
                <label htmlFor="new-password" className="form-label fw-semibold">
                  {t('profile.newPassword')} <span className="text-danger">*</span>
                </label>
                <input
                  id="new-password"
                  name="newPassword"
                  type="password"
                  className="form-control"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={passwordForm.newPassword}
                  onChange={(e) =>
                    setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))
                  }
                />
              </div>

              <div className="mb-4">
                <label htmlFor="confirm-new-password" className="form-label fw-semibold">
                  {t('profile.confirmNewPassword')} <span className="text-danger">*</span>
                </label>
                <input
                  id="confirm-new-password"
                  name="confirmNewPassword"
                  type="password"
                  className="form-control"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={passwordForm.confirmNewPassword}
                  onChange={(e) =>
                    setPasswordForm((p) => ({ ...p, confirmNewPassword: e.target.value }))
                  }
                />
              </div>

              <button
                type="submit"
                className="btn btn-de-outline"
                disabled={savingPwd}
              >
                {savingPwd ? t('common.updating') : t('profile.updatePassword')}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
