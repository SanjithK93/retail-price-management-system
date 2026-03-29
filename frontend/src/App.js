import { useState, useEffect } from "react";
import "./App.css";
import LoginPage from "./components/LoginPage";
import UploadSection from "./components/UploadSection";
import FilterBar from "./components/FilterBar";
import PricingTable from "./components/PricingTable";
import UserManagement from "./components/UserManagement";
import { getCurrentUser, logoutUser } from "./api";

const ROLE_LABELS = {
  admin: "Admin",
  analyst: "Analyst",
  store_staff: "Store Staff",
};
const ROLE_COLORS = {
  admin: "badge-admin",
  analyst: "badge-analyst",
  store_staff: "badge-store",
};

const DEFAULT_FILTERS = {
  store_id: "",
  sku: "",
  product_name: "",
  date_from: "",
  date_to: "",
};

export default function App() {
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState("pricing"); // 'pricing' | 'users'
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [refreshKey, setRefreshKey] = useState(0);

  // Restore session on mount
  useEffect(() => {
    const u = getCurrentUser();
    if (u) setUser(u);
  }, []);

  const handleLogin = (u) => {
    setUser(u);
    setTab("pricing");
  };
  const handleLogout = async () => {
    await logoutUser();
    setUser(null);
    setFilters(DEFAULT_FILTERS);
  };
  const handleUploadSuccess = () => setRefreshKey((k) => k + 1);
  const handleSearch = (filters) => {
    setFilters({ ...filters });
  };

  if (!user) return <LoginPage onLogin={handleLogin} />;

  // store_staff only sees upload
  const showSearch = user.role === "admin" || user.role === "analyst";
  const showUsers = user.role === "admin";

  return (
    <div>
      <div className="app-header">
        <h1>Retail Pricing Feed Management</h1>
        <div className="header-right">
          <span className={`role-badge ${ROLE_COLORS[user.role]}`}>
            {ROLE_LABELS[user.role]}
          </span>
          <span className="header-username">{user.username}</span>
          {showUsers && (
            <button
              className={`tab-btn ${tab === "users" ? "active" : ""}`}
              onClick={() =>
                setTab((prev) => (prev === "users" ? "pricing" : "users"))
              }
            >
              {tab === "users" ? "Pricing" : "Users"}
            </button>
          )}
          <button className="btn btn-logout" onClick={handleLogout}>
            Sign Out
          </button>
        </div>
      </div>

      <div className="app">
        {tab === "users" && showUsers ? (
          <UserManagement />
        ) : (
          <>
            <UploadSection onUploadSuccess={handleUploadSuccess} user={user} />
            {showSearch && (
              <>
                <FilterBar onSearch={handleSearch} />
                <PricingTable
                  filters={filters}
                  refreshKey={refreshKey}
                  user={user}
                />
              </>
            )}
            {user.role === "store_staff" && (
              <div className="card">
                <div className="info-banner" style={{ margin: 0 }}>
                  As <strong>Store Staff</strong>, you can upload pricing data
                  for your store (<strong>{user.store_id}</strong>). Search and
                  edit access is available to Analysts and Admins only.
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
