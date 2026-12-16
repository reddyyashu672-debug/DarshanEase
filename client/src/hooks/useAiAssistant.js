import { useContext } from 'react';
import { AiAssistantContext } from '../context/aiAssistantContextInstance';

export function useAiAssistant() {
  const ctx = useContext(AiAssistantContext);
  if (!ctx) {
    throw new Error('useAiAssistant must be used within an AiAssistantProvider');
  }
  return ctx;
}
