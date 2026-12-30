import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import http from "http";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { Server } from "socket.io";
import connectDB from "./config/db.js";
import User from "./models/User.js";
import Workspace from "./models/Workspace.js";
import authRoutes from "./routes/authRoutes.js";
import workspaceRoutes from "./routes/workspaceRoutes.js";
import projectRoutes from "./routes/projectRoutes.js";
import taskRoutes from "./routes/taskRoutes.js";
import messageRoutes from "./routes/messageRoutes.js";
import activityRoutes from "./routes/activityRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import { sendDeadlineReminders } from "./utils/deadlineReminder.js";

dotenv.config();
const app = express();
const server = http.createServer(app);
app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173", credentials: true }));
app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => res.json({ success: true, message: "Welcome to SyncSpace API!" }));
app.use("/api/auth", authRoutes);
app.use("/api/workspaces", workspaceRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/activities", activityRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/notifications", notificationRoutes);

const io = new Server(server, {
    cors: { origin: process.env.CLIENT_URL || "http://localhost:5173", methods: ["GET", "POST"], credentials: true }
});
app.set("io", io);

io.use(async (socket, next) => {
    try {
        const token = socket.handshake.auth?.token;
        if (!token) return next(new Error("Authentication required"));
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id).select("_id name email");
        if (!user) return next(new Error("User not found"));
        socket.user = user;
        next();
    } catch {
        next(new Error("Invalid or expired token"));
    }
});

const workspacePresence = new Map(); // workspaceId -> Map(userId -> Set(socketId))

function getOnlineUsers(workspaceId) {
    const users = workspacePresence.get(String(workspaceId));
    return users ? [...users.entries()].filter(([, sockets]) => sockets.size > 0).map(([userId]) => userId) : [];
}

function addPresence(workspaceId, userId, socketId) {
    const key = String(workspaceId);
    if (!workspacePresence.has(key)) workspacePresence.set(key, new Map());
    const users = workspacePresence.get(key);
    if (!users.has(String(userId))) users.set(String(userId), new Set());
    users.get(String(userId)).add(socketId);
}

function removePresence(workspaceId, userId, socketId) {
    const key = String(workspaceId);
    const users = workspacePresence.get(key);
    if (!users) return;
    const sockets = users.get(String(userId));
    if (sockets) {
        sockets.delete(socketId);
        if (sockets.size === 0) users.delete(String(userId));
    }
    if (users.size === 0) workspacePresence.delete(key);
}

io.revokeWorkspaceUser = async (workspaceId, userId) => {
    const room = `workspace:${workspaceId}`;
    for (const connectedSocket of io.sockets.sockets.values()) {
        if (String(connectedSocket.user?._id) === String(userId) && connectedSocket.rooms.has(room)) {
            connectedSocket.leave(room);
            connectedSocket.data.workspaceIds?.delete(String(workspaceId));
            removePresence(workspaceId, userId, connectedSocket.id);
            connectedSocket.emit("workspace-access-revoked", { workspaceId: String(workspaceId) });
        }
    }
    io.to(room).emit("presence:changed", { workspaceId: String(workspaceId), onlineUserIds: getOnlineUsers(workspaceId) });
};

io.on("connection", socket => {
    // Personal room is used for private notifications.
    socket.join(`user:${socket.user._id}`);
    socket.data.workspaceIds = new Set();

    socket.on("join-workspace", async workspaceId => {
        try {
            if (!mongoose.Types.ObjectId.isValid(workspaceId)) return;
            const workspace = await Workspace.findById(workspaceId).select("owner members.user");
            if (!workspace) return;
            const userId = String(socket.user._id);
            const allowed = workspace.owner.equals(socket.user._id) || workspace.members.some(member => member.user.equals(socket.user._id));
            if (!allowed) return;

            const room = `workspace:${workspaceId}`;
            if (!socket.rooms.has(room)) {
                socket.join(room);
                socket.data.workspaceIds.add(String(workspaceId));
                addPresence(workspaceId, userId, socket.id);
            }
            io.to(room).emit("presence:changed", { workspaceId: String(workspaceId), onlineUserIds: getOnlineUsers(workspaceId) });
        } catch (error) {
            console.error("Socket workspace join failed:", error.message);
        }
    });

    socket.on("leave-workspace", workspaceId => {
        if (typeof workspaceId !== "string") return;
        socket.leave(`workspace:${workspaceId}`);
        socket.data.workspaceIds?.delete(workspaceId);
        removePresence(workspaceId, socket.user._id, socket.id);
        io.to(`workspace:${workspaceId}`).emit("presence:changed", { workspaceId, onlineUserIds: getOnlineUsers(workspaceId) });
    });

    socket.on("workspace:typing", ({ workspaceId, isTyping } = {}) => {
        if (typeof workspaceId !== "string" || !socket.rooms.has(`workspace:${workspaceId}`)) return;
        socket.to(`workspace:${workspaceId}`).emit("workspace:typing", {
            workspaceId,
            userId: String(socket.user._id),
            name: socket.user.name,
            isTyping: Boolean(isTyping)
        });
    });

    socket.on("disconnect", () => {
        for (const workspaceId of socket.data.workspaceIds || []) {
            removePresence(workspaceId, socket.user._id, socket.id);
            io.to(`workspace:${workspaceId}`).emit("presence:changed", {
                workspaceId,
                onlineUserIds: getOnlineUsers(workspaceId)
            });
        }
    });
});

const PORT = process.env.PORT || 5000;
await connectDB();
server.listen(PORT, () => console.log(`SyncSpace server running on port ${PORT}`));

// Check upcoming task deadlines once at startup and then hourly.
const runDeadlineReminderCheck = async () => {
    try {
        await sendDeadlineReminders(io);
    } catch (error) {
        console.error("Deadline reminder check failed:", error.message);
    }
};
runDeadlineReminderCheck();
setInterval(runDeadlineReminderCheck, 60 * 60 * 1000);
