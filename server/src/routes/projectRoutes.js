
import express from "express";

import {
    createProject,
    getWorkspaceProjects
} from "../controllers/projectController.js";

import protect from "../middleware/authMiddleware.js";

const router = express.Router();

// Create a project inside a workspace
router.post("/", protect, createProject);

// Get all projects inside a workspace
router.get("/workspace/:workspaceId", protect, getWorkspaceProjects);

export default router;
