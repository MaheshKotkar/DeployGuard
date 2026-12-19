import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ShieldCheck, Eye, EyeOff, GitBranch, CircleCheck, Activity } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import PublicNavbar from "../components/PublicNavbar";
import { toast } from "sonner";

export default function Login({ expectedRole = "DEVELOPER", dark, setDark }) {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const isReviewerLogin = expectedRole === "REVIEWER";
  const [values, setValues] = useState({ email: "", password: "" });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={user.role === "REVIEWER" ? "/approvals" : "/"} replace />;

  const submit = async (event) => {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) return toast.error("Enter a valid email address");
    if (!values.password) return toast.error("Password is required");
    setBusy(true);
    try {
      await login(values, expectedRole);
      toast.success("Welcome back");
      navigate(isReviewerLogin ? "/approvals" : "/");
    } catch (error) {
      toast.error(error.code === "ROLE_MISMATCH" ? error.message : error.response?.data?.message || "Unable to log in");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      <PublicNavbar dark={dark} setDark={setDark} variant={isReviewerLogin ? "reviewer" : "default"} />
      <div className="auth-page">
      <aside className="auth-aside">
        <Link to={isReviewerLogin ? "/reviewer-login" : "/"} className="brand auth-brand"><span className="brand-mark"><ShieldCheck size={19}/></span><span className="brand-copy"><b>deployguard</b><small>Release control</small></span></Link>
        <div className="auth-story">
          <span className="auth-overline">DEPLOYMENT GOVERNANCE</span>
          <h2>Ship confidently.<br/><span>Stay in control.</span></h2>
          <p>Bring release risk, readiness checks and approvals into one calm, accountable workflow.</p>
          <div className="auth-proof">
            <div><CircleCheck size={16}/><span>Explainable risk assessment</span></div>
            <div><GitBranch size={16}/><span>Version-aware release history</span></div>
            <div><Activity size={16}/><span>Reviews that leave an audit trail</span></div>
          </div>
        </div>
        <span className="auth-caption">Assess risk. Approve changes. Track deployments.</span>
      </aside>
      <main className="auth-main">
        <div className="auth-form-wrap">
          <form className="auth-form" onSubmit={submit}>
            <span className="form-eyebrow">{isReviewerLogin ? "REVIEWER ACCESS" : "WELCOME BACK"}</span>
            <h1>{isReviewerLogin ? "Reviewer sign in" : "Sign in to DeployGuard"}</h1>
            <p>{isReviewerLogin ? "Sign in to review deployment requests and release decisions." : "Enter your workspace credentials to continue."}</p>
            <div className="form">
              <div className="field">
                <label htmlFor="login-email">Email</label>
                <input id="login-email" type="email" autoComplete="email" value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} placeholder="you@company.com"/>
              </div>
              <div className="field">
                <div className="field-label-row"><label htmlFor="login-password">Password</label></div>
                <div className="password-field">
                  <input id="login-password" type={show ? "text" : "password"} autoComplete="current-password" value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} placeholder="Enter your password"/>
                  <button type="button" className="password-toggle" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>{show ? <EyeOff size={17}/> : <Eye size={17}/>}</button>
                </div>
              </div>
              <button className="button primary auth-submit" disabled={busy}>{busy ? "Signing in..." : "Sign in"}</button>
            </div>
            {isReviewerLogin ? (
              <p className="auth-switch">Need Developer access? <Link to="/login">Developer sign in</Link></p>
            ) : (
              <>
                <p className="auth-switch">New to DeployGuard? <Link to="/register">Create a developer account</Link></p>
                <p className="auth-switch reviewer-signin-link">Are you a Reviewer? <Link to="/reviewer-login">Reviewer sign in</Link></p>
              </>
            )}
            <div className="auth-security"><ShieldCheck size={14}/>{isReviewerLogin ? "Reviewer accounts are provisioned by an administrator" : "Secure, role-based access to your release workspace"}</div>
          </form>
        </div>
      </main>
      </div>
    </div>
  );
}
