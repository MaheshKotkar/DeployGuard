import "dotenv/config";
import mongoose from "mongoose";

async function checkDatabase() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is not configured in server/.env");
  }

  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  await mongoose.connection.db.admin().command({ ping: 1 });
  console.log("MongoDB connection and ping succeeded.");
}

checkDatabase()
  .catch((error) => {
    console.error("MongoDB connection check failed. Verify the URI, rotated credentials, password encoding, Atlas IP access list and outbound network.");
    console.error(`Failure type: ${error.name || "ConnectionError"}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
