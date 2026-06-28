import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';

// Pages
import PublicDashboard from './pages/PublicDashboard';
import Login from './pages/Login';
import AdminDashboard from './pages/AdminDashboard';
import SuperAdminDashboard from './pages/SuperAdminDashboard';
import ResetPassword from './pages/ResetPassword';

// Rutas protegidas por rol
const AdminRoute = () => {
  const { user, isSuperAdmin } = useAuth();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return isSuperAdmin ? <SuperAdminDashboard /> : <AdminDashboard />;
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/" element={<PublicDashboard />} />
          <Route path="/login" element={<Login />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route 
            path="/admin" 
            element={<AdminRoute />} 
          />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
