import { Link } from "react-router-dom";
import { PublicLayout } from "../components/Layout.jsx";
import { Button } from "../components/ui/Button.jsx";

export default function NotFound() {
  return (
    <PublicLayout>
      <div className="py-20 text-center">
        <p className="text-sm font-medium text-[#60A5FA]">404</p>
        <h1 className="mt-2 text-3xl font-semibold text-[#FAFAFA]">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-[#A1A1AA]">
          The route you opened does not exist.
        </p>
        <div className="mt-6">
          <Link to="/">
            <Button>Go home</Button>
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}
