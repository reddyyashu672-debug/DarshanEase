import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner';
import LoadingSpinner from '../components/LoadingSpinner';
import { useAuth } from '../hooks/useAuth';
import { getErrorMessage } from '../services/api';
import { verifyBookingPass } from '../services/bookingService';
import {
  createOrganizerService,
  createOrganizerTemple,
  deleteOrganizerService,
  fetchOrganizerBookings,
  fetchOrganizerTemples,
  updateOrganizerBookingStatus,
  updateOrganizerTemple,
} from '../services/organizerService';
import { formatCurrency, formatDate } from '../utils/formatters';

const EMPTY_TEMPLE_FORM = {
  name: '',
  religion: 'Hinduism',
  tradition: '',
  category: 'Temple',
  deity: '',
  country: 'India',
  state: '',
  city: '',
  address: '',
  latitude: '',
  longitude: '',
  description: '',
  history: '',
  openingTime: '',
  closingTime: '',
  morningSlot: '',
  eveningSlot: '',
  officialWebsite: '',
  bookingInstructions: '',
  visitorGuidelines: '',
};

const EMPTY_SERVICE_FORM = {
  templeId: '',
  name: '',
  type: 'Normal',
  description: '',
  price: 50,
  convenienceFeePercent: 5,
  availableSlots: 100,
  timeSlots: '06:00 AM - 08:00 AM, 09:00 AM - 11:00 AM, 05:00 PM - 07:00 PM',
  durationMinutes: 60,
};

