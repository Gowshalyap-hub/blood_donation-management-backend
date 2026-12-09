import { Router } from "express";
import allowRoles from "../middleware/roleMiddleware.js";
import protect from "../middleware/authMiddleware.js";
import { requireVerifiedBloodBank } from "../middleware/verifiedOrganizationMiddleware.js";
import { validateBloodGroup } from "../middleware/validateMiddleware.js";
import {
  addInventory,
  getInventory,
  getProfile,
  register,
  removeInventory,
  searchInventory,
  updateInventory,
  updateProfile,
} from "../controllers/bloodBankController.js";

const router = Router();

router.get("/inventory/search", validateBloodGroup, searchInventory);
router.use(protect, allowRoles("Blood Bank"));
router.post("/register", register);
router.get("/profile", getProfile);
router.put("/profile", updateProfile);
router.post("/inventory", requireVerifiedBloodBank, validateBloodGroup, addInventory);
router.get("/inventory", requireVerifiedBloodBank, getInventory);
router.put("/inventory/:id", requireVerifiedBloodBank, updateInventory);
router.delete("/inventory/:id", requireVerifiedBloodBank, removeInventory);

export default router;
