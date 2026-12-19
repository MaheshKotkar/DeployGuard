import { useQuery } from "@tanstack/react-query";
import { api } from "../services/api";
import { Activity, CircleDot, Clock3 } from "lucide-react";

export default function ActivityLogs() {
  const query = useQuery({ queryKey: ["activity"], queryFn: () => api.get("/activity-logs").then((response) => response.data.data) });
  const items = query.data?.items || [];

  return (
    <div className="content activity-page">
      <div className="page-head">
        <div><span className="page-eyebrow">AUDIT TRAIL</span><h1>Activity logs</h1><p>A chronological record of deployment and application activity.</p></div>
      </div>
      <section className="card activity-card">
        <div className="activity-header">
          <div><h2>Recent activity</h2><p>Recorded actions and state changes</p></div>
          <span className="activity-count">{query.isLoading ? "Loading…" : `${items.length} events`}</span>
        </div>
        {query.isError ? <div className="empty" role="alert">Activity history could not be loaded. Check your connection and try again.</div> :
          query.isLoading ? <div className="empty"><Clock3 size={17}/>Loading activity history…</div> :
            items.length ? (
              <div className="timeline">
                {items.map((item) => (
                  <div className="timeline-item" key={item._id}>
                    <div className="timeline-dot"><Activity size={14}/></div>
                    <div className="timeline-copy">
                      <b>{item.action.replaceAll("_", " ")}</b>
                      <div className="activity-meta"><span className="activity-actor">{item.actorName || item.actor?.name || "System"}</span><span>·</span><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time></div>
                      {item.previousState && <span className="badge activity-transition">{item.previousState} <CircleDot size={10}/> {item.newState}</span>}
                    </div>
                  </div>
                ))}
              </div>
            ) : <div className="empty">No activity logs found.</div>}
      </section>
    </div>
  );
}
