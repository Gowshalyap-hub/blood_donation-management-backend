import { Router } from "express";
import allowRoles from "../middleware/roleMiddleware.js";
import protect from "../middleware/authMiddleware.js";
import {
  analytics,
  dashboard,
  getUser,
  listBloodBanks,
  listDonations,
  listDonors,
  listHospitals,
  listRequests,
  listUsers,
  setUserStatus,
  verifyBloodBank,
  verifyHospital,
} from "../controllers/adminController.js";

const router = Router();
router.use(protect, allowRoles("Admin"));
router.get("/dashboard", dashboard);
router.get("/analytics", analytics);
router.get("/users", listUsers);
router.get("/users/:id", getUser);
router.patch("/users/:id/status", setUserStatus);
router.get("/donors", listDonors);
router.get("/hospitals", listHospitals);
router.patch("/hospitals/:id/verify", verifyHospital);
router.get("/bloodbanks", listBloodBanks);
router.patch("/bloodbanks/:id/verify", verifyBloodBank);
router.get("/requests", listRequests);
router.get("/donations", listDonations);

export default router;
