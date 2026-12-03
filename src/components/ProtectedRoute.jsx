import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ children, role }) {
  const { isAuthenticated, role: userRole } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (role && userRole !== role) {
    // Signed in with the wrong role — send them somewhere useful instead of
    // showing an empty page.
    const fallback =
      userRole === 'farmer' ? '/farmer' : userRole === 'employee' ? '/employee' : '/customer';
    return <Navigate to={fallback} replace />;
  }

  return children;
}
