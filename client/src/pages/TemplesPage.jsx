import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner';
import LoadingSpinner from '../components/LoadingSpinner';
import TempleCard from '../components/TempleCard';
import TempleMap from '../components/TempleMap';
import { useLanguage } from '../hooks/useLanguage';
import { getErrorMessage } from '../services/api';
import { fetchTemples } from '../services/templeService';

export default function TemplesPage() {
  const { t, translateReligion, translateCategory, translateDarshanType } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    country: searchParams.get('country') || '',
    state: searchParams.get('state') || '',
    city: searchParams.get('city') || '',
    religion: searchParams.get('religion') || '',
    category: searchParams.get('category') || '',
    darshanType: searchParams.get('darshanType') || '',
    bookableOnly: searchParams.get('bookableOnly') || '',
    sort: searchParams.get('sort') || 'featured',
  });

  const [viewMode, setViewMode] = useState('grid');
  const [temples, setTemples] = useState([]);
  const [filterOptions, setFilterOptions] = useState({
    countries: [],
    states: [],
    cities: [],
    religions: [],
    categories: [],
  });
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const activeFilters = {
      search: searchParams.get('search') || '',
      country: searchParams.get('country') || '',
      state: searchParams.get('state') || '',
      city: searchParams.get('city') || '',
      religion: searchParams.get('religion') || '',
      category: searchParams.get('category') || '',
      darshanType: searchParams.get('darshanType') || '',
      bookableOnly: searchParams.get('bookableOnly') || '',
      sort: searchParams.get('sort') || 'featured',
    };
    const pg = Number(searchParams.get('page')) || 1;

    fetchTemples({ ...activeFilters, page: pg, limit: 12 })
      .then((data) => {
        if (!active) return;
        setTemples(data.temples || []);
        setFilterOptions(
          data.filters || {
            countries: [],
            states: [],
            cities: [],
            religions: [],
            categories: [],
          }
        );
        setPagination(data.pagination || { page: 1, total: 0, totalPages: 1 });
        setError('');
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, t('directory.fetchError')));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [searchParams, t]);

  const handleFilterChange = (e) => {
    const { name, type, checked, value } = e.target;
    setFilters((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? (checked ? 'true' : '') : value,
    }));
  };

  const handleApplyFilters = (e) => {
    e.preventDefault();
    const nextParams = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v && v.trim() && !(k === 'sort' && v === 'featured')) {
        nextParams.set(k, v.trim());
      }
    });
    if (nextParams.toString() !== searchParams.toString()) {
      setLoading(true);
      setSearchParams(nextParams);
    }
  };

  const handleResetFilters = () => {
    setFilters({
      search: '',
      country: '',
      state: '',
      city: '',
      religion: '',
      category: '',
      darshanType: '',
      bookableOnly: '',
      sort: 'featured',
    });
    if (searchParams.toString() !== '') {
      setLoading(true);
      setSearchParams({});
    }
  };

  return (
    <div className="container py-5">
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
        <div>
          <h1 className="fw-bold mb-2" style={{ color: 'var(--de-maroon)' }}>
            {t('directory.title')}
          </h1>
          <p className="text-muted mb-2">{t('directory.subtitle')}</p>
          <div className="de-gold-divider" />
        </div>

        <div className="d-flex gap-2">
          <div className="btn-group" role="group" aria-label="View mode">
            <button
              type="button"
              className={`btn btn-sm ${
                viewMode === 'grid' ? 'btn-de-primary' : 'btn-de-outline'
              }`}
              onClick={() => setViewMode('grid')}
            >
              <i className="bi bi-grid-3x3-gap me-1" aria-hidden="true" />
              {t('directory.gridMode')}
            </button>
            <button
              type="button"
              className={`btn btn-sm ${
                viewMode === 'map' ? 'btn-de-primary' : 'btn-de-outline'
              }`}
              onClick={() => setViewMode('map')}
            >
              <i className="bi bi-map me-1" aria-hidden="true" />
              {t('directory.mapMode')}
            </button>
          </div>
          <Link to="/places/submit" className="btn btn-sm btn-de-saffron">
            <i className="bi bi-plus-lg me-1" aria-hidden="true" />
            {t('directory.submitPlace')}
          </Link>
        </div>
      </div>

      <search>
        <form
          onSubmit={handleApplyFilters}
          className="card de-card rounded-4 p-3 p-md-4 mb-4"
        >
          <div className="row g-3 align-items-end">
            <div className="col-md-4">
              <label htmlFor="filter-search" className="form-label small fw-semibold">
                {t('directory.searchLabel')}
              </label>
              <input
                id="filter-search"
                name="search"
                type="search"
                className="form-control"
                placeholder={t('directory.searchPlaceholder')}
                value={filters.search}
                onChange={handleFilterChange}
                spellCheck={false}
              />
            </div>

            <div className="col-sm-6 col-md-2">
              <label htmlFor="filter-religion" className="form-label small fw-semibold">
                {t('directory.religionLabel')}
              </label>
              <select
                id="filter-religion"
                name="religion"
                className="form-select"
                value={filters.religion}
                onChange={handleFilterChange}
              >
                <option value="">{t('common.allReligions')}</option>
                {filterOptions.religions.map((r) => (
                  <option key={r} value={r}>
                    {translateReligion(r)}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-sm-6 col-md-2">
              <label htmlFor="filter-category" className="form-label small fw-semibold">
                {t('directory.categoryLabel')}
              </label>
              <select
                id="filter-category"
                name="category"
                className="form-select"
                value={filters.category}
                onChange={handleFilterChange}
              >
                <option value="">{t('common.allCategories')}</option>
                {filterOptions.categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {translateCategory(cat)}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-sm-6 col-md-2">
              <label htmlFor="filter-country" className="form-label small fw-semibold">
                {t('directory.countryLabel')}
              </label>
              <select
                id="filter-country"
                name="country"
                className="form-select"
                value={filters.country}
                onChange={handleFilterChange}
              >
                <option value="">{t('common.allCountries')}</option>
                {filterOptions.countries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-sm-6 col-md-2">
              <label htmlFor="filter-state" className="form-label small fw-semibold">
                {t('directory.stateLabel')}
              </label>
              <select
                id="filter-state"
                name="state"
                className="form-select"
                value={filters.state}
                onChange={handleFilterChange}
              >
                <option value="">{t('common.allStates')}</option>
                {filterOptions.states.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-sm-6 col-md-3">
              <label htmlFor="filter-city" className="form-label small fw-semibold">
                {t('directory.cityLabel')}
              </label>
              <select
                id="filter-city"
                name="city"
                className="form-select"
                value={filters.city}
                onChange={handleFilterChange}
              >
                <option value="">{t('common.allCities')}</option>
                {filterOptions.cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-sm-6 col-md-2">
              <label htmlFor="filter-darshan" className="form-label small fw-semibold">
                {t('directory.darshanTierLabel')}
              </label>
              <select
                id="filter-darshan"
                name="darshanType"
                className="form-select"
                value={filters.darshanType}
                onChange={handleFilterChange}
              >
                <option value="">{t('directory.anyTier')}</option>
                <option value="Normal">{translateDarshanType('Normal')}</option>
                <option value="VIP">{translateDarshanType('VIP')}</option>
                <option value="Special">{translateDarshanType('Special')}</option>
                <option value="Aarti">{translateDarshanType('Aarti')}</option>
              </select>
            </div>

            <div className="col-sm-6 col-md-2">
              <label htmlFor="filter-sort" className="form-label small fw-semibold">
                {t('directory.sortByLabel')}
              </label>
              <select
                id="filter-sort"
                name="sort"
                className="form-select"
                value={filters.sort}
                onChange={handleFilterChange}
              >
                <option value="featured">{t('directory.sortFeatured')}</option>
                <option value="newest">{t('directory.sortNewest')}</option>
                <option value="name_asc">{t('directory.sortNameAsc')}</option>
                <option value="name_desc">{t('directory.sortNameDesc')}</option>
                <option value="price_asc">{t('directory.sortPriceAsc')}</option>
                <option value="price_desc">{t('directory.sortPriceDesc')}</option>
              </select>
            </div>

            <div className="col-sm-6 col-md-3">
              <div className="form-check mb-2">
                <input
                  id="filter-bookable"
                  name="bookableOnly"
                  type="checkbox"
                  className="form-check-input"
                  checked={filters.bookableOnly === 'true'}
                  onChange={handleFilterChange}
                />
                <label htmlFor="filter-bookable" className="form-check-label small fw-semibold">
                  {t('directory.bookableOnlyLabel')}
                </label>
              </div>
            </div>

            <div className="col-md-2 d-flex gap-2">
              <button type="submit" className="btn btn-de-primary w-100">
                {t('common.apply')}
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={handleResetFilters}
                title={t('common.resetFilters')}
                aria-label={t('common.resetFilters')}
              >
                <i className="bi bi-arrow-counterclockwise" aria-hidden="true" />
              </button>
            </div>
          </div>
        </form>
      </search>

      <AlertBanner message={error} onClose={() => setError('')} />

      {loading ? (
        <LoadingSpinner message={t('directory.loadingResults')} />
      ) : temples.length === 0 ? (
        <div className="card de-card rounded-4 p-5 text-center">
          <i className="bi bi-search fs-1 text-muted mb-2" aria-hidden="true" />
          <h2 className="h5 fw-bold" style={{ color: 'var(--de-maroon)' }}>
            {t('directory.emptyTitle')}
          </h2>
          <p className="text-muted small mb-3">{t('directory.emptyDesc')}</p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="btn btn-de-outline align-self-center"
          >
            {t('common.resetFilters')}
          </button>
        </div>
      ) : viewMode === 'map' ? (
        <div>
          <p className="small text-muted mb-2">
            {t('directory.showingOnMap', { count: temples.length })}
          </p>
          <TempleMap temples={temples} height="520px" />
        </div>
      ) : (
        <>
          <p className="small text-muted mb-3">
            {t('directory.showingCount', {
              shown: temples.length,
              total: pagination.total,
            })}
          </p>
          <div className="row g-4">
            {temples.map((temple) => (
              <div className="col-md-6 col-lg-4" key={temple._id}>
                <TempleCard temple={temple} />
              </div>
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <nav aria-label="Directory pagination" className="mt-5 d-flex justify-content-center">
              <ul className="pagination">
                {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((pg) => (
                  <li
                    key={pg}
                    className={`page-item ${pg === pagination.page ? 'active' : ''}`}
                  >
                    <button
                      type="button"
                      className="page-link"
                      onClick={() => {
                        setLoading(true);
                        const params = Object.fromEntries(searchParams.entries());
                        setSearchParams({ ...params, page: String(pg) });
                      }}
                    >
                      {pg}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
