import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../hooks/useLanguage';
import AlertBanner from '../AlertBanner';

const formatMessageTime = (isoString, locale) => {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString(locale || [], { hour: '2-digit', minute: '2-digit' });
};

export default function AiMessageList({
  messages,
  isSending = false,
  error = '',
  onClearError,
  compact = false,
}) {
  const { t, languageInfo } = useLanguage();
  const endRef = useRef(null);
  const [copiedId, setCopiedId] = useState('');

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isSending, error]);

  const handleCopy = async (msg, displayContent) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(displayContent);
        setCopiedId(msg.id);
        setTimeout(() => setCopiedId(''), 1600);
      }
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  return (
    <div
      className={`de-ai-messages flex-grow-1 ${compact ? 'p-3' : 'p-3 p-md-4'}`}
      role="log"
      aria-live="polite"
      aria-label={t('ai.pageTitle')}
    >
      <div className="de-ai-column d-flex flex-column gap-3">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          const displayContent = msg.isWelcome ? t('ai.welcomeMessage') : msg.content;

          return (
            <article
              key={msg.id}
              className={`d-flex gap-2 align-items-start ${
                isUser ? 'justify-content-end' : 'justify-content-start'
              }`}
            >
              {!isUser && (
                <div
                  className="de-ai-avatar de-ai-avatar-assistant flex-shrink-0"
                  aria-hidden="true"
                >
                  <i className="bi bi-sun-fill text-warning" />
                </div>
              )}

              <div
                className={`de-ai-bubble ${
                  isUser ? 'de-ai-bubble-user' : 'de-ai-bubble-assistant'
                } ${compact ? 'de-ai-bubble-compact' : ''}`}
              >
                <div className="d-flex justify-content-between align-items-center gap-3 mb-1">
                  <span className="fw-semibold small opacity-90">
                    {isUser ? t('ai.senderYou') : t('ai.senderGuide')}
                  </span>
                  <div className="d-flex align-items-center gap-2">
                    <time
                      dateTime={msg.timestamp}
                      className="opacity-75"
                      style={{ fontSize: '0.72rem' }}
                    >
                      {formatMessageTime(msg.timestamp, languageInfo.locale)}
                    </time>
                    {!isUser && (
                      <button
                        type="button"
                        onClick={() => handleCopy(msg, displayContent)}
                        className="btn btn-link btn-sm p-0 text-decoration-none text-secondary"
                        aria-label={t('ai.copyMessage')}
                        title={t('ai.copyMessage')}
                      >
                        <i
                          className={`bi ${
                            copiedId === msg.id ? 'bi-check2 text-success' : 'bi-copy'
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </div>
                </div>
                <p className="mb-0 text-break" style={{ whiteSpace: 'pre-wrap' }}>
                  {displayContent}
                </p>
              </div>

              {isUser && (
                <div className="de-ai-avatar de-ai-avatar-user flex-shrink-0" aria-hidden="true">
                  <i className="bi bi-person-fill" />
                </div>
              )}
            </article>
          );
        })}

        {isSending && (
          <div className="d-flex gap-2 align-items-start justify-content-start" role="status">
            <div
              className="de-ai-avatar de-ai-avatar-assistant flex-shrink-0"
              aria-hidden="true"
            >
              <i className="bi bi-sun-fill text-warning" />
            </div>
            <div
              className={`de-ai-bubble de-ai-bubble-assistant ${
                compact ? 'de-ai-bubble-compact' : ''
              }`}
            >
              <div className="d-flex align-items-center gap-2 small text-muted">
                <span className="spinner-border spinner-border-sm text-warning" aria-hidden="true" />
                <span>{t('ai.thinking')}</span>
              </div>
            </div>
          </div>
        )}

        {error && (
          <AlertBanner
            message={error}
            onClose={onClearError}
          />
        )}

        <div ref={endRef} />
      </div>
    </div>
  );
}
