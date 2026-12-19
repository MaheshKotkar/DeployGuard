import mongoose from "mongoose";
const activitySchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  actorName: { type: String, required: true },
  action: { type: String, required: true, index: true },
  application: { type: mongoose.Schema.Types.ObjectId, ref: "Application", default: null },
  deployment: { type: mongoose.Schema.Types.ObjectId, ref: "Deployment", default: null },
  previousState: { type: String, default: null },
  newState: { type: String, default: null },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });
activitySchema.index({ createdAt: -1 });
export default mongoose.model("ActivityLog", activitySchema);
