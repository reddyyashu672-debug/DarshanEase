import { useState } from 'react';
import { useLanguage } from '../hooks/useLanguage';

export default function SearchBar({
  initialSearch = '',
  initialCountry = '',
  countries = [],
  placeholder,
  buttonLabel,
  onSearch,
}) {
  const { t } = useLanguage();
  const [search, setSearch] = useState(initialSearch);
  const [country, setCountry] = useState(initialCountry);

  const resolvedPlaceholder = placeholder || t('searchBar.defaultPlaceholder');
  const resolvedButtonLabel = buttonLabel || t('searchBar.exploreBtn');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (onSearch) {
      onSearch({
        search: search.trim(),
        country: country.trim(),
      });
    }
  };

  return (
    <search>
      <form
        onSubmit={handleSubmit}
        className="bg-white p-2 rounded-4 shadow-lg d-flex flex-column flex-md-row gap-2"
      >
        <div className="flex-grow-1">
          <label htmlFor="global-search-input" className="visually-hidden">
            {t('searchBar.searchLabel')}
          </label>
          <input
            id="global-search-input"
            type="search"
            name="search"
            className="form-control border-0 shadow-none"
            placeholder={resolvedPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            spellCheck={false}
          />
        </div>

        {countries.length > 0 && (
          <div style={{ minWidth: '175px' }}>
            <label htmlFor="global-search-country" className="visually-hidden">
              {t('searchBar.countryLabel')}
            </label>
            <select
              id="global-search-country"
              name="country"
              className="form-select border-0 bg-light rounded-3"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
            >
              <option value="">{t('common.allCountries')}</option>
              {countries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        )}

        <button
          type="submit"
          className="btn btn-de-saffron px-4 py-2 rounded-3 flex-shrink-0"
        >
          <i className="bi bi-search me-1" aria-hidden="true" />
          {resolvedButtonLabel}
        </button>
      </form>
    </search>
  );
}
