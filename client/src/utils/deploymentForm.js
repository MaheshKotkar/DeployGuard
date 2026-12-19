export function getDeploymentSubmissionErrors(form, application) {
  const errors = [];
  if (!application) errors.push("Select a valid application.");
  if (!/^\d+\.\d+\.\d+$/.test(form.targetVersion.trim())) errors.push("Enter a valid target version in major.minor.patch format.");
  if (form.releaseTitle.trim().length < 3) errors.push("Enter a release title of at least 3 characters.");
  if (!form.releaseDescription.trim()) errors.push("A release description is required.");
  if (!form.changeSummary.trim()) errors.push("A change summary is required.");
  if (!form.codeReviewCompleted) errors.push("Code review must be completed.");

  if (form.environment === "production") {
    if (!form.automatedTestsCompleted) errors.push("Production deployments require completed automated testing.");
    if (!form.rollbackPlanAvailable) errors.push("Production deployments require a rollback plan.");
    if (!form.monitoringReady) errors.push("Production deployments require monitoring readiness.");
    if (form.databaseChanges && !form.databaseBackupAvailable) {
      errors.push("Production database changes require an available backup.");
    }
  }
  if (form.rollbackPlanAvailable && !form.rollbackInstructions.trim()) {
    errors.push("Rollback instructions are required when a rollback plan is available.");
  }

  if (form.plannedDeploymentDate) {
    const plannedDate = new Date(form.plannedDeploymentDate);
    if (Number.isNaN(plannedDate.getTime())) errors.push("Enter a valid planned deployment date.");
    else if (plannedDate.getTime() < Date.now()) errors.push("Planned deployment date cannot be in the past.");
  }
  return errors;
}

export function buildDeploymentPayload(form) {
  return {
    ...form,
    plannedDeploymentDate: form.plannedDeploymentDate
      ? new Date(form.plannedDeploymentDate).toISOString()
      : ""
  };
}

export function getDeploymentApiErrors(error) {
  const body = error.response?.data;
  const details = (Array.isArray(body?.errors) ? body.errors : [])
    .map((item) => typeof item === "string" ? item : item.message)
    .filter(Boolean);
  return {
    message: body?.message || "Unable to save deployment.",
    details
  };
}
