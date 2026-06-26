import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, ShoppingCart, Users, Calendar, Sparkles,
  UserCog, FileBarChart, Package, Percent, Crown, MessageCircle,
  LogOut, Menu, X, Baby,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const navItems = [
  { to: "/", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/pos", icon: ShoppingCart, label: "Kasir / POS" },
  { to: "/customers", icon: Users, label: "Customer" },
  { to: "/bookings", icon: Calendar, label: "Jadwal Booking" },
  { to: "/services", icon: Sparkles, label: "Layanan & Produk" },
  { to: "/therapists", icon: UserCog, label: "Terapis" },
  { to: "/attendance", icon: UserCog, label: "Absensi Terapis" },
  { to: "/inventory", icon: Package, label: "Inventory & Stok" },
  { to: "/discounts", icon: Percent, label: "Manajemen Diskon" },
  { to: "/memberships", icon: Crown, label: "Membership" },
  { to: "/reports", icon: FileBarChart, label: "Laporan" },
  { to: "/whatsapp", icon: MessageCircle, label: "Broadcast WA" },
];

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const NavContent = () => (
    <>
      <div className="flex items-center gap-3 border-b border-primary-400/30 px-4 py-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20">
          <Baby className="h-6 w-6 text-white" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-white">GlowBabySpa</h1>
          <p className="text-xs text-primary-100">POS System</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive ? "bg-white/20 text-white" : "text-primary-100 hover:bg-white/10 hover:text-white"
              }`
            }
          >
            <Icon className="h-5 w-5 flex-shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-primary-400/30 p-4">
        <div className="mb-3 rounded-lg bg-white/10 px-3 py-2">
          <p className="text-sm font-medium text-white">{user?.name}</p>
          <p className="text-xs text-primary-100 capitalize">{user?.role}</p>
        </div>
        <button onClick={handleLogout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-primary-100 hover:bg-white/10 hover:text-white">
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-64 flex-shrink-0 flex-col bg-gradient-to-b from-primary-600 to-primary-700 lg:flex">
        <NavContent />
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <aside className="absolute left-0 top-0 flex h-full w-64 flex-col bg-gradient-to-b from-primary-600 to-primary-700 transition-transform duration-300">
            <button onClick={() => setSidebarOpen(false)} className="absolute right-3 top-4 rounded-lg p-1 text-white hover:bg-white/10">
              <X className="h-5 w-5" />
            </button>
            <NavContent />
          </aside>
        </div>
      )}

      <div className="flex flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-4 border-b bg-white px-4 py-3 lg:px-6">
          <button onClick={() => setSidebarOpen(true)} className="rounded-lg p-2 hover:bg-gray-100 lg:hidden">
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex-1" />
        </header>
        <main className="flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
