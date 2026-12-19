import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Database,
  GitBranch,
  Lock,
  Rocket,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Workflow
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import PublicNavbar from "../components/PublicNavbar";

const FEATURES = [
  {
    icon: ShieldAlert,
    tone: "violet",
    title: "Deterministic Risk Engine",
    description: "Score every release from 0 to 100 using transparent, versioned rules (deployguard-risk-v1) before it reaches reviewers."
  },
  {
    icon: ClipboardCheck,
    tone: "green",
    title: "Mandatory Safety Checks",
    description: "Enforce automated testing, code reviews, database backups, monitoring readiness, and rollback instructions for production."
  },
  {
    icon: UserCheck,
    tone: "amber",
    title: "Role-Based Approval Center",
    description: "Separate Developer and Reviewer workspaces with required decision remarks and conflict-safe conditional updates."
  },
  {
    icon: Workflow,
    tone: "violet",
    title: "Enforced Lifecycle States",
    description: "Move cleanly from Draft through Pending Approval, Approved, In Progress, Successful, Failed, or Rolled Back."
  },
  {
    icon: BarChart3,
    tone: "green",
    title: "Analytics & CSV Export",
    description: "Track 30-day deployment velocity, risk distributions, and release outcomes with authorized CSV reporting."
  },
  {
    icon: Activity,
    tone: "red",
    title: "Persistent Audit Trail",
    description: "Record every submission, decision, execution update, and notification in MongoDB with full actor traceability."
  }
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Draft & configure",
    description: "Pick an application, target environment, semantic version, and complete the pre-deployment checklist."
  },
  {
    step: "02",
    title: "Assess release risk",
    description: "Preview exact risk points live as you change flags, then submit for authoritative backend scoring."
  },
  {
    step: "03",
    title: "Reviewer sign-off",
    description: "Reviewers inspect risk snapshots and approve or reject requests with mandatory remarks."
  },
  {
    step: "04",
    title: "Track & audit",
    description: "Record execution starts, outcomes, and rollbacks with an immutable timeline and activity log."
  }
];

const RISK_RULES = [
  { key: "databaseChanges", label: "Database schema changes", points: 20 },
  { key: "testingIncomplete", label: "Automated testing incomplete", points: 20 },
  { key: "backupMissing", label: "Database changes without backup", points: 15, requiresDb: true },
  { key: "rollbackMissing", label: "Rollback plan unavailable", points: 15 },
  { key: "majorUpgrade", label: "Major semantic version upgrade", points: 5 }
];

const TECH_STACK = [
  "React 19",
  "Vite",
  "Tailwind CSS",
  "TanStack Query",
  "Recharts",
  "Framer Motion",
  "Node.js",
  "Express 5",
  "MongoDB / Atlas",
  "Mongoose",
  "Zod",
  "JWT RBAC",
  "Jest & Vitest"
];

const STATS_STRIP = [
  { value: "0–100", label: "Deterministic risk scale" },
  { value: "9", label: "Validated lifecycle states" },
  { value: "2", label: "Strict role workspaces" },
  { value: "100%", label: "Audited review decisions" }
];

const GITHUB_URL = "https://github.com/MaheshKotkar/DeployGuard";

const revealVariants = {
  hidden: { opacity: 1, y: 16 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, delay: i * 0.04, ease: [0.22, 1, 0.36, 1] }
  })
};

function SpotlightCard({ className = "", children, ...props }) {
  const handleMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    event.currentTarget.style.setProperty("--mx", `${x}px`);
    event.currentTarget.style.setProperty("--my", `${y}px`);
  };
  return (
    <div className={`spotlight-card ${className}`} onMouseMove={handleMove} {...props}>
      {children}
    </div>
  );
}

