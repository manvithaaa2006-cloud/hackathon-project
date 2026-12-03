import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Marketplace from './pages/Marketplace.jsx';
import CropDetails from './pages/CropDetails.jsx';
import FarmerProfile from './pages/FarmerProfile.jsx';
import FarmerMap from './pages/FarmerMap.jsx';
import Orders from './pages/Orders.jsx';
import Dashboard from './pages/Dashboard.jsx';
import FarmerPortal from './pages/FarmerPortal.jsx';
import EmployeePortal from './pages/EmployeePortal.jsx';
import CustomerPortal from './pages/CustomerPortal.jsx';
import HarvestCalendar from './pages/HarvestCalendar.jsx';
import Feedback from './pages/Feedback.jsx';
import Assistant from './pages/Assistant.jsx';
import WeatherMandi from './pages/WeatherMandi.jsx';
import Profile from './pages/Profile.jsx';
import NotFound from './pages/NotFound.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Landing />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="farmer" element={<FarmerPortal />} />
        <Route path="employee" element={<EmployeePortal />} />
        <Route path="customer" element={<CustomerPortal />} />
        <Route path="harvest-calendar" element={<HarvestCalendar />} />
        <Route path="feedback" element={<Feedback />} />
        <Route path="marketplace" element={<Marketplace />} />
        <Route path="crop/:cropId" element={<CropDetails />} />
        <Route path="farmer/:farmerId" element={<FarmerProfile />} />
        <Route path="map" element={<FarmerMap />} />
        <Route
          path="orders"
          element={
            <ProtectedRoute>
              <Orders />
            </ProtectedRoute>
          }
        />
        <Route
          path="dashboard"
          element={
            <ProtectedRoute role="farmer">
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route path="assistant" element={<Assistant />} />
        <Route path="weather" element={<WeatherMandi />} />
        <Route
          path="profile"
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
