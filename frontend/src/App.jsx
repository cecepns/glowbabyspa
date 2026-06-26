import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import Layout from "@/components/layout/Layout";
import LoginPage from "@/pages/LoginPage";
import DashboardPage from "@/pages/DashboardPage";
import POSPage from "@/pages/POSPage";
import CustomersPage from "@/pages/CustomersPage";
import BookingsPage from "@/pages/BookingsPage";
import ServicesPage from "@/pages/ServicesPage";
import TherapistsPage from "@/pages/TherapistsPage";
import AttendancePage from "@/pages/AttendancePage";
import InventoryPage from "@/pages/InventoryPage";
import DiscountsPage from "@/pages/DiscountsPage";
import MembershipsPage from "@/pages/MembershipsPage";
import ReportsPage from "@/pages/ReportsPage";
import WhatsAppPage from "@/pages/WhatsAppPage";
import Loading from "@/components/ui/Loading";

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <Loading />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
};

const AppRoutes = () => (
  <Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
      <Route index element={<DashboardPage />} />
      <Route path="pos" element={<POSPage />} />
      <Route path="customers" element={<CustomersPage />} />
      <Route path="bookings" element={<BookingsPage />} />
      <Route path="services" element={<ServicesPage />} />
      <Route path="therapists" element={<TherapistsPage />} />
      <Route path="attendance" element={<AttendancePage />} />
      <Route path="inventory" element={<InventoryPage />} />
      <Route path="discounts" element={<DiscountsPage />} />
      <Route path="memberships" element={<MembershipsPage />} />
      <Route path="reports" element={<ReportsPage />} />
      <Route path="whatsapp" element={<WhatsAppPage />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
        <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
      </BrowserRouter>
    </AuthProvider>
  );
}
