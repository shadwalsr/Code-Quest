import { BrowserRouter, Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "./components/ProtectedRoute.jsx";
import { ToastProvider } from "./components/ui/Toast.jsx";
import Home from "./pages/Home.jsx";
import Result from "./pages/Result.jsx";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import NewBatch from "./pages/NewBatch.jsx";
import FraudRadar from "./pages/FraudRadar.jsx";
import NotFound from "./pages/NotFound.jsx";

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/v/:certId" element={<Result />} />
          <Route path="/login" element={<Login />} />
          <Route
            path="/issuer"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/issuer/new"
            element={
              <ProtectedRoute>
                <NewBatch />
              </ProtectedRoute>
            }
          />
          <Route
            path="/issuer/radar"
            element={
              <ProtectedRoute>
                <FraudRadar />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}
