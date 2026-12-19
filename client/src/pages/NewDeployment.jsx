import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "../services/api";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, ClipboardCheck, FileText, ShieldCheck } from "lucide-react";
import { buildDeploymentPayload, getDeploymentApiErrors, getDeploymentSubmissionErrors } from "../utils/deploymentForm";

const steps = [
  { title: "Details", description: "Release information", icon: FileText },
  { title: "Readiness", description: "Preflight checks", icon: ClipboardCheck },
  { title: "Risk", description: "Assessment", icon: ShieldCheck },
  { title: "Review", description: "Submit request", icon: Check }
];

export default function NewDeployment() {
  const navigate = useNavigate();
  const apps = useQuery({ queryKey: ["apps"], queryFn: () => api.get("/applications").then((response) => response.data.data) });
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    application: "",
    targetVersion: "",
    environment: "development",
    releaseTitle: "",
    releaseDescription: "",
    changeSummary: "",
    plannedDeploymentDate: "",
    pullRequestUrl: "",
    automatedTestsCompleted: false,
    codeReviewCompleted: false,
    databaseChanges: false,
    databaseBackupAvailable: false,
    rollbackPlanAvailable: false,
    monitoringReady: false,
    rollbackInstructions: ""
  });
  const [draftId, setDraftId] = useState(null);
  const [submissionErrors, setSubmissionErrors] = useState([]);
  const application = apps.data?.find((item) => item._id === form.application);
  const preview = useQuery({
    queryKey: ["risk", form, application],
    queryFn: () => api.post("/risk/preview", {
      ...form,
      currentVersion: application?.currentVersions?.[form.environment],
      targetVersion: form.targetVersion || application?.currentVersions?.[form.environment]
    }).then((response) => response.data.data),
    enabled: Boolean(application && form.targetVersion)
  });
  const create = useMutation({
    mutationFn: async ({ submit, existingDraftId }) => {
      let response;
      const payload = buildDeploymentPayload(form);
      try {
        response = existingDraftId
          ? await api.patch(`/deployments/${existingDraftId}`, payload)
          : await api.post("/deployments", payload);
        const deployment = response.data.data;
        if (submit) await api.post(`/deployments/${deployment._id}/submit`);
        return { deployment, submit };
      } catch (error) {
        if (!existingDraftId && response?.data?.data?._id) error.createdDraftId = response.data.data._id;
        throw error;
      }
    },
    onSuccess: ({ deployment, submit }) => {
      toast.success(submit ? "Deployment submitted for approval" : "Deployment draft saved");
      navigate(`/deployments/${deployment._id}`);
    },
    onError: (error, variables) => {
      const result = getDeploymentApiErrors(error);
      const messages = result.details.length ? result.details : [result.message];
      setSubmissionErrors(messages);
      setDraftId(error.createdDraftId || variables.existingDraftId || null);
      toast.error(messages.join(" "));
    }
  });
  const risk = preview.data;
  const updateField = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const submit = (shouldSubmit) => {
    setSubmissionErrors([]);
    if (shouldSubmit) {
      const failures = getDeploymentSubmissionErrors(form, application);
      if (failures.length) {
        setSubmissionErrors(failures);
        toast.error(failures.join(" "));
        return;
      }
    }
    create.mutate({ submit: shouldSubmit, existingDraftId: draftId });
  };

  return (
    <div className="content deployment-create-page">
      <div className="page-head">
        <div>
          <span className="page-eyebrow">RELEASE WORKFLOW / NEW REQUEST</span>
          <h1>New deployment</h1>
          <p>Capture the release details, verify readiness and request a review.</p>
        </div>
        <span className="secure-workflow"><ShieldCheck size={15}/> Approval required</span>
      </div>

      <div className="deployment-stepper" aria-label="Deployment request progress">
        {steps.map(({ title, description, icon: Icon }, index) => {
          const number = index + 1;
          const complete = number < step;
          return (
            <button type="button" className={`stepper-item ${number === step ? "current" : ""} ${complete ? "complete" : ""}`} key={title} onClick={() => setStep(number)}>
              <span className="stepper-icon">{complete ? <Check size={15}/> : <Icon size={15}/>}</span>
              <span className="stepper-copy"><b>{title}</b><small>{description}</small></span>
              {number < steps.length && <span className="stepper-connector"/>}
            </button>
          );
        })}
      </div>

      <div className="deployment-layout">
        <section className="card deployment-form-card">
          {step === 1 && (
            <div className="workflow-step">
              <div className="step-title"><span className="step-kicker">STEP 01</span><h2>Deployment details</h2><p>Choose the application and describe what is changing.</p></div>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="deployment-application">Application</label>
                  <select id="deployment-application" value={form.application} onChange={(event) => updateField("application", event.target.value)}>
                    <option value="">Select an application</option>
                    {apps.data?.map((item) => <option value={item._id} key={item._id}>{item.name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="deployment-environment">Target environment</label>
                  <select id="deployment-environment" value={form.environment} onChange={(event) => updateField("environment", event.target.value)}>
                    <option value="development">Development</option><option value="staging">Staging</option><option value="production">Production</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="deployment-version">Target version</label>
                  <input id="deployment-version" value={form.targetVersion} onChange={(event) => updateField("targetVersion", event.target.value)} placeholder="1.3.0"/>
                  {application && <span className="form-hint">Current {form.environment}: {application.currentVersions?.[form.environment]}</span>}
                </div>
                <div className="field">
                  <label htmlFor="deployment-date">Planned deployment</label>
                  <input id="deployment-date" type="datetime-local" value={form.plannedDeploymentDate} onChange={(event) => updateField("plannedDeploymentDate", event.target.value)}/>
                  <span className="form-hint">Optional. Choose a future date and time.</span>
                </div>
              </div>
              <div className="field"><label htmlFor="pull-request-url">Pull request URL</label><input id="pull-request-url" type="url" inputMode="url" value={form.pullRequestUrl} onChange={(event) => updateField("pullRequestUrl", event.target.value)} placeholder="https://github.com/org/repository/pull/123"/><span className="form-hint">Link the code review for this release, if available.</span></div>
              <div className="field"><label htmlFor="release-title">Release title</label><input id="release-title" value={form.releaseTitle} onChange={(event) => updateField("releaseTitle", event.target.value)} placeholder="e.g. Payment processing performance update"/></div>
              <div className="field"><label htmlFor="release-description">Release description</label><textarea id="release-description" value={form.releaseDescription} onChange={(event) => updateField("releaseDescription", event.target.value)} placeholder="Summarize the purpose and expected outcome of this release."/></div>
              <div className="field"><label htmlFor="change-summary">Change summary</label><textarea id="change-summary" value={form.changeSummary} onChange={(event) => updateField("changeSummary", event.target.value)} placeholder="Describe the key code, configuration or data changes."/></div>
            </div>
          )}

          {step === 2 && (
            <div className="workflow-step">
              <div className="step-title"><span className="step-kicker">STEP 02</span><h2>Readiness checklist</h2><p>Confirm the checks completed for this specific release.</p></div>
              <div className="checklist-grid">
                {[
                  ["automatedTestsCompleted", "Automated testing completed", "Test suite passed for the release candidate."],
                  ["codeReviewCompleted", "Code review completed", "Changes have been reviewed by a teammate."],
                  ["databaseChanges", "Database schema changes", "This release includes schema or data migrations."],
                  ["databaseBackupAvailable", "Database backup available", "A recent, restorable backup is ready."],
                  ["rollbackPlanAvailable", "Rollback plan prepared", "A safe recovery path has been agreed."],
                  ["monitoringReady", "Monitoring readiness", "Health checks and alerts are in place."]
                ].map(([key, title, description]) => (
                  <label className={`checklist-card ${form[key] ? "checked" : ""}`} key={key}>
                    <input type="checkbox" checked={form[key]} onChange={(event) => updateField(key, event.target.checked)}/>
                    <span className="checklist-mark"><Check size={13}/></span>
                    <span><b>{title}</b><small>{description}</small></span>
                  </label>
                ))}
              </div>
              <div className="field rollback-field">
                <label htmlFor="rollback-instructions">Rollback instructions</label>
                <textarea id="rollback-instructions" value={form.rollbackInstructions} onChange={(event) => updateField("rollbackInstructions", event.target.value)} placeholder="Describe the steps to restore the previous stable release."/>
                <span className="form-hint">Required when a rollback plan is marked available, and for all production deployments.</span>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="workflow-step">
              <div className="step-title"><span className="step-kicker">STEP 03</span><h2>Risk assessment</h2><p>Understand the factors influencing this deployment’s risk.</p></div>
              {risk ? (
                <>
                  <div className={`risk-summary ${risk.riskLevel.toLowerCase()}`}>
                    <div className="score-ring">{risk.score}</div>
                    <div><span className="form-hint">RULE-BASED ASSESSMENT</span><h3>{risk.riskLevel} risk</h3><p>{risk.deploymentReady ? "Mandatory safety checks are satisfied." : "Resolve the outstanding checks before submitting."}</p></div>
                    <span className={`badge ${risk.riskLevel.toLowerCase()}`}>{risk.riskLevel}</span>
                  </div>
                  <div className="risk-section-title"><b>Contributing factors</b><span>{risk.factors.length} factors</span></div>
                  {risk.factors.length ? risk.factors.map((factor) => <div className="risk-factor" key={factor.name}><span>{factor.label}</span><b>+{factor.points}</b></div>) : <div className="empty compact-empty">No additional risk factors detected.</div>}
                  {risk.mandatorySafetyFailures.length > 0 && <div className="readiness-alert"><AlertTriangle size={16}/><div><b>Readiness checks need attention</b>{risk.mandatorySafetyFailures.map((failure) => <p key={failure}>{failure}</p>)}</div></div>}
                  <div className="recommendations">
                    <b>Recommended actions</b>
                    {risk.recommendations.length ? risk.recommendations.map((recommendation) => <p key={recommendation}><Check size={13}/>{recommendation}</p>) : <p><Check size={13}/>No additional actions recommended.</p>}
                  </div>
                </>
              ) : <div className="empty">Select an application and enter a target version to calculate this release’s risk.</div>}
            </div>
          )}

          {step === 4 && (
            <div className="workflow-step">
              <div className="step-title"><span className="step-kicker">STEP 04</span><h2>Review request</h2><p>Confirm the details before sending this to a Reviewer.</p></div>
              <div className="review-summary">
                <div className="review-summary-top"><div><span className="form-hint">APPLICATION</span><h3>{application?.name || "Select an application"}</h3></div><span className={`environment-pill ${form.environment}`}>{form.environment}</span></div>
                <div className="review-detail-grid">
                  <div><span>Target version</span><b>{form.targetVersion || "Not set"}</b></div>
                  <div><span>Current version</span><b>{application?.currentVersions?.[form.environment] || "—"}</b></div>
                  <div><span>Release title</span><b>{form.releaseTitle || "Not set"}</b></div>
                  <div><span>Risk score</span><b><span className={`badge ${risk?.riskLevel?.toLowerCase() || ""}`}>{risk ? `${risk.riskLevel} · ${risk.score}/100` : "Not calculated"}</span></b></div>
                  <div><span>Pull request</span><b className="review-pull-request">{form.pullRequestUrl || "Not provided"}</b></div>
                </div>
                <div className="review-description"><span>Release description</span><p>{form.releaseDescription || "Add a release description in step 1."}</p></div>
              </div>
              <div className="review-notice"><ShieldCheck size={16}/><span>Every deployment request requires Reviewer approval, regardless of its risk level.</span></div>
            </div>
          )}

          {submissionErrors.length > 0 && (
            <div className="readiness-alert form-alert" role="alert">
              <AlertTriangle size={16}/><div><b>Resolve these items before submission</b>{submissionErrors.map((message, index) => <p key={`${index}-${message}`}>{message}</p>)}</div>
            </div>
          )}

          <div className="workflow-footer">
            <button className="button" disabled={step === 1} onClick={() => setStep((current) => current - 1)}><ArrowLeft size={15}/>Back</button>
            {step < 4 ? (
              <button className="button primary" onClick={() => setStep((current) => Math.min(4, current + 1))}>Continue<ArrowRight size={15}/></button>
            ) : (
              <div className="workflow-submit-actions">
                <button className="button" disabled={create.isPending} onClick={() => submit(false)}>{draftId ? "Update draft" : "Save draft"}</button>
                <button className="button primary" disabled={create.isPending} onClick={() => submit(true)}>{create.isPending ? "Submitting..." : draftId ? "Retry submission" : "Submit for approval"}<ArrowRight size={15}/></button>
              </div>
            )}
          </div>
        </section>

        <aside className="deployment-sidebar">
          <section className="card risk-preview-card">
            <div className="risk-preview-heading"><div><span className="page-eyebrow">LIVE ASSESSMENT</span><h2>Risk preview</h2></div><ShieldCheck size={18}/></div>
            {risk ? (
              <>
                <div className="risk-score-row"><b>{risk.score}</b><span>/100</span><span className={`badge ${risk.riskLevel.toLowerCase()}`}>{risk.riskLevel}</span></div>
                <div className="risk-meter"><span className={risk.riskLevel.toLowerCase()} style={{ width: `${risk.score}%` }}/></div>
                <p className="risk-preview-copy">{risk.deploymentReady ? "Ready for review checks." : `${risk.mandatorySafetyFailures.length} required check${risk.mandatorySafetyFailures.length === 1 ? "" : "s"} still need attention.`}</p>
                {risk.mandatorySafetyFailures.length > 0 && <div className="risk-preview-errors">{risk.mandatorySafetyFailures.map((failure) => <p key={failure}><AlertTriangle size={13}/>{failure}</p>)}</div>}
              </>
            ) : <div className="empty compact-empty">Risk updates as you enter release details.</div>}
          </section>
          <section className="card workflow-help-card">
            <div className="help-icon"><ShieldCheck size={17}/></div>
            <b>Designed for safe releases</b>
            <p>Risk is a helpful signal, not an approval. Reviewers assess every submitted deployment.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
