import { useEffect, useRef } from 'react';
import { useLanguage } from '../../hooks/useLanguage';

export default function AiComposer({
  value,
  onChange,
  onSend,
  disabled = false,
  compact = false,
  autoFocus = false,
}) {
  const { t } = useLanguage();
  const textareaRef = useRef(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, compact ? 96 : 140)}px`;
  }, [value, compact]);

  useEffect(() => {
    if (autoFocus) {
      textareaRef.current?.focus();
    }
  }, [autoFocus]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (disabled || !value.trim()) return;
    onSend(value);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!disabled && value.trim()) {
        onSend(value);
      }
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`de-ai-composer border-top ${compact ? 'p-2 p-sm-3' : 'p-3 p-md-4'}`}
    >
      <div className={compact ? '' : 'de-ai-column'}>
        <div className="de-ai-input-shell d-flex align-items-end gap-2 p-2 rounded-4">
          <label htmlFor={compact ? 'ai-widget-input' : 'ai-page-input'} className="visually-hidden">
            {t('ai.inputLabel')}
          </label>
          <textarea
            ref={textareaRef}
            id={compact ? 'ai-widget-input' : 'ai-page-input'}
            rows={1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t('ai.inputPlaceholder')}
            className="form-control border-0 shadow-none bg-transparent de-ai-textarea py-2 px-2"
            maxLength={1000}
          />
          <button
            type="submit"
            disabled={disabled || !value.trim()}
            className="btn btn-de-primary rounded-3 flex-shrink-0 de-ai-send-btn"
            aria-label={t('ai.sendMessage')}
            title={t('ai.sendMessage')}
          >
            {disabled ? (
              <span className="spinner-border spinner-border-sm" aria-hidden="true" />
            ) : (
              <i className="bi bi-send-fill" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="d-flex justify-content-between align-items-center mt-2 px-1">
          <span className="text-muted" style={{ fontSize: '0.73rem' }}>
            {t('ai.pressHintPrefix')}{' '}
            <kbd className="bg-light text-dark border">Enter</kbd> {t('ai.pressHintMid')}{' '}
            <kbd className="bg-light text-dark border">Shift+Enter</kbd> {t('ai.pressHintSuffix')}
          </span>
          <span className="text-muted" style={{ fontSize: '0.73rem' }}>
            {t('ai.multilingualBadge')}
          </span>
        </div>
      </div>
    </form>
  );
}
