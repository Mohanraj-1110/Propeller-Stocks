import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { firebaseInitError } from "./firebase";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { InventoryProvider } from "./context/InventoryContext";
import LoadingSpinner from "./components/common/LoadingSpinner";
import AppLayout from "./components/layout/AppLayout";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import StockManagementPage from "./pages/StockManagementPage";
import ProductCombinationsPage from "./pages/ProductCombinationsPage";
import SellersPage from "./pages/SellersPage";
import TransactionHistoryPage from "./pages/TransactionHistoryPage";
import ReportsPage from "./pages/ReportsPage";
import SettingsPage from "./pages/SettingsPage";

function ProtectedRoutes() {
  const { user, loading } = useAuth();

  if (firebaseInitError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-base font-bold text-slate-900">Firebase Configuration Error</h1>
          <p className="mt-2 text-xs text-slate-600">
            {firebaseInitError.message || "Check VITE_FIREBASE_* environment variables."}
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return <LoadingSpinner fullScreen label="Connecting to Propeller Stocks..." />;
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <InventoryProvider key={user.uid}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/stock" element={<StockManagementPage />} />
          <Route path="/combinations" element={<ProductCombinationsPage />} />
          <Route path="/sellers" element={<SellersPage />} />
          <Route path="/transactions" element={<TransactionHistoryPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </InventoryProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <ProtectedRoutes />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
