import { Router } from "express";
import protect from "../middleware/authMiddleware.js";
import { list, markAllRead, markRead, remove, unread } from "../controllers/notificationController.js";

const router = Router();
router.use(protect);
router.get("/unread", unread);
router.patch("/read-all", markAllRead);
router.get("/", list);
router.patch("/:id/read", markRead);
router.delete("/:id", remove);

export default router;
