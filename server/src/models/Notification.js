import mongoose from "mongoose";
const notificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  type: {
    type: String,
    enum: ["APPROVAL_REQUEST", "APPROVED", "REJECTED", "OUTCOME", "CANCELLED", "STATUS_UPDATE", "ROLLED_BACK"],
    required: true
  },
  deployment: { type: mongoose.Schema.Types.ObjectId, ref: "Deployment", default: null },
  read: { type: Boolean, default: false, index: true }
}, { timestamps: true });
export default mongoose.model("Notification", notificationSchema);
