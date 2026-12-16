import { useCallback, useEffect, useState } from 'react';
import AlertBanner from '../components/AlertBanner';
import LoadingSpinner from '../components/LoadingSpinner';
import TempleImageUploadField from '../components/TempleImageUploadField';
import {
  createAdminTaxonomy,
  createAdminTemple,
  deleteAdminTaxonomy,
  deleteAdminTemple,
  fetchAdminStats,
  fetchAdminTaxonomy,
  fetchAdminTemples,
  fetchAdminUsers,
  fetchDuplicateTemples,
  importTemplesFromJson,
  importTemplesFromOsm,
  updateAdminUser,
  verifyAdminTemple,
} from '../services/adminService';
import { getErrorMessage } from '../services/api';
import { formatCurrency } from '../utils/formatters';

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState('places');
  const [stats, setStats] = useState(null);
  const [temples, setTemples] = useState([]);
  const [templeFilters, setTempleFilters] = useState({
    search: '',
    country: '',
    religion: '',
    verificationStatus: '',
  });
  const [filterMeta, setFilterMeta] = useState({ countries: [], religions: [] });
  const [users, setUsers] = useState([]);
  const [taxonomy, setTaxonomy] = useState([]);
  const [duplicates, setDuplicates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Add place form
  const [newPlace, setNewPlace] = useState({
    name: '',
    religion: 'Hinduism',
    category: 'Temple',
    country: '',
    state: '',
    city: '',
    address: '',
    latitude: '',
    longitude: '',
    description: '',
    officialWebsite: '',
  });
  const [adminImageFiles, setAdminImageFiles] = useState([]);

  // OSM & JSON import states
  const [osmForm, setOsmForm] = useState({
    country: 'India',
    city: '',
    religion: 'all',
    limit: 10,
  });
  const [importingOsm, setImportingOsm] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [importingJson, setImportingJson] = useState(false);

  // Taxonomy form
  const [taxForm, setTaxForm] = useState({
    kind: 'category',
    name: '',
    description: '',
  });

  const loadAll = useCallback(async (filtersOverride) => {
    const activeFilters = filtersOverride || {};
    setError('');
    try {
      const [statsData, templesData, usersData, taxData, dupData] = await Promise.all([
        fetchAdminStats(),
        fetchAdminTemples({ ...activeFilters, limit: 50 }),
        fetchAdminUsers(),
        fetchAdminTaxonomy(),
        fetchDuplicateTemples(),
      ]);
      setStats(statsData);
      setTemples(templesData.temples || []);
      setFilterMeta(templesData.filters || { countries: [], religions: [] });
      setUsers(usersData || []);
      setTaxonomy(taxData || []);
      setDuplicates(dupData || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load Admin Console data.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchAdminStats(),
      fetchAdminTemples({ limit: 50 }),
      fetchAdminUsers(),
      fetchAdminTaxonomy(),
      fetchDuplicateTemples(),
    ])
      .then(([statsData, templesData, usersData, taxData, dupData]) => {
        if (!active) return;
        setStats(statsData);
        setTemples(templesData.temples || []);
        setFilterMeta(templesData.filters || { countries: [], religions: [] });
        setUsers(usersData || []);
        setTaxonomy(taxData || []);
        setDuplicates(dupData || []);
        setError('');
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Unable to load Admin Console data.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleVerify = async (templeId, status) => {
    setError('');
    setSuccess('');
    try {
      const rejectionReason =
        status === 'rejected'
          ? 'Record could not be verified against official sources.'
          : '';
      await verifyAdminTemple(templeId, { status, rejectionReason });
      setSuccess(`Sacred place marked as ${status}.`);
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update verification status.'));
    }
  };

  const handleDeleteOrDeactivate = async (templeId, hard = false) => {
    setError('');
    setSuccess('');
    try {
      await deleteAdminTemple(templeId, hard);
      setSuccess(hard ? 'Record permanently deleted.' : 'Record deactivated.');
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update temple record.'));
    }
  };

  const handleCreatePlace = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const fd = new FormData();
      fd.append('name', newPlace.name.trim());
      fd.append('religion', newPlace.religion);
      fd.append('category', newPlace.category);
      fd.append('description', newPlace.description.trim());
      fd.append('officialWebsite', newPlace.officialWebsite.trim());
      fd.append(
        'location',
        JSON.stringify({
          country: newPlace.country.trim(),
          state: newPlace.state.trim(),
          city: newPlace.city.trim(),
          address: newPlace.address.trim(),
          latitude: newPlace.latitude !== '' ? Number(newPlace.latitude) : null,
          longitude: newPlace.longitude !== '' ? Number(newPlace.longitude) : null,
        })
      );
      Array.from(adminImageFiles).forEach((file) => fd.append('images', file));
      await createAdminTemple(fd);
      setSuccess('New verified sacred place added.');
      setNewPlace({
        name: '',
        religion: 'Hinduism',
        category: 'Temple',
        country: '',
        state: '',
        city: '',
        address: '',
        latitude: '',
        longitude: '',
        description: '',
        officialWebsite: '',
      });
      setAdminImageFiles([]);
      await loadAll();
      setActiveTab('places');
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to create sacred place.'));
    }
  };

  const handleOsmImport = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setImportingOsm(true);
    try {
      const summary = await importTemplesFromOsm(osmForm);
      setSuccess(
        `OpenStreetMap import finished: ${summary.importedCount} imported (pending verification), ${summary.skippedDuplicateCount} duplicates skipped.`
      );
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err, 'OpenStreetMap discovery import failed.'));
    } finally {
      setImportingOsm(false);
    }
  };

  const handleJsonImport = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setImportingJson(true);
    try {
      const parsed = JSON.parse(jsonInput);
      const records = Array.isArray(parsed) ? parsed : parsed.temples;
      const summary = await importTemplesFromJson({
        temples: records,
        sourceName: 'Admin Bulk JSON Import',
        markVerified: false,
      });
      setSuccess(
        `JSON import complete: ${summary.importedCount} imported (pending review), ${summary.skippedDuplicateCount} duplicates skipped, ${summary.invalidCount} invalid.`
      );
      setJsonInput('');
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid JSON or import error.'));
    } finally {
      setImportingJson(false);
    }
  };

  const handleAddTaxonomy = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await createAdminTaxonomy(taxForm);
      setSuccess(`Added ${taxForm.name} to ${taxForm.kind}.`);
      setTaxForm({ kind: 'category', name: '', description: '' });
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to add taxonomy item.'));
    }
  };

  const handleDeleteTaxonomy = async (id) => {
    setError('');
    setSuccess('');
    try {
      await deleteAdminTaxonomy(id);
      setSuccess('Taxonomy entry removed.');
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete taxonomy entry.'));
    }
  };

  const handleToggleUserStatus = async (u) => {
    setError('');
    setSuccess('');
    try {
      await updateAdminUser(u._id, { isActive: !u.isActive });
      setSuccess(`${u.name} account ${u.isActive ? 'deactivated' : 'activated'}.`);
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update user status.'));
    }
  };

  return (
    <div className="container py-5">
      <div className="mb-4">
        <span className="badge rounded-pill de-badge-vip px-3 py-2 mb-2">
          Administrator Console
        </span>
        <h1 className="h2 fw-bold mb-1" style={{ color: 'var(--de-maroon)' }}>
          Global Sacred Places &amp; Platform Management
        </h1>
        <div className="de-gold-divider" />
      </div>

      {stats && (
        <div className="row g-3 mb-4">
          <div className="col-6 col-lg-2">
            <div className="card de-card rounded-4 p-3 h-100">
              <span className="small text-muted">Verified Places</span>
              <strong className="fs-3 text-success">{stats.temples.verified}</strong>
            </div>
          </div>
          <div className="col-6 col-lg-2">
            <div className="card de-card rounded-4 p-3 h-100">
              <span className="small text-muted">Pending Review</span>
              <strong className="fs-3 text-warning">{stats.temples.pending}</strong>
            </div>
          </div>
          <div className="col-6 col-lg-2">
            <div className="card de-card rounded-4 p-3 h-100">
              <span className="small text-muted">Countries</span>
              <strong className="fs-3" style={{ color: 'var(--de-maroon)' }}>
                {stats.temples.countriesCovered}
              </strong>
            </div>
          </div>
          <div className="col-6 col-lg-2">
            <div className="card de-card rounded-4 p-3 h-100">
              <span className="small text-muted">Devotees / Orgs</span>
              <strong className="fs-3" style={{ color: 'var(--de-maroon)' }}>
                {stats.users.devotees} / {stats.users.organizers}
              </strong>
            </div>
          </div>
          <div className="col-6 col-lg-2">
            <div className="card de-card rounded-4 p-3 h-100">
              <span className="small text-muted">Bookings</span>
              <strong className="fs-3" style={{ color: 'var(--de-saffron-dark)' }}>
                {stats.bookings.total}
              </strong>
            </div>
          </div>
          <div className="col-6 col-lg-2">
            <div className="card de-card rounded-4 p-3 h-100">
              <span className="small text-muted">Revenue</span>
              <strong className="fs-5" style={{ color: 'var(--de-maroon)' }}>
                {formatCurrency(stats.bookings.totalRevenue)}
              </strong>
            </div>
          </div>
        </div>
      )}

      <ul className="nav nav-pills gap-2 mb-4">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'places' ? 'active bg-dark' : 'text-dark border'}`}
            onClick={() => setActiveTab('places')}
          >
            Directory &amp; Verification ({temples.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'add' ? 'active bg-dark' : 'text-dark border'}`}
            onClick={() => setActiveTab('add')}
          >
            Add Sacred Place
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'import' ? 'active bg-dark' : 'text-dark border'}`}
            onClick={() => setActiveTab('import')}
          >
            OSM &amp; JSON Bulk Import
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'taxonomy' ? 'active bg-dark' : 'text-dark border'}`}
            onClick={() => setActiveTab('taxonomy')}
          >
            Religions &amp; Categories ({taxonomy.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'users' ? 'active bg-dark' : 'text-dark border'}`}
            onClick={() => setActiveTab('users')}
          >
            Users ({users.length}) &amp; Duplicates ({duplicates.length})
          </button>
        </li>
      </ul>

      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />
      <AlertBanner message={error} onClose={() => setError('')} />

      {loading ? (
        <LoadingSpinner message="Loading Admin Console..." />
      ) : (
        <>
          {activeTab === 'places' && (
            <div className="card de-card rounded-4 p-4">
              <div className="row g-2 mb-3">
                <div className="col-md-4">
                  <input
                    type="search"
                    className="form-control form-control-sm"
                    placeholder="Filter by name or city..."
                    value={templeFilters.search}
                    onChange={(e) =>
                      setTempleFilters((p) => ({ ...p, search: e.target.value }))
                    }
                  />
                </div>
                <div className="col-md-2">
                  <select
                    className="form-select form-select-sm"
                    value={templeFilters.country}
                    onChange={(e) =>
                      setTempleFilters((p) => ({ ...p, country: e.target.value }))
                    }
                  >
                    <option value="">All Countries</option>
                    {filterMeta.countries.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-2">
                  <select
                    className="form-select form-select-sm"
                    value={templeFilters.religion}
                    onChange={(e) =>
                      setTempleFilters((p) => ({ ...p, religion: e.target.value }))
                    }
                  >
                    <option value="">All Religions</option>
                    {filterMeta.religions.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-2">
                  <select
                    className="form-select form-select-sm"
                    value={templeFilters.verificationStatus}
                    onChange={(e) =>
                      setTempleFilters((p) => ({
                        ...p,
                        verificationStatus: e.target.value,
                      }))
                    }
                  >
                    <option value="">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="verified">Verified</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>
                <div className="col-md-2">
                  <button
                    type="button"
                    className="btn btn-sm btn-de-primary w-100"
                    onClick={() => loadAll(templeFilters)}
                  >
                    Filter
                  </button>
                </div>
              </div>

              <div className="table-responsive">
                <table className="table align-middle small mb-0">
                  <thead>
                    <tr className="text-muted">
                      <th>Place</th>
                      <th>Religion / Category</th>
                      <th>Location</th>
                      <th>Source</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {temples.map((t) => (
                      <tr key={t._id}>
                        <td>
                          <strong style={{ color: 'var(--de-maroon)' }}>{t.name}</strong>
                          {!t.isActive && (
                            <span className="badge bg-secondary ms-1">Inactive</span>
                          )}
                        </td>
                        <td>
                          {t.religion} <br />
                          <span className="text-muted">{t.category}</span>
                        </td>
                        <td>
                          {[t.location?.city, t.location?.country].filter(Boolean).join(', ')}
                        </td>
                        <td className="text-muted">{t.source?.name}</td>
                        <td>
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
                        </td>
                        <td>
                          <div className="d-flex flex-wrap gap-1">
                            {t.verificationStatus !== 'verified' && (
                              <button
                                type="button"
                                className="btn btn-sm btn-success"
                                onClick={() => handleVerify(t._id, 'verified')}
                              >
                                Approve
                              </button>
                            )}
                            {t.verificationStatus !== 'rejected' && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-warning text-dark"
                                onClick={() => handleVerify(t._id, 'rejected')}
                              >
                                Reject
                              </button>
                            )}
                            {t.isActive && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger"
                                onClick={() => handleDeleteOrDeactivate(t._id, false)}
                              >
                                Deactivate
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'add' && (
            <form onSubmit={handleCreatePlace} className="card de-card rounded-4 p-4">
              <h2 className="h5 fw-bold mb-3" style={{ color: 'var(--de-maroon)' }}>
                Add Verified Sacred Place
              </h2>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Name *</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={newPlace.name}
                    onChange={(e) => setNewPlace((p) => ({ ...p, name: e.target.value }))}
                  />
                </div>
                <div className="col-md-3">
                  <label className="form-label small fw-semibold">Religion *</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={newPlace.religion}
                    onChange={(e) => setNewPlace((p) => ({ ...p, religion: e.target.value }))}
                  />
                </div>
                <div className="col-md-3">
                  <label className="form-label small fw-semibold">Category *</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={newPlace.category}
                    onChange={(e) => setNewPlace((p) => ({ ...p, category: e.target.value }))}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Country *</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={newPlace.country}
                    onChange={(e) => setNewPlace((p) => ({ ...p, country: e.target.value }))}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">State</label>
                  <input
                    type="text"
                    className="form-control"
                    value={newPlace.state}
                    onChange={(e) => setNewPlace((p) => ({ ...p, state: e.target.value }))}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">City</label>
                  <input
                    type="text"
                    className="form-control"
                    value={newPlace.city}
                    onChange={(e) => setNewPlace((p) => ({ ...p, city: e.target.value }))}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Official Website</label>
                  <input
                    type="url"
                    className="form-control"
                    value={newPlace.officialWebsite}
                    onChange={(e) =>
                      setNewPlace((p) => ({ ...p, officialWebsite: e.target.value }))
                    }
                  />
                </div>
                <div className="col-md-3">
                  <label className="form-label small fw-semibold">Latitude</label>
                  <input
                    type="number"
                    step="any"
                    className="form-control"
                    value={newPlace.latitude}
                    onChange={(e) => setNewPlace((p) => ({ ...p, latitude: e.target.value }))}
                  />
                </div>
                <div className="col-md-3">
                  <label className="form-label small fw-semibold">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    className="form-control"
                    value={newPlace.longitude}
                    onChange={(e) => setNewPlace((p) => ({ ...p, longitude: e.target.value }))}
                  />
                </div>
                <div className="col-12">
                  <TempleImageUploadField
                    id="admin-t-photos"
                    label="Temple Images"
                    labelClassName="form-label small fw-semibold"
                    files={adminImageFiles}
                    onChange={setAdminImageFiles}
                  />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold">Description</label>
                  <textarea
                    rows={3}
                    className="form-control"
                    value={newPlace.description}
                    onChange={(e) => setNewPlace((p) => ({ ...p, description: e.target.value }))}
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-de-primary mt-3">
                Save Sacred Place
              </button>
            </form>
          )}

          {activeTab === 'import' && (
            <div className="row g-4">
              <div className="col-lg-5">
                <form onSubmit={handleOsmImport} className="card de-card rounded-4 p-4 h-100">
                  <h2 className="h5 fw-bold mb-2" style={{ color: 'var(--de-maroon)' }}>
                    OpenStreetMap Live Discovery
                  </h2>
                  <p className="small text-muted mb-3">
                    Queries Overpass API and imports genuine geographic locations as pending verification without inventing timings or prices.
                  </p>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Country *</label>
                    <input
                      type="text"
                      className="form-control"
                      required
                      value={osmForm.country}
                      onChange={(e) => setOsmForm((p) => ({ ...p, country: e.target.value }))}
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">City (optional)</label>
                    <input
                      type="text"
                      className="form-control"
                      value={osmForm.city}
                      onChange={(e) => setOsmForm((p) => ({ ...p, city: e.target.value }))}
                    />
                  </div>
                  <div className="row g-2 mb-3">
                    <div className="col-7">
                      <label className="form-label small fw-semibold">Religion</label>
                      <select
                        className="form-select"
                        value={osmForm.religion}
                        onChange={(e) => setOsmForm((p) => ({ ...p, religion: e.target.value }))}
                      >
                        <option value="all">All Religions</option>
                        <option value="hindu">Hinduism</option>
                        <option value="christian">Christianity</option>
                        <option value="muslim">Islam</option>
                        <option value="buddhist">Buddhism</option>
                        <option value="sikh">Sikhism</option>
                        <option value="jain">Jainism</option>
                        <option value="jewish">Judaism</option>
                        <option value="shinto">Shinto</option>
                        <option value="taoist">Taoism</option>
                        <option value="indigenous">Indigenous</option>
                      </select>
                    </div>
                    <div className="col-5">
                      <label className="form-label small fw-semibold">Limit (1-30)</label>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        className="form-control"
                        value={osmForm.limit}
                        onChange={(e) =>
                          setOsmForm((p) => ({ ...p, limit: Number(e.target.value) }))
                        }
                      />
                    </div>
                  </div>
                  <button type="submit" className="btn btn-de-primary w-100" disabled={importingOsm}>
                    {importingOsm ? 'Discovering from OSM...' : 'Discover & Import from OpenStreetMap'}
                  </button>
                </form>
              </div>

              <div className="col-lg-7">
                <form onSubmit={handleJsonImport} className="card de-card rounded-4 p-4 h-100">
                  <h2 className="h5 fw-bold mb-2" style={{ color: 'var(--de-maroon)' }}>
                    Bulk JSON Dataset Import
                  </h2>
                  <p className="small text-muted mb-3">
                    Paste an array of sacred place JSON objects. Duplicates are skipped automatically.
                  </p>
                  <textarea
                    rows={8}
                    className="form-control font-monospace small mb-3"
                    placeholder='[{"name":"Example Shrine","religion":"Shinto","category":"Shrine","location":{"country":"Japan","city":"Nara"}}]'
                    value={jsonInput}
                    onChange={(e) => setJsonInput(e.target.value)}
                    required
                  />
                  <button type="submit" className="btn btn-de-saffron" disabled={importingJson}>
                    {importingJson ? 'Importing...' : 'Validate & Import JSON Dataset'}
                  </button>
                </form>
              </div>
            </div>
          )}

          {activeTab === 'taxonomy' && (
            <div className="row g-4">
              <div className="col-lg-4">
                <form onSubmit={handleAddTaxonomy} className="card de-card rounded-4 p-4">
                  <h2 className="h5 fw-bold mb-3" style={{ color: 'var(--de-maroon)' }}>
                    Add Religion or Category
                  </h2>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Type</label>
                    <select
                      className="form-select"
                      value={taxForm.kind}
                      onChange={(e) => setTaxForm((p) => ({ ...p, kind: e.target.value }))}
                    >
                      <option value="religion">Religion / Tradition</option>
                      <option value="category">Place Category</option>
                    </select>
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      required
                      value={taxForm.name}
                      onChange={(e) => setTaxForm((p) => ({ ...p, name: e.target.value }))}
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Description</label>
                    <input
                      type="text"
                      className="form-control"
                      value={taxForm.description}
                      onChange={(e) => setTaxForm((p) => ({ ...p, description: e.target.value }))}
                    />
                  </div>
                  <button type="submit" className="btn btn-de-primary w-100">
                    Add Entry
                  </button>
                </form>
              </div>
              <div className="col-lg-8">
                <div className="card de-card rounded-4 p-4">
                  <h2 className="h5 fw-bold mb-3" style={{ color: 'var(--de-maroon)' }}>
                    Managed Religions &amp; Categories
                  </h2>
                  <div className="d-flex flex-wrap gap-2">
                    {taxonomy.map((item) => (
                      <div
                        key={item._id}
                        className="badge bg-light text-dark border p-2 d-flex align-items-center gap-2"
                      >
                        <span className="text-uppercase text-muted" style={{ fontSize: '0.68rem' }}>
                          {item.kind}
                        </span>
                        <strong>{item.name}</strong>
                        <button
                          type="button"
                          className="btn-close"
                          style={{ fontSize: '0.6rem' }}
                          aria-label={`Remove ${item.name}`}
                          onClick={() => handleDeleteTaxonomy(item._id)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'users' && (
            <div className="d-grid gap-4">
              {duplicates.length > 0 && (
                <div className="card de-card rounded-4 p-4 border-warning">
                  <h2 className="h5 fw-bold mb-3 text-warning-emphasis">
                    Potential Duplicate Records Detected
                  </h2>
                  {duplicates.map((grp, i) => (
                    <div key={i} className="p-3 rounded-3 border bg-white mb-2 small">
                      <strong>
                        {grp._id.name} ({grp._id.country})
                      </strong>{' '}
                      &mdash; {grp.count} records
                      <div className="d-flex flex-wrap gap-2 mt-2">
                        {grp.records.map((rec) => (
                          <span key={rec._id} className="badge bg-light text-dark border">
                            {rec.city || 'No city'} ({rec.source}) &bull; {rec.verificationStatus}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="card de-card rounded-4 p-4">
                <h2 className="h5 fw-bold mb-3" style={{ color: 'var(--de-maroon)' }}>
                  Registered Users
                </h2>
                <div className="table-responsive">
                  <table className="table align-middle small mb-0">
                    <thead>
                      <tr className="text-muted">
                        <th>Name</th>
                        <th>Email</th>
                        <th>Role</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((u) => (
                        <tr key={u._id}>
                          <td className="fw-semibold">{u.name}</td>
                          <td>{u.email}</td>
                          <td className="text-capitalize">{u.role}</td>
                          <td>
                            <span
                              className={`badge ${u.isActive ? 'bg-success' : 'bg-secondary'}`}
                            >
                              {u.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td>
                            {u.role !== 'admin' && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                onClick={() => handleToggleUserStatus(u)}
                              >
                                {u.isActive ? 'Deactivate' : 'Activate'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
