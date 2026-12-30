
import express from "express";
import protect from "../middleware/authMiddleware.js";
import {
    getWorkspaceActivity
} from "../controllers/activityController.js";

const router = express.Router();

router.get(
    "/workspace/:workspaceId",
    protect,
    getWorkspaceActivity
);

export default router;