export default function OrganizerDashboardPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('places');
  const [temples, setTemples] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [editingTempleId, setEditingTempleId] = useState('');
  const [templeForm, setTempleForm] = useState(EMPTY_TEMPLE_FORM);
  const [imageFiles, setImageFiles] = useState([]);
  const [savingTemple, setSavingTemple] = useState(false);

  const [serviceForm, setServiceForm] = useState(EMPTY_SERVICE_FORM);
  const [savingService, setSavingService] = useState(false);

  const [verifyCode, setVerifyCode] = useState('');
  const [verifyRef, setVerifyRef] = useState('');
  const [verifyResult, setVerifyResult] = useState(null);
  const [verifying, setVerifying] = useState(false);

  const loadData = async () => {
    try {
      const [templeList, bookingData] = await Promise.all([
        fetchOrganizerTemples(),
        fetchOrganizerBookings(),
      ]);
      setTemples(templeList || []);
      setBookings(bookingData.bookings || []);
      setError('');
      if (templeList?.length > 0) {
        setServiceForm((prev) => ({
          ...prev,
          templeId: prev.templeId || templeList[0]._id,
        }));
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load organizer workspace.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([fetchOrganizerTemples(), fetchOrganizerBookings()])
      .then(([templeList, bookingData]) => {
        if (!active) return;
        setTemples(templeList || []);
        setBookings(bookingData.bookings || []);
        setError('');
        if (templeList?.length > 0) {
          setServiceForm((prev) => ({
            ...prev,
            templeId: prev.templeId || templeList[0]._id,
          }));
        }
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Unable to load organizer workspace.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleEditClick = (temple) => {
    setEditingTempleId(temple._id);
    setTempleForm({
      name: temple.name || '',
      religion: temple.religion || 'Hinduism',
      tradition: temple.tradition || '',
      category: temple.category || 'Temple',
      deity: temple.deity || '',
      country: temple.location?.country || '',
      state: temple.location?.state || '',
      city: temple.location?.city || '',
      address: temple.location?.address || '',
      latitude: temple.location?.latitude ?? '',
      longitude: temple.location?.longitude ?? '',
      description: temple.description || '',
      history: temple.history || '',
      openingTime: temple.timings?.openingTime || '',
      closingTime: temple.timings?.closingTime || '',
      morningSlot: temple.timings?.morningSlot || '',
      eveningSlot: temple.timings?.eveningSlot || '',
      officialWebsite: temple.officialWebsite || '',
      bookingInstructions: temple.bookingInstructions || '',
      visitorGuidelines: temple.visitorGuidelines || '',
    });
    setImageFiles([]);
    setActiveTab('form');
  };

  const handleTempleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSavingTemple(true);

    try {
      const fd = new FormData();
      fd.append('name', templeForm.name.trim());
      fd.append('religion', templeForm.religion);
      fd.append('tradition', templeForm.tradition.trim());
      fd.append('category', templeForm.category);
      fd.append('deity', templeForm.deity.trim());
      fd.append('description', templeForm.description.trim());
      fd.append('history', templeForm.history.trim());
      fd.append('officialWebsite', templeForm.officialWebsite.trim());
      fd.append('bookingInstructions', templeForm.bookingInstructions.trim());
      fd.append('visitorGuidelines', templeForm.visitorGuidelines.trim());
      fd.append(
        'location',
        JSON.stringify({
          country: templeForm.country.trim(),
          state: templeForm.state.trim(),
          city: templeForm.city.trim(),
          address: templeForm.address.trim(),
          latitude: templeForm.latitude !== '' ? Number(templeForm.latitude) : null,
          longitude: templeForm.longitude !== '' ? Number(templeForm.longitude) : null,
        })
      );
      fd.append(
        'timings',
        JSON.stringify({
          openingTime: templeForm.openingTime.trim(),
          closingTime: templeForm.closingTime.trim(),
          morningSlot: templeForm.morningSlot.trim(),
          eveningSlot: templeForm.eveningSlot.trim(),
        })
      );
      Array.from(imageFiles).forEach((file) => fd.append('images', file));

      if (editingTempleId) {
        await updateOrganizerTemple(editingTempleId, fd);
        setSuccess('Sacred place updated successfully.');
      } else {
        await createOrganizerTemple(fd);
        setSuccess(
          'Sacred place submitted! It will appear publicly once verified by an administrator.'
        );
      }

      setEditingTempleId('');
      setTempleForm(EMPTY_TEMPLE_FORM);
      setImageFiles([]);
      setActiveTab('places');
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to save temple details.'));
    } finally {
      setSavingTemple(false);
    }
  };

  const handleCreateService = async (e) => {
    e.preventDefault();
    if (!serviceForm.templeId) return;
    setError('');
    setSuccess('');
    setSavingService(true);
    try {
      await createOrganizerService(serviceForm.templeId, {
        name: serviceForm.name.trim(),
        type: serviceForm.type,
        description: serviceForm.description.trim(),
        price: Number(serviceForm.price),
        convenienceFeePercent: Number(serviceForm.convenienceFeePercent),
        availableSlots: Number(serviceForm.availableSlots),
        timeSlots: serviceForm.timeSlots,
        durationMinutes: Number(serviceForm.durationMinutes),
      });
      setSuccess('Darshan service configured and online booking pricing synced.');
      setServiceForm((prev) => ({
        ...EMPTY_SERVICE_FORM,
        templeId: prev.templeId,
      }));
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to create darshan service.'));
    } finally {
      setSavingService(false);
    }
  };

  const handleDeleteService = async (serviceId) => {
    setError('');
    setSuccess('');
    try {
      await deleteOrganizerService(serviceId);
      setSuccess('Darshan service removed.');
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to remove service.'));
    }
  };

  const handleBookingStatusChange = async (bookingId, status) => {
    setError('');
    setSuccess('');
    try {
      await updateOrganizerBookingStatus(bookingId, status);
      setSuccess(`Booking status updated to ${status}.`);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update booking status.'));
    }
  };

  return (
    <div className="container py-5">
      <div className="card de-card rounded-4 p-4 mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <span className="badge rounded-pill de-badge-vip px-3 py-2 mb-2">
              Organizer Portal
            </span>
            <h1 className="h2 fw-bold mb-1" style={{ color: 'var(--de-maroon)' }}>
              {user?.organizationName || user?.name}
            </h1>
            <p className="small text-muted mb-0">
              Register temples, upload photographs, configure Normal/VIP Darshan categories, and monitor bookings.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-de-primary"
            onClick={() => {
              setEditingTempleId('');
              setTempleForm(EMPTY_TEMPLE_FORM);
              setActiveTab('form');
            }}
          >
            <i className="bi bi-plus-circle me-1" aria-hidden="true" />
            Register New Temple / Place
          </button>
        </div>
      </div>

      <ul className="nav nav-pills gap-2 mb-4">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'places' ? 'active bg-dark' : 'text-dark border'}`}
            onClick={() => setActiveTab('places')}
          >
            My Places ({temples.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'form' ? 'active bg-dark' : 'text-dark border'}`}
            onClick={() => setActiveTab('form')}
          >
            {editingTempleId ? 'Edit Place' : 'Add Temple / Place'}
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'services' ? 'active bg-dark' : 'text-dark border'}`}
            onClick={() => setActiveTab('services')}
          >
            Darshan Services
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'bookings' ? 'active bg-dark' : 'text-dark border'}`}
            onClick={() => setActiveTab('bookings')}
          >
            Reservations ({bookings.length})
          </button>
        </li>
      </ul>

      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />
      <AlertBanner message={error} onClose={() => setError('')} />

      {loading ? (
        <LoadingSpinner message="Loading organizer portal..." />
      ) : (
        <>
          {activeTab === 'places' && (
            <div className="row g-3">
              {temples.length === 0 ? (
                <div className="col-12">
                  <div className="card de-card rounded-4 p-5 text-center">
                    <p className="text-muted mb-3">You haven&rsquo;t registered any temples yet.</p>
                    <button
                      type="button"
                      className="btn btn-de-primary align-self-center"
                      onClick={() => setActiveTab('form')}
                    >
                      Register Your First Temple
                    </button>
                  </div>
                </div>
              ) : (
                temples.map((t) => (
                  <div className="col-md-6" key={t._id}>
                    <div className="card de-card rounded-4 p-4 h-100">
                      <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                        <div>
                          <h2 className="h5 fw-bold mb-1" style={{ color: 'var(--de-maroon)' }}>
                            {t.name}
                          </h2>
                          <p className="small text-muted mb-0">
                            {t.religion} &bull; {[t.location?.city, t.location?.country].filter(Boolean).join(', ')}
                          </p>
                        </div>
                        <span
                          className={`badge text-capitalize ${
                            t.verificationStatus === 'verified'
                              ? 'bg-success'
                              : t.verificationStatus === 'rejected'
                                ? 'bg-danger'
                                : 'bg-warning text-dark'
                          }`}
                        >
                          {t.verificationStatus}
                        </span>
                      </div>

                      {t.rejectionReason && t.verificationStatus === 'rejected' && (
                        <p className="small text-danger mb-2">
                          Rejection reason: {t.rejectionReason}
                        </p>
                      )}

                      <p className="small text-secondary mb-3">
                        Configured services: <strong>{t.services?.length || 0}</strong> &bull; Online Booking:{' '}
                        <strong>{t.darshanAvailability ? 'Enabled' : 'Disabled'}</strong>
                      </p>

                      <div className="d-flex gap-2 mt-auto">
                        <button
                          type="button"
                          className="btn btn-sm btn-de-outline"
                          onClick={() => handleEditClick(t)}
                        >
                          Edit &amp; Upload Photos
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-light border"
                          onClick={() => {
                            setServiceForm((prev) => ({ ...prev, templeId: t._id }));
                            setActiveTab('services');
                          }}
                        >
                          Configure Services
                        </button>
                        {t.verificationStatus === 'verified' && (
                          <Link to={`/temples/${t._id}`} className="btn btn-sm btn-de-primary">
                            View Public Page
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'form' && (
            <form onSubmit={handleTempleSubmit} className="card de-card rounded-4 p-4 p-md-5">
              <h2 className="h5 fw-bold mb-3" style={{ color: 'var(--de-maroon)' }}>
                {editingTempleId ? 'Update Temple / Sacred Place' : 'Register New Temple / Sacred Place'}
              </h2>
              <div className="row g-3">
                <div className="col-md-6">
                  <label htmlFor="org-t-name" className="form-label fw-semibold">
                    Place Name *
                  </label>
                  <input
                    id="org-t-name"
                    type="text"
                    className="form-control"
                    required
                    value={templeForm.name}
                    onChange={(e) => setTempleForm((p) => ({ ...p, name: e.target.value }))}
                  />
                </div>
                <div className="col-md-3">
                  <label htmlFor="org-t-rel" className="form-label fw-semibold">
                    Religion *
                  </label>
                  <input
                    id="org-t-rel"
                    type="text"
                    className="form-control"
                    required
                    value={templeForm.religion}
                    onChange={(e) => setTempleForm((p) => ({ ...p, religion: e.target.value }))}
                  />
                </div>
                <div className="col-md-3">
                  <label htmlFor="org-t-cat" className="form-label fw-semibold">
                    Category
                  </label>
                  <input
                    id="org-t-cat"
                    type="text"
                    className="form-control"
                    value={templeForm.category}
                    onChange={(e) => setTempleForm((p) => ({ ...p, category: e.target.value }))}
                  />
                </div>
                <div className="col-md-4">
                  <label htmlFor="org-t-country" className="form-label fw-semibold">
                    Country *
                  </label>
                  <input
                    id="org-t-country"
                    type="text"
                    className="form-control"
                    required
                    value={templeForm.country}
                    onChange={(e) => setTempleForm((p) => ({ ...p, country: e.target.value }))}
                  />
                </div>
                <div className="col-md-4">
                  <label htmlFor="org-t-state" className="form-label fw-semibold">
                    State / Province
                  </label>
                  <input
                    id="org-t-state"
                    type="text"
                    className="form-control"
                    value={templeForm.state}
                    onChange={(e) => setTempleForm((p) => ({ ...p, state: e.target.value }))}
                  />
                </div>
                <div className="col-md-4">
                  <label htmlFor="org-t-city" className="form-label fw-semibold">
                    City
                  </label>
                  <input
                    id="org-t-city"
                    type="text"
                    className="form-control"
                    value={templeForm.city}
                    onChange={(e) => setTempleForm((p) => ({ ...p, city: e.target.value }))}
                  />
                </div>
                <div className="col-md-6">
                  <label htmlFor="org-t-addr" className="form-label fw-semibold">
                    Complete Address
                  </label>
                  <input
                    id="org-t-addr"
                    type="text"
                    className="form-control"
                    value={templeForm.address}
                    onChange={(e) => setTempleForm((p) => ({ ...p, address: e.target.value }))}
                  />
                </div>
                <div className="col-md-3">
                  <label htmlFor="org-t-lat" className="form-label fw-semibold">
                    Latitude
                  </label>
                  <input
                    id="org-t-lat"
                    type="number"
                    step="any"
                    className="form-control"
                    value={templeForm.latitude}
                    onChange={(e) => setTempleForm((p) => ({ ...p, latitude: e.target.value }))}
                  />
                </div>
                <div className="col-md-3">
                  <label htmlFor="org-t-lng" className="form-label fw-semibold">
                    Longitude
                  </label>
                  <input
                    id="org-t-lng"
                    type="number"
                    step="any"
                    className="form-control"
                    value={templeForm.longitude}
                    onChange={(e) => setTempleForm((p) => ({ ...p, longitude: e.target.value }))}
                  />
                </div>
                <div className="col-md-3">
                  <label htmlFor="org-t-open" className="form-label fw-semibold">
                    Opening Time
                  </label>
                  <input
                    id="org-t-open"
                    type="text"
                    className="form-control"
                    placeholder="06:00 AM"
                    value={templeForm.openingTime}
                    onChange={(e) => setTempleForm((p) => ({ ...p, openingTime: e.target.value }))}
                  />
                </div>
                <div className="col-md-3">
                  <label htmlFor="org-t-close" className="form-label fw-semibold">
                    Closing Time
                  </label>
                  <input
                    id="org-t-close"
                    type="text"
                    className="form-control"
                    placeholder="09:00 PM"
                    value={templeForm.closingTime}
                    onChange={(e) => setTempleForm((p) => ({ ...p, closingTime: e.target.value }))}
                  />
                </div>
                <div className="col-md-6">
                  <label htmlFor="org-t-photos" className="form-label fw-semibold">
                    Upload Temple Images
                  </label>
                  <input
                    id="org-t-photos"
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    className="form-control"
                    onChange={(e) => setImageFiles(e.target.files)}
                  />
                </div>
                <div className="col-12">
                  <label htmlFor="org-t-desc" className="form-label fw-semibold">
                    Description
                  </label>
                  <textarea
                    id="org-t-desc"
                    rows={3}
                    className="form-control"
                    value={templeForm.description}
                    onChange={(e) => setTempleForm((p) => ({ ...p, description: e.target.value }))}
                  />
                </div>
                <div className="col-12">
                  <label htmlFor="org-t-guide" className="form-label fw-semibold">
                    Visitor &amp; Booking Guidelines
                  </label>
                  <input
                    id="org-t-guide"
                    type="text"
                    className="form-control"
                    value={templeForm.bookingInstructions}
                    onChange={(e) =>
                      setTempleForm((p) => ({ ...p, bookingInstructions: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="mt-4">
                <button type="submit" className="btn btn-de-primary px-4" disabled={savingTemple}>
                  {savingTemple ? 'Saving...' : editingTempleId ? 'Save Changes' : 'Submit Temple'}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'services' && (
            <div className="row g-4">
              <div className="col-lg-5">
                <form onSubmit={handleCreateService} className="card de-card rounded-4 p-4">
                  <h2 className="h5 fw-bold mb-3" style={{ color: 'var(--de-maroon)' }}>
                    Add Darshan Service
                  </h2>
                  <div className="mb-3">
                    <label htmlFor="svc-temple" className="form-label small fw-semibold">
                      Select Place *
                    </label>
                    <select
                      id="svc-temple"
                      className="form-select"
                      required
                      value={serviceForm.templeId}
                      onChange={(e) =>
                        setServiceForm((p) => ({ ...p, templeId: e.target.value }))
                      }
                    >
                      <option value="">Choose temple...</option>
                      {temples.map((t) => (
                        <option key={t._id} value={t._id}>
                          {t.name} ({t.verificationStatus})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="row g-2 mb-3">
                    <div className="col-7">
                      <label htmlFor="svc-name" className="form-label small fw-semibold">
                        Service Name *
                      </label>
                      <input
                        id="svc-name"
                        type="text"
                        className="form-control"
                        required
                        placeholder="e.g. Sugam VIP Darshan"
                        value={serviceForm.name}
                        onChange={(e) =>
                          setServiceForm((p) => ({ ...p, name: e.target.value }))
                        }
                      />
                    </div>
                    <div className="col-5">
                      <label htmlFor="svc-type" className="form-label small fw-semibold">
                        Category *
                      </label>
                      <select
                        id="svc-type"
                        className="form-select"
                        value={serviceForm.type}
                        onChange={(e) =>
                          setServiceForm((p) => ({ ...p, type: e.target.value }))
                        }
                      >
                        <option value="Normal">Normal</option>
                        <option value="VIP">VIP</option>
                        <option value="Special">Special</option>
                        <option value="Aarti">Aarti</option>
                      </select>
                    </div>
                  </div>
                  <div className="row g-2 mb-3">
                    <div className="col-4">
                      <label htmlFor="svc-price" className="form-label small fw-semibold">
                        Price (INR)
                      </label>
                      <input
                        id="svc-price"
                        type="number"
                        min={0}
                        className="form-control"
                        value={serviceForm.price}
                        onChange={(e) =>
                          setServiceForm((p) => ({ ...p, price: e.target.value }))
                        }
                      />
                    </div>
                    <div className="col-4">
                      <label htmlFor="svc-slots" className="form-label small fw-semibold">
                        Daily Slots
                      </label>
                      <input
                        id="svc-slots"
                        type="number"
                        min={1}
                        className="form-control"
                        value={serviceForm.availableSlots}
                        onChange={(e) =>
                          setServiceForm((p) => ({ ...p, availableSlots: e.target.value }))
                        }
                      />
                    </div>
                    <div className="col-4">
                      <label htmlFor="svc-fee" className="form-label small fw-semibold">
                        Fee %
                      </label>
                      <input
                        id="svc-fee"
                        type="number"
                        min={0}
                        max={50}
                        className="form-control"
                        value={serviceForm.convenienceFeePercent}
                        onChange={(e) =>
                          setServiceForm((p) => ({
                            ...p,
                            convenienceFeePercent: e.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>
                  <div className="mb-3">
                    <label htmlFor="svc-times" className="form-label small fw-semibold">
                      Time Slots (comma separated)
                    </label>
                    <input
                      id="svc-times"
                      type="text"
                      className="form-control"
                      value={serviceForm.timeSlots}
                      onChange={(e) =>
                        setServiceForm((p) => ({ ...p, timeSlots: e.target.value }))
                      }
                    />
                  </div>
                  <button type="submit" className="btn btn-de-primary w-100" disabled={savingService}>
                    {savingService ? 'Saving...' : 'Save Darshan Service'}
                  </button>
                </form>
              </div>

              <div className="col-lg-7">
                <div className="card de-card rounded-4 p-4">
                  <h2 className="h5 fw-bold mb-3" style={{ color: 'var(--de-maroon)' }}>
                    Configured Services
                  </h2>
                  {temples
                    .filter((t) => !serviceForm.templeId || t._id === serviceForm.templeId)
                    .map((t) => (
                      <div key={t._id} className="mb-3">
                        <h3 className="h6 fw-bold text-muted">{t.name}</h3>
                        {(!t.services || t.services.length === 0) ? (
                          <p className="small text-muted">No services configured yet.</p>
                        ) : (
                          <div className="d-grid gap-2">
                            {t.services.map((s) => (
                              <div
                                key={s._id}
                                className="p-3 rounded-3 border bg-white d-flex justify-content-between align-items-center"
                              >
                                <div className="small">
                                  <strong>{s.name}</strong> ({s.type}) &bull;{' '}
                                  {formatCurrency(s.price)} &bull; {s.availableSlots} slots/day
                                </div>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger"
                                  onClick={() => handleDeleteService(s._id)}
                                >
                                  Delete
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'bookings' && (
            <div className="d-grid gap-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setVerifying(true);
                  setVerifyResult(null);
                  try {
                    const res = await verifyBookingPass({
                      bookingCode: verifyCode.trim(),
                      verificationRef: verifyRef.trim(),
                    });
                    setVerifyResult(res);
                  } catch (err) {
                    setVerifyResult({
                      valid: false,
                      reason: getErrorMessage(err, 'Verification failed.'),
                    });
                  } finally {
                    setVerifying(false);
                  }
                }}
                className="card de-card rounded-4 p-4"
              >
                <h2 className="h5 fw-bold mb-2" style={{ color: 'var(--de-maroon)' }}>
                  Gate QR Pass Verification
                </h2>
                <div className="row g-2 align-items-end">
                  <div className="col-md-5">
                    <label htmlFor="org-v-code" className="form-label small fw-semibold">
                      Booking Code
                    </label>
                    <input
                      id="org-v-code"
                      type="text"
                      className="form-control"
                      placeholder="DE-YYYYMMDD-XXXXXX"
                      required
                      value={verifyCode}
                      onChange={(e) => setVerifyCode(e.target.value)}
                    />
                  </div>
                  <div className="col-md-5">
                    <label htmlFor="org-v-ref" className="form-label small fw-semibold">
                      Verification Ref (from QR)
                    </label>
                    <input
                      id="org-v-ref"
                      type="text"
                      className="form-control"
                      placeholder="16-character hex signature"
                      required
                      value={verifyRef}
                      onChange={(e) => setVerifyRef(e.target.value)}
                    />
                  </div>
                  <div className="col-md-2">
                    <button type="submit" className="btn btn-de-primary w-100" disabled={verifying}>
                      {verifying ? 'Checking...' : 'Verify'}
                    </button>
                  </div>
                </div>
                {verifyResult && (
                  <div
                    className={`alert mt-3 mb-0 small ${
                      verifyResult.valid ? 'alert-success' : 'alert-danger'
                    }`}
                    role="status"
                  >
                    <strong>{verifyResult.valid ? 'VALID PASS: ' : 'INVALID PASS: '}</strong>
                    {verifyResult.reason}
                    {verifyResult.booking?.visitorName && (
                      <span>
                        {' '}
                        &mdash; {verifyResult.booking.visitorName} ({verifyResult.booking.ticketQuantity}{' '}
                        tickets, {verifyResult.booking.darshanType})
                      </span>
                    )}
                  </div>
                )}
              </form>

              <div className="card de-card rounded-4 p-4">
                <h2 className="h5 fw-bold mb-3" style={{ color: 'var(--de-maroon)' }}>
                  Temple Reservations
                </h2>
                {bookings.length === 0 ? (
                  <p className="small text-muted mb-0">No bookings received yet.</p>
                ) : (
                  <div className="table-responsive">
                    <table className="table align-middle small mb-0">
                      <thead>
                        <tr className="text-muted">
                          <th>Ref</th>
                          <th>Place</th>
                          <th>Visitor</th>
                          <th>Date &amp; Slot</th>
                          <th>Qty</th>
                          <th>Amount</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bookings.map((b) => (
                          <tr key={b._id}>
                            <td className="fw-semibold">{b.bookingCode}</td>
                            <td>{b.temple?.name}</td>
                            <td>{b.devoteeDetails?.fullName}</td>
                            <td>
                              {formatDate(b.darshanDate)} <br />
                              <span className="text-muted">{b.timeSlot}</span>
                            </td>
                            <td>{b.ticketQuantity}</td>
                            <td>{formatCurrency(b.totalAmount)}</td>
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
                                {b.status}
                              </span>
                            </td>
                            <td>
                              {b.status === 'Confirmed' && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-primary"
                                  onClick={() => handleBookingStatusChange(b._id, 'Completed')}
                                >
                                  Mark Completed
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
