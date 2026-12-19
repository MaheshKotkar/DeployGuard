import { useQuery } from "@tanstack/react-query";
import { api } from "../services/api";
import { Link } from "react-router-dom";
import { AreaChart, Area, ResponsiveContainer, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { ArrowUpRight, CircleCheck, Clock3, Plus, Rocket, ShieldAlert } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const riskColors = { LOW: "#16a37a", MEDIUM: "#d99132", HIGH: "#d85865", Unknown: "#98a2b3" };

export default function Dashboard() {
  const { user } = useAuth();
  const summary = useQuery({ queryKey: ["summary"], queryFn: () => api.get("/dashboard/summary").then((response) => response.data.data) });
  const trends = useQuery({ queryKey: ["trends"], queryFn: () => api.get("/dashboard/trends").then((response) => response.data.data) });
  const risks = useQuery({ queryKey: ["risks"], queryFn: () => api.get("/dashboard/risk-distribution").then((response) => response.data.data) });

  if (summary.isLoading) return <div className="content"><div className="dashboard-skeleton"><div/><div/><div/><div/></div></div>;
  if (summary.isError) return <div className="content"><div className="card empty" role="alert"><h2>Dashboard unavailable</h2>Dashboard data could not be loaded. Check your connection and try again.</div></div>;

  const data = summary.data;
  const stats = [
    { label: "Total requests", value: data.total, foot: "Across your workspace", icon: Rocket, tone: "violet" },
    { label: "Pending approval", value: data.pending, foot: "Waiting for review", icon: Clock3, tone: "amber" },
    { label: "Successful releases", value: data.successful, foot: `${data.successRate}% success rate`, icon: CircleCheck, tone: "green" },
    { label: "High-risk changes", value: data.highRisk, foot: "Require close attention", icon: ShieldAlert, tone: "red" }
  ];
  const riskData = (risks.data || []).map((item) => ({ name: item._id || "Unknown", value: item.count }));
  const riskTotal = riskData.reduce((total, item) => total + item.value, 0);

  return (
    <div className="content dashboard-page">
      <div className="page-head dashboard-head">
        <div>
          <span className="page-eyebrow">RELEASE OPERATIONS</span>
          <h1>Welcome back, {user?.name?.split(" ")[0] || "there"}</h1>
          <p>Here’s the latest on your deployment activity and release health.</p>
        </div>
        <Link className="button primary" to="/deployments/new"><Plus size={16}/>New deployment</Link>
      </div>

      <div className="grid stats dashboard-stats">
        {stats.map(({ label, value, foot, icon: Icon, tone }) => (
          <article className="card stat" key={label}>
            <div className={`stat-icon ${tone}`}><Icon size={17}/></div>
            <div className="stat-label">{label}</div>
            <div className="stat-value">{value}</div>
            <div className="stat-foot">{foot}</div>
          </article>
        ))}
      </div>

      <div className="dashboard-chart-grid">
        <section className="card chart-card">
          <div className="chart-heading">
            <div><h2>Deployment activity</h2><p>Daily requests over the last 30 days</p></div>
            <span className="chart-period">LAST 30 DAYS</span>
          </div>
          <div className="chart-body">
            {trends.isLoading ? <div className="chart-skeleton"/> : trends.data?.length ? (
              <ResponsiveContainer>
                <AreaChart data={trends.data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs><linearGradient id="activityFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6559ea" stopOpacity={.2}/><stop offset="92%" stopColor="#6559ea" stopOpacity={0}/></linearGradient></defs>
                  <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 5"/>
                  <XAxis dataKey="_id" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }} minTickGap={35}/>
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }}/>
                  <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 9, color: "var(--text)", fontSize: 12 }}/>
                  <Area type="monotone" dataKey="count" name="Deployments" stroke="#6559ea" strokeWidth={2.5} fill="url(#activityFill)" activeDot={{ r: 4, strokeWidth: 0 }}/>
                </AreaChart>
              </ResponsiveContainer>
            ) : <div className="empty chart-empty">No deployment activity in the last 30 days</div>}
          </div>
        </section>

        <section className="card chart-card risk-chart-card">
          <div className="chart-heading"><div><h2>Risk distribution</h2><p>Requests by assessed risk level</p></div></div>
          {risks.isLoading ? <div className="chart-skeleton"/> : riskData.length ? (
            <div className="risk-chart-layout">
              <div className="risk-donut-wrap">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={riskData} dataKey="value" nameKey="name" innerRadius={56} outerRadius={76} paddingAngle={4} stroke="none">
                      {riskData.map((item) => <Cell key={item.name} fill={riskColors[item.name] || riskColors.Unknown}/>)}
                    </Pie>
                    <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 9, color: "var(--text)", fontSize: 12 }}/>
                  </PieChart>
                </ResponsiveContainer>
                <div className="donut-total"><b>{riskTotal}</b><span>requests</span></div>
              </div>
              <div className="risk-legend">
                {["LOW", "MEDIUM", "HIGH"].map((level) => {
                  const item = riskData.find((entry) => entry.name === level);
                  return <div className="risk-legend-row" key={level}><span><i style={{ background: riskColors[level] }}/>{level}</span><b>{item?.value || 0}</b></div>;
                })}
              </div>
            </div>
          ) : <div className="empty chart-empty">No risk data available</div>}
        </section>
      </div>

      <section className="card recent-card">
        <div className="section-heading">
          <div><h2>Recent deployments</h2><p>Your latest release requests and outcomes</p></div>
          <Link className="text-link" to="/deployments">View all <ArrowUpRight size={14}/></Link>
        </div>
        <div className="table-wrap recent-table">
          <table>
            <thead><tr><th>Request</th><th>Application</th><th>Environment</th><th>Risk</th><th>Status</th></tr></thead>
            <tbody>
              {data.recent?.length ? data.recent.map((item) => (
                <tr key={item._id}>
                  <td><Link to={`/deployments/${item._id}`} className="request-id">{item.identifier}</Link><span className="table-subtitle">{item.targetVersion}</span></td>
                  <td>{item.application?.name || "Application"}</td>
                  <td><span className={`environment-pill ${item.environment}`}>{item.environment}</span></td>
                  <td><span className={`badge ${item.riskSnapshot?.riskLevel?.toLowerCase()}`}>{item.riskSnapshot?.riskLevel || "—"}</span><span className="table-subtitle">{item.riskSnapshot?.score ?? 0}/100</span></td>
                  <td><span className={`badge ${item.status.toLowerCase()}`}>{item.status.replaceAll("_", " ")}</span></td>
                </tr>
              )) : <tr><td colSpan="5"><div className="empty">No deployments yet. Create a request to start tracking a release.</div></td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
