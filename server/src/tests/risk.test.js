import { calculateDeploymentRisk, parseSemver, isMajorUpgrade } from "../../../shared/risk/riskEngine.js";

describe("deployment risk engine", () => {
  test("development environment starts at low risk", () => {
    const result = calculateDeploymentRisk({ environment:"development", automatedTestsCompleted:true, rollbackPlanAvailable:true, codeReviewCompleted:true });
    expect(result.score).toBe(0);
    expect(result.riskLevel).toBe("LOW");
  });
  test("staging adds 10 points", () => {
    expect(calculateDeploymentRisk({environment:"staging",automatedTestsCompleted:true,rollbackPlanAvailable:true,codeReviewCompleted:true}).score).toBe(10);
  });
  test("production adds 25 points", () => {
    expect(calculateDeploymentRisk({environment:"production",automatedTestsCompleted:true,rollbackPlanAvailable:true,codeReviewCompleted:true,monitoringReady:true}).score).toBe(25);
  });
  test("database backup is conditional on database changes", () => {
    expect(calculateDeploymentRisk({databaseChanges:true,databaseBackupAvailable:false,automatedTestsCompleted:true,rollbackPlanAvailable:true,codeReviewCompleted:true}).score).toBe(35);
    expect(calculateDeploymentRisk({databaseChanges:false,databaseBackupAvailable:false,automatedTestsCompleted:true,rollbackPlanAvailable:true,codeReviewCompleted:true}).score).toBe(0);
  });
  test("major semantic upgrade is scored correctly", () => {
    expect(isMajorUpgrade("1.9.9","2.0.0")).toBe(true);
    expect(isMajorUpgrade("1.9.9","1.10.0")).toBe(false);
  });
  test("maximum score is 100", () => {
    expect(calculateDeploymentRisk({environment:"production",databaseChanges:true,automatedTestsCompleted:false,databaseBackupAvailable:false,rollbackPlanAvailable:false,currentVersion:"1.0.0",targetVersion:"2.0.0",codeReviewCompleted:false}).score).toBe(100);
  });
  test("classification boundaries", () => {
    expect(calculateDeploymentRisk({environment:"staging",automatedTestsCompleted:true,rollbackPlanAvailable:true,codeReviewCompleted:true}).riskLevel).toBe("LOW");
  });
  test("medium and high risk boundary classifications", () => {
    const medium = calculateDeploymentRisk({
      environment: "production",
      databaseChanges: true,
      databaseBackupAvailable: false,
      automatedTestsCompleted: true,
      rollbackPlanAvailable: true,
      codeReviewCompleted: true,
      monitoringReady: true
    });
    expect(medium.score).toBe(60);
    expect(medium.riskLevel).toBe("MEDIUM");

    const high = calculateDeploymentRisk({
      environment: "production",
      databaseChanges: true,
      databaseBackupAvailable: false,
      automatedTestsCompleted: true,
      rollbackPlanAvailable: true,
      codeReviewCompleted: true,
      monitoringReady: true,
      currentVersion: "1.0.0",
      targetVersion: "2.0.0"
    });
    expect(high.score).toBe(65);
    expect(high.riskLevel).toBe("HIGH");
  });
  test("rejects ordinary string semver", () => expect(parseSemver("v1.2.3")).toBeNull());
});
