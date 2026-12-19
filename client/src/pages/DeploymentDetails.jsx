import { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { toast } from "sonner";
import { Activity, AlertTriangle, ArrowLeftRight, CalendarClock, Check, CircleDot, GitBranch, ShieldCheck } from "lucide-react";
import ReviewRemarksDialog from "../components/ReviewRemarksDialog";

export default function DeploymentDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [reviewDecision, setReviewDecision] = useState(null);
  const detail = useQuery({
    queryKey: ["deployment", id],
    queryFn: () => api.get(`/deployments/${id}`).then((response) => response.data.data)
  });
  const action = useMutation({
    mutationFn: (payload) => api.post(`/deployments/${id}/${payload.action}`, payload.body || {}),
    onSuccess: (response) => {
      toast.success(response.data.message);
      setReviewDecision(null);
      queryClient.invalidateQueries({ queryKey: ["deployment", id] });
    },
    onError: (error) => toast.error(error.response?.data?.message || "Action failed")
  });

  if (detail.isLoading) return <div className="content"><div className="card empty">Loading deployment…</div></div>;
  if (detail.isError) return <div className="content"><div className="card empty" role="alert"><h2>Deployment unavailable</h2>Deployment details could not be loaded.</div></div>;

  const { deployment, activity } = detail.data;
  const risk = deployment.riskSnapshot;
  const run = (actionName, body) => action.mutate({ action: actionName, body });

  return (
    <div className="content deployment-details-page">
      <div className="page-head deployment-detail-head">
        <div><span className="page-eyebrow">DEPLOYMENT REQUEST</span><h1>{deployment.identifier}</h1><p>{deployment.application?.name} <span>·</span> <span className={`environment-pill ${deployment.environment}`}>{deployment.environment}</span></p></div>
        <span className={`badge ${deployment.status.toLowerCase()}`}>{deployment.status.replaceAll("_", " ")}</span>
      </div>

      <div className="deployment-details-grid">
        <div className="details-main-column">
          <section className="card section deployment-overview">
            <div className="details-section-heading"><div><span className="page-eyebrow">RELEASE OVERVIEW</span><h2>Deployment information</h2></div><span className="environment-pill">{deployment.environment}</span></div>
            <div className="details-version-grid">
              <div className="version-card"><span>Current version</span><b>{deployment.currentVersion || "—"}</b></div>
              <div className="version-change-icon"><ArrowLeftRight size={15}/></div>
              <div className="version-card target-version"><span>Target version</span><b>{deployment.targetVersion || "—"}</b></div>
            </div>
            <div className="release-description-block"><span className="details-label">RELEASE TITLE</span><h3>{deployment.releaseTitle || "Untitled release"}</h3><p>{deployment.releaseDescription || "No release description provided."}</p></div>
            {deployment.changeSummary && <div className="change-summary"><span className="details-label">CHANGE SUMMARY</span><p>{deployment.changeSummary}</p></div>}
            <div className="deployment-meta-strip">
              <span><CalendarClock size={14}/>{new Date(deployment.createdAt).toLocaleString()}</span>
              {deployment.requestedBy?.name && <span><GitBranch size={14}/>Requested by {deployment.requestedBy.name}</span>}
            </div>
          </section>

          <section className="card section deployment-risk-card">
            <div className="details-section-heading"><div><span className="page-eyebrow">RULE-BASED ASSESSMENT</span><h2>Risk assessment</h2></div><ShieldCheck size={18}/></div>
            <div className="detail-risk-summary">
              <div><span className="details-label">RISK SCORE</span><div className="detail-risk-score">{risk?.score ?? 0}<small>/100</small></div></div>
              <span className={`badge ${risk?.riskLevel?.toLowerCase() || ""}`}>{risk?.riskLevel || "Not calculated"}</span>
            </div>
            <div className="risk-meter"><span className={risk?.riskLevel?.toLowerCase() || "low"} style={{ width: `${Math.min(risk?.score || 0, 100)}%` }}/></div>
            <div className="risk-section-title"><b>Contributing factors</b><span>{risk?.factors?.length || 0} factors</span></div>
            {risk?.factors?.length ? risk.factors.map((factor) => <div className="risk-factor" key={factor.name}><span>{factor.label}</span><b>+{factor.points}</b></div>) : <div className="empty compact-empty">No additional risk factors recorded.</div>}
            {risk?.mandatorySafetyFailures?.length > 0 && <div className="readiness-alert"><AlertTriangle size={16}/><div><b>Readiness checks need attention</b>{risk.mandatorySafetyFailures.map((failure) => <p key={failure}>{failure}</p>)}</div></div>}
          </section>

          {deployment.reviewHistory?.length > 0 && (
            <section className="card details-history-card">
              <div className="activity-header"><div><h2>Review history</h2><p>Reviewer decisions and remarks</p></div><span className="activity-count">{deployment.reviewHistory.length} reviews</span></div>
              <div className="timeline">
                {deployment.reviewHistory.map((review, index) => (
                  <div className="timeline-item" key={`${review.decision}-${review.decidedAt}-${index}`}>
                    <div className="timeline-dot"><Check size={14}/></div>
                    <div className="timeline-copy"><b>{review.decision} by {review.reviewer?.name || "Reviewer"}</b><div className="activity-meta"><time dateTime={review.decidedAt}>{new Date(review.decidedAt).toLocaleString()}</time></div>{(review.remarks || review.reason) && <p className="review-remark">{review.remarks || review.reason}</p>}</div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="details-side-column">
          <section className="card section action-card">
            <div className="details-section-heading"><div><span className="page-eyebrow">WORKFLOW</span><h2>Available actions</h2></div><CircleDot size={17}/></div>
            <div className="action-stack">
              {deployment.status === "PENDING_APPROVAL" && user.role === "REVIEWER" && <>
                <button className="button primary" disabled={action.isPending} onClick={() => setReviewDecision("approve")}><Check size={15}/>Approve</button>
                <button className="button danger" disabled={action.isPending} onClick={() => setReviewDecision("reject")}><AlertTriangle size={15}/>Reject</button>
              </>}
              {deployment.status === "APPROVED" && <>
                <button className="button primary" onClick={() => run("start")}>Start deployment</button>
                <button className="button" onClick={() => run("cancel")}>Cancel</button>
              </>}
              {deployment.status === "IN_PROGRESS" && <>
                <button className="button primary" onClick={() => run("complete", { success: true })}><Check size={15}/>Record success</button>
                <button className="button danger" onClick={() => run("complete", { success: false })}><AlertTriangle size={15}/>Record failure</button>
              </>}
              {deployment.status === "FAILED" && <button className="button" onClick={() => { const notes = window.prompt("Rollback notes:"); if (notes) run("rollback", { notes }); }}>Record rollback</button>}
              {deployment.status === "REJECTED" && <button className="button" onClick={() => run("reopen")}>Reopen draft</button>}
              {deployment.status === "DRAFT" && <button className="button primary" onClick={() => run("submit")}>Submit for approval</button>}
              {!["PENDING_APPROVAL", "APPROVED", "IN_PROGRESS", "FAILED", "REJECTED", "DRAFT"].includes(deployment.status) && <p className="no-actions">No actions are available for this deployment state.</p>}
              {deployment.status === "PENDING_APPROVAL" && user.role !== "REVIEWER" && <p className="no-actions">A Reviewer must decide on this request.</p>}
            </div>
          </section>

          <section className="card details-history-card activity-details-card">
            <div className="activity-header"><div><h2>Activity</h2><p>Recent request events</p></div><Activity size={16}/></div>
            {activity?.length ? <div className="timeline">{activity.map((item) => <div className="timeline-item" key={item._id}><div className="timeline-dot"><Activity size={13}/></div><div className="timeline-copy"><b>{item.action.replaceAll("_", " ")}</b><div className="activity-meta"><span className="activity-actor">{item.actorName || item.actor?.name || "System"}</span><span>·</span><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time></div></div></div>)}</div> : <div className="empty compact-empty">No activity recorded.</div>}
          </section>
        </aside>
      </div>

      {reviewDecision && <ReviewRemarksDialog decision={reviewDecision} busy={action.isPending} onClose={() => setReviewDecision(null)} onSubmit={(remarks) => run(reviewDecision, { [reviewDecision === "approve" ? "remarks" : "reason"]: remarks })}/>}
    </div>
  );
}
