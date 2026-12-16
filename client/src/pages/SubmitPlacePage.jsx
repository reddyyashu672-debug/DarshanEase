import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner';
import { useLanguage } from '../hooks/useLanguage';
import { getErrorMessage } from '../services/api';
import { fetchSacredTaxonomy, submitSacredPlace } from '../services/templeService';

export default function SubmitPlacePage() {
  const { t, translateReligion, translateCategory } = useLanguage();
  const [taxonomy, setTaxonomy] = useState({ religions: [], categories: [] });
  const [form, setForm] = useState({
    name: '',
    religion: 'Hinduism',
    tradition: '',
    category: 'Temple',
    deity: '',
    country: '',
    state: '',
    city: '',
    address: '',
    latitude: '',
    longitude: '',
    description: '',
    history: '',
    openingTime: '',
    closingTime: '',
    officialWebsite: '',
    visitorGuidelines: '',
    wheelchairAccessible: false,
    isSensitiveLocation: false,
    privacyNotice: '',
  });
  const [files, setFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    fetchSacredTaxonomy()
      .then((data) => {
        if (data) setTaxonomy(data);
      })
      .catch(() => {});
  }, []);

  const handleChange = (e) => {
    const { name, type, checked, value } = e.target;
    setErrorMsg('');
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      const fd = new FormData();
      fd.append('name', form.name.trim());
      fd.append('religion', form.religion);
      fd.append('tradition', form.tradition.trim());
      fd.append('category', form.category);
      fd.append('deity', form.deity.trim());
      fd.append('description', form.description.trim());
      fd.append('history', form.history.trim());
      fd.append('officialWebsite', form.officialWebsite.trim());
      fd.append('visitorGuidelines', form.visitorGuidelines.trim());
      fd.append(
        'location',
        JSON.stringify({
          country: form.country.trim(),
          state: form.state.trim(),
          city: form.city.trim(),
          address: form.address.trim(),
          latitude: form.latitude ? Number(form.latitude) : null,
          longitude: form.longitude ? Number(form.longitude) : null,
        })
      );
      fd.append(
        'timings',
        JSON.stringify({
          openingTime: form.openingTime.trim(),
          closingTime: form.closingTime.trim(),
        })
      );
      fd.append(
        'accessibility',
        JSON.stringify({
          wheelchairAccessible: form.wheelchairAccessible,
        })
      );
      fd.append(
        'communityPrivacy',
        JSON.stringify({
          isSensitiveLocation: form.isSensitiveLocation,
          restrictedAccess: form.isSensitiveLocation,
          privacyNotice: form.privacyNotice.trim(),
        })
      );

      Array.from(files).forEach((file) => fd.append('images', file));

      const created = await submitSacredPlace(fd);
      setSuccessMsg(t('submitPlace.submittedToast', { name: created.name }));
      setForm({
        name: '',
        religion: 'Hinduism',
        tradition: '',
        category: 'Temple',
        deity: '',
        country: '',
        state: '',
        city: '',
        address: '',
        latitude: '',
        longitude: '',
        description: '',
        history: '',
        openingTime: '',
        closingTime: '',
        officialWebsite: '',
        visitorGuidelines: '',
        wheelchairAccessible: false,
        isSensitiveLocation: false,
        privacyNotice: '',
      });
      setFiles([]);
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Failed to submit sacred place.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-lg-9">
          <div className="mb-4">
            <h1 className="fw-bold mb-2" style={{ color: 'var(--de-maroon)' }}>
              {t('submitPlace.title')}
            </h1>
            <p className="text-muted mb-2">{t('submitPlace.subtitle')}</p>
            <div className="de-gold-divider" />
          </div>

          <AlertBanner type="success" message={successMsg} onClose={() => setSuccessMsg('')} />
          <AlertBanner message={errorMsg} onClose={() => setErrorMsg('')} />

          <form onSubmit={handleSubmit} className="card de-card rounded-4 p-4 p-md-5">
            <div className="row g-3">
              <div className="col-md-6">
                <label htmlFor="sub-name" className="form-label fw-semibold">
                  {t('submitPlace.nameLabel')} <span className="text-danger">*</span>
                </label>
                <input
                  id="sub-name"
                  name="name"
                  type="text"
                  className="form-control"
                  required
                  value={form.name}
                  onChange={handleChange}
                />
              </div>

              <div className="col-md-3">
                <label htmlFor="sub-religion" className="form-label fw-semibold">
                  {t('submitPlace.religionLabel')} <span className="text-danger">*</span>
                </label>
                <select
                  id="sub-religion"
                  name="religion"
                  className="form-select"
                  value={form.religion}
                  onChange={handleChange}
                >
                  {(taxonomy.religions.length > 0
                    ? taxonomy.religions.map((r) => r.name)
                    : [
                        'Hinduism',
                        'Christianity',
                        'Islam',
                        'Sikhism',
                        'Buddhism',
                        'Jainism',
                        'Judaism',
                        'Shinto',
                        'Taoism',
                        'Indigenous & Traditional',
                      ]
                  ).map((rel) => (
                    <option key={rel} value={rel}>
                      {translateReligion(rel)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-md-3">
                <label htmlFor="sub-category" className="form-label fw-semibold">
                  {t('submitPlace.categoryLabel')} <span className="text-danger">*</span>
                </label>
                <select
                  id="sub-category"
                  name="category"
                  className="form-select"
                  value={form.category}
                  onChange={handleChange}
                >
                  {(taxonomy.categories.length > 0
                    ? taxonomy.categories.map((c) => c.name)
                    : [
                        'Temple',
                        'Church',
                        'Cathedral',
                        'Mosque',
                        'Gurdwara',
                        'Monastery',
                        'Stupa',
                        'Synagogue',
                        'Shrine',
                        'Sacred Site',
                      ]
                  ).map((cat) => (
                    <option key={cat} value={cat}>
                      {translateCategory(cat)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-md-6">
                <label htmlFor="sub-tradition" className="form-label fw-semibold">
                  {t('submitPlace.traditionLabel')}
                </label>
                <input
                  id="sub-tradition"
                  name="tradition"
                  type="text"
                  className="form-control"
                  value={form.tradition}
                  onChange={handleChange}
                />
              </div>

              <div className="col-md-6">
                <label htmlFor="sub-deity" className="form-label fw-semibold">
                  {t('submitPlace.deityLabel')}
                </label>
                <input
                  id="sub-deity"
                  name="deity"
                  type="text"
                  className="form-control"
                  value={form.deity}
                  onChange={handleChange}
                />
              </div>

              <div className="col-md-4">
                <label htmlFor="sub-country" className="form-label fw-semibold">
                  {t('submitPlace.countryLabel')} <span className="text-danger">*</span>
                </label>
                <input
                  id="sub-country"
                  name="country"
                  type="text"
                  className="form-control"
                  required
                  value={form.country}
                  onChange={handleChange}
                />
              </div>

              <div className="col-md-4">
                <label htmlFor="sub-state" className="form-label fw-semibold">
                  {t('submitPlace.stateLabel')}
                </label>
                <input
                  id="sub-state"
                  name="state"
                  type="text"
                  className="form-control"
                  value={form.state}
                  onChange={handleChange}
                />
              </div>

              <div className="col-md-4">
                <label htmlFor="sub-city" className="form-label fw-semibold">
                  {t('submitPlace.cityLabel')}
                </label>
                <input
                  id="sub-city"
                  name="city"
                  type="text"
                  className="form-control"
                  value={form.city}
                  onChange={handleChange}
                />
              </div>

              <div className="col-md-6">
                <label htmlFor="sub-address" className="form-label fw-semibold">
                  {t('submitPlace.addressLabel')}
                </label>
                <input
                  id="sub-address"
                  name="address"
                  type="text"
                  className="form-control"
                  value={form.address}
                  onChange={handleChange}
                />
              </div>

              <div className="col-md-3">
                <label htmlFor="sub-lat" className="form-label fw-semibold">
                  {t('submitPlace.latLabel')}
                </label>
                <input
                  id="sub-lat"
                  name="latitude"
                  type="number"
                  step="any"
                  className="form-control"
                  value={form.latitude}
                  onChange={handleChange}
                />
              </div>

              <div className="col-md-3">
                <label htmlFor="sub-lng" className="form-label fw-semibold">
                  {t('submitPlace.lngLabel')}
                </label>
                <input
                  id="sub-lng"
                  name="longitude"
                  type="number"
                  step="any"
                  className="form-control"
                  value={form.longitude}
                  onChange={handleChange}
                />
              </div>

              <div className="col-12">
                <label htmlFor="sub-desc" className="form-label fw-semibold">
                  {t('submitPlace.descLabel')}
                </label>
                <textarea
                  id="sub-desc"
                  name="description"
                  rows={3}
                  className="form-control"
                  value={form.description}
                  onChange={handleChange}
                />
              </div>

              <div className="col-12">
                <label htmlFor="sub-history" className="form-label fw-semibold">
                  {t('submitPlace.historyLabel')}
                </label>
                <textarea
                  id="sub-history"
                  name="history"
                  rows={2}
                  className="form-control"
                  value={form.history}
                  onChange={handleChange}
                />
              </div>

              <div className="col-md-4">
                <label htmlFor="sub-open" className="form-label fw-semibold">
                  {t('submitPlace.openTimeLabel')}
                </label>
                <input
                  id="sub-open"
                  name="openingTime"
                  type="text"
                  className="form-control"
                  placeholder="e.g. 06:00 AM"
                  value={form.openingTime}
                  onChange={handleChange}
                />
              </div>

              <div className="col-md-4">
                <label htmlFor="sub-close" className="form-label fw-semibold">
                  {t('submitPlace.closeTimeLabel')}
                </label>
                <input
                  id="sub-close"
                  name="closingTime"
                  type="text"
                  className="form-control"
                  placeholder="e.g. 09:00 PM"
                  value={form.closingTime}
                  onChange={handleChange}
                />
              </div>

              <div className="col-md-4">
                <label htmlFor="sub-web" className="form-label fw-semibold">
                  {t('submitPlace.websiteLabel')}
                </label>
                <input
                  id="sub-web"
                  name="officialWebsite"
                  type="url"
                  dir="ltr"
                  className="form-control"
                  placeholder="https://..."
                  value={form.officialWebsite}
                  onChange={handleChange}
                />
              </div>

              <div className="col-12">
                <label htmlFor="sub-guidelines" className="form-label fw-semibold">
                  {t('submitPlace.guidelinesLabel')}
                </label>
                <input
                  id="sub-guidelines"
                  name="visitorGuidelines"
                  type="text"
                  className="form-control"
                  placeholder={t('submitPlace.guidelinesPlaceholder')}
                  value={form.visitorGuidelines}
                  onChange={handleChange}
                />
              </div>

              <div className="col-md-6">
                <div className="form-check mt-2">
                  <input
                    id="sub-wheelchair"
                    name="wheelchairAccessible"
                    type="checkbox"
                    className="form-check-input"
                    checked={form.wheelchairAccessible}
                    onChange={handleChange}
                  />
                  <label htmlFor="sub-wheelchair" className="form-check-label small">
                    {t('submitPlace.wheelchairLabel')}
                  </label>
                </div>
                <div className="form-check mt-1">
                  <input
                    id="sub-sensitive"
                    name="isSensitiveLocation"
                    type="checkbox"
                    className="form-check-input"
                    checked={form.isSensitiveLocation}
                    onChange={handleChange}
                  />
                  <label htmlFor="sub-sensitive" className="form-check-label small">
                    {t('submitPlace.sensitiveLabel')}
                  </label>
                </div>
              </div>

              <div className="col-md-6">
                <label htmlFor="sub-images" className="form-label fw-semibold">
                  {t('submitPlace.uploadLabel')}
                </label>
                <input
                  id="sub-images"
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  className="form-control"
                  onChange={(e) => setFiles(e.target.files)}
                />
              </div>

              {form.isSensitiveLocation && (
                <div className="col-12">
                  <label htmlFor="sub-privacy" className="form-label fw-semibold">
                    {t('submitPlace.privacyNoticeLabel')}
                  </label>
                  <input
                    id="sub-privacy"
                    name="privacyNotice"
                    type="text"
                    className="form-control"
                    placeholder={t('submitPlace.privacyPlaceholder')}
                    value={form.privacyNotice}
                    onChange={handleChange}
                  />
                </div>
              )}
            </div>

            <div className="d-flex justify-content-between align-items-center mt-4 pt-3 border-top">
              <Link to="/temples" className="btn btn-outline-secondary">
                {t('common.backToDirectory')}
              </Link>
              <button type="submit" className="btn btn-de-primary px-4" disabled={submitting}>
                {submitting ? t('common.submitting') : t('submitPlace.submitBtn')}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
