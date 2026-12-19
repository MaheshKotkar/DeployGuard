import { AuthProvider, useAuth } from "./context/AuthContext";
import { Navigate, Route, Routes, Link, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { LayoutDashboard, Boxes, Rocket, ShieldCheck, ChartNoAxesCombined, Activity, Moon, Sun, Menu, ShieldCheck as Shield, LogOut, ChevronRight } from "lucide-react";
import NotificationBell from "./components/NotificationBell";
import CursorEffects from "./components/CursorEffects";
import Login from "./pages/Login";
import ReviewerLogin from "./pages/ReviewerLogin";
import Register from "./pages/Register";
import Landing from "./pages/Landing";
import Dashboard from "./pages/Dashboard";
import Applications from "./pages/Applications";
import Deployments from "./pages/Deployments";
import NewDeployment from "./pages/NewDeployment";
import DeploymentDetails from "./pages/DeploymentDetails";
import ApprovalCenter from "./pages/ApprovalCenter";
import ActivityLogs from "./pages/ActivityLogs";
import Analytics from "./pages/Analytics";

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="empty">Loading DeployGuard...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function EntryRoute({ dark, setDark }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="empty">Loading DeployGuard...</div>;
  if (!user && location.pathname === "/") return <Landing dark={dark} setDark={setDark} />;
  if (!user) return <Navigate to="/login" replace />;
  return <Layout dark={dark} setDark={setDark} />;
}

function Layout({ dark, setDark }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const links = [
    ["/", "Dashboard", LayoutDashboard],
    ["/applications", "Applications", Boxes],
    ["/deployments", "Deployments", Rocket],
    ["/approvals", "Approval center", ShieldCheck],
    ["/analytics", "Analytics", ChartNoAxesCombined],
    ["/activity", "Activity logs", Activity]
  ];
  const activePage = links.find(([to]) => to === location.pathname);
  const pageTitle = activePage?.[1] || (location.pathname.startsWith("/deployments/") ? "Deployment details" : "Workspace");
  return (
    <div className="app-shell">
      {open && <button className="sidebar-backdrop" onClick={() => setOpen(false)} aria-label="Close navigation" />}
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <Link to="/" className="brand" onClick={() => setOpen(false)}>
          <span className="brand-mark"><Shield size={19}/></span>
          <span className="brand-copy"><b>deployguard</b><small>Release control</small></span>
        </Link>
        <div className="nav-label">WORKSPACE</div>
        <nav className="nav" aria-label="Main navigation">
          {links.map(([to, label, Icon]) => (
            <Link key={to} to={to} className={location.pathname === to ? "active" : ""} onClick={() => setOpen(false)}>
              <Icon size={17}/><span>{label}</span>
              {to === "/approvals" && user?.role === "REVIEWER" && <span className="nav-indicator" aria-hidden="true" />}
            </Link>
          ))}
        </nav>
        <div className="sidebar-note">
          <span className="sidebar-note-icon"><ShieldCheck size={16}/></span>
          <div><b>Release guardrails</b><span>Review every change with confidence.</span></div>
        </div>
        <div className="sidebar-footer">
          <div className="user-avatar">{user?.name?.slice(0, 1)?.toUpperCase() || "U"}</div>
          <div className="user-meta"><b>{user?.name}</b><span>{user?.role === "REVIEWER" ? "Release reviewer" : "Developer"}</span></div>
          <button className="sidebar-logout" onClick={logout} aria-label="Log out" title="Log out"><LogOut size={16}/></button>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="topbar-leading">
            <button className="icon-button mobile-menu" onClick={() => setOpen(!open)} aria-label="Open navigation"><Menu size={18}/></button>
            <div className="breadcrumbs"><span>Workspace</span><ChevronRight size={14}/><b>{pageTitle}</b></div>
          </div>
          <div className="topbar-actions">
            <span className="workspace-status"><span/> All systems ready</span>
            <NotificationBell />
            <button className="icon-button theme-toggle" aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Switch to light mode" : "Switch to dark mode"} onClick={() => setDark(!dark)}>{dark ? <Sun size={17}/> : <Moon size={17}/>}</button>
          </div>
        </header>
        <div className="route-stage">
          <Routes>
            <Route path="/" element={<Dashboard/>}/>
            <Route path="/applications" element={<Applications/>}/>
            <Route path="/deployments" element={<Deployments/>}/>
            <Route path="/deployments/new" element={<NewDeployment/>}/>
            <Route path="/deployments/:id" element={<DeploymentDetails/>}/>
            <Route path="/approvals" element={<ApprovalCenter/>}/>
            <Route path="/activity" element={<ActivityLogs/>}/>
            <Route path="/analytics" element={<Analytics/>}/>
            <Route path="*" element={<div className="content"><div className="empty"><h2>404 — Page not found</h2><Link to="/">Return to dashboard</Link></div></div>}/>
          </Routes>
        </div>
      </main>
    </div>
  );
}

export default function App() {
  const [dark, setDark] = useState(() => window.localStorage.getItem("deployguard-theme") === "dark");
  useEffect(() => {
    window.localStorage.setItem("deployguard-theme", dark ? "dark" : "light");
  }, [dark]);
  return (
    <AuthProvider>
      <div className={`app-root ${dark ? "theme-dark" : "theme-light"}`}>
        <CursorEffects />
        <Routes>
          <Route path="/welcome" element={<Landing dark={dark} setDark={setDark}/>}/>
          <Route path="/login" element={<Login dark={dark} setDark={setDark}/>}/>
          <Route path="/reviewer-login" element={<ReviewerLogin dark={dark} setDark={setDark}/>}/>
          <Route path="/register" element={<Register dark={dark} setDark={setDark}/>}/>
          <Route path="/*" element={<EntryRoute dark={dark} setDark={setDark}/>}/>
        </Routes>
      </div>
    </AuthProvider>
  );
}
