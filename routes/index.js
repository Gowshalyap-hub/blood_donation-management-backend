import { Router } from "express";
import authRoutes from "./authRoutes.js";
import userRoutes from "./userRoutes.js";
import donorRoutes from "./donorRoutes.js";
import bloodRequestRoutes from "./bloodRequestRoutes.js";
import hospitalRoutes from "./hospitalRoutes.js";
import bloodBankRoutes from "./bloodBankRoutes.js";
import notificationRoutes from "./notificationRoutes.js";
import adminRoutes from "./adminRoutes.js";
import mongoose from "mongoose";

const router = Router();

router.get("/health", (_request, response) => {
  const states = ["disconnected", "connected", "connecting", "disconnecting"];
  const database = states[mongoose.connection.readyState] || "unknown";
  const statusCode = database === "connected" ? 200 : 503;
  return response.status(statusCode).json({
    success: statusCode === 200,
    message: statusCode === 200 ? "LifeLink API is healthy." : "LifeLink API is running but the database is unavailable.",
    data: { server: "running", database },
  });
});
router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/donors", donorRoutes);
router.use("/requests", bloodRequestRoutes);
router.use("/hospitals", hospitalRoutes);
router.use("/bloodbanks", bloodBankRoutes);
router.use("/notifications", notificationRoutes);
router.use("/admin", adminRoutes);

export default router;
