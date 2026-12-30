
import express from "express";
import protect from "../middleware/authMiddleware.js";
import {
    getWorkspaceAnalytics
} from "../controllers/analyticsController.js";

const router = express.Router();

router.get(
    "/workspace/:workspaceId",
    protect,
    getWorkspaceAnalytics
);

export default router;
