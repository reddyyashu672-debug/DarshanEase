import { useState } from 'react';
import { Link } from 'react-router-dom';
import AiChatWorkspace from '../components/ai/AiChatWorkspace';
import AiSpiritualBackdrop from '../components/ai/AiSpiritualBackdrop';
import { useAiAssistant } from '../hooks/useAiAssistant';
import { useLanguage } from '../hooks/useLanguage';
import { AI_SUGGESTED_QUESTIONS } from '../utils/aiAssistantConfig';
import './AiAssistantPage.css';

export default function AiAssistantPage() {
  const { sendUserMessage, clearConversation, hasUserMessages, isSending } = useAiAssistant();
  const { t } = useLanguage();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const handleSidebarPrompt = (text) => {
    if (isSending) return;
    sendUserMessage(text);
    setMobileSidebarOpen(false);
  };

  return (
    <div className="container-fluid px-2 px-md-4 py-3 py-md-4 de-ai-sanctuary-page">
      <AiSpiritualBackdrop />
      <div className="container px-0 de-ai-foreground">
        <div className="d-flex d-lg-none justify-content-between align-items-center mb-2 px-1">
          <h1 className="h5 fw-bold mb-0" style={{ color: 'var(--de-maroon)' }}>
            {t('ai.mobileTitle')}
          </h1>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen((prev) => !prev)}
            className="btn btn-sm btn-de-outline"
            aria-expanded={mobileSidebarOpen}
            aria-controls="ai-assistant-sidebar"
          >
            <i className="bi bi-layout-sidebar me-1" aria-hidden="true" />
            {mobileSidebarOpen ? t('ai.hideTopics') : t('ai.topicsMenu')}
          </button>
        </div>

        <div className="de-ai-shell card de-card rounded-4 overflow-hidden">
          <div className="row g-0 flex-grow-1 h-100 min-w-0">
            {/* ChatGPT-like Sidebar */}
            <aside
              id="ai-assistant-sidebar"
              className={`col-lg-3 de-ai-sidebar border-end p-3 flex-column justify-content-between ${
                mobileSidebarOpen ? 'd-flex' : 'd-none d-lg-flex'
              }`}
            >
              <div>
                <button
                  type="button"
                  disabled={isSending}
                  onClick={() => {
                    clearConversation();
                    setMobileSidebarOpen(false);
                  }}
                  className="btn btn-de-primary w-100 rounded-3 d-flex align-items-center justify-content-center gap-2 mb-3"
                >
                  <i className="bi bi-plus-lg" aria-hidden="true" />
                  <span>{t('ai.newSpiritualChat')}</span>
                </button>

                <div className="small fw-bold text-uppercase text-muted mb-2 px-1">
                  {t('ai.quickStarters')}
                </div>
                <nav aria-label={t('ai.quickStarters')} className="d-grid gap-1 mb-4">
                  {AI_SUGGESTED_QUESTIONS.map((item) => {
                    const promptText = t(`ai.prompts.${item.id}.text`);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={isSending}
                        onClick={() => handleSidebarPrompt(promptText)}
                        className="btn btn-sm text-start de-ai-sidebar-item rounded-3 px-2 py-2"
                      >
                        <i
                          className={`bi ${item.icon} me-2`}
                          style={{ color: 'var(--de-saffron-dark)' }}
                          aria-hidden="true"
                        />
                        <span className="small">{promptText}</span>
                      </button>
                    );
                  })}
                </nav>
              </div>

              <div className="d-grid gap-2 pt-3 border-top">
                <div className="p-3 rounded-3 bg-white border small">
                  <div className="fw-semibold mb-1" style={{ color: 'var(--de-maroon)' }}>
                    <i className="bi bi-stars me-1 text-warning" aria-hidden="true" />
                    {t('ai.guideCardTitle')}
                  </div>
                  <p className="text-muted mb-0" style={{ fontSize: '0.78rem' }}>
                    {t('ai.guideCardDesc')}
                  </p>
                </div>

                {hasUserMessages && (
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={clearConversation}
                    className="btn btn-sm btn-outline-secondary rounded-3"
                  >
                    <i className="bi bi-trash3 me-1" aria-hidden="true" />
                    {t('ai.clearConversation')}
                  </button>
                )}

                <div className="d-flex flex-wrap gap-2 small pt-1">
                  <Link to="/temples" className="text-decoration-none fw-medium" style={{ color: 'var(--de-maroon)' }}>
                    {t('ai.linkDirectory')}
                  </Link>
                  <span className="text-muted">&bull;</span>
                  <Link to="/temples/map" className="text-decoration-none fw-medium" style={{ color: 'var(--de-maroon)' }}>
                    {t('ai.linkGlobalMap')}
                  </Link>
                  <span className="text-muted">&bull;</span>
                  <Link to="/bookings" className="text-decoration-none fw-medium" style={{ color: 'var(--de-maroon)' }}>
                    {t('ai.linkBookings')}
                  </Link>
                </div>
              </div>
            </aside>

            {/* Main Conversational Area */}
            <section className="col-lg-9 d-flex flex-column h-100 min-w-0">
              <AiChatWorkspace variant="page" autoFocusInput />
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
