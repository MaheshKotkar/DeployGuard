export const RISK_RULE_VERSION = "deployguard-risk-v1";

export function parseSemver(version) {
  const match = String(version || "").trim().match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!match) return null;
  return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) };
}

export function isMajorUpgrade(currentVersion, targetVersion) {
  const current = parseSemver(currentVersion);
  const target = parseSemver(targetVersion);
  return Boolean(current && target && target.major > current.major);
}

export function calculateDeploymentRisk(input = {}) {
  const factors = [];
  let score = 0;
  const add = (name, points, label) => {
    if (points > 0) {
      score += points;
      factors.push({ name, points, label });
    }
  };
  add("environment", input.environment === "production" ? 25 : input.environment === "staging" ? 10 : 0,
    input.environment === "production" ? "Production environment" : input.environment === "staging" ? "Staging environment" : "Development environment");
  add("databaseChanges", input.databaseChanges ? 20 : 0, "Database schema changes");
  add("testingIncomplete", input.automatedTestsCompleted === false ? 20 : 0, "Automated testing incomplete");
  add("backupMissing", input.databaseChanges && !input.databaseBackupAvailable ? 15 : 0, "Database changes without an available backup");
  add("rollbackMissing", !input.rollbackPlanAvailable ? 15 : 0, "Rollback plan unavailable");
  add("majorUpgrade", isMajorUpgrade(input.currentVersion, input.targetVersion) ? 5 : 0, "Major semantic version upgrade");
  score = Math.min(100, score);
  const riskLevel = score <= 30 ? "LOW" : score <= 60 ? "MEDIUM" : "HIGH";
  const failures = [];
  if (input.environment === "production" && input.automatedTestsCompleted !== true) failures.push("Production deployments require completed automated testing.");
  if (input.environment === "production" && input.rollbackPlanAvailable !== true) failures.push("Production deployments require a rollback plan.");
  if (input.environment === "production" && input.databaseChanges && input.databaseBackupAvailable !== true) failures.push("Production database changes require an available backup.");
  if (input.environment === "production" && input.monitoringReady !== true) failures.push("Production deployments require monitoring readiness.");
  if (input.codeReviewCompleted !== true) failures.push("Code review must be completed.");
  if (input.rollbackPlanAvailable && !String(input.rollbackInstructions || "").trim()) failures.push("Rollback instructions are required when a rollback plan is available.");
  const recommendations = [];
  if (input.automatedTestsCompleted === false) recommendations.push("Complete automated testing before submission.");
  if (input.databaseChanges && !input.databaseBackupAvailable) recommendations.push("Create and verify a database backup.");
  if (!input.rollbackPlanAvailable) recommendations.push("Prepare rollback procedures and instructions.");
  if (input.environment === "production") recommendations.push("Verify monitoring, on-call coverage and recovery procedures.");
  if (isMajorUpgrade(input.currentVersion, input.targetVersion)) recommendations.push("Review compatibility and migration steps for the major upgrade.");
  return {
    score, riskLevel, factors, recommendations,
    mandatorySafetyFailures: failures,
    deploymentReady: failures.length === 0,
    riskRuleVersion: RISK_RULE_VERSION
  };
}
