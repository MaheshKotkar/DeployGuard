import mongoose from "mongoose";

const envVersionSchema = new mongoose.Schema({
  development: { type: String, default: "0.1.0" },
  staging: { type: String, default: "0.1.0" },
  production: { type: String, default: "0.1.0" }
}, { _id: false });

const applicationSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  slug: { type: String, required: true, lowercase: true, trim: true, unique: true, index: true },
  description: { type: String, required: true, maxlength: 1000 },
  repositoryUrl: { type: String, trim: true, default: "" },
  technologyStack: [{ type: String, trim: true }],
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  currentVersions: { type: envVersionSchema, default: () => ({}) },
  status: { type: String, enum: ["ACTIVE", "ARCHIVED"], default: "ACTIVE", index: true }
}, { timestamps: true });

export default mongoose.model("Application", applicationSchema);
