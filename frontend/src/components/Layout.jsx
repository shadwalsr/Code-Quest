import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { getCurrentUserEmail, logout } from "../lib/auth.js";
import { api } from "../lib/api.js";
import { config } from "../lib/config.js";
import { Icon } from "./ui/Icon.jsx";

export function BrandMark({ to = "/" }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-2.5 rounded px-1 py-0.5 text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
    >
      <span className="flex h-6 w-6 items-center justify-center rounded bg-[#60A5FA] text-[#09090B]">
        <Icon name="verified_user" className="h-4 w-4" />
      </span>
      <span className="text-sm font-semibold tracking-tight text-[#FAFAFA]">
        REAL PAPER
      </span>
    </Link>
  );
}

export function PublicLayout({ children, maxWidth = "max-w-3xl", backTo }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#09090B] text-[#A1A1AA]">
      <header className="sticky top-0 z-30 border-b border-[#27272A] bg-[#111113]/95 backdrop-blur">
        <div
          className={`mx-auto flex h-14 items-center justify-between px-4 sm:px-6 ${maxWidth}`}
        >
          <BrandMark />
          {backTo ? (
            <Link
              to={backTo}
              className="inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-sm font-medium text-[#A1A1AA] transition-colors hover:bg-[#18181B] hover:text-[#FAFAFA]"
            >
              <Icon name="arrow_back" className="h-4 w-4" />
              <span>Back to Verify</span>
            </Link>
          ) : (
            <nav className="flex items-center gap-5 text-sm">
              <Link
                to="/"
                className="text-[#A1A1AA] transition-colors hover:text-[#FAFAFA]"
              >
                Verify
              </Link>
              <Link
                to="/login"
                className="rounded-lg bg-[#60A5FA] px-3.5 py-1.5 font-medium text-[#09090B] transition-colors hover:bg-[#93C5FD]"
              >
                Issuer Login
              </Link>
            </nav>
          )}
        </div>
      </header>
      <main className="flex-1 px-4 py-8 sm:px-6">{children}</main>
      <footer className="border-t border-[#27272A] bg-[#09090B] py-6 text-center text-xs text-[#A1A1AA]">
        Built for AWS CodeQuest 2026
      </footer>
    </div>
  );
}

const ISSUER_LINKS = [
  { to: "/issuer", label: "Overview", icon: "dashboard", end: true },
  {
    to: "/issuer#recent-certificates",
    label: "Certificates",
    icon: "description",
    isAnchor: true,
  },
  { to: "/issuer/new", label: "Issue Certificates", icon: "add_circle" },
  { to: "/issuer/radar", label: "Fraud Radar", icon: "radar", hasBadge: true },
];

