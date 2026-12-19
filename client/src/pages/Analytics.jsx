import { useQuery } from "@tanstack/react-query";
import { api } from "../services/api";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, TrendingUp } from "lucide-react";

const riskColors = { LOW: "#16a37a", MEDIUM: "#d99132", HIGH: "#d85865", Unknown: "#98a2b3" };

export default function Analytics() {
  const trends = useQuery({ queryKey: ["analytics-trends"], queryFn: () => api.get("/dashboard/trends").then((response) => response.data.data) });
  const risks = useQuery({ queryKey: ["analytics-risks"], queryFn: () => api.get("/dashboard/risk-distribution").then((response) => response.data.data) });
  const riskData = (risks.data || []).map((item) => ({ name: item._id || "Unknown", value: item.count }));
  const riskTotal = riskData.reduce((total, item) => total + item.value, 0);
  const exportCsv = () => window.open(`${import.meta.env.VITE_API_URL || "/api/v1"}/reports/deployments/csv`, "_blank");

  return (
    <div className="content analytics-page">
      <div className="page-head">
        <div><span className="page-eyebrow">INSIGHTS & REPORTING</span><h1>Analytics</h1><p>Understand deployment trends and risk across your release workflow.</p></div>
        <button className="button" onClick={exportCsv}><Download size={15}/>Export CSV</button>
      </div>

      <div className="analytics-summary">
        <div className="analytics-summary-icon"><TrendingUp size={17}/></div>
        <div><b>Release health overview</b><span>Deployment activity and assessed risk distribution for the last 30 days.</span></div>
        <span className="chart-period">LAST 30 DAYS</span>
      </div>

      <div className="analytics-grid">
        <section className="card analytics-card">
          <div className="chart-heading"><div><h2>Deployment trend</h2><p>Requests created per day</p></div><span className="chart-period">30 DAYS</span></div>
          <div className="analytics-chart">
            {trends.isLoading ? <div className="chart-skeleton"/> : trends.isError ? <div className="empty chart-empty">Trend data could not be loaded.</div> : trends.data?.length ? (
              <ResponsiveContainer>
                <BarChart data={trends.data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 5"/>
                  <XAxis dataKey="_id" hide/>
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "var(--muted)" }}/>
                  <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 9, color: "var(--text)", fontSize: 11 }}/>
                  <Bar dataKey="count" name="Deployments" fill="#6559ea" radius={[4,4,0,0]} maxBarSize={24}/>
                </BarChart>
              </ResponsiveContainer>
            ) : <div className="empty chart-empty">No deployment trend data available yet.</div>}
          </div>
          <div className="analytics-footnote"><span className="legend-dot" style={{ background: "#6559ea" }}/>Daily deployment requests</div>
        </section>

        <section className="card analytics-card">
          <div className="chart-heading"><div><h2>Risk distribution</h2><p>Requests grouped by assessed risk level</p></div></div>
          <div className="analytics-chart risk-analytics-chart">
            {risks.isLoading ? <div className="chart-skeleton"/> : risks.isError ? <div className="empty chart-empty">Risk data could not be loaded.</div> : riskData.length ? (
              <div className="risk-chart-layout">
                <div className="risk-donut-wrap"><ResponsiveContainer><PieChart><Pie data={riskData} dataKey="value" nameKey="name" innerRadius={56} outerRadius={78} paddingAngle={4} stroke="none">{riskData.map((item) => <Cell key={item.name} fill={riskColors[item.name] || riskColors.Unknown}/>)}</Pie><Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 9, color: "var(--text)", fontSize: 11 }}/></PieChart></ResponsiveContainer><div className="donut-total"><b>{riskTotal}</b><span>requests</span></div></div>
                <div className="risk-legend">{["LOW", "MEDIUM", "HIGH"].map((level) => { const item = riskData.find((entry) => entry.name === level); return <div className="risk-legend-row" key={level}><span><i style={{ background: riskColors[level] }}/>{level}</span><b>{item?.value || 0}</b></div>; })}</div>
              </div>
            ) : <div className="empty chart-empty">No risk data available yet.</div>}
          </div>
          <div className="analytics-footnote">Risk levels are calculated by the existing release assessment.</div>
        </section>
      </div>
    </div>
  );
}
