import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import User from "../models/User.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();
const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000
});

router.post("/register", async (req, res, next) => {
  try {
    const body = z.object({
      name: z.string().min(2).max(100),
      email: z.string().email().transform((value) => value.toLowerCase()),
      password: z.string().min(8).max(72),
      confirmPassword: z.string()
    }).refine((value) => value.password === value.confirmPassword, { message: "Passwords do not match", path: ["confirmPassword"] }).parse(req.body);
    const exists = await User.findOne({ email: body.email });
    if (exists) return res.status(409).json({ success: false, message: "An account with this email already exists", errors: [] });
    const user = await User.create({ name: body.name, email: body.email, passwordHash: await bcrypt.hash(body.password, 12), role: "DEVELOPER" });
    const token = jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || "7d" });
    res.cookie("token", token, cookieOptions());
    res.status(201).json({ success: true, message: "Registration successful", data: { user: { id: user._id, name: user.name, email: user.email, role: user.role } } });
  } catch (error) { next(error); }
});

router.post("/login", async (req, res, next) => {
  try {
    const body = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(req.body);
    const user = await User.findOne({ email: body.email.toLowerCase() }).select("+passwordHash");
    if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) return res.status(401).json({ success: false, message: "Invalid email or password", errors: [] });
    const token = jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || "7d" });
    res.cookie("token", token, cookieOptions());
    res.json({ success: true, message: "Login successful", data: { user: { id: user._id, name: user.name, email: user.email, role: user.role } } });
  } catch (error) { next(error); }
});

router.post("/logout", (req, res) => {
  res.clearCookie("token", cookieOptions());
  res.json({ success: true, message: "Logged out successfully", data: {} });
});

router.get("/me", authenticate, (req, res) => {
  res.json({ success: true, message: "Authenticated user", data: { user: { id: req.user._id, name: req.user.name, email: req.user.email, role: req.user.role } } });
});

export default router;
