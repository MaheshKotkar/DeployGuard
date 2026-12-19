import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../models/User.js";

const name = process.env.REVIEWER_NAME?.trim();
const email = process.env.REVIEWER_EMAIL?.trim().toLowerCase();
const password = process.env.REVIEWER_PASSWORD;

if (!name || name.length < 2 || name.length > 100) {
  throw new Error("Set REVIEWER_NAME to a name between 2 and 100 characters.");
}
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error("Set REVIEWER_EMAIL to a valid email address.");
}
if (!password || password.length < 12 || password.length > 72) {
  throw new Error("Set REVIEWER_PASSWORD to a unique password between 12 and 72 characters.");
}
if (!process.env.MONGODB_URI) {
  throw new Error("MONGODB_URI is not configured in server/.env.");
}

await mongoose.connect(process.env.MONGODB_URI);
try {
  const existing = await User.findOne({ email }).select("+passwordHash");
  if (existing && existing.role !== "REVIEWER") {
    throw new Error("The configured reviewer email belongs to a non-reviewer account; refusing to change its role.");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  if (existing) {
    existing.name = name;
    existing.passwordHash = passwordHash;
    await existing.save();
    console.log("Reviewer account credentials updated.");
  } else {
    await User.create({ name, email, passwordHash, role: "REVIEWER" });
    console.log("Reviewer account created.");
  }
} finally {
  await mongoose.disconnect();
}
