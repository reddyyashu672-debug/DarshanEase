import { useLanguage } from '../../hooks/useLanguage';
import { AI_SUGGESTED_QUESTIONS } from '../../utils/aiAssistantConfig';

export default function AiSuggestedPrompts({
  onSelectPrompt,
  compact = false,
  disabled = false,
}) {
  const { t } = useLanguage();

  if (compact) {
    return (
      <section aria-label={t('ai.suggestedQuestionsLabel')} className="px-3 pb-2">
        <div className="small fw-semibold text-muted mb-2">
          {t('ai.suggestedQuestionsLabel')}
        </div>
        <div className="de-ai-chip-row">
          {AI_SUGGESTED_QUESTIONS.map((item) => {
            const promptText = t(`ai.prompts.${item.id}.text`);
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectPrompt(promptText)}
                className="btn btn-sm de-ai-chip text-start"
              >
                <i className={`bi ${item.icon} me-1`} aria-hidden="true" />
                {promptText}
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section aria-label={t('ai.suggestedQuestionsLabel')} className="px-3 px-md-4 pb-3">
      <div className="de-ai-column">
        <div className="d-flex justify-content-between align-items-center mb-2">
          <span className="small fw-semibold text-muted text-uppercase">
            {t('ai.suggestedHeading')}
          </span>
          <span className="small text-muted">{t('ai.clickToTry')}</span>
        </div>
        <div className="row g-2">
          {AI_SUGGESTED_QUESTIONS.map((item) => {
            const promptText = t(`ai.prompts.${item.id}.text`);
            const promptCategory = t(`ai.prompts.${item.id}.category`);
            return (
              <div className="col-sm-6 col-lg-4" key={item.id}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelectPrompt(promptText)}
                  className="card de-choice-card w-100 h-100 rounded-3 p-3 text-start de-ai-prompt-card"
                >
                  <div className="d-flex align-items-center justify-content-between gap-2 mb-1">
                    <span className="badge rounded-pill de-badge-vip">{promptCategory}</span>
                    <i
                      className={`bi ${item.icon}`}
                      style={{ color: 'var(--de-maroon)' }}
                      aria-hidden="true"
                    />
                  </div>
                  <span className="fw-semibold small d-block" style={{ color: 'var(--de-text)' }}>
                    {promptText}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
