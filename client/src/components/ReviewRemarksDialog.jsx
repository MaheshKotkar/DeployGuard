import { useState } from "react";
import { X } from "lucide-react";

export default function ReviewRemarksDialog({ decision, busy = false, onClose, onSubmit }) {
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState("");
  const isApproval = decision === "approve";
  const minimumLength = isApproval ? 3 : 10;
  const title = isApproval ? "Approve deployment" : "Reject deployment";
  const fieldLabel = isApproval ? "Approval remarks" : "Rejection reason";
  const actionLabel = isApproval ? "Approve deployment" : "Reject deployment";

  const submit = (event) => {
    event.preventDefault();
    const value = remarks.trim();
    if (value.length < minimumLength) {
      setError(`${isApproval ? "Approval remarks" : "Rejection reason"} must be at least ${minimumLength} characters.`);
      return;
    }
    if (value.length > 1000) {
      setError("Remarks must be 1000 characters or fewer.");
      return;
    }
    setError("");
    onSubmit(value);
  };

  return (
    <div className="modal-backdrop">
      <section className="approval-dialog" role="dialog" aria-modal="true" aria-labelledby="review-dialog-title">
        <div className="dialog-heading">
          <div>
            <h2 id="review-dialog-title">{title}</h2>
            <p>{isApproval ? "Add a short remark explaining your approval." : "Explain what needs to change before this deployment can be approved."}</p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} disabled={busy} aria-label="Close review dialog">
            <X size={17} />
          </button>
        </div>
        <form className="form" onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="review-remarks">{fieldLabel}</label>
            <textarea
              id="review-remarks"
              autoFocus
              maxLength={1000}
              value={remarks}
              onChange={(event) => {
                setRemarks(event.target.value);
                setError("");
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "review-remarks-error" : "review-remarks-count"}
              placeholder={isApproval ? "Explain what you reviewed and any release conditions." : "Describe the changes or checks required before resubmission."}
            />
            {error && <span id="review-remarks-error" className="error" role="alert">{error}</span>}
            <span id="review-remarks-count" className="form-hint">{remarks.trim().length}/1000 characters</span>
          </div>
          <div className="dialog-actions">
            <button type="button" className="button" onClick={onClose} disabled={busy}>Cancel</button>
            <button type="submit" className={`button ${isApproval ? "primary" : "danger"}`} disabled={busy}>
              {busy ? "Saving..." : actionLabel}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
