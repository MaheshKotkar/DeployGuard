import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../services/api";
import { Link } from "react-router-dom";
import { ArrowRight, Plus, Search, SlidersHorizontal, X } from "lucide-react";

const initialFilters = { search: "", environment: "", status: "", riskLevel: "", page: 1 };

export default function Deployments() {
  const [filters, setFilters] = useState(initialFilters);
  const query = useQuery({
    queryKey: ["deployments", filters],
    queryFn: () => api.get("/deployments", {
      params: {
        search: filters.search,
        environment: filters.environment,
        status: filters.status,
        riskLevel: filters.riskLevel,
        page: filters.page,
        limit: 20
      }
    }).then((response) => response.data.data),
    placeholderData: (previous) => previous
  });
  const data = query.data;
  const updateFilter = (key, value) => setFilters((current) => ({ ...current, [key]: value, page: 1 }));
  const hasFilters = Boolean(filters.search || filters.environment || filters.status || filters.riskLevel);

  return (
    <div className="content">
      <div className="page-head">
        <div>
          <span className="page-eyebrow">RELEASE OPERATIONS</span>
          <h1>Deployments</h1>
          <p>Search, review and monitor deployment requests across your services.</p>
        </div>
        <Link className="button primary" to="/deployments/new"><Plus size={16}/>New deployment</Link>
      </div>

      <section className="card deployment-filters">
        <div className="filter-heading"><div><span className="filter-icon"><SlidersHorizontal size={15}/></span><b>Filter requests</b></div>{hasFilters && <button className="filter-reset" onClick={() => setFilters(initialFilters)}><X size={13}/>Clear filters</button>}</div>
        <div className="deployment-filter-grid">
          <div className="field search-field"><label htmlFor="deployment-search"><Search size={14}/> Search requests</label><input id="deployment-search" value={filters.search} onChange={(event) => updateFilter("search", event.target.value)} placeholder="ID or release title"/></div>
          <div className="field"><label htmlFor="deployment-filter-environment">Environment</label><select id="deployment-filter-environment" value={filters.environment} onChange={(event) => updateFilter("environment", event.target.value)}><option value="">All environments</option><option value="development">Development</option><option value="staging">Staging</option><option value="production">Production</option></select></div>
          <div className="field"><label htmlFor="deployment-filter-status">Status</label><select id="deployment-filter-status" value={filters.status} onChange={(event) => updateFilter("status", event.target.value)}><option value="">All statuses</option><option value="DRAFT">Draft</option><option value="PENDING_APPROVAL">Pending approval</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="SUCCESSFUL">Successful</option><option value="FAILED">Failed</option></select></div>
          <div className="field"><label htmlFor="deployment-filter-risk">Risk level</label><select id="deployment-filter-risk" value={filters.riskLevel} onChange={(event) => updateFilter("riskLevel", event.target.value)}><option value="">All risk levels</option><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option></select></div>
        </div>
      </section>

      <div className="list-toolbar"><div><b>{query.isLoading ? "Loading requests" : "Deployment requests"}</b><span>{data?.items?.length ?? 0} shown</span></div>{query.isFetching && !query.isLoading && <span className="updating-indicator">Updating…</span>}</div>

      {query.isError ? (
        <div className="card empty" role="alert"><h2>Deployments unavailable</h2>Requests could not be loaded. Check your connection and try again.</div>
      ) : (
        <div className="table-wrap deployment-table">
          <table>
            <thead><tr><th>Request</th><th>Application</th><th>Version</th><th>Environment</th><th>Risk</th><th>Status</th><th>Requested</th><th/></tr></thead>
            <tbody>
              {data?.items?.length ? data.items.map((item) => (
                <tr key={item._id}>
                  <td><Link to={`/deployments/${item._id}`} className="request-id">{item.identifier}</Link><span className="table-subtitle">{item.releaseTitle || "Deployment request"}</span></td>
                  <td>{item.application?.name || "—"}</td>
                  <td><span className="version-change">{item.currentVersion} <span>→</span> {item.targetVersion}</span></td>
                  <td><span className={`environment-pill ${item.environment}`}>{item.environment}</span></td>
                  <td><span className={`badge ${item.riskSnapshot?.riskLevel?.toLowerCase() || ""}`}>{item.riskSnapshot?.riskLevel || "—"}</span><span className="table-subtitle">{item.riskSnapshot?.score ?? 0}/100</span></td>
                  <td><span className={`badge ${item.status.toLowerCase()}`}>{item.status.replaceAll("_", " ")}</span></td>
                  <td>{new Date(item.createdAt).toLocaleDateString()}</td>
                  <td><Link className="table-action" to={`/deployments/${item._id}`} aria-label={`View ${item.identifier}`}><ArrowRight size={15}/></Link></td>
                </tr>
              )) : (
                <tr><td colSpan="8"><div className="empty">{query.isLoading ? "Loading deployment requests…" : hasFilters ? "No deployments match these filters. Try broadening your search." : "No deployments yet. Create a request to start tracking a release."}</div></td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
