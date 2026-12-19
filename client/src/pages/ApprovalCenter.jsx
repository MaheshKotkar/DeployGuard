import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../services/api";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { toast } from "sonner";
import { ArrowRight, Check, ShieldAlert, ShieldCheck } from "lucide-react";
import ReviewRemarksDialog from "../components/ReviewRemarksDialog";

export default function ApprovalCenter() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [reviewTarget, setReviewTarget] = useState(null);
  const query = useQuery({
    queryKey: ["pending"],
    queryFn: () => api.get("/deployments", { params: { status: "PENDING_APPROVAL", limit: 100 } }).then((response) => response.data.data)
  });
  const action = useMutation({
    mutationFn: (payload) => api.post(`/deployments/${payload.id}/${payload.action}`, payload.action === "approve" ? { remarks: payload.remarks } : { reason: payload.reason }),
    onSuccess: (response) => {
      toast.success(response.data.message || "Review decision recorded");
      setReviewTarget(null);
      queryClient.invalidateQueries({ queryKey: ["pending"] });
      queryClient.invalidateQueries({ queryKey: ["deployment"] });
    },
    onError: (error) => toast.error(error.response?.data?.message || "Decision failed")
  });

  if (user.role !== "REVIEWER") {
    return <div className="content"><div className="card access-denied"><div className="access-denied-icon"><ShieldAlert size={20}/></div><h2>Reviewer access required</h2><p>Deployment approvals are restricted to Reviewer accounts.</p></div></div>;
  }

  const items = query.data?.items || [];
  return (
    <div className="content approval-page">
      <div className="page-head">
        <div><span className="page-eyebrow">RELEASE GOVERNANCE</span><h1>Approval center</h1><p>Review deployment readiness and record your decision.</p></div>
        <div className="approval-total"><ShieldCheck size={16}/><b>{query.isLoading ? "—" : items.length}</b><span>awaiting review</span></div>
      </div>

      <div className="approval-intro"><ShieldCheck size={17}/><span>Review each request’s risk and release details before approving. Remarks are required for every decision.</span></div>

      {query.isError ? <div className="card empty" role="alert"><h2>Approval queue unavailable</h2>Pending requests could not be loaded. Check your connection and try again.</div> : (
        <div className="table-wrap approval-table">
          <table>
            <thead><tr><th>Deployment</th><th>Application</th><th>Environment</th><th>Risk</th><th>Requested by</th><th>Actions</th></tr></thead>
            <tbody>
              {items.length ? items.map((item) => (
                <tr key={item._id}>
                  <td><Link to={`/deployments/${item._id}`} className="request-id">{item.identifier}</Link><span className="table-subtitle">{item.releaseTitle || "Deployment request"}</span></td>
                  <td>{item.application?.name || "—"}</td>
                  <td><span className={`environment-pill ${item.environment}`}>{item.environment}</span></td>
                  <td><span className={`badge ${item.riskSnapshot?.riskLevel?.toLowerCase() || ""}`}>{item.riskSnapshot?.riskLevel || "—"}</span><span className="table-subtitle">{item.riskSnapshot?.score ?? 0}/100</span></td>
                  <td>{item.requestedBy?.name || "—"}</td>
                  <td><div className="approval-actions">
                    <button className="button primary" disabled={action.isPending} onClick={() => setReviewTarget({ item, decision: "approve" })}><Check size={13}/>Approve</button>
                    <button className="button danger" disabled={action.isPending} onClick={() => setReviewTarget({ item, decision: "reject" })}>Reject</button>
                  </div></td>
                </tr>
              )) : <tr><td colSpan="6"><div className="empty">{query.isLoading ? "Loading approval requests…" : "No pending approvals. Your review queue is clear."}</div></td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {!query.isError && !query.isLoading && items.length > 0 && <div className="queue-footnote"><span className="queue-dot"/>{items.length} {items.length === 1 ? "request" : "requests"} currently waiting for a decision <ArrowRight size={13}/></div>}

      {reviewTarget && <ReviewRemarksDialog decision={reviewTarget.decision} busy={action.isPending} onClose={() => setReviewTarget(null)} onSubmit={(remarks) => action.mutate({
        id: reviewTarget.item._id,
        action: reviewTarget.decision,
        [reviewTarget.decision === "approve" ? "remarks" : "reason"]: remarks
      })}/>}
    </div>
  );
}
