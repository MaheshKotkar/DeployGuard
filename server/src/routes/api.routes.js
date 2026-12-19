import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { authenticate, authorize } from "../middleware/auth.js";
import User from "../models/User.js";
import Application from "../models/Application.js";
import Deployment from "../models/Deployment.js";
import Counter from "../models/Counter.js";
import ActivityLog from "../models/ActivityLog.js";
import Notification from "../models/Notification.js";
import { calculateDeploymentRisk, parseSemver } from "../../../shared/risk/riskEngine.js";
import { assertTransition } from "../services/stateService.js";
import { logActivity } from "../utils/activity.js";

const router = Router();
router.use(authenticate);

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, "Invalid MongoDB ObjectId");
const semver = z.string().refine((value) => parseSemver(value), "Invalid semantic version");
const repositoryUrl = z.string().trim().refine((value) => {
  if (!value) return true;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && Boolean(url.hostname);
  } catch {
    return false;
  }
}, "Enter a valid HTTP or HTTPS repository URL.");

router.post("/applications", async (req, res, next) => {
  try {
    const body = z.object({
      name: z.string().trim().min(2).max(100),
      slug: z.string().trim().toLowerCase().min(2).max(100).regex(/^[a-z0-9-]+$/),
      description: z.string().trim().min(3).max(1000),
      repositoryUrl: repositoryUrl.default(""),
      technologyStack: z.array(z.string()).default([]),
      currentVersions: z.object({ development: semver, staging: semver, production: semver }).default({ development: "0.1.0", staging: "0.1.0", production: "0.1.0" })
    }).parse(req.body);
    const app = await Application.create({ ...body, owner: req.user._id });
    await logActivity({ actor: req.user, action: "APPLICATION_CREATED", application: app._id, newState: "ACTIVE" });
    res.status(201).json({ success: true, message: "Application created successfully", data: app });
  } catch (error) { next(error); }
});

router.get("/applications", async (req, res) => {
  const filter = { status: "ACTIVE" };
  if (req.user.role === "DEVELOPER") filter.owner = req.user._id;
  if (req.query.search) filter.$or = [
    { name: { $regex: req.query.search, $options: "i" } },
    { slug: { $regex: req.query.search, $options: "i" } }
  ];
  const apps = await Application.find(filter).populate("owner", "name email").sort({ updatedAt: -1 });
  res.json({ success: true, message: "Applications retrieved", data: apps });
});

router.get("/applications/:id", async (req, res, next) => {
  try {
    const id = objectId.parse(req.params.id);
    const app = await Application.findById(id).populate("owner", "name email");
    if (!app) return res.status(404).json({ success: false, message: "Application not found", errors: [] });
    if (req.user.role === "DEVELOPER" && app.owner._id.toString() !== req.user._id.toString()) return res.status(403).json({ success: false, message: "You do not own this application", errors: [] });
    const deployments = await Deployment.find({ application: app._id }).sort({ createdAt: -1 }).populate("requestedBy", "name").limit(20);
    res.json({ success: true, message: "Application retrieved", data: { application: app, deployments } });
  } catch (error) { next(error); }
});

router.patch("/applications/:id", async (req, res, next) => {
  try {
    const id = objectId.parse(req.params.id);
    const app = await Application.findById(id);
    if (!app) return res.status(404).json({ success: false, message: "Application not found", errors: [] });
    if (req.user.role === "DEVELOPER" && app.owner.toString() !== req.user._id.toString()) return res.status(403).json({ success: false, message: "You do not own this application", errors: [] });
    const body = z.object({
      name: z.string().trim().min(2).max(100).optional(),
      description: z.string().trim().min(3).max(1000).optional(),
      repositoryUrl: repositoryUrl.optional(),
      technologyStack: z.array(z.string()).optional(),
      currentVersions: z.object({ development: semver, staging: semver, production: semver }).optional()
    }).parse(req.body);
    Object.assign(app, body);
    await app.save();
    await logActivity({ actor: req.user, action: "APPLICATION_UPDATED", application: app._id, newState: app.status });
    res.json({ success: true, message: "Application updated successfully", data: app });
  } catch (error) { next(error); }
});

