import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Boxes,
  Layers,
  Users,
  History,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  AlertTriangle,
  Fan,
  ShieldCheck,
  PanelLeftClose,
  PanelLeftOpen,
  UserCircle2,
  ChevronDown,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useInventory } from "../../context/InventoryContext";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", shortLabel: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/stock", label: "Stock Management", shortLabel: "Stock", icon: Boxes },
  { to: "/combinations", label: "Product Combinations", shortLabel: "Combinations", icon: Layers },
  { to: "/sellers", label: "Sellers", shortLabel: "Sellers", icon: Users },
  { to: "/transactions", label: "Transaction History", shortLabel: "History", icon: History },
  { to: "/reports", label: "Reports", shortLabel: "Reports", icon: BarChart3 },
  { to: "/settings", label: "Settings", shortLabel: "Settings", icon: Settings },
];

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem("propeller_sidebar_collapsed") === "true";
    } catch {
      return false;
    }
  });
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);

  const { user, isAdmin, logout } = useAuth();
  const { lowStockItems, appSettings, error } = useInventory();
  const location = useLocation();
  const navigate = useNavigate();

  const currentNav =
    NAV_ITEMS.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    ) || NAV_ITEMS[0];

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "Escape") {
        setSidebarOpen(false);
        setProfileOpen(false);
      }
    };
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("keydown", handleKey);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const toggleCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("propeller_sidebar_collapsed", String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleLogout = async () => {
    setProfileOpen(false);
    setSidebarOpen(false);
    try {
      await logout();
    } catch {
      // handled silently
    }
  };

  const initials = (user?.displayName || user?.email || "U").slice(0, 2).toUpperCase();

  return (
    <div className="flex min-h-screen w-full max-w-full overflow-x-clip bg-slate-50 text-slate-900">
      {/* Mobile drawer backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs transition-opacity lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar (Mobile Drawer + Collapsible Laptop/Desktop Sidebar) */}
      <aside
        aria-label="Primary Navigation"
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-800 bg-slate-950 text-slate-100 transition-all duration-200 lg:sticky lg:top-0 lg:z-20 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } w-72 max-w-[85vw] ${sidebarCollapsed ? "lg:w-20" : "lg:w-64"}`}
      >
        {/* Brand Header */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-slate-800/80 px-4 ${
            sidebarCollapsed ? "lg:justify-center lg:px-2" : "justify-between"
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-600/30">
              <Fan className="h-5 w-5" />
            </div>
            <div className={`min-w-0 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
              <p className="truncate text-sm font-bold tracking-tight text-white">
                Propeller Stocks
              </p>
              <p className="truncate text-[11px] text-slate-400">Inventory & Assembly</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>

          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              className="hidden h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-white lg:flex"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {sidebarCollapsed && (
          <div className="hidden justify-center border-b border-slate-800/80 py-2 lg:flex">
            <button
              type="button"
              onClick={toggleCollapsed}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-white"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Navigation Links (thumb-friendly 44px+ touch targets) */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                title={sidebarCollapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `flex min-h-11 items-center rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    sidebarCollapsed ? "lg:justify-center lg:px-2" : "justify-between"
                  } ${
                    isActive
                      ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30"
                      : "text-slate-300 hover:bg-slate-900 hover:text-white"
                  }`
                }
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className={`truncate ${sidebarCollapsed ? "lg:hidden" : ""}`}>
                    {item.label}
                  </span>
                </span>
                {item.to === "/stock" && lowStockItems.length > 0 && (
                  <span
                    className={`rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-300 ${
                      sidebarCollapsed ? "lg:hidden" : ""
                    }`}
                  >
                    {lowStockItems.length}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom Profile Card in Drawer / Sidebar */}
        <div className="shrink-0 border-t border-slate-800/80 p-3">
          <div className={`rounded-xl bg-slate-900 p-3 ${sidebarCollapsed ? "lg:p-2" : ""}`}>
            <div
              className={`flex items-center gap-3 ${
                sidebarCollapsed ? "lg:justify-center" : ""
              }`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-xs font-bold text-indigo-300">
                {initials}
              </div>
              <div className={`min-w-0 flex-1 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
                <p className="truncate text-xs font-semibold text-white">
                  {user?.displayName || "Team Member"}
                </p>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <ShieldCheck className="h-3 w-3 text-indigo-400" />
                  <span className="text-[10px] font-semibold tracking-wider text-indigo-300 uppercase">
                    {isAdmin ? "Admin" : "Staff"}
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className={`mt-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800 hover:text-white ${
                sidebarCollapsed ? "lg:px-0" : ""
              }`}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span className={sidebarCollapsed ? "lg:hidden" : ""}>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Mobile & Desktop Header */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur-sm sm:px-6">
          {/* Left: Hamburger + Mobile Logo + Page Title */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white lg:hidden">
              <Fan className="h-4 w-4" />
            </div>

            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold text-slate-900 sm:text-lg">
                {currentNav.label}
              </h1>
              <p className="hidden truncate text-xs text-slate-500 sm:block">
                {appSettings.companyName}
              </p>
            </div>
          </div>

          {/* Right: Low-stock Pill + Sync Status + Profile Menu */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {lowStockItems.length > 0 && (
              <button
                type="button"
                onClick={() => navigate("/stock?status=low")}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 sm:px-3"
                title="View low stock alerts"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>{lowStockItems.length}</span>
                <span className="hidden md:inline">
                  Low Stock Alert{lowStockItems.length > 1 ? "s" : ""}
                </span>
              </button>
            )}

            <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 xl:flex">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span className="text-xs font-medium text-slate-600">Live Sync</span>
            </div>

            {/* Profile Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((p) => !p)}
                aria-expanded={profileOpen}
                aria-label="Open profile menu"
                className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 sm:px-2.5"
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-bold text-indigo-700">
                  {initials}
                </div>
                <span className="hidden max-w-28 truncate font-semibold text-slate-900 md:inline">
                  {user?.displayName || "Account"}
                </span>
                <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 sm:block" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                  <div className="border-b border-slate-100 px-3 py-2.5">
                    <p className="truncate text-xs font-bold text-slate-900">
                      {user?.displayName || "Team Member"}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
                    <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 uppercase">
                      <ShieldCheck className="h-3 w-3" />
                      {isAdmin ? "Admin" : "Staff"}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate("/settings");
                    }}
                    className="mt-1 flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <UserCircle2 className="h-4 w-4 text-slate-400" />
                    Settings & Team Roles
                  </button>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {error && (
          <div className="mx-3 mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:mx-6">
            <p className="font-semibold">Firestore Sync Notice</p>
            <p className="mt-0.5 text-xs">{error}</p>
          </div>
        )}

        <main className="min-w-0 flex-1 p-3 sm:p-5 lg:p-6">
          <div className="mx-auto w-full max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
