import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getErrorMessage } from '../services/api';
import { fetchAiStatus, sendAiChatMessage } from '../services/aiService';
import { AI_WELCOME_MESSAGE } from '../utils/aiAssistantConfig';
import { AiAssistantContext } from './aiAssistantContextInstance';

const createInitialMessages = () => [
  {
    id: 'welcome-msg',
    role: 'assistant',
    content: AI_WELCOME_MESSAGE,
    timestamp: new Date().toISOString(),
    isWelcome: true,
  },
];

export function AiAssistantProvider({ children }) {
  const [messages, setMessages] = useState(createInitialMessages);
  const [draftInput, setDraftInput] = useState('');
  const [isWidgetOpen, setIsWidgetOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiStatus, setAiStatus] = useState(null);

  const sendLockRef = useRef(false);

  useEffect(() => {
    let active = true;
    fetchAiStatus()
      .then((status) => {
        if (active) setAiStatus(status);
      })
      .catch(() => {
        // Non-blocking status check
      });
    return () => {
      active = false;
    };
  }, []);

  const clearError = useCallback(() => setAiError(''), []);

  const sendUserMessage = useCallback(
    async (rawText) => {
      const trimmed = typeof rawText === 'string' ? rawText.trim() : '';
      if (!trimmed || sendLockRef.current) return;

      sendLockRef.current = true;
      setAiError('');
      setIsSending(true);

      const userMessage = {
        id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: 'user',
        content: trimmed,
        timestamp: new Date().toISOString(),
      };

      const historyPayload = [...messages, userMessage]
        .filter((m) => !m.isWelcome && ['user', 'assistant'].includes(m.role))
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content }));

      setMessages((prev) => [...prev, userMessage]);
      setDraftInput('');

      try {
        const result = await sendAiChatMessage({ messages: historyPayload });
        const assistantMessage = {
          id: `assistant-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          role: 'assistant',
          content: result.reply,
          model: result.model,
          timestamp: result.timestamp || new Date().toISOString(),
        };
        setMessages((prev) => [...prev, assistantMessage]);
      } catch (err) {
        setAiError(
          getErrorMessage(
            err,
            'Unable to get a response from DarshanEase AI right now. Please try again.'
          )
        );
      } finally {
        sendLockRef.current = false;
        setIsSending(false);
      }
    },
    [messages]
  );

  const clearConversation = useCallback(() => {
    if (sendLockRef.current) return;
    setMessages(createInitialMessages());
    setDraftInput('');
    setAiError('');
  }, []);

  const openWidget = useCallback(() => setIsWidgetOpen(true), []);
  const closeWidget = useCallback(() => setIsWidgetOpen(false), []);
  const toggleWidget = useCallback(() => setIsWidgetOpen((prev) => !prev), []);

  const value = useMemo(
    () => ({
      messages,
      draftInput,
      setDraftInput,
      sendUserMessage,
      clearConversation,
      isWidgetOpen,
      openWidget,
      closeWidget,
      toggleWidget,
      isSending,
      aiError,
      clearError,
      aiStatus,
      hasUserMessages: messages.some((m) => m.role === 'user'),
    }),
    [
      messages,
      draftInput,
      sendUserMessage,
      clearConversation,
      isWidgetOpen,
      openWidget,
      closeWidget,
      toggleWidget,
      isSending,
      aiError,
      clearError,
      aiStatus,
    ]
  );

  return (
    <AiAssistantContext.Provider value={value}>
      {children}
    </AiAssistantContext.Provider>
  );
}
