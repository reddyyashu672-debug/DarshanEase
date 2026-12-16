import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAiAssistant } from '../../hooks/useAiAssistant';
import { useLanguage } from '../../hooks/useLanguage';
import AiComposer from './AiComposer';
import AiMessageList from './AiMessageList';
import AiSuggestedPrompts from './AiSuggestedPrompts';

export default function AiChatWorkspace({
  variant = 'page',
  onClose,
  autoFocusInput = false,
}) {
  const {
    messages,
    draftInput,
    setDraftInput,
    sendUserMessage,
    clearConversation,
    hasUserMessages,
    isSending,
    aiError,
    clearError,
    aiStatus,
  } = useAiAssistant();
  const { t } = useLanguage();
  const [showPromptsOverride, setShowPromptsOverride] = useState(false);

  const isCompact = variant === 'widget';
  const promptsVisible = !hasUserMessages || showPromptsOverride;

  return (
    <div className="d-flex flex-column h-100 min-w-0 de-ai-workspace">
      {/* Header bar */}
      <div
        className={`de-ai-header d-flex justify-content-between align-items-center gap-2 ${
          isCompact ? 'px-3 py-2' : 'px-3 px-md-4 py-3'
        }`}
      >
        <div className="d-flex align-items-center gap-2 min-w-0">
          <div className="de-ai-header-badge flex-shrink-0" aria-hidden="true">
            <i className="bi bi-stars text-warning" />
          </div>
          <div className="min-w-0">
            <div className="d-flex align-items-center gap-2">
              <h2
                className={`fw-bold mb-0 text-truncate ${isCompact ? 'fs-6' : 'h5'}`}
                style={{ color: '#fff8ea' }}
              >
                {t('ai.pageTitle')}
              </h2>
              <span
                className={`badge rounded-pill ${
                  aiStatus?.configured === false
                    ? 'text-bg-danger'
                    : 'text-bg-warning text-dark'
                }`}
                style={{ fontSize: '0.68rem' }}
              >
                {aiStatus?.configured === false ? t('ai.statusOffline') : t('ai.statusLive')}
              </span>
            </div>
            <p className="mb-0 text-light opacity-75 text-truncate" style={{ fontSize: '0.75rem' }}>
              {t('ai.headerSubtitle')}
            </p>
          </div>
        </div>

        <div className="d-flex align-items-center gap-1 flex-shrink-0">
          {hasUserMessages && (
            <button
              type="button"
              disabled={isSending}
              onClick={() => {
                clearConversation();
                setShowPromptsOverride(false);
              }}
              className="btn btn-sm btn-outline-light border-0"
              title={t('ai.newChatTitle')}
              aria-label={t('ai.newChatTitle')}
            >
              <i className="bi bi-arrow-counterclockwise" aria-hidden="true" />
              {!isCompact && <span className="ms-1 d-none d-sm-inline">{t('ai.newChatShort')}</span>}
            </button>
          )}

          {isCompact && (
            <Link
              to="/ai-assistant"
              onClick={onClose}
              className="btn btn-sm btn-outline-light border-0"
              title={t('ai.openFullPageTitle')}
              aria-label={t('ai.openFullPageTitle')}
            >
              <i className="bi bi-arrows-angle-expand" aria-hidden="true" />
            </Link>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="btn btn-sm btn-outline-light border-0"
              title={t('ai.closeAiTitle')}
              aria-label={t('ai.closeAiTitle')}
            >
              <i className="bi bi-x-lg" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable conversation stream */}
      <AiMessageList
        messages={messages}
        isSending={isSending}
        error={aiError}
        onClearError={clearError}
        compact={isCompact}
      />

      {/* Prompt suggestions (expanded on fresh welcome, toggleable afterwards) */}
      {hasUserMessages && (
        <div className={isCompact ? 'px-3 pb-2' : 'px-3 px-md-4 pb-2'}>
          <div className={isCompact ? '' : 'de-ai-column'}>
            <button
              type="button"
              onClick={() => setShowPromptsOverride((prev) => !prev)}
              className="btn btn-sm btn-link text-decoration-none p-0 fw-semibold"
              style={{ color: 'var(--de-maroon)', fontSize: '0.78rem' }}
              aria-expanded={promptsVisible}
            >
              <i
                className={`bi ${promptsVisible ? 'bi-chevron-down' : 'bi-lightbulb'} me-1`}
                aria-hidden="true"
              />
              {promptsVisible ? t('ai.hideSuggestions') : t('ai.showSuggestions')}
            </button>
          </div>
        </div>
      )}

      {promptsVisible && (
        <AiSuggestedPrompts
          onSelectPrompt={(text) => {
            sendUserMessage(text);
            setShowPromptsOverride(false);
          }}
          disabled={isSending}
          compact={isCompact}
        />
      )}

      {/* Composer */}
      <AiComposer
        value={draftInput}
        onChange={setDraftInput}
        onSend={sendUserMessage}
        disabled={isSending}
        compact={isCompact}
        autoFocus={autoFocusInput}
      />
    </div>
  );
}
