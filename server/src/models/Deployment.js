import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema({
  reviewer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  decision: { type: String, enum: ["APPROVED", "REJECTED"], required: true },
  remarks: { type: String, trim: true, maxlength: 1000, default: "" },
  reason: { type: String, maxlength: 1000 },
  decidedAt: { type: Date, default: Date.now }
}, { _id: false });

const revisionSchema = new mongoose.Schema({
  number: { type: Number, required: true },
  snapshot: { type: mongoose.Schema.Types.Mixed, required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  createdAt: { type: Date, default: Date.now }
}, { _id: false });

const deploymentSchema = new mongoose.Schema({
  identifier: { type: String, required: true, unique: true, index: true },
  application: { type: mongoose.Schema.Types.ObjectId, ref: "Application", required: true, index: true },
  requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  currentVersion: { type: String, required: true },
  targetVersion: { type: String, required: true },
  environment: { type: String, enum: ["development", "staging", "production"], required: true, index: true },
  releaseTitle: { type: String, required: true, maxlength: 200 },
  releaseDescription: { type: String, maxlength: 2000, default: "" },
  changeSummary: { type: String, maxlength: 3000, default: "" },
  plannedDeploymentDate: { type: Date, default: null },
  pullRequestUrl: { type: String, default: "" },
  automatedTestsCompleted: { type: Boolean, default: false },
  codeReviewCompleted: { type: Boolean, default: false },
  databaseChanges: { type: Boolean, default: false },
  databaseBackupAvailable: { type: Boolean, default: false },
  rollbackPlanAvailable: { type: Boolean, default: false },
  monitoringReady: { type: Boolean, default: false },
  rollbackInstructions: { type: String, maxlength: 3000, default: "" },
  status: { type: String, enum: ["DRAFT","PENDING_APPROVAL","APPROVED","REJECTED","IN_PROGRESS","SUCCESSFUL","FAILED","ROLLED_BACK","CANCELLED"], default: "DRAFT", index: true },
  riskSnapshot: { type: mongoose.Schema.Types.Mixed, default: null },
  readinessSnapshot: { type: mongoose.Schema.Types.Mixed, default: null },
  reviewHistory: [reviewSchema],
  revisionHistory: [revisionSchema],
  outcome: {
    completedAt: Date,
    failedAt: Date,
    rolledBackAt: Date,
    outcomeNotes: { type: String, maxlength: 3000, default: "" }
  },
  statusHistory: [{
    status: String,
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    actorName: String,
    changedAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

deploymentSchema.index({ application: 1, environment: 1, targetVersion: 1, status: 1 });
deploymentSchema.index({ status: 1, createdAt: -1 });
deploymentSchema.index({ requestedBy: 1, createdAt: -1 });
deploymentSchema.index({ "riskSnapshot.riskLevel": 1 });

export default mongoose.model("Deployment", deploymentSchema);
