import { useEffect, useState } from "react";
import axios from "axios";
import { ArrowLeft, Plus, FolderKanban, Users, LogOut, LoaderCircle, X, CalendarDays } from "lucide-react";
import ProjectBoard from "./ProjectBoard";
import WorkspaceInsights from "./WorkspaceInsights";
import WorkspaceChat from "./WorkspaceChat";
import WorkspaceTeam from "./WorkspaceTeam";
import WorkspaceNotifications from "./WorkspaceNotifications";
import socket from "./socket";

import { API } from "./config";

function WorkspaceDashboard({ user, onLogout }) {
    const [workspaces, setWorkspaces] = useState([]);
    const [selectedWorkspace, setSelectedWorkspace] = useState(null);
    const [selectedProject, setSelectedProject] = useState(null);
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [projectsLoading, setProjectsLoading] = useState(false);
    const [showWorkspaceModal, setShowWorkspaceModal] = useState(false);
    const [showProjectModal, setShowProjectModal] = useState(false);
    const [workspaceName, setWorkspaceName] = useState("");
    const [workspaceDescription, setWorkspaceDescription] = useState("");
    const [projectName, setProjectName] = useState("");
    const [projectDescription, setProjectDescription] = useState("");
    const [error, setError] = useState("");

    const token = localStorage.getItem("syncspaceToken");
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const fetchWorkspaces = async () => {
        try {
            setLoading(true);
            const response = await axios.get(`${API}/workspaces`, config);
            setWorkspaces(response.data.workspaces || []);
        } catch (err) {
            setError(err.response?.data?.message || "Unable to load workspaces.");
        } finally { setLoading(false); }
    };

    useEffect(() => { fetchWorkspaces(); }, []);

    // Keep one authenticated socket connection for live notifications and workspace events.
    useEffect(() => {
        socket.auth = { token };
        if (!socket.connected) socket.connect();
        return () => { socket.disconnect(); };
    }, [token]);

    useEffect(() => {
        if (!selectedWorkspace?._id) return undefined;
        const join = () => socket.emit("join-workspace", selectedWorkspace._id);
        socket.on("connect", join);
        if (socket.connected) join();
        const refreshProjects = async () => {
            try {
                const response = await axios.get(`${API}/projects/workspace/${selectedWorkspace._id}`, config);
                setProjects(response.data.projects || []);
            } catch { /* existing page error state is used for direct actions */ }
        };
        const refreshWorkspace = async () => {
            try {
                const response = await axios.get(`${API}/workspaces`, config);
                const latest = (response.data.workspaces || []).find(item => String(item._id) === String(selectedWorkspace._id));
                if (latest) setSelectedWorkspace(latest);
            } catch { /* member panel reports its own errors */ }
        };
        const handleAccessRevoked = ({ workspaceId } = {}) => {
            if (String(workspaceId) === String(selectedWorkspace._id)) {
                setSelectedWorkspace(null);
                setSelectedProject(null);
                setProjects([]);
                setError("Your access to this workspace was removed.");
            }
        };
        socket.on("project-created", refreshProjects);
        socket.on("workspace-members-updated", refreshWorkspace);
        socket.on("workspace-access-revoked", handleAccessRevoked);
        return () => {
            socket.emit("leave-workspace", selectedWorkspace._id);
            socket.off("connect", join);
            socket.off("project-created", refreshProjects);
            socket.off("workspace-members-updated", refreshWorkspace);
            socket.off("workspace-access-revoked", handleAccessRevoked);
        };
    }, [selectedWorkspace?._id]);

    const createWorkspace = async e => {
        e.preventDefault(); setError("");
        try {
            await axios.post(`${API}/workspaces`, { name: workspaceName, description: workspaceDescription }, config);
            setWorkspaceName(""); setWorkspaceDescription(""); setShowWorkspaceModal(false);
            await fetchWorkspaces();
        } catch (err) { setError(err.response?.data?.message || "Unable to create workspace."); }
    };

    const openWorkspace = async workspace => {
        setSelectedWorkspace(workspace); setSelectedProject(null); setProjects([]); setProjectsLoading(true); setError("");
        try {
            const response = await axios.get(`${API}/projects/workspace/${workspace._id}`, config);
            setProjects(response.data.projects || []);
        } catch (err) { setError(err.response?.data?.message || "Unable to load projects."); }
        finally { setProjectsLoading(false); }
    };

    const createProject = async e => {
        e.preventDefault(); if (!selectedWorkspace) return;
        try {
            const response = await axios.post(`${API}/projects`, { name: projectName, description: projectDescription, workspaceId: selectedWorkspace._id }, config);
            setProjects(previous => [response.data.project, ...previous.filter(p => p._id !== response.data.project._id)]);
            setProjectName(""); setProjectDescription(""); setShowProjectModal(false);
        } catch (err) { setError(err.response?.data?.message || "Unable to create project."); }
    };

    const backToDashboard = () => { setSelectedProject(null); setSelectedWorkspace(null); setProjects([]); setError(""); };

    if (selectedProject) return <ProjectBoard project={selectedProject} onBack={() => setSelectedProject(null)} />;

    if (selectedWorkspace) return (
        <div className="min-h-screen bg-slate-50 text-slate-800">
            <header className="bg-white border-b px-6 py-4 flex justify-between items-center">
                <div className="flex items-center gap-3"><button onClick={backToDashboard} className="p-2 rounded-lg hover:bg-slate-100"><ArrowLeft /></button><div><h1 className="text-xl font-bold">{selectedWorkspace.name}</h1><p className="text-xs text-slate-500">Workspace</p></div></div>
                <div className="flex items-center gap-3"><WorkspaceNotifications/><button onClick={onLogout} className="flex gap-2 items-center text-sm hover:text-red-600"><LogOut size={17}/> Logout</button></div>
            </header>
            <main className="max-w-6xl mx-auto px-6 py-10">
                <h2 className="text-3xl font-bold">{selectedWorkspace.name}</h2>
                <p className="text-slate-500 mt-2">{selectedWorkspace.description || "Manage your team's projects and collaborate."}</p>
                {error && <p className="mt-5 p-3 bg-red-50 text-red-600 rounded-lg">{error}</p>}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 my-8">
                    <Stat label="Projects" value={projects.length}/><Stat label="Team members" value={selectedWorkspace.members?.length || 0}/><Stat label="Owner" value={selectedWorkspace.owner?.name || "Owner"}/>
                </div>
                <div className="flex justify-between items-center mb-5"><div><h3 className="text-2xl font-bold">Projects</h3><p className="text-sm text-slate-500">Projects in this workspace</p></div><button onClick={() => setShowProjectModal(true)} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-3 rounded-xl"><Plus size={18}/> New Project</button></div>
                {projectsLoading ? <div className="py-12 flex justify-center"><LoaderCircle className="animate-spin text-blue-600"/></div> : projects.length === 0 ? <div className="bg-white border border-dashed rounded-2xl p-12 text-center text-slate-500">No projects yet. Create your first project.</div> : <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">{projects.map(project => <button key={project._id} onClick={() => setSelectedProject(project)} className="text-left bg-white border rounded-2xl p-5 hover:shadow-md"><FolderKanban className="text-blue-600 mb-4"/><h4 className="font-bold text-lg">{project.name}</h4><p className="text-sm text-slate-500 mt-2">{project.description || "No description provided."}</p><p className="text-xs text-slate-400 mt-5"><CalendarDays size={13} className="inline mr-1"/> Open project board</p></button>)}</div>}
                <WorkspaceTeam workspace={selectedWorkspace} currentUser={user}/>
                <WorkspaceInsights workspaceId={selectedWorkspace._id}/>
                <WorkspaceChat workspaceId={selectedWorkspace._id} user={user}/>
            </main>
            {showProjectModal && <Modal title="Create Project" onClose={() => setShowProjectModal(false)} onSubmit={createProject}><label className="text-sm font-semibold">Project name</label><input required minLength={2} value={projectName} onChange={e => setProjectName(e.target.value)} className="w-full border rounded-xl p-3 mt-2 mb-4" placeholder="Project name"/><label className="text-sm font-semibold">Description</label><textarea value={projectDescription} onChange={e => setProjectDescription(e.target.value)} className="w-full border rounded-xl p-3 mt-2 mb-5" rows="3"/><button className="w-full bg-blue-600 text-white rounded-xl py-3">Create Project</button></Modal>}
        </div>
    );

    return (
        <div className="min-h-screen bg-slate-50 text-slate-800">
            <header className="bg-white border-b px-6 py-4 flex justify-between items-center"><div><h1 className="text-2xl font-extrabold text-blue-700">SyncSpace</h1><p className="text-xs text-slate-500">Your collaborative workspace</p></div><div className="flex items-center gap-4"><div className="hidden sm:block text-right"><p className="font-semibold text-sm">{user.name}</p><p className="text-xs text-slate-500">{user.email}</p></div><WorkspaceNotifications/><button onClick={onLogout} className="flex items-center gap-2 text-sm hover:text-red-600"><LogOut size={17}/> Logout</button></div></header>
            <main className="max-w-6xl mx-auto px-6 py-10"><div className="flex flex-col sm:flex-row justify-between gap-4 mb-10"><div><p className="text-sm text-blue-600 font-semibold mb-2">YOUR TEAM SPACE</p><h2 className="text-3xl font-bold">Welcome back, {user.name}!</h2><p className="text-slate-500 mt-2">Organize your work. Bring your team together.</p></div><button onClick={() => setShowWorkspaceModal(true)} className="h-fit flex items-center gap-2 bg-blue-600 text-white px-5 py-3 rounded-xl"><Plus size={18}/> Create Workspace</button></div>
                {error && <p className="mb-5 p-3 bg-red-50 text-red-600 rounded-lg">{error}</p>}
                <h3 className="text-xl font-bold mb-5">Your Workspaces</h3>
                {loading ? <div className="flex justify-center py-16"><LoaderCircle className="animate-spin text-blue-600"/></div> : workspaces.length === 0 ? <div className="bg-white border border-dashed rounded-2xl py-16 text-center"><Users size={40} className="mx-auto text-slate-300 mb-4"/><h4 className="font-semibold text-lg">No workspaces yet</h4><p className="text-slate-500 text-sm mt-2">Create a workspace to start collaborating.</p></div> : <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">{workspaces.map(workspace => <div key={workspace._id} className="bg-white border rounded-2xl p-6 hover:shadow-lg"><div className="w-12 h-12 rounded-xl bg-yellow-100 flex items-center justify-center mb-5"><FolderKanban className="text-yellow-700"/></div><h4 className="text-lg font-bold">{workspace.name}</h4><p className="text-sm text-slate-500 my-3">{workspace.description || "Your team's collaborative workspace."}</p><p className="text-sm text-slate-500 mb-5"><Users size={15} className="inline mr-1"/>{workspace.members?.length || 0} members</p><button onClick={() => openWorkspace(workspace)} className="w-full bg-slate-900 text-white py-3 rounded-xl hover:bg-blue-700">Open Workspace →</button></div>)}</div>}
            </main>
            {showWorkspaceModal && <Modal title="Create Workspace" onClose={() => setShowWorkspaceModal(false)} onSubmit={createWorkspace}><label className="text-sm font-semibold">Workspace name</label><input required minLength={2} value={workspaceName} onChange={e => setWorkspaceName(e.target.value)} className="w-full border rounded-xl p-3 mt-2 mb-4" placeholder="Workspace name"/><label className="text-sm font-semibold">Description</label><textarea value={workspaceDescription} onChange={e => setWorkspaceDescription(e.target.value)} rows="3" className="w-full border rounded-xl p-3 mt-2 mb-5" placeholder="Describe your workspace"/><button className="w-full bg-blue-600 text-white rounded-xl py-3">Create Workspace</button></Modal>}
        </div>
    );
}

function Stat({ label, value }) { return <div className="bg-white rounded-2xl p-5 border"><p className="text-sm text-slate-500">{label}</p><p className="text-2xl font-bold mt-2">{value}</p></div>; }
function Modal({ title, onClose, onSubmit, children }) { return <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50"><form onSubmit={onSubmit} className="bg-white w-full max-w-md rounded-2xl p-6"><div className="flex justify-between items-center mb-6"><h3 className="text-xl font-bold">{title}</h3><button type="button" onClick={onClose}><X/></button></div>{children}</form></div>; }
export default WorkspaceDashboard;
