import { Router } from "express";
import protect from "../middleware/authMiddleware.js";
import { uploadProfileImage, validateImageSignature } from "../middleware/uploadMiddleware.js";
import { getProfile, updateProfile, uploadProfileImage as uploadImage } from "../controllers/userController.js";

const router = Router();

router.use(protect);
router.get("/profile", getProfile);
router.put("/profile", updateProfile);
router.post("/profile-image", uploadProfileImage, validateImageSignature, uploadImage);

export default router;
