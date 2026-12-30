import Task from "../models/Task.js";
import Notification from "../models/Notification.js";
import { notifyUser } from "./notifyUser.js";

export async function sendDeadlineReminders(io) {
    const now = new Date();
    const within24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const tasks = await Task.find({
        assignee: { $ne: null },
        dueDate: { $gte: now, $lte: within24Hours },
        status: { $ne: "completed" }
    }).populate("workspace", "name members.user");

    for (const task of tasks) {
        if (!task.workspace?.members.some(m => String(m.user) === String(task.assignee))) continue;
        const alreadySent = await Notification.exists({
            recipient: task.assignee,
            targetId: task._id,
            type: "deadline-reminder",
            createdAt: { $gte: new Date(now.getTime() - 20 * 60 * 60 * 1000) }
        });
        if (alreadySent) continue;

        await notifyUser({
            io,
            recipient: task.assignee,
            workspace: task.workspace._id,
            actor: null,
            type: "deadline-reminder",
            message: `Deadline approaching: ${task.title} is due within 24 hours.`,
            targetId: task._id
        });
    }
}
