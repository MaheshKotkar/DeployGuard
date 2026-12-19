import "dotenv/config";
import mongoose from "mongoose";
import { createApp } from "./app.js";

async function start() {
  await mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/deployguard");
  const app = createApp();
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`DeployGuard API running on port ${port}`));
}

start().catch((error) => {
  console.error("Failed to start DeployGuard:", error.message);
  process.exit(1);
});