router.patch("/applications/:id/archive", async (req, res, next) => {
  try {
    const id = objectId.parse(req.params.id);
    const app = await Application.findById(id);
    if (!app) return res.status(404).json({ success: false, message: "Application not found", errors: [] });
    if (app.owner.toString() !== req.user._id.toString() && req.user.role !== "REVIEWER") return res.status(403).json({ success: false, message: "You do not own this application", errors: [] });
    const active = await Deployment.exists({ application: app._id, status: { $in: ["DRAFT","PENDING_APPROVAL","APPROVED","IN_PROGRESS"] } });
    if (active) return res.status(409).json({ success: false, message: "Resolve active deployments before archiving", errors: [] });
    app.status = "ARCHIVED";
    await app.save();
    await logActivity({ actor: req.user, action: "APPLICATION_ARCHIVED", application: app._id, previousState: "ACTIVE", newState: "ARCHIVED" });
    res.json({ success: true, message: "Application archived", data: app });
  } catch (error) { next(error); }
});

const deploymentFields = z.object({
  application: objectId,
  targetVersion: semver,
  environment: z.enum(["development", "staging", "production"]),
  releaseTitle: z.string().min(3).max(200),
  releaseDescription: z.string().max(2000).default(""),
  changeSummary: z.string().max(3000).default(""),
  plannedDeploymentDate: z.union([z.string().datetime(), z.literal("")]).optional(),
  pullRequestUrl: z.string().url().or(z.literal("")).default(""),
  automatedTestsCompleted: z.boolean().default(false),
  codeReviewCompleted: z.boolean().default(false),
  databaseChanges: z.boolean().default(false),
  databaseBackupAvailable: z.boolean().default(false),
  rollbackPlanAvailable: z.boolean().default(false),
  monitoringReady: z.boolean().default(false),
  rollbackInstructions: z.string().max(3000).default("")
});

