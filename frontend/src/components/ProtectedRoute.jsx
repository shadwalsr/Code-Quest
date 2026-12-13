import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { getIdToken } from "../lib/auth.js";
import { Spinner } from "./ui/Spinner.jsx";

export function ProtectedRoute({ children }) {
  const location = useLocation();
  const [status, setStatus] = useState("checking"); // checking | authed | guest

  useEffect(() => {
    let active = true;
    getIdToken().then((token) => {
      if (!active) return;
      setStatus(token ? "authed" : "guest");
    });
    return () => {
      active = false;
    };
  }, [location.pathname]);

  if (status === "checking") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#09090B] text-[#A1A1AA]">
        <Spinner className="h-6 w-6 text-[#60A5FA]" />
        <span className="text-sm">Verifying issuer session...</span>
      </div>
    );
  }

  if (status === "guest") {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return children;
}
