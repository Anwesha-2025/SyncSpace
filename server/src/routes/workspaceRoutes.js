import express from "express";

import {
    createWorkspace,
    getMyWorkspaces,
    addWorkspaceMember,
    updateMemberRole,
    removeWorkspaceMember,
    getWorkspaceMembers
} from "../controllers/workspaceController.js";

import protect from "../middleware/authMiddleware.js";

const router = express.Router();
router.get("/:workspaceId/members", protect, getWorkspaceMembers);
router.post("/", protect, createWorkspace);
router.get("/", protect, getMyWorkspaces);

router.post("/:workspaceId/members", protect, addWorkspaceMember);

router.put(
    "/:workspaceId/members/:userId",
    protect,
    updateMemberRole
);

router.delete(
    "/:workspaceId/members/:userId",
    protect,
    removeWorkspaceMember
);

export default router;