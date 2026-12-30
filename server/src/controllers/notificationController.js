import mongoose from "mongoose";
import Notification from "../models/Notification.js";

export const getMyNotifications = async (req, res) => {
    try {
        const notifications = await Notification.find({ recipient: req.user._id })
            .populate("actor", "name email")
            .populate("workspace", "name")
            .sort({ createdAt: -1 })
            .limit(40);
        const unreadCount = await Notification.countDocuments({ recipient: req.user._id, readAt: null });
        return res.json({ notifications, unreadCount });
    } catch (error) {
        console.error("Notification fetch error:", error.message);
        return res.status(500).json({ message: "Unable to load notifications" });
    }
};

export const markNotificationRead = async (req, res) => {
    try {
        const { notificationId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(notificationId)) return res.status(400).json({ message: "Invalid notification ID" });
        const notification = await Notification.findOneAndUpdate(
            { _id: notificationId, recipient: req.user._id },
            { $set: { readAt: new Date() } },
            { new: true }
        );
        if (!notification) return res.status(404).json({ message: "Notification not found" });
        return res.json({ notification });
    } catch (error) {
        console.error("Mark notification read error:", error.message);
        return res.status(500).json({ message: "Unable to update notification" });
    }
};

export const markAllNotificationsRead = async (req, res) => {
    try {
        await Notification.updateMany({ recipient: req.user._id, readAt: null }, { $set: { readAt: new Date() } });
        return res.json({ message: "All notifications marked as read" });
    } catch (error) {
        console.error("Mark all notifications read error:", error.message);
        return res.status(500).json({ message: "Unable to update notifications" });
    }
};
