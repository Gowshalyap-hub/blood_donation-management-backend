import { Router } from "express";
import protect from "../middleware/authMiddleware.js";
import { validateLogin, validateRegistration } from "../middleware/validateMiddleware.js";
import { changePassword, getCurrentUser, login, logout, register } from "../controllers/authController.js";

const router = Router();

router.post("/register", validateRegistration, register);
router.post("/login", validateLogin, login);
router.get("/me", protect, getCurrentUser);
router.put("/change-password", protect, changePassword);
router.post("/logout", protect, logout);

export default router;