async function nextIdentifier() {
  const counter = await Counter.findOneAndUpdate({ key: "deployment" }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after", setDefaultsOnInsert: true });
  return `DEP-${String(counter.seq).padStart(4, "0")}`;
}

router.post("/risk/preview", async (req, res, next) => {
  try {
    const body = z.object({
      environment: z.enum(["development", "staging", "production"]).optional(),
      currentVersion: z.string().optional(),
      targetVersion: z.string().optional(),
      databaseChanges: z.boolean().optional(),
      automatedTestsCompleted: z.boolean().optional(),
      databaseBackupAvailable: z.boolean().optional(),
      rollbackPlanAvailable: z.boolean().optional(),
      monitoringReady: z.boolean().optional(),
      codeReviewCompleted: z.boolean().optional(),
      rollbackInstructions: z.string().optional()
    }).parse(req.body);
    res.json({ success: true, message: "Risk preview calculated", data: calculateDeploymentRisk(body) });
  } catch (error) { next(error); }
});

router.post("/deployments", async (req, res, next) => {
  try {
    const body = deploymentFields.parse(req.body);
    const app = await Application.findById(body.application);
    if (!app) return res.status(404).json({ success: false, message: "Application not found", errors: [] });
    if (req.user.role === "DEVELOPER" && app.owner.toString() !== req.user._id.toString()) return res.status(403).json({ success: false, message: "You do not own this application", errors: [] });
    const currentVersion = app.currentVersions[body.environment];
    const duplicate = await Deployment.exists({ application: app._id, environment: body.environment, targetVersion: body.targetVersion, status: { $in: ["DRAFT","PENDING_APPROVAL","APPROVED","IN_PROGRESS"] } });
    if (duplicate) return res.status(409).json({ success: false, message: "An active deployment request already exists for this application, environment and version", errors: [] });
    const planned = body.plannedDeploymentDate ? new Date(body.plannedDeploymentDate) : null;
    if (planned && planned.getTime() < Date.now()) return res.status(422).json({ success: false, message: "Planned deployment date cannot be in the past", errors: [] });
    const input = { ...body, currentVersion };
    const risk = calculateDeploymentRisk(input);
    const deployment = await Deployment.create({
      ...body, identifier: await nextIdentifier(), requestedBy: req.user._id, currentVersion,
      plannedDeploymentDate: planned, riskSnapshot: risk,
      releaseDescription: body.releaseDescription || "", changeSummary: body.changeSummary || "",
      revisionHistory: [{ number: 1, snapshot: body, createdBy: req.user._id }]
    });
    await logActivity({ actor: req.user, action: "DEPLOYMENT_DRAFT_CREATED", application: app._id, deployment: deployment._id, newState: "DRAFT" });
    res.status(201).json({ success: true, message: "Deployment draft created", data: deployment });
  } catch (error) { next(error); }
});

router.get("/deployments", async (req, res) => {
  const filter = {};
  if (req.user.role === "DEVELOPER") filter.requestedBy = req.user._id;
  if (req.query.application) filter.application = req.query.application;
  if (req.query.environment) filter.environment = req.query.environment;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.riskLevel) filter["riskSnapshot.riskLevel"] = req.query.riskLevel;
  if (req.query.search) {
    const matchingApps = await Application.find({ name: { $regex: req.query.search, $options: "i" } }).select("_id");
    filter.$or = [{ identifier: { $regex: req.query.search, $options: "i" } }, { releaseTitle: { $regex: req.query.search, $options: "i" } }, { application: { $in: matchingApps.map((item) => item._id) } }];
  }
  if (req.query.from || req.query.to) {
    filter.createdAt = {};
    if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
    if (req.query.to) filter.createdAt.$lte = new Date(req.query.to);
  }
  const page = Math.min(100, Math.max(1, Number(req.query.page) || 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const allowedSort = new Set(["createdAt","identifier","targetVersion","status","environment"]);
  const sortField = allowedSort.has(req.query.sort) ? req.query.sort : "createdAt";
  const sortOrder = req.query.order === "asc" ? 1 : -1;
  const [items, total] = await Promise.all([
    Deployment.find(filter).populate("application", "name slug").populate("requestedBy", "name").sort({ [sortField]: sortOrder }).skip((page - 1) * limit).limit(limit),
    Deployment.countDocuments(filter)
  ]);
  res.json({ success: true, message: "Deployments retrieved", data: { items, total, page, limit, pages: Math.ceil(total / limit) } });
});

router.get("/deployments/:id", async (req, res, next) => {
  try {
    const id = objectId.parse(req.params.id);
    const deployment = await Deployment.findById(id).populate("application", "name slug owner").populate("requestedBy", "name email").populate("reviewHistory.reviewer", "name");
    if (!deployment) return res.status(404).json({ success: false, message: "Deployment not found", errors: [] });
    if (req.user.role === "DEVELOPER" && deployment.requestedBy._id.toString() !== req.user._id.toString()) return res.status(403).json({ success: false, message: "You cannot view this deployment", errors: [] });
    const activity = await ActivityLog.find({ deployment: deployment._id }).populate("actor", "name").sort({ createdAt: -1 });
    res.json({ success: true, message: "Deployment retrieved", data: { deployment, activity } });
  } catch (error) { next(error); }
});

router.patch("/deployments/:id", async (req, res, next) => {
  try {
    const id = objectId.parse(req.params.id);
    const deployment = await Deployment.findById(id);
    if (!deployment) return res.status(404).json({ success: false, message: "Deployment not found", errors: [] });
    if (!["DRAFT","REJECTED"].includes(deployment.status)) return res.status(409).json({ success: false, message: "Approved or submitted deployments cannot be edited directly", errors: [] });
    if (deployment.requestedBy.toString() !== req.user._id.toString()) return res.status(403).json({ success: false, message: "You cannot edit this deployment", errors: [] });
    const body = deploymentFields.partial().parse(req.body);
    Object.assign(deployment, body);
    const app = await Application.findById(deployment.application);
    if (!app) return res.status(404).json({ success: false, message: "Application not found", errors: [] });
    const risk = calculateDeploymentRisk({ ...deployment.toObject(), currentVersion: app.currentVersions[deployment.environment] });
    deployment.riskSnapshot = risk;
    deployment.revisionHistory.push({ number: deployment.revisionHistory.length + 1, snapshot: body, createdBy: req.user._id });
    await deployment.save();
    res.json({ success: true, message: "Deployment updated", data: deployment });
  } catch (error) { next(error); }
});

function validateSubmission(deployment, app) {
  if (!app) {
    return {
      risk: calculateDeploymentRisk({ ...deployment.toObject(), currentVersion: deployment.currentVersion }),
      failures: ["A valid application is required."]
    };
  }
  const input = {
    ...deployment.toObject(),
    currentVersion: app.currentVersions[deployment.environment]
  };
  const risk = calculateDeploymentRisk(input);
  const failures = [...risk.mandatorySafetyFailures];
  if (!parseSemver(deployment.targetVersion)) failures.push("A valid target version is required.");
  if (!deployment.releaseDescription?.trim()) failures.push("A release description is required.");
  if (!deployment.changeSummary?.trim()) failures.push("A change summary is required.");
  return { risk, failures };
}

async function notifyRecipients({ recipients, title, message, type, deployment }) {
  const uniqueIds = [...new Set(recipients.filter(Boolean).map((id) => id.toString()))];
  if (!uniqueIds.length) return;
  await Notification.insertMany(
    uniqueIds.map((recipient) => ({
      recipient,
      title,
      message,
      type,
      deployment: deployment || null
    }))
  );
}

async function getReviewerIds(excludeId = null) {
  const reviewers = await User.find({ role: "REVIEWER" }).select("_id");
  const exclude = excludeId ? excludeId.toString() : null;
  return reviewers.map((r) => r._id).filter((id) => id.toString() !== exclude);
}

router.post("/deployments/:id/submit", async (req, res, next) => {
  try {
    const id = objectId.parse(req.params.id);
    const deployment = await Deployment.findById(id);
    if (!deployment) return res.status(404).json({ success: false, message: "Deployment not found", errors: [] });
    if (deployment.requestedBy.toString() !== req.user._id.toString()) return res.status(403).json({ success: false, message: "You cannot submit this deployment", errors: [] });
    assertTransition(deployment.status, "PENDING_APPROVAL");
    const app = await Application.findById(deployment.application);
    const validation = validateSubmission(deployment, app);
    deployment.riskSnapshot = validation.risk;
    if (validation.failures.length) return res.status(422).json({ success: false, message: "Mandatory safety checks failed", errors: validation.failures });
    deployment.status = "PENDING_APPROVAL";
    await deployment.save();
    await logActivity({ actor: req.user, action: deployment.status === "PENDING_APPROVAL" ? "DEPLOYMENT_SUBMITTED" : "DEPLOYMENT_RESUBMITTED", application: app._id, deployment: deployment._id, previousState: "DRAFT", newState: "PENDING_APPROVAL" });
    const reviewerIds = await getReviewerIds(req.user._id);
    const riskLevel = deployment.riskSnapshot?.riskLevel || "UNKNOWN";
    const riskScore = deployment.riskSnapshot?.score ?? "?";
    await notifyRecipients({
      recipients: reviewerIds,
      title: "New approval request",
      message: `${deployment.identifier} (${app?.name || "Application"} · ${deployment.environment}) is awaiting review — Risk: ${riskLevel} (${riskScore}/100)`,
      type: "APPROVAL_REQUEST",
      deployment: deployment._id
    });
    res.json({ success: true, message: "Deployment submitted successfully", data: deployment });
  } catch (error) { next(error); }
});

router.post("/deployments/:id/approve", authorize("REVIEWER"), async (req, res, next) => {
  try {
    const id = objectId.parse(req.params.id);
    const body = z.object({ remarks: z.string().trim().min(3).max(1000) }).parse(req.body);
    const updated = await Deployment.findOneAndUpdate(
      { _id: id, status: "PENDING_APPROVAL" },
      { $set: { status: "APPROVED" }, $push: { reviewHistory: { reviewer: req.user._id, decision: "APPROVED", remarks: body.remarks, decidedAt: new Date() }, statusHistory: { status: "APPROVED", actor: req.user._id, actorName: req.user.name } } },
      { returnDocument: "after" }
    );
    if (!updated) return res.status(409).json({ success: false, message: "This deployment is no longer pending approval", errors: [] });
    await logActivity({ actor: req.user, action: "DEPLOYMENT_APPROVED", application: updated.application, deployment: updated._id, previousState: "PENDING_APPROVAL", newState: "APPROVED", metadata: { remarks: body.remarks } });
    await notifyRecipients({
      recipients: [updated.requestedBy],
      title: "Deployment approved",
      message: `${updated.identifier} was approved by ${req.user.name}: "${body.remarks}"`,
      type: "APPROVED",
      deployment: updated._id
    });
    res.json({ success: true, message: "Deployment approved", data: updated });
  } catch (error) { next(error); }
});

router.post("/deployments/:id/reject", authorize("REVIEWER"), async (req, res, next) => {
  try {
    const id = objectId.parse(req.params.id);
    const body = z.object({ reason: z.string().trim().min(10).max(1000) }).parse(req.body);
    const updated = await Deployment.findOneAndUpdate(
      { _id: id, status: "PENDING_APPROVAL" },
      { $set: { status: "REJECTED" }, $push: { reviewHistory: { reviewer: req.user._id, decision: "REJECTED", reason: body.reason, decidedAt: new Date() }, statusHistory: { status: "REJECTED", actor: req.user._id, actorName: req.user.name } } },
      { returnDocument: "after" }
    );
    if (!updated) return res.status(409).json({ success: false, message: "This deployment is no longer pending approval", errors: [] });
    await logActivity({ actor: req.user, action: "DEPLOYMENT_REJECTED", application: updated.application, deployment: updated._id, previousState: "PENDING_APPROVAL", newState: "REJECTED", metadata: { reason: body.reason } });
    await notifyRecipients({
      recipients: [updated.requestedBy],
      title: "Deployment rejected",
      message: `${updated.identifier} was rejected by ${req.user.name}: "${body.reason}"`,
      type: "REJECTED",
      deployment: updated._id
    });
    res.json({ success: true, message: "Deployment rejected", data: updated });
  } catch (error) { next(error); }
});

router.post("/deployments/:id/reopen", async (req, res, next) => {
  try {
    const id = objectId.parse(req.params.id);
    const deployment = await Deployment.findById(id);
    if (!deployment) return res.status(404).json({ success: false, message: "Deployment not found", errors: [] });
    if (deployment.requestedBy.toString() !== req.user._id.toString()) return res.status(403).json({ success: false, message: "Insufficient permissions", errors: [] });
    assertTransition(deployment.status, "DRAFT");
    deployment.status = "DRAFT";
    await deployment.save();
    await logActivity({ actor: req.user, action: "DEPLOYMENT_RESUBMISSION_STARTED", application: deployment.application, deployment: deployment._id, previousState: "REJECTED", newState: "DRAFT" });
    res.json({ success: true, message: "Deployment reopened", data: deployment });
  } catch (error) { next(error); }
});

async function changeDeploymentStatus(req, res, next, to, action) {
  try {
    const id = objectId.parse(req.params.id);
    const deployment = await Deployment.findById(id);
    if (!deployment) return res.status(404).json({ success: false, message: "Deployment not found", errors: [] });
    if (deployment.requestedBy.toString() !== req.user._id.toString()) return res.status(403).json({ success: false, message: "Insufficient permissions", errors: [] });
    assertTransition(deployment.status, to);
    const previous = deployment.status;
    deployment.status = to;
    deployment.statusHistory.push({ status: to, actor: req.user._id, actorName: req.user.name });
    await deployment.save();
    await logActivity({ actor: req.user, action, application: deployment.application, deployment: deployment._id, previousState: previous, newState: to });
    if (to === "CANCELLED" && (previous === "PENDING_APPROVAL" || previous === "APPROVED")) {
      const reviewerIds = await getReviewerIds(req.user._id);
      await notifyRecipients({
        recipients: reviewerIds,
        title: "Deployment cancelled",
        message: `${deployment.identifier} (${deployment.environment}) was cancelled by ${req.user.name} (was ${previous.replace("_", " ")})`,
        type: "CANCELLED",
        deployment: deployment._id
      });
    }
    res.json({ success: true, message: `Deployment state changed to ${to}`, data: deployment });
  } catch (error) { next(error); }
}

router.post("/deployments/:id/cancel", (req, res, next) => changeDeploymentStatus(req, res, next, "CANCELLED", "DEPLOYMENT_CANCELLED"));
router.post("/deployments/:id/start", async (req, res, next) => {
  try {
    const id = objectId.parse(req.params.id);
    const deployment = await Deployment.findById(id);
    if (!deployment) return res.status(404).json({ success: false, message: "Deployment not found", errors: [] });
    if (deployment.requestedBy.toString() !== req.user._id.toString()) return res.status(403).json({ success: false, message: "Insufficient permissions", errors: [] });
    assertTransition(deployment.status, "IN_PROGRESS");
    const conflict = await Deployment.exists({ application: deployment.application, environment: deployment.environment, status: "IN_PROGRESS", _id: { $ne: deployment._id } });
    if (conflict) return res.status(409).json({ success: false, message: "Another deployment is already in progress for this application and environment", errors: [] });
    const previous = deployment.status;
    deployment.status = "IN_PROGRESS";
    deployment.statusHistory.push({ status: "IN_PROGRESS", actor: req.user._id, actorName: req.user.name });
    await deployment.save();
    await logActivity({ actor: req.user, action: "DEPLOYMENT_STARTED", application: deployment.application, deployment: deployment._id, previousState: previous, newState: "IN_PROGRESS" });
    const reviewerIds = await getReviewerIds(req.user._id);
    await notifyRecipients({
      recipients: reviewerIds,
      title: "Deployment started",
      message: `${deployment.identifier} is now in progress in ${deployment.environment} (started by ${req.user.name})`,
      type: "STATUS_UPDATE",
      deployment: deployment._id
    });
    res.json({ success: true, message: "Deployment started", data: deployment });
  } catch (error) { next(error); }
});

router.post("/deployments/:id/complete", async (req, res, next) => {
  try {
    const id = objectId.parse(req.params.id);
    const body = z.object({ success: z.boolean(), notes: z.string().max(3000).optional() }).parse(req.body);
    const deployment = await Deployment.findById(id);
    if (!deployment) return res.status(404).json({ success: false, message: "Deployment not found", errors: [] });
    if (deployment.requestedBy.toString() !== req.user._id.toString()) return res.status(403).json({ success: false, message: "Insufficient permissions", errors: [] });
    const to = body.success ? "SUCCESSFUL" : "FAILED";
    assertTransition(deployment.status, to);
    const previous = deployment.status;
    const conflicting = await Deployment.exists({ application: deployment.application, environment: deployment.environment, status: "IN_PROGRESS", _id: { $ne: deployment._id } });
    if (conflicting) return res.status(409).json({ success: false, message: "Another deployment is already in progress", errors: [] });
    deployment.status = to;
    deployment.outcome.outcomeNotes = body.notes || "";
    if (body.success) {
      deployment.outcome.completedAt = new Date();
      await Application.updateOne({ _id: deployment.application }, { $set: { [`currentVersions.${deployment.environment}`]: deployment.targetVersion } });
    } else deployment.outcome.failedAt = new Date();
    deployment.statusHistory.push({ status: to, actor: req.user._id, actorName: req.user.name });
    await deployment.save();
    await logActivity({ actor: req.user, action: body.success ? "DEPLOYMENT_SUCCEEDED" : "DEPLOYMENT_FAILED", application: deployment.application, deployment: deployment._id, previousState: previous, newState: to });
    const reviewerIds = await getReviewerIds(req.user._id);
    await notifyRecipients({
      recipients: [deployment.requestedBy, ...reviewerIds],
      title: body.success ? "Deployment successful" : "Deployment failed",
      message: `${deployment.identifier} (${deployment.environment}) was ${body.success ? "completed successfully" : "marked failed"}${body.notes ? ` — ${body.notes.slice(0, 120)}` : ""}`,
      type: "OUTCOME",
      deployment: deployment._id
    });
    res.json({ success: true, message: `Deployment marked ${to.toLowerCase()}`, data: deployment });
  } catch (error) { next(error); }
});

router.post("/deployments/:id/rollback", async (req, res, next) => {
  try {
    const id = objectId.parse(req.params.id);
    const body = z.object({ notes: z.string().min(3).max(3000) }).parse(req.body);
    const deployment = await Deployment.findById(id);
    if (!deployment) return res.status(404).json({ success: false, message: "Deployment not found", errors: [] });
    if (deployment.requestedBy.toString() !== req.user._id.toString()) return res.status(403).json({ success: false, message: "Insufficient permissions", errors: [] });
    assertTransition(deployment.status, "ROLLED_BACK");
    deployment.status = "ROLLED_BACK";
    deployment.outcome.rolledBackAt = new Date();
    deployment.outcome.outcomeNotes = body.notes;
    deployment.statusHistory.push({ status: "ROLLED_BACK", actor: req.user._id, actorName: req.user.name });
    await deployment.save();
    await logActivity({ actor: req.user, action: "DEPLOYMENT_ROLLBACK_RECORDED", application: deployment.application, deployment: deployment._id, previousState: "FAILED", newState: "ROLLED_BACK", metadata: { notes: body.notes } });
    const reviewerIds = await getReviewerIds(req.user._id);
    await notifyRecipients({
      recipients: [deployment.requestedBy, ...reviewerIds],
      title: "Rollback recorded",
      message: `${deployment.identifier} (${deployment.environment}) was rolled back by ${req.user.name}: "${body.notes}"`,
      type: "ROLLED_BACK",
      deployment: deployment._id
    });
    res.json({ success: true, message: "Rollback recorded", data: deployment });
  } catch (error) { next(error); }
});

router.get("/dashboard/summary", async (req, res) => {
  const filter = req.user.role === "DEVELOPER" ? { requestedBy: req.user._id } : {};
  const [total, pending, approved, successful, failed, highRisk, deployments] = await Promise.all([
    Deployment.countDocuments(filter),
    Deployment.countDocuments({ ...filter, status: "PENDING_APPROVAL" }),
    Deployment.countDocuments({ ...filter, status: "APPROVED" }),
    Deployment.countDocuments({ ...filter, status: "SUCCESSFUL" }),
    Deployment.countDocuments({ ...filter, status: "FAILED" }),
    Deployment.countDocuments({ ...filter, "riskSnapshot.riskLevel": "HIGH" }),
    Deployment.find(filter).select("riskSnapshot status createdAt environment")
  ]);
  const completed = successful + failed;
  const avg = deployments.length ? Math.round(deployments.reduce((sum, item) => sum + (item.riskSnapshot?.score || 0), 0) / deployments.length) : 0;
  const recent = await Deployment.find(filter).populate("application", "name").populate("requestedBy", "name").sort({ createdAt: -1 }).limit(8);
  res.json({ success: true, message: "Dashboard summary", data: { total, pending, approved, successful, failed, highRisk, successRate: completed ? Math.round(successful / completed * 100) : 0, averageRisk: avg, recent } });
});

router.get("/dashboard/trends", async (req, res) => {
  const filter = req.user.role === "DEVELOPER" ? { requestedBy: req.user._id } : {};
  const start = new Date(); start.setDate(start.getDate() - 30);
  const data = await Deployment.aggregate([{ $match: { ...filter, createdAt: { $gte: start } } }, { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }]);
  res.json({ success: true, message: "Deployment trends", data });
});

router.get("/dashboard/risk-distribution", async (req, res) => {
  const filter = req.user.role === "DEVELOPER" ? { requestedBy: req.user._id } : {};
  const data = await Deployment.aggregate([{ $match: filter }, { $group: { _id: "$riskSnapshot.riskLevel", count: { $sum: 1 } } }]);
  res.json({ success: true, message: "Risk distribution", data });
});

router.get("/activity-logs", async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const [items, total] = await Promise.all([ActivityLog.find().populate("actor", "name role").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit), ActivityLog.countDocuments()]);
  res.json({ success: true, message: "Activity logs retrieved", data: { items, total, page, limit, pages: Math.ceil(total / limit) } });
});

