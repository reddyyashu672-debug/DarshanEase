import { useLanguage } from '../hooks/useLanguage';

export default function LanguageSelector({ onSelectComplete }) {
  const { language, languageInfo, languages, setLanguage, t } = useLanguage();

  const handleSelect = (code) => {
    setLanguage(code);
    onSelectComplete?.(code);
  };

  return (
    <div className="dropdown">
      <button
        type="button"
        id="de-language-switcher"
        className="btn btn-sm btn-outline-light border-opacity-50 dropdown-toggle d-flex align-items-center gap-1 de-lang-btn"
        data-bs-toggle="dropdown"
        aria-expanded="false"
        aria-label={t('nav.selectLanguage')}
        title={t('nav.selectLanguage')}
      >
        <i className="bi bi-translate text-warning" aria-hidden="true" />
        <span className="de-lang-native">{languageInfo.nativeName}</span>
      </button>

      <ul
        className="dropdown-menu dropdown-menu-end shadow-lg de-lang-dropdown-menu"
        aria-labelledby="de-language-switcher"
      >
        <li className="dropdown-header small fw-bold text-uppercase text-muted px-3 py-1">
          {t('nav.selectLanguage')}
        </li>
        {languages.map((item) => {
          const isActive = item.code === language;
          return (
            <li key={item.code}>
              <button
                type="button"
                lang={item.code}
                dir={item.dir}
                onClick={() => handleSelect(item.code)}
                className={`dropdown-item d-flex align-items-center justify-content-between gap-3 py-2 px-3 ${
                  isActive ? 'active fw-semibold' : ''
                }`}
              >
                <span className="d-flex flex-column text-start">
                  <span className="lh-sm">{item.nativeName}</span>
                  <small
                    className={isActive ? 'text-white-50' : 'text-muted'}
                    style={{ fontSize: '0.72rem' }}
                  >
                    {item.name}
                    {item.dir === 'rtl' ? ' • RTL' : ''}
                  </small>
                </span>
                {isActive && <i className="bi bi-check2" aria-hidden="true" />}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
