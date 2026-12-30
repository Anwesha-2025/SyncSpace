import Activity from "../models/Activity.js";
import Project from "../models/Project.js";
import Workspace from "../models/Workspace.js";
import { notifyUser } from "../utils/notifyUser.js";

// Create a new project inside a workspace
export const createProject = async (req, res) => {
    try {
        const { name, description, workspaceId } = req.body;

        if (!name || !name.trim() || !workspaceId) {
            return res.status(400).json({
                success: false,
                message: "Project name and workspace ID are required"
            });
        }

        if (name.trim().length < 2) {
            return res.status(400).json({
                success: false,
                message: "Project name must contain at least 2 characters"
            });
        }

        if (!Workspace.db.base.Types.ObjectId.isValid(workspaceId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid workspace ID"
            });
        }

        // Find workspace and verify membership
        const workspace = await Workspace.findOne({
            _id: workspaceId,
            "members.user": req.user._id
        });

        if (!workspace) {
            return res.status(403).json({
                success: false,
                message: "Workspace not found or you are not a member"
            });
        }

        const project = await Project.create({
            name: name.trim(),
            description: description?.trim() || "",
            workspace: workspace._id,
            createdBy: req.user._id
        });

        await Activity.create({ workspace: workspace._id, user: req.user._id, action: "project-created", description: `Created project: ${project.name}`, targetId: project._id });
        req.app.get("io")?.to(`workspace:${workspace._id}`).emit("project-created", project);
        const io = req.app.get("io");
        io?.to(`workspace:${workspace._id}`).emit("activity-updated");
        for (const member of workspace.members) {
            const memberId = member.user?._id || member.user;
            if (String(memberId) !== String(req.user._id)) {
                await notifyUser({ io, recipient: memberId, workspace: workspace._id, actor: req.user._id, type: "project-created", message: `New project created: ${project.name}`, targetId: project._id });
            }
        }

        return res.status(201).json({
            success: true,
            message: "Project created successfully!",
            project
        });

    } catch (error) {
        console.error("Project creation error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to create project"
        });
    }
};


// Get all projects inside a workspace
export const getWorkspaceProjects = async (req, res) => {
    try {
        const { workspaceId } = req.params;

        if (!Workspace.db.base.Types.ObjectId.isValid(workspaceId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid workspace ID"
            });
        }

        // Verify that the logged-in user belongs to this workspace
        const workspace = await Workspace.findOne({
            _id: workspaceId,
            "members.user": req.user._id
        });

        if (!workspace) {
            return res.status(403).json({
                success: false,
                message: "Workspace not found or you are not a member"
            });
        }

        const projects = await Project.find({
            workspace: workspaceId
        })
            .populate("createdBy", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: projects.length,
            projects
        });

    } catch (error) {
        console.error("Fetch projects error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch projects"
        });
    }
};
