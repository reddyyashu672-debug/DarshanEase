import { MotionConfig } from 'framer-motion';
import { AiAssistantProvider } from './context/AiAssistantContext';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import AppRoutes from './routes/AppRoutes';

function App() {
  return (
    <MotionConfig reducedMotion="user">
      <LanguageProvider>
        <AuthProvider>
          <AiAssistantProvider>
            <AppRoutes />
          </AiAssistantProvider>
        </AuthProvider>
      </LanguageProvider>
    </MotionConfig>
  );
}

export default App;
