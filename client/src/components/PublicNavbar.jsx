import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, Menu, Moon, ShieldCheck, Sun, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const NAV_ITEMS = [
  { hash: "#features", label: "Features" },
  { hash: "#workflow", label: "How it works" },
  { hash: "#risk-engine", label: "Risk engine" },
  { hash: "#about", label: "About" }
];

export default function PublicNavbar({ dark = false, setDark, onLanding = false, variant = "default" }) {
  const { user } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const closeMenu = () => setMenuOpen(false);
  const workspacePath = user?.role === "REVIEWER" ? "/approvals" : "/";
  const isReviewer = variant === "reviewer";
  const isLogin = location.pathname === "/login";
  const isRegister = location.pathname === "/register";
  const brandHref = user ? "/welcome" : "/";

  const renderNavLink = ({ hash, label }) =>
    onLanding ? (
      <a key={hash} href={hash} onClick={closeMenu}>{label}</a>
    ) : (
      <Link key={hash} to={`/${hash}`} onClick={closeMenu}>{label}</Link>
    );

  return (
    <header className={`landing-nav-wrap ${scrolled ? "scrolled" : ""}`}>
      <div className="landing-container landing-nav">
        <Link to={brandHref} className="brand landing-brand" onClick={closeMenu}>
          <span className="brand-mark landing-brand-mark"><ShieldCheck size={19} /></span>
          <span className="brand-copy"><b>deployguard</b><small>Release control</small></span>
        </Link>

        <nav className="landing-nav-links" aria-label="Primary navigation">
          {NAV_ITEMS.map(renderNavLink)}
        </nav>

        <div className="landing-nav-actions">
          {typeof setDark === "function" && (
            <button
              type="button"
              className="icon-button theme-toggle landing-icon-hover"
              onClick={() => setDark(!dark)}
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              title={dark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          )}

          {user ? (
            <Link to={workspacePath} className="button primary landing-btn-shine">
              Open workspace <ArrowRight size={15} className="landing-btn-arrow" />
            </Link>
          ) : isReviewer ? (
            <Link to="/login" className="button secondary landing-hide-mobile landing-btn-lift">
              Developer sign in
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className={`button secondary landing-hide-mobile landing-btn-lift ${isLogin ? "nav-btn-current" : ""}`}
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className={`button primary landing-hide-mobile landing-btn-shine ${isRegister ? "nav-btn-current" : ""}`}
              >
                Get started <ArrowRight size={14} className="landing-btn-arrow" />
              </Link>
            </>
          )}

          <button
            type="button"
            className="icon-button landing-menu-btn"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="landing-mobile-menu">
          {NAV_ITEMS.map(renderNavLink)}
          <div className="landing-mobile-actions">
            {user ? (
              <Link to={workspacePath} className="button primary" onClick={closeMenu}>Open workspace</Link>
            ) : isReviewer ? (
              <Link to="/login" className="button secondary" onClick={closeMenu}>Developer sign in</Link>
            ) : (
              <>
                <Link to="/login" className="button secondary" onClick={closeMenu}>Sign in</Link>
                <Link to="/register" className="button primary" onClick={closeMenu}>Get started</Link>
                <Link to="/reviewer-login" className="landing-mobile-reviewer" onClick={closeMenu}>Reviewer sign in</Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
