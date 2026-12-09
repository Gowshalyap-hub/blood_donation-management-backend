import { Router } from "express";
import allowRoles from "../middleware/roleMiddleware.js";
import protect from "../middleware/authMiddleware.js";
import { requireVerifiedHospital } from "../middleware/verifiedOrganizationMiddleware.js";
import { dashboard, getProfile, register, requests, updateProfile } from "../controllers/hospitalController.js";

const router = Router();

router.use(protect, allowRoles("Hospital"));
router.post("/register", register);
router.get("/profile", getProfile);
router.put("/profile", updateProfile);
router.get("/dashboard", requireVerifiedHospital, dashboard);
router.get("/requests", requireVerifiedHospital, requests);

export default router;
