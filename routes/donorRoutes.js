import { Router } from "express";
import allowRoles from "../middleware/roleMiddleware.js";
import protect from "../middleware/authMiddleware.js";
import { validateBloodGroup } from "../middleware/validateMiddleware.js";
import {
  createProfile,
  dashboard,
  getProfile,
  history,
  incomingRequests,
  search,
  updateAvailability,
  updateProfile,
} from "../controllers/donorController.js";

const router = Router();

router.get("/search", validateBloodGroup, search);
router.post("/profile", protect, allowRoles("Donor"), createProfile);
router.get("/profile", protect, allowRoles("Donor"), getProfile);
router.put("/profile", protect, allowRoles("Donor"), updateProfile);
router.patch("/availability", protect, allowRoles("Donor"), updateAvailability);
router.get("/history", protect, allowRoles("Donor"), history);
router.get("/dashboard", protect, allowRoles("Donor"), dashboard);
router.get("/requests", protect, allowRoles("Donor"), incomingRequests);

export default router;
