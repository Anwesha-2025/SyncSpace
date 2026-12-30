import { useEffect, useState } from "react";
import axios from "axios";
import socket from "./socket";
import {
    BarChart3,
    Activity,
    CheckCircle2,
    Clock,
    AlertTriangle,
    LoaderCircle
} from "lucide-react";

import { API } from "./config";

function WorkspaceInsights({ workspaceId }) {
    const [analytics, setAnalytics] = useState(null);
    const [activities, setActivities] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchInsights = async () => {
            try {
                const token = localStorage.getItem("syncspaceToken");

                const config = {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                };

                const [analyticsResponse, activityResponse] =
                    await Promise.all([
                        axios.get(
                            `${API}/analytics/workspace/${workspaceId}`,
                            config
                        ),
                        axios.get(
                            `${API}/activities/workspace/${workspaceId}`,
                            config
                        )
                    ]);

                setAnalytics(analyticsResponse.data.analytics);
                setActivities(activityResponse.data.activities || []);
            } catch (err) {
                setError(
                    err.response?.data?.message ||
                    "Unable to load workspace insights."
                );
            } finally {
                setLoading(false);
            }
        };

        fetchInsights();
        const refresh = () => fetchInsights();
        socket.on("activity-updated", refresh);
        socket.on("task-created", refresh);
        socket.on("task-updated", refresh);
        socket.on("task-deleted", refresh);
        return () => {
            socket.off("activity-updated", refresh);
            socket.off("task-created", refresh);
            socket.off("task-updated", refresh);
            socket.off("task-deleted", refresh);
        };
    }, [workspaceId]);

    if (loading) {
        return (
            <div className="flex justify-center py-10">
                <LoaderCircle className="animate-spin text-blue-600" />
            </div>
        );
    }

    if (error) {
        return (
            <p className="p-4 bg-red-50 text-red-600 rounded-xl">
                {error}
            </p>
        );
    }

    if (!analytics) return null;

    const stats = [
        {
            label: "Total Tasks",
            value: analytics.totalTasks,
            icon: BarChart3,
            color: "text-blue-600",
            bg: "bg-blue-50"
        },
        {
            label: "Completed",
            value: analytics.completedTasks,
            icon: CheckCircle2,
            color: "text-green-600",
            bg: "bg-green-50"
        },
        {
            label: "Pending",
            value: analytics.pendingTasks,
            icon: Clock,
            color: "text-yellow-600",
            bg: "bg-yellow-50"
        },
        {
            label: "Overdue",
            value: analytics.overdueTasks,
            icon: AlertTriangle,
            color: "text-red-600",
            bg: "bg-red-50"
        }
    ];

    return (
        <div className="mt-12 space-y-8">

            <div>
                <h3 className="text-2xl font-bold">
                    Workspace Insights
                </h3>
                <p className="text-sm text-slate-500 mt-1">
                    Real statistics calculated from your workspace data.
                </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {stats.map((stat) => {
                    const Icon = stat.icon;

                    return (
                        <div
                            key={stat.label}
                            className="bg-white border border-slate-200 rounded-2xl p-5"
                        >
                            <div className="flex justify-between items-center">
                                <p className="text-sm text-slate-500">
                                    {stat.label}
                                </p>

                                <div className={`${stat.bg} ${stat.color} p-2 rounded-lg`}>
                                    <Icon size={19} />
                                </div>
                            </div>

                            <p className="text-3xl font-bold mt-4">
                                {stat.value}
                            </p>
                        </div>
                    );
                })}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6">
                <div className="flex justify-between mb-3">
                    <h4 className="font-bold">
                        Overall completion
                    </h4>

                    <span className="font-bold text-green-600">
                        {analytics.completionPercentage}%
                    </span>
                </div>

                <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                    <div
                        className="h-full bg-green-500 rounded-full"
                        style={{
                            width: `${analytics.completionPercentage}%`
                        }}
                    />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
                    {Object.entries(analytics.statusCounts).map(
                        ([status, count]) => (
                            <div
                                key={status}
                                className="bg-slate-50 rounded-xl p-3"
                            >
                                <p className="text-xs text-slate-500 capitalize">
                                    {status.replace("-", " ")}
                                </p>

                                <p className="text-xl font-bold mt-1">
                                    {count}
                                </p>
                            </div>
                        )
                    )}
                </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6">
                <div className="flex items-center gap-2 mb-5">
                    <Activity className="text-blue-600" />
                    <h4 className="font-bold text-lg">
                        Recent Activity
                    </h4>
                </div>

                {activities.length === 0 ? (
                    <p className="text-sm text-slate-400 py-5 text-center">
                        No activity recorded yet.
                    </p>
                ) : (
                    <div className="space-y-4">
                        {activities.map((item) => (
                            <div
                                key={item._id}
                                className="flex items-start gap-3 border-b border-slate-100 pb-4 last:border-0"
                            >
                                <div className="w-9 h-9 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-xs">
                                    {(item.user?.name || "U")
                                        .slice(0, 1)
                                        .toUpperCase()}
                                </div>

                                <div className="flex-1">
                                    <p className="text-sm font-medium">
                                        {item.user?.name || "A user"}
                                    </p>

                                    <p className="text-sm text-slate-600">
                                        {item.description}
                                    </p>

                                    <p className="text-xs text-slate-400 mt-1">
                                        {new Date(
                                            item.createdAt
                                        ).toLocaleString()}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

        </div>
    );
}

export default WorkspaceInsights;