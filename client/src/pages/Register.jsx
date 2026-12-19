import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShieldCheck, Eye, EyeOff, CircleCheck, GitBranch, Activity } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import PublicNavbar from "../components/PublicNavbar";
import { toast } from "sonner";

export default function Register({ dark, setDark }) {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: "", email: "", password: "", confirmPassword: "" });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    if (values.name.length < 2) return toast.error("Enter your full name");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) return toast.error("Enter a valid email address");
    if (values.password.length < 8) return toast.error("Password must be at least 8 characters");
    if (values.password !== values.confirmPassword) return toast.error("Passwords do not match");
    setBusy(true);
    try {
      await register(values);
      toast.success("Account created");
      navigate("/");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to register");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      <PublicNavbar dark={dark} setDark={setDark} />
      <div className="auth-page">
      <aside className="auth-aside">
        <Link to="/" className="brand auth-brand"><span className="brand-mark"><ShieldCheck size={19}/></span><span className="brand-copy"><b>deployguard</b><small>Release control</small></span></Link>
        <div className="auth-story">
          <span className="auth-overline">BUILT FOR SAFER RELEASES</span>
          <h2>Make every change<br/><span>an intentional one.</span></h2>
          <p>Give your team a shared picture of deployment readiness before changes move forward.</p>
          <div className="auth-proof">
            <div><CircleCheck size={16}/><span>Pre-deployment safety checks</span></div>
            <div><GitBranch size={16}/><span>Clear ownership and decisions</span></div>
            <div><Activity size={16}/><span>History you can explain</span></div>
          </div>
        </div>
        <span className="auth-caption">Assess risk. Approve changes. Track deployments.</span>
      </aside>
      <main className="auth-main">
        <div className="auth-form-wrap">
          <form className="auth-form" onSubmit={submit}>
            <span className="form-eyebrow">GET STARTED</span>
            <h1>Create your account</h1>
            <p>Join your team’s release workspace as a Developer.</p>
            <div className="form">
              <div className="field">
                <label htmlFor="register-name">Full name</label>
                <input id="register-name" autoComplete="name" value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} placeholder="Your name"/>
              </div>
              <div className="field">
                <label htmlFor="register-email">Work email</label>
                <input id="register-email" type="email" autoComplete="email" value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} placeholder="you@company.com"/>
              </div>
              <div className="field">
                <label htmlFor="register-password">Password</label>
                <div className="password-field">
                  <input id="register-password" type={show ? "text" : "password"} autoComplete="new-password" value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} placeholder="At least 8 characters"/>
                  <button type="button" className="password-toggle" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>{show ? <EyeOff size={17}/> : <Eye size={17}/>}</button>
                </div>
              </div>
              <div className="field">
                <label htmlFor="register-confirm-password">Confirm password</label>
                <input id="register-confirm-password" type="password" autoComplete="new-password" value={values.confirmPassword} onChange={(event) => setValues({ ...values, confirmPassword: event.target.value })} placeholder="Re-enter your password"/>
              </div>
              <button className="button primary auth-submit" disabled={busy}>{busy ? "Creating account..." : "Create account"}</button>
            </div>
            <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
            <div className="auth-security"><ShieldCheck size={14}/> Public registration creates Developer accounts only</div>
          </form>
        </div>
      </main>
      </div>
    </div>
  );
}