export function IssuerLayout({
  title,
  breadcrumb = "Issuer Console",
  alertCount: alertCountProp,
  topRight,
  searchValue,
  onSearchChange,
  children,
}) {
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [fetchedAlertCount, setFetchedAlertCount] = useState(0);

  useEffect(() => {
    let active = true;
    getCurrentUserEmail().then((email) => {
      if (active && email) setUserEmail(email);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (alertCountProp !== undefined) return undefined;
    const isLiveApi =
      Boolean(config.apiUrl) && !config.apiUrl.includes("your-api-id");
    if (!isLiveApi) return undefined;

    let active = true;
    const fetchCount = () => {
      api("/issuer/alerts?status=OPEN", { auth: true })
        .then((res) => {
          if (active) setFetchedAlertCount((res.items || []).length);
        })
        .catch(() => {});
    };
    fetchCount();
    const timer = window.setInterval(fetchCount, 60_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [alertCountProp]);

  const alertCount =
    alertCountProp !== undefined ? alertCountProp : fetchedAlertCount;

  const initials = userEmail
    ? userEmail.slice(0, 2).toUpperCase()
    : "IS";

  async function handleSignOut() {
    setMobileOpen(false);
    await logout();
    navigate("/login", { replace: true });
  }

  const linkClass = (active) =>
    `relative flex items-center justify-between rounded-md px-2.5 py-2 text-sm font-medium transition-colors ${
      active
        ? "bg-[#18181B] text-[#FAFAFA]"
        : "text-[#A1A1AA] hover:bg-[#18181B]/70 hover:text-[#FAFAFA]"
    }`;

  const renderSidebarLinks = (closeOnNav) => (
    <nav aria-label="Issuer navigation" className="flex flex-col gap-0.5">
      {ISSUER_LINKS.map((item) =>
        item.isAnchor ? (
          <Link
            key={item.label}
            to={item.to}
            onClick={closeOnNav}
            className={linkClass(false)}
          >
            <span className="flex items-center gap-2.5">
              <Icon name={item.icon} className="h-4 w-4" />
              <span>{item.label}</span>
            </span>
          </Link>
        ) : (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={closeOnNav}
            className={({ isActive }) => linkClass(isActive)}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-[#60A5FA]"
                  />
                )}
                <span className="flex items-center gap-2.5">
                  <Icon
                    name={item.icon}
                    className={`h-4 w-4 ${isActive ? "text-[#FAFAFA]" : ""}`}
                  />
                  <span>{item.label}</span>
                </span>
                {item.hasBadge && alertCount > 0 && (
                  <span className="inline-flex items-center justify-center rounded border border-[#3F3F46] bg-[#18181B] px-1.5 py-0.5 font-mono text-xs text-[#FBBF24] tabular-nums">
                    {alertCount}
                  </span>
                )}
              </>
            )}
          </NavLink>
        )
      )}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[#09090B] text-[#A1A1AA]">
      <aside className="hidden lg:flex lg:w-60 lg:shrink-0 flex-col justify-between border-r border-[#27272A] bg-[#111113]">
        <div>
          <div className="flex h-14 items-center px-4">
            <BrandMark />
          </div>
          <div className="px-3 pt-3 pb-4">
            <p className="px-2.5 pb-2 text-xs font-medium uppercase tracking-wider text-[#A1A1AA]">
              Workspace
            </p>
            {renderSidebarLinks(undefined)}
          </div>
        </div>

        <div className="border-t border-[#27272A] p-3 flex flex-col gap-1">
          <div className="flex items-center gap-2.5 rounded px-2 py-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#3F3F46] bg-[#18181B] text-xs font-medium text-[#FAFAFA]">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-[#FAFAFA]">
                {userEmail || "Approved Issuer"}
              </p>
              <p className="truncate text-xs text-[#A1A1AA]">
                Cognito Issuer Session
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-2.5 rounded px-2.5 py-1.5 text-left text-sm font-medium text-[#A1A1AA] transition-colors hover:bg-[#18181B] hover:text-[#FAFAFA]"
          >
            <Icon name="logout" className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-black/75"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col justify-between border-r border-[#27272A] bg-[#111113]">
            <div>
              <div className="flex h-14 items-center justify-between border-b border-[#27272A] px-4">
                <BrandMark />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation"
                  className="rounded p-2 text-[#A1A1AA] hover:bg-[#18181B] hover:text-[#FAFAFA]"
                >
                  <Icon name="close" className="h-4 w-4" />
                </button>
              </div>
              <div className="p-3">
                <p className="px-2.5 pb-2 pt-1 text-xs font-medium uppercase tracking-wider text-[#A1A1AA]">
                  Workspace
                </p>
                {renderSidebarLinks(() => setMobileOpen(false))}
              </div>
            </div>
            <div className="border-t border-[#27272A] p-3 flex flex-col gap-1.5">
              <div className="flex items-center gap-2.5 rounded px-2.5 py-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#3F3F46] bg-[#18181B] text-xs font-medium text-[#FAFAFA]">
                  {initials}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#FAFAFA]">
                    {userEmail || "Approved Issuer"}
                  </p>
                  <p className="truncate text-xs text-[#A1A1AA]">
                    Cognito Issuer Session
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="flex w-full items-center gap-3 rounded px-2.5 py-2 text-left text-sm font-medium text-[#A1A1AA] hover:bg-[#18181B] hover:text-[#FAFAFA]"
              >
                <Icon name="logout" className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-[#27272A] bg-[#111113]/95 px-4 backdrop-blur md:px-8">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded p-1.5 text-[#A1A1AA] hover:bg-[#18181B] hover:text-[#FAFAFA] lg:hidden"
            >
              <Icon name="menu" className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0 text-sm">
              <span className="hidden text-xs font-medium text-[#A1A1AA] sm:inline">
                {breadcrumb}
              </span>
              <span
                aria-hidden="true"
                className="hidden text-xs text-[#71717A] sm:inline"
              >
                /
              </span>
              <h1 className="truncate text-base font-semibold text-[#FAFAFA]">
                {title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onSearchChange && (
              <div className="relative hidden items-center sm:flex">
                <Icon
                  name="search"
                  className="pointer-events-none absolute left-2.5 h-4 w-4 text-[#A1A1AA]"
                />
                <input
                  type="search"
                  value={searchValue}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search certificates..."
                  aria-label="Search certificates"
                  className="w-56 rounded-lg border border-[#27272A] bg-[#18181B] py-1.5 pr-3 pl-8 text-sm text-[#FAFAFA] placeholder-[#71717A] focus:border-[#60A5FA] focus:outline-none focus:ring-2 focus:ring-[#60A5FA]/25 md:w-64"
                />
              </div>
            )}

            {topRight}

            <Link
              to="/issuer/radar"
              aria-label={`${alertCount} open Fraud Radar alerts`}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[#A1A1AA] transition-colors hover:bg-[#18181B] hover:text-[#FAFAFA]"
            >
              <Icon name="notifications" className="h-4 w-4" />
              {alertCount > 0 && (
                <span className="rounded border border-[#3F3F46] bg-[#18181B] px-1.5 py-0.5 font-mono text-xs text-[#FBBF24] tabular-nums">
                  {alertCount}
                </span>
              )}
            </Link>

            <span
              title={userEmail || "Approved Issuer"}
              className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium text-[#A1A1AA]"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded border border-[#3F3F46] bg-[#18181B] text-xs text-[#FAFAFA]">
                {initials}
              </span>
              <span className="hidden md:inline max-w-[140px] truncate">
                {userEmail || "Issuer"}
              </span>
            </span>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 md:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
