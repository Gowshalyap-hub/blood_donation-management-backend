import { Router } from "express";
import allowRoles from "../middleware/roleMiddleware.js";
import protect from "../middleware/authMiddleware.js";
import { requireVerifiedHospital } from "../middleware/verifiedOrganizationMiddleware.js";
import { validateBloodRequest } from "../middleware/validateMiddleware.js";
import {
  accept,
  cancel,
  create,
  decline,
  getById,
  list,
  myRequests,
  track,
  update,
  updateStatus,
  urgent,
} from "../controllers/bloodRequestController.js";
import { validateBloodRequestUpdate } from "../middleware/validateMiddleware.js";

const router = Router();
const verifiedHospitalIfRequired = (request, response, next) => request.user.role === "Hospital"
  ? requireVerifiedHospital(request, response, next)
  : next();
const hospitalOrAdminGuard = (request, response, next) => request.user.role === "Hospital"
  ? requireVerifiedHospital(request, response, next)
  : next();

router.use(protect);
router.get("/my-requests", verifiedHospitalIfRequired, myRequests);
router.get("/urgent", verifiedHospitalIfRequired, urgent);
router.post("/", allowRoles("Patient / Requester", "Hospital"), verifiedHospitalIfRequired, validateBloodRequest, create);
router.get("/", verifiedHospitalIfRequired, list);
router.post("/:id/accept", allowRoles("Donor"), accept);
router.post("/:id/decline", allowRoles("Donor"), decline);
router.get("/:id/track", verifiedHospitalIfRequired, track);
router.patch("/:id/cancel", allowRoles("Patient / Requester", "Hospital", "Admin"), verifiedHospitalIfRequired, cancel);
router.patch("/:id/status", allowRoles("Hospital", "Admin"), hospitalOrAdminGuard, updateStatus);
router.get("/:id", verifiedHospitalIfRequired, getById);
router.put("/:id", allowRoles("Patient / Requester", "Hospital", "Admin"), verifiedHospitalIfRequired, validateBloodRequestUpdate, update);

export default router;