router.get("/notifications", async (req, res, next) => {
  try {
    const items = await Notification.find({ recipient: req.user._id }).sort({ createdAt: -1 }).limit(50);
    res.json({ success: true, message: "Notifications retrieved", data: items });
  } catch (error) { next(error); }
});
router.patch("/notifications/read-all", async (req, res, next) => {
  try {
    await Notification.updateMany({ recipient: req.user._id, read: false }, { $set: { read: true } });
    res.json({ success: true, message: "All notifications marked read", data: {} });
  } catch (error) { next(error); }
});
router.patch("/notifications/:id/read", async (req, res, next) => {
  try {
    const id = objectId.parse(req.params.id);
    await Notification.updateOne({ _id: id, recipient: req.user._id }, { $set: { read: true } });
    res.json({ success: true, message: "Notification marked read", data: {} });
  } catch (error) { next(error); }
});

router.get("/reports/deployments/csv", async (req, res) => {
  const filter = req.user.role === "DEVELOPER" ? { requestedBy: req.user._id } : {};
  const deployments = await Deployment.find(filter).populate("application", "name").populate("requestedBy", "name").populate("reviewHistory.reviewer", "name").sort({ createdAt: -1 });
  const escape = (value) => {
    let text = String(value ?? "");
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  const rows = [["Deployment ID","Application","Current Version","Target Version","Environment","Risk Score","Risk Level","Status","Requested By","Reviewed By","Created Date","Completed Date"]];
  for (const item of deployments) {
    const approved = item.reviewHistory.find((review) => review.decision === "APPROVED");
    rows.push([item.identifier, item.application?.name, item.currentVersion, item.targetVersion, item.environment, item.riskSnapshot?.score, item.riskSnapshot?.riskLevel, item.status, item.requestedBy?.name, approved?.reviewer?.name || "", item.createdAt.toISOString(), item.outcome?.completedAt?.toISOString() || ""]);
  }
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", 'attachment; filename="deployguard-deployments.csv"');
  res.send(rows.map((row) => row.map(escape).join(",")).join("\n"));
});

export default router;
