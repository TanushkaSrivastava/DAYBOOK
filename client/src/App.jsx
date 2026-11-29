import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import AuthPage from './pages/AuthPage';
import NotesPage from './pages/NotesPage';
import BookingsPage from './pages/BookingsPage';
import LostFoundPage from './pages/LostFoundPage';
import GrievancesPage from './pages/GrievancesPage';

function ProtectedRoute({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-slate-50 text-slate-900">
          <Navbar />
          <Routes>
            <Route path="/login" element={<AuthPage />} />
            <Route path="/notes" element={<ProtectedRoute><NotesPage /></ProtectedRoute>} />
            <Route path="/bookings" element={<ProtectedRoute><BookingsPage /></ProtectedRoute>} />
            <Route path="/lost-found" element={<ProtectedRoute><LostFoundPage /></ProtectedRoute>} />
            <Route path="/grievances" element={<ProtectedRoute><GrievancesPage /></ProtectedRoute>} />
            <Route path="*" element={<Navigate to="/notes" replace />} />
          </Routes>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}