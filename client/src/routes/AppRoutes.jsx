import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import LoadingSpinner from '../components/LoadingSpinner';
import ProtectedRoute from '../components/ProtectedRoute';
import MainLayout from '../layouts/MainLayout';

const AdminDashboardPage = lazy(() => import('../pages/AdminDashboardPage'));
const AiAssistantPage = lazy(() => import('../pages/AiAssistantPage'));
const BookingConfirmationPage = lazy(() => import('../pages/BookingConfirmationPage'));
const BookingHistoryPage = lazy(() => import('../pages/BookingHistoryPage'));
const BookingPage = lazy(() => import('../pages/BookingPage'));
const DevoteeDashboardPage = lazy(() => import('../pages/DevoteeDashboardPage'));
const GlobalMapPage = lazy(() => import('../pages/GlobalMapPage'));
const HomePage = lazy(() => import('../pages/HomePage'));
const LoginPage = lazy(() => import('../pages/LoginPage'));
const OrganizerDashboardPage = lazy(() => import('../pages/OrganizerDashboardPage'));
const ProfilePage = lazy(() => import('../pages/ProfilePage'));
const RegisterPage = lazy(() => import('../pages/RegisterPage'));
const SubmitPlacePage = lazy(() => import('../pages/SubmitPlacePage'));
const TempleDetailsPage = lazy(() => import('../pages/TempleDetailsPage'));
const TempleExplore3DPage = lazy(() => import('../pages/TempleExplore3DPage'));
const TemplesPage = lazy(() => import('../pages/TemplesPage'));

export default function AppRoutes() {
  return (
    <MainLayout>
      <Suspense
        fallback={
          <div className="container py-5">
            <LoadingSpinner message="Loading DarshanEase..." />
          </div>
        }
      >
        <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/temples" element={<TemplesPage />} />
        <Route path="/temples/map" element={<GlobalMapPage />} />
        <Route path="/ai-assistant" element={<AiAssistantPage />} />
        <Route path="/temples/:id" element={<TempleDetailsPage />} />
        <Route path="/temples/:id/3d" element={<TempleExplore3DPage />} />
        <Route path="/temples/:id/book" element={<BookingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route
          path="/places/submit"
          element={
            <ProtectedRoute>
              <SubmitPlacePage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/devotee/dashboard"
          element={
            <ProtectedRoute>
              <DevoteeDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/organizer/dashboard"
          element={
            <ProtectedRoute allowedRoles={['organizer', 'admin']}>
              <OrganizerDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/bookings"
          element={
            <ProtectedRoute>
              <BookingHistoryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/bookings/:id/confirmation"
          element={
            <ProtectedRoute>
              <BookingConfirmationPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </MainLayout>
  );
}
