import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAiAssistant } from '../../hooks/useAiAssistant';
import { useLanguage } from '../../hooks/useLanguage';
import AiChatWorkspace from './AiChatWorkspace';

export default function FloatingAiWidget() {
  const { pathname } = useLocation();
  const { isWidgetOpen, closeWidget, toggleWidget } = useAiAssistant();
  const { t } = useLanguage();
  const launcherRef = useRef(null);
  const wasOpenRef = useRef(false);

  const isDedicatedAiPage = pathname === '/ai-assistant';

  useEffect(() => {
    if (!isWidgetOpen) {
      if (wasOpenRef.current) {
        launcherRef.current?.focus();
      }
      wasOpenRef.current = false;
      return undefined;
    }

    wasOpenRef.current = true;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeWidget();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isWidgetOpen, closeWidget]);

  if (isDedicatedAiPage) {
    return null;
  }

  return (
    <div className="de-no-print de-ai-floating-root">
      {isWidgetOpen && (
        <section
          id="darshanease-ai-floating-panel"
          aria-label={t('ai.pageTitle')}
          className="de-ai-floating-panel card rounded-4 overflow-hidden shadow-lg"
        >
          <AiChatWorkspace
            variant="widget"
            onClose={closeWidget}
            autoFocusInput
          />
        </section>
      )}

      <button
        ref={launcherRef}
        type="button"
        onClick={toggleWidget}
        aria-expanded={isWidgetOpen}
        aria-controls="darshanease-ai-floating-panel"
        aria-label={isWidgetOpen ? t('ai.fabCloseAria') : t('ai.fabOpenAria')}
        className="btn de-ai-fab shadow-lg d-flex align-items-center gap-2"
      >
        <i
          className={`bi ${isWidgetOpen ? 'bi-x-lg' : 'bi-chat-dots-fill'} fs-5`}
          aria-hidden="true"
        />
        <span className="fw-semibold d-none d-sm-inline">
          {isWidgetOpen ? t('ai.fabClose') : t('ai.fabOpen')}
        </span>
      </button>
    </div>
  );
}
