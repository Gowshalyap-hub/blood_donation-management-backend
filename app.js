import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import apiRoutes from "./routes/index.js";
import notFound from "./middleware/notFoundMiddleware.js";
import errorHandler from "./middleware/errorMiddleware.js";
import { getClientOrigins } from "./config/env.js";
import AppError from "./utils/AppError.js";

const app = express();
const origins = getClientOrigins();

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (
      !origin ||
      origins.includes(origin) ||
      /^https:\/\/blood-donation-management-frontend(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(origin)
    ) {
      return callback(null, true);
    }
    return callback(new AppError("This origin is not allowed by the API CORS policy.", 403));
  },
  credentials: true,
}));
app.use(express.json({ limit: "1mb" }));
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many API requests. Try again later." },
}));
app.use("/api", apiRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;
