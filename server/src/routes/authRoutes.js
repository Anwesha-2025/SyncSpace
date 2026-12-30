import loginLimiter from "../middleware/loginLimiter.js";

import express from "express";

import {
    registerUser,
    loginUser,
    getMyProfile
} from "../controllers/authController.js";

import protect from "../middleware/authMiddleware.js";

const router = express.Router();

// Public routes
router.post("/register", registerUser);
router.post("/login", loginLimiter, loginUser);

// Protected route
router.get("/me", protect, getMyProfile);

export default router;