export default function Landing({ dark, setDark }) {
  const { user } = useAuth();
  const location = useLocation();
  const tiltRef = useRef(null);

  // Interactive preview mirrors deployguard-risk-v1 weights from shared/risk/riskEngine.js
  const [sim, setSim] = useState({
    environment: "production",
    databaseChanges: true,
    testingIncomplete: false,
    backupMissing: true,
    rollbackMissing: false,
    majorUpgrade: true
  });

  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.slice(1);
    const el = document.getElementById(id);
    if (el) {
      window.setTimeout(() => el.scrollIntoView({ behavior: "smooth" }), 60);
    }
  }, [location.hash]);

  const handleTiltMove = (event) => {
    const el = tiltRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    const rotY = (px - 0.5) * 10;
    const rotX = (0.5 - py) * 9;
    el.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    el.style.setProperty("--my", `${event.clientY - rect.top}px`);
    el.style.transform = `perspective(1000px) rotateX(${rotX}deg) rotateY(${rotY}deg) translateZ(6px)`;
  };

  const handleTiltLeave = () => {
    const el = tiltRef.current;
    if (!el) return;
    el.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg) translateZ(0px)";
  };

  const assessment = useMemo(() => {
    const factors = [];
    const envPoints = sim.environment === "production" ? 25 : sim.environment === "staging" ? 10 : 0;
    if (envPoints > 0) {
      factors.push({
        label: sim.environment === "production" ? "Production environment" : "Staging environment",
        points: envPoints
      });
    }
    for (const rule of RISK_RULES) {
      if (rule.requiresDb && !sim.databaseChanges) continue;
      if (sim[rule.key]) factors.push({ label: rule.label, points: rule.points });
    }
    const score = Math.min(100, factors.reduce((sum, f) => sum + f.points, 0));
    const level = score <= 30 ? "LOW" : score <= 60 ? "MEDIUM" : "HIGH";
    return { score, level, factors };
  }, [sim]);

  const toggleSim = (key) => {
    setSim((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (key === "databaseChanges" && !next.databaseChanges) {
        next.backupMissing = false;
      }
      return next;
    });
  };

  const workspacePath = user?.role === "REVIEWER" ? "/approvals" : "/";

  return (
    <div className="landing-page">
      <PublicNavbar dark={dark} setDark={setDark} onLanding />

      <main>
        <section className="landing-hero">
          <div className="landing-hero-grid-bg" aria-hidden="true" />
          <div className="landing-orb landing-orb-1" aria-hidden="true" />
          <div className="landing-orb landing-orb-2" aria-hidden="true" />

          <div className="landing-container landing-hero-grid">
            <motion.div
              className="landing-hero-copy"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="landing-badge-pill">
                <Sparkles size={13} />
                <span>DEPLOYMENT GOVERNANCE PLATFORM</span>
              </span>
              <h1>
                Ship confidently.<br />
                <span className="landing-gradient-text">Stay in control.</span>
              </h1>
              <p className="landing-hero-subtitle">
                Bring release risk scoring, mandatory pre-deployment checks, and reviewer approvals into one calm, accountable MERN workflow.
              </p>
              <div className="landing-hero-cta">
                {user ? (
                  <Link to={workspacePath} className="button primary landing-cta-lg landing-btn-shine">
                    Go to workspace <ArrowRight size={16} className="landing-btn-arrow" />
                  </Link>
                ) : (
                  <>
                    <Link to="/register" className="button primary landing-cta-lg landing-btn-shine">
                      Get started <ArrowRight size={16} className="landing-btn-arrow" />
                    </Link>
                    <Link to="/login" className="button secondary landing-cta-lg landing-btn-lift">
                      Sign in
                    </Link>
                  </>
                )}
              </div>
              {!user && (
                <p className="landing-reviewer-hint">
                  Are you a Release Reviewer? <Link to="/reviewer-login">Reviewer sign in →</Link>
                </p>
              )}
              <div className="landing-hero-proof">
                <div><CheckCircle2 size={15} /><span>Explainable risk rules</span></div>
                <div><GitBranch size={15} /><span>Version-aware history</span></div>
                <div><Lock size={15} /><span>Role-based access control</span></div>
              </div>
            </motion.div>

            <motion.div
              className="landing-hero-visual"
              aria-label="DeployGuard release preview"
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="landing-float-chip landing-float-top" aria-hidden="true">
                <ShieldCheck size={14} />
                <span>Rule engine: v1</span>
              </div>
              <div className="landing-float-chip landing-float-bottom" aria-hidden="true">
                <span className="landing-live-dot" />
                <span>Audit trail active</span>
              </div>

              <div
                ref={tiltRef}
                className="landing-preview-card spotlight-card card"
                onMouseMove={handleTiltMove}
                onMouseLeave={handleTiltLeave}
              >
                <div className="landing-preview-head">
                  <div>
                    <span className="landing-preview-id">DEP-0031</span>
                    <h3>Payment Gateway Service</h3>
                    <p>Production · v1.4.0 → v2.0.0</p>
                  </div>
                  <span className="badge medium">PENDING APPROVAL</span>
                </div>

                <div className="risk-summary high landing-preview-risk">
                  <div className="score-ring landing-pulse-ring">65</div>
                  <div>
                    <span className="landing-preview-kicker">ASSESSED RISK SCORE</span>
                    <h3>High risk release</h3>
                    <p>Rule engine: deployguard-risk-v1</p>
                  </div>
                  <span className="badge high">HIGH</span>
                </div>

                <div className="landing-preview-checks">
                  <div><CheckCircle2 size={14} className="landing-check-ok" /><span>Automated test suite passed</span></div>
                  <div><CheckCircle2 size={14} className="landing-check-ok" /><span>Code review completed</span></div>
                  <div><Database size={14} className="landing-check-warn" /><span>Schema migration requires backup verification</span></div>
                </div>

                <div className="landing-preview-footer">
                  <span className="landing-status-pill"><span /> Guardrails active</span>
                  <span className="landing-preview-note">Awaiting reviewer remarks</span>
                </div>
              </div>
            </motion.div>
          </div>

          <div className="landing-container landing-stats-strip">
            {STATS_STRIP.map((stat, idx) => (
              <motion.div
                key={stat.label}
                className="landing-stat-item"
                variants={revealVariants}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: "some" }}
                custom={idx}
              >
                <b>{stat.value}</b>
                <span>{stat.label}</span>
              </motion.div>
            ))}
          </div>
        </section>

        <section id="features" className="landing-section">
          <div className="landing-container">
            <motion.div
              className="landing-section-head"
              variants={revealVariants}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: "some" }}
            >
              <span className="landing-eyebrow">FEATURES</span>
              <h2>Everything needed to govern releases safely</h2>
              <p>Designed for developers who want clear readiness feedback and reviewers who need trustworthy risk context.</p>
            </motion.div>
            <div className="landing-features-grid">
              {FEATURES.map(({ icon: Icon, tone, title, description }, idx) => (
                <motion.div
                  key={title}
                  variants={revealVariants}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: "some" }}
                  custom={idx}
                >
                  <SpotlightCard className={`card landing-feature-card tone-${tone}`}>
                    <span className={`landing-feature-icon ${tone}`}><Icon size={19} /></span>
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </SpotlightCard>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <section id="workflow" className="landing-section landing-section-alt">
          <div className="landing-container">
            <motion.div
              className="landing-section-head"
              variants={revealVariants}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: "some" }}
            >
              <span className="landing-eyebrow">HOW IT WORKS</span>
              <h2>A structured release lifecycle from draft to audit</h2>
              <p>Every transition is validated on the server to prevent skipped approvals or conflicting reviewer decisions.</p>
            </motion.div>
            <div className="landing-steps-grid">
              {WORKFLOW_STEPS.map(({ step, title, description }, idx) => (
                <motion.div
                  key={step}
                  variants={revealVariants}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: "some" }}
                  custom={idx}
                >
                  <SpotlightCard className="card landing-step-card">
                    <span className="landing-step-num">{step}</span>
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </SpotlightCard>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <section id="risk-engine" className="landing-section">
          <div className="landing-container landing-risk-grid">
            <motion.div
              className="landing-risk-copy"
              variants={revealVariants}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: "some" }}
            >
              <span className="landing-eyebrow">INTERACTIVE RISK ENGINE</span>
              <h2>Transparent scoring you can explain to any team</h2>
              <p>
                No black-box guesses. DeployGuard scores deployments deterministically using documented heuristics capped at 100 — toggle release factors below to watch the assessment react live.
              </p>
              <div className="landing-env-toggle" role="group" aria-label="Target environment">
                {["development", "staging", "production"].map((env) => (
                  <button
                    key={env}
                    type="button"
                    className={`landing-env-btn ${sim.environment === env ? "active" : ""}`}
                    onClick={() => setSim((prev) => ({ ...prev, environment: env }))}
                  >
                    {env.charAt(0).toUpperCase() + env.slice(1)}
                    <small>+{env === "production" ? 25 : env === "staging" ? 10 : 0}</small>
                  </button>
                ))}
              </div>
              <div className="landing-sim-checks">
                {RISK_RULES.map((rule) => {
                  const disabled = rule.requiresDb && !sim.databaseChanges;
                  return (
                    <label
                      key={rule.key}
                      className={`landing-sim-check ${disabled ? "disabled" : ""} ${!disabled && sim[rule.key] ? "checked" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={disabled ? false : sim[rule.key]}
                        disabled={disabled}
                        onChange={() => toggleSim(rule.key)}
                      />
                      <span>{rule.label}</span>
                      <b>+{rule.points}</b>
                    </label>
                  );
                })}
              </div>
            </motion.div>

            <motion.div
              variants={revealVariants}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: "some" }}
              custom={1}
            >
              <SpotlightCard className={`card landing-sim-result level-${assessment.level.toLowerCase()}`}>
                <div className="landing-sim-head">
                  <div>
                    <span className="landing-preview-kicker">LIVE SIMULATION</span>
                    <div className="landing-sim-score">
                      {assessment.score}<small>/100</small>
                    </div>
                  </div>
                  <span className={`badge ${assessment.level.toLowerCase()}`}>{assessment.level}</span>
                </div>
                <div className="risk-meter landing-sim-meter">
                  <span className={assessment.level.toLowerCase()} style={{ width: `${Math.max(4, assessment.score)}%` }} />
                </div>
                <p className="landing-sim-range">
                  LOW: 0–30 · MEDIUM: 31–60 · HIGH: 61–100
                </p>
                <div className="landing-sim-breakdown">
                  {assessment.factors.length === 0 ? (
                    <p className="landing-sim-empty">Low-risk development release with no added risk factors.</p>
                  ) : (
                    assessment.factors.map((f) => (
                      <div key={f.label} className="risk-factor">
                        <span>{f.label}</span>
                        <b>+{f.points}</b>
                      </div>
                    ))
                  )}
                </div>
                <p className="landing-sim-footnote">
                  The backend remains authoritative during submission using <code>deployguard-risk-v1</code>.
                </p>
              </SpotlightCard>
            </motion.div>
          </div>
        </section>

        <section id="about" className="landing-section landing-section-alt">
          <div className="landing-container landing-about-grid">
            <motion.div
              className="landing-about-copy"
              variants={revealVariants}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: "some" }}
            >
              <span className="landing-eyebrow">ABOUT DEPLOYGUARD</span>
              <h2>Built for calm, accountable release governance</h2>
              <p>
                DeployGuard was created to make deployment reviews consistent, visible, and auditable. Instead of scattering release checklists across chat messages and spreadsheets, teams record every request, safety check, and reviewer decision in one workspace.
              </p>
              <p>
                By design, DeployGuard focuses on <strong>assessment, approval, and tracking</strong> — it never executes arbitrary cloud or infrastructure commands directly, keeping control firmly in your engineering team&apos;s hands.
              </p>
              <div className="landing-about-meta">
                <span>Created by <b>Mahesh Ravindra Kotkar</b></span>
                <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="landing-inline-link">
                  View source on GitHub <ArrowRight size={14} className="landing-btn-arrow" />
                </a>
              </div>
            </motion.div>

            <motion.div
              variants={revealVariants}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: "some" }}
              custom={1}
            >
              <SpotlightCard className="card landing-about-panel">
                <h3>Platform highlights</h3>
                <ul className="landing-highlights">
                  <li><CheckCircle2 size={16} /><span>HTTP-only JWT cookie sessions with bcrypt password hashing</span></li>
                  <li><CheckCircle2 size={16} /><span>Public signup restricted to Developers; Reviewer provisioning is operator-only</span></li>
                  <li><CheckCircle2 size={16} /><span>Conditional MongoDB updates guard against concurrent review conflicts</span></li>
                  <li><CheckCircle2 size={16} /><span>Responsive light and dark interface built for desktop, tablet, and mobile</span></li>
                </ul>
                <div className="landing-tech-label">CORE STACK</div>
                <div className="landing-tech-pills">
                  {TECH_STACK.map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </div>
              </SpotlightCard>
            </motion.div>
          </div>
        </section>

        <section className="landing-cta-section">
          <div className="landing-container">
            <motion.div
              className="landing-cta-band"
              variants={revealVariants}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: "some" }}
            >
              <div className="landing-cta-glow" aria-hidden="true" />
              <div className="landing-cta-copy">
                <span className="auth-overline">READY TO START</span>
                <h2>Assess risk. Approve changes. Track deployments.</h2>
                <p>Create a developer account or sign in as a provisioned reviewer to enter your workspace.</p>
              </div>
              <div className="landing-cta-actions">
                {user ? (
                  <Link to={workspacePath} className="button primary landing-cta-lg landing-btn-shine">
                    Open workspace <Rocket size={16} />
                  </Link>
                ) : (
                  <>
                    <Link to="/register" className="button primary landing-cta-lg landing-btn-shine">
                      Create developer account
                    </Link>
                    <Link to="/reviewer-login" className="button landing-cta-ghost">
                      Reviewer sign in
                    </Link>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container landing-footer-grid">
          <div className="landing-footer-brand">
            <Link to={user ? "/welcome" : "/"} className="brand landing-brand">
              <span className="brand-mark landing-brand-mark"><ShieldCheck size={19} /></span>
              <span className="brand-copy"><b>deployguard</b><small>Release control</small></span>
            </Link>
            <p>Deployment risk assessment, pre-flight readiness checks, and reviewer governance in one full-stack MERN workspace.</p>
          </div>
          <div>
            <h4>Product</h4>
            <a href="#features">Features</a>
            <a href="#workflow">How it works</a>
            <a href="#risk-engine">Risk engine</a>
            <a href="#about">About</a>
          </div>
          <div>
            <h4>Access</h4>
            <Link to="/login">Developer sign in</Link>
            <Link to="/register">Create account</Link>
            <Link to="/reviewer-login">Reviewer sign in</Link>
          </div>
          <div>
            <h4>Resources</h4>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer">GitHub repository</a>
            <a href={`${GITHUB_URL}/blob/main/docs/architecture.md`} target="_blank" rel="noreferrer">Architecture docs</a>
            <a href={`${GITHUB_URL}/blob/main/docs/api-documentation.md`} target="_blank" rel="noreferrer">API documentation</a>
          </div>
        </div>
        <div className="landing-container landing-footer-bottom">
          <span>© 2026 DeployGuard · Built by Mahesh Ravindra Kotkar</span>
          <span>Rule version: deployguard-risk-v1</span>
        </div>
      </footer>
    </div>
  );
}
