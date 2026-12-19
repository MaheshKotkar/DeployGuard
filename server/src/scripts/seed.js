import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import Application from "../models/Application.js";
import Deployment from "../models/Deployment.js";
import ActivityLog from "../models/ActivityLog.js";
import Notification from "../models/Notification.js";
import Counter from "../models/Counter.js";
import { calculateDeploymentRisk } from "../../../shared/risk/riskEngine.js";

if (process.env.NODE_ENV === "production") {
  throw new Error("Demo seeding is disabled in production. Provision reviewer accounts with `npm run seed:reviewer`.");
}

await mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/deployguard");

const developerNames = ["Aarav Mehta", "Priya Sharma"];
const demoPassword = process.env.DEMO_USER_PASSWORD;
const developers = [];
for (let i = 0; i < developerNames.length; i++) {
  const email = `developer${i + 1}@deployguard.demo`;
  let user = await User.findOne({ email });
  if (!user) {
    if (!demoPassword || demoPassword.length < 12) {
      throw new Error("Set DEMO_USER_PASSWORD to at least 12 characters before creating demo users.");
    }
    user = await User.create({ name: developerNames[i], email, passwordHash: await bcrypt.hash(demoPassword, 12), role: "DEVELOPER" });
  }
  developers.push(user);
}
const reviewerEmail = process.env.REVIEWER_EMAIL?.trim().toLowerCase();
const reviewer = reviewerEmail
  ? await User.findOne({ email: reviewerEmail, role: "REVIEWER" })
  : await User.findOne({ role: "REVIEWER" });
if (!reviewer) {
  throw new Error("No provisioned Reviewer found. Set REVIEWER_EMAIL and run `npm run seed:reviewer` first.");
}

const appDefs = [
  ["Payment Gateway Service", "payment-gateway", "Processes secure customer payments.", "https://github.com/example/payment-gateway", ["Node.js","Express","MongoDB"]],
  ["Authentication Service", "authentication-service", "Issues sessions and manages identity.", "https://github.com/example/authentication", ["Node.js","JWT","Redis"]],
  ["Inventory Management API", "inventory-api", "Tracks stock across warehouses.", "https://github.com/example/inventory", ["Node.js","MongoDB"]],
  ["Notification Service", "notification-service", "Delivers transactional notifications.", "https://github.com/example/notifications", ["Node.js","RabbitMQ"]],
  ["Order Processing Service", "order-processing", "Coordinates checkout and fulfillment.", "https://github.com/example/orders", ["React","Node.js","MongoDB"]]
];
const apps = [];
for (let i = 0; i < appDefs.length; i++) {
  const [name, slug, description, repositoryUrl, technologyStack] = appDefs[i];
  let app = await Application.findOne({ slug });
  if (!app) {
    app = await Application.create({
      name, slug, description, repositoryUrl, technologyStack,
      owner: developers[i % developers.length]._id,
      currentVersions: { development: `1.${i}.0`, staging: `1.${i}.0`, production: i === 0 ? "2.4.1" : `1.${i}.0` }
    });
  } else if (slug === "payment-gateway" && app.name === "Payment Gateway") {
    app.name = name;
    await app.save();
  }
  apps.push(app);
}

const statuses = ["DRAFT","PENDING_APPROVAL","APPROVED","SUCCESSFUL","FAILED","ROLLED_BACK","REJECTED","CANCELLED"];
for (let i = 1; i <= 30; i++) {
  const app = apps[(i - 1) % apps.length];
  const environment = i % 5 === 0 ? "production" : i % 3 === 0 ? "staging" : "development";
  const status = statuses[(i - 1) % statuses.length];
  const existing = await Deployment.findOne({ identifier: `DEP-EXISTING-${String(i).padStart(2,"0")}` });
  if (existing) continue;
  const environmentVersion = app.currentVersions[environment];
  const input = {
    environment,
    currentVersion: environmentVersion,
    targetVersion: `1.${i}.0`,
    databaseChanges: i % 4 === 0,
    automatedTestsCompleted: i % 6 !== 0,
    databaseBackupAvailable: i % 5 !== 0,
    rollbackPlanAvailable: i % 7 !== 0,
    monitoringReady: environment !== "production" || i % 3 === 0,
    codeReviewCompleted: i % 8 !== 0,
    rollbackInstructions: i % 7 !== 0 ? "Restore the previous container image and database snapshot." : ""
  };
  const risk = calculateDeploymentRisk(input);
  const deployment = await Deployment.create({
    identifier: `DEP-EXISTING-${String(i).padStart(2,"0")}`,
    application: app._id,
    requestedBy: developers[(i - 1) % developers.length]._id,
    currentVersion: environmentVersion,
    targetVersion: input.targetVersion,
    environment,
    releaseTitle: `Release ${i} for ${app.name}`,
    releaseDescription: `Routine delivery update ${i} with tested application improvements.`,
    changeSummary: `Updates the ${app.name} service implementation and configuration.`,
    plannedDeploymentDate: new Date(Date.now() + i * 86400000),
    ...input,
    status,
    riskSnapshot: risk,
    revisionHistory: [{ number: 1, snapshot: input, createdBy: developers[(i - 1) % developers.length]._id }],
    reviewHistory: ["APPROVED","REJECTED"].includes(status) ? [{
      reviewer: reviewer._id,
      decision: status === "APPROVED" ? "APPROVED" : "REJECTED",
      reason: status === "REJECTED" ? "Expand rollback instructions and verify monitoring before resubmission." : undefined,
      decidedAt: new Date()
    }] : [],
    outcome: status === "FAILED" ? { failedAt: new Date(), outcomeNotes: "Health checks failed after release." } :
      status === "ROLLED_BACK" ? { failedAt: new Date(Date.now() - 86400000), rolledBackAt: new Date(), outcomeNotes: "Rollback completed to the previous stable version." } : {}
  });
  await ActivityLog.create({
    actor: developers[(i - 1) % developers.length]._id,
    actorName: developers[(i - 1) % developers.length].name,
    action: "DEPLOYMENT_DRAFT_CREATED",
    application: app._id,
    deployment: deployment._id,
    newState: "DRAFT"
  });
}

await Notification.findOneAndUpdate(
  { recipient: reviewer._id, title: "Seeded approval reminder" },
  { $set: { recipient: reviewer._id, title: "Seeded approval reminder", message: "Review the pending production deployment queue.", type: "APPROVAL_REQUEST", read: false } },
  { upsert: true }
);
await Counter.findOneAndUpdate({ key: "deployment" }, { $setOnInsert: { seq: 30 } }, { upsert: true });
console.log("DeployGuard demo data seeded successfully.");
await mongoose.disconnect();
