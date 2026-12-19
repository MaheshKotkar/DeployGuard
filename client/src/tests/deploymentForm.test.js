import { buildDeploymentPayload, getDeploymentApiErrors, getDeploymentSubmissionErrors } from "../utils/deploymentForm";

const readyForm = {
  targetVersion: "1.2.0",
  releaseTitle: "Payments release",
  releaseDescription: "Adds payment reconciliation.",
  changeSummary: "Updates reconciliation behavior.",
  codeReviewCompleted: true,
  environment: "development",
  automatedTestsCompleted: true,
  databaseChanges: false,
  databaseBackupAvailable: false,
  rollbackPlanAvailable: true,
  rollbackInstructions: "Restore the previous release.",
  monitoringReady: true,
  plannedDeploymentDate: "2099-01-02T03:04"
};

test("converts a local datetime input to an ISO timestamp for the API", () => {
  const payload = buildDeploymentPayload(readyForm);
  expect(payload.plannedDeploymentDate).toMatch(/Z$/);
  expect(Number.isNaN(Date.parse(payload.plannedDeploymentDate))).toBe(false);
});

test("returns actionable production readiness failures", () => {
  const errors = getDeploymentSubmissionErrors({
    ...readyForm,
    environment: "production",
    automatedTestsCompleted: false,
    codeReviewCompleted: false,
    databaseChanges: true,
    databaseBackupAvailable: false,
    rollbackPlanAvailable: false,
    monitoringReady: false
  }, null);
  expect(errors).toContain("Select a valid application.");
  expect(errors).toContain("Code review must be completed.");
  expect(errors).toContain("Production deployments require completed automated testing.");
  expect(errors).toContain("Production deployments require a rollback plan.");
  expect(errors).toContain("Production deployments require monitoring readiness.");
  expect(errors).toContain("Production database changes require an available backup.");
});

test("extracts backend safety failures for display", () => {
  expect(getDeploymentApiErrors({
    response: { data: { message: "Mandatory safety checks failed", errors: ["Complete code review."] } }
  })).toEqual({
    message: "Mandatory safety checks failed",
    details: ["Complete code review."]
  });
});
