import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import bcrypt from "bcryptjs";
import { createApp } from "../app.js";
import User from "../models/User.js";

let mongo;
let app;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  process.env.JWT_SECRET = "integration-test-secret";
  process.env.CLIENT_ORIGIN = "http://localhost:5173";
  process.env.NODE_ENV = "test";
  app = createApp();
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

test("successful registration and protected route access", async () => {
  const registration = await request(app).post("/api/v1/auth/register").send({
    name:"Test Developer", email:"developer@example.com", password:"Password123!", confirmPassword:"Password123!"
  });
  expect(registration.status).toBe(201);
  const login = await request(app).post("/api/v1/auth/login").send({ email:"developer@example.com", password:"Password123!" });
  expect(login.status).toBe(200);
  const cookie = login.headers["set-cookie"][0];
  const me = await request(app).get("/api/v1/auth/me").set("Cookie", cookie);
  expect(me.status).toBe(200);
  expect(me.body.data.user.role).toBe("DEVELOPER");
});

test("duplicate email and invalid login", async () => {
  await User.create({ name:"Existing", email:"existing@example.com", passwordHash:await bcrypt.hash("Password123!",12), role:"DEVELOPER" });
  const duplicate = await request(app).post("/api/v1/auth/register").send({ name:"Other", email:"existing@example.com", password:"Password123!", confirmPassword:"Password123!" });
  expect(duplicate.status).toBe(409);
  const invalid = await request(app).post("/api/v1/auth/login").send({ email:"existing@example.com", password:"wrong" });
  expect(invalid.status).toBe(401);
});

test("protected route rejects anonymous access", async () => {
  const result = await request(app).get("/api/v1/applications");
  expect(result.status).toBe(401);
});

test("application creation validates, detects duplicate slugs, searches and persists edits", async () => {
  const agent = request.agent(app);
  const registration = await agent.post("/api/v1/auth/register").send({
    name: "Application Tester",
    email: "application-tester@example.com",
    password: "Password123!",
    confirmPassword: "Password123!"
  });
  expect(registration.status).toBe(201);

  const payload = {
    name: "Payment Gateway Service",
    slug: "payment-gateway-service-test",
    description: "Processes customer payments.",
    repositoryUrl: "https://github.com/example/payment-gateway",
    technologyStack: ["Node.js"],
    currentVersions: { development: "1.0.0", staging: "1.0.0", production: "1.0.0" }
  };
  const created = await agent.post("/api/v1/applications").send(payload);
  expect(created.status).toBe(201);

  const duplicate = await agent.post("/api/v1/applications").send(payload);
  expect(duplicate.status).toBe(409);
  expect(duplicate.body.errors[0].field).toBe("slug");
  expect(duplicate.body.message).toMatch(/slug already exists/i);

  const emptyName = await agent.post("/api/v1/applications").send({ ...payload, slug: "empty-name-test", name: "   " });
  expect(emptyName.status).toBe(422);
  expect(emptyName.body.errors.some((issue) => issue.path.includes("name"))).toBe(true);

  const invalidRepository = await agent.post("/api/v1/applications").send({ ...payload, slug: "invalid-repository-test", repositoryUrl: "not-a-url" });
  expect(invalidRepository.status).toBe(422);
  expect(invalidRepository.body.errors.some((issue) => issue.path.includes("repositoryUrl"))).toBe(true);

  const search = await agent.get("/api/v1/applications?search=payment");
  expect(search.status).toBe(200);
  expect(search.body.data.some((item) => item.name === "Payment Gateway Service")).toBe(true);

  const noResults = await agent.get("/api/v1/applications?search=not-a-real-application");
  expect(noResults.body.data).toHaveLength(0);

  const updated = await agent.patch(`/api/v1/applications/${created.body.data._id}`).send({ name: "Payment Gateway Service Updated" });
  expect(updated.status).toBe(200);
  const refreshed = await agent.get("/api/v1/applications");
  expect(refreshed.body.data.find((item) => item._id === created.body.data._id).name).toBe("Payment Gateway Service Updated");
});

test("deployment submission returns specific readiness failures", async () => {
  const agent = request.agent(app);
  await agent.post("/api/v1/auth/register").send({
    name: "Deployment Tester",
    email: "deployment-tester@example.com",
    password: "Password123!",
    confirmPassword: "Password123!"
  });
  const application = await agent.post("/api/v1/applications").send({
    name: "Release Readiness App",
    slug: "release-readiness-app",
    description: "Application for release validation.",
    currentVersions: { development: "1.0.0", staging: "1.0.0", production: "1.0.0" }
  });
  const deployment = await agent.post("/api/v1/deployments").send({
    application: application.body.data._id,
    targetVersion: "1.1.0",
    environment: "production",
    releaseTitle: "Readiness test",
    releaseDescription: "Release description is present.",
    changeSummary: "Change summary is present.",
    plannedDeploymentDate: "2099-01-02T03:04:05.000Z",
    automatedTestsCompleted: false,
    codeReviewCompleted: false,
    databaseChanges: true,
    databaseBackupAvailable: false,
    rollbackPlanAvailable: false,
    monitoringReady: false
  });
  expect(deployment.status).toBe(201);
  const submission = await agent.post(`/api/v1/deployments/${deployment.body.data._id}/submit`);
  expect(submission.status).toBe(422);
  expect(submission.body.errors).toContain("Code review must be completed.");
  expect(submission.body.errors).toContain("Production deployments require completed automated testing.");
  expect(submission.body.errors).toContain("Production database changes require an available backup.");
});

test("reviewer approval requires and stores remarks", async () => {
  const developerAgent = request.agent(app);
  await developerAgent.post("/api/v1/auth/register").send({
    name: "Approval Requester",
    email: "approval-requester@example.com",
    password: "Password123!",
    confirmPassword: "Password123!"
  });
  const application = await developerAgent.post("/api/v1/applications").send({
    name: "Approval Remarks App",
    slug: "approval-remarks-app",
    description: "Application for approval workflow validation.",
    currentVersions: { development: "1.0.0", staging: "1.0.0", production: "1.0.0" }
  });
  const deployment = await developerAgent.post("/api/v1/deployments").send({
    application: application.body.data._id,
    targetVersion: "1.1.0",
    environment: "development",
    releaseTitle: "Approval remarks test",
    releaseDescription: "A test release for reviewer approval.",
    changeSummary: "Validates reviewer approval comments.",
    codeReviewCompleted: true
  });
  expect(deployment.status).toBe(201);
  const submitted = await developerAgent.post(`/api/v1/deployments/${deployment.body.data._id}/submit`);
  expect(submitted.status).toBe(200);

  const reviewer = await User.create({
    name: "Approval Reviewer",
    email: "approval-reviewer@example.com",
    passwordHash: await bcrypt.hash("Password123!", 12),
    role: "REVIEWER"
  });
  const reviewerAgent = request.agent(app);
  await reviewerAgent.post("/api/v1/auth/login").send({ email: reviewer.email, password: "Password123!" });

  const missingRemarks = await reviewerAgent.post(`/api/v1/deployments/${deployment.body.data._id}/approve`).send({});
  expect(missingRemarks.status).toBe(422);
  expect(missingRemarks.body.errors[0].path).toContain("remarks");

  const remarks = "Reviewed the release scope and automated test evidence.";
  const approved = await reviewerAgent.post(`/api/v1/deployments/${deployment.body.data._id}/approve`).send({ remarks });
  expect(approved.status).toBe(200);
  expect(approved.body.data.status).toBe("APPROVED");
  expect(approved.body.data.reviewHistory[0].remarks).toBe(remarks);
});
