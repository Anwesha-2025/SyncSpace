import WorkspaceDashboard from "./WorkspaceDashboard";
import { useState } from "react";
import axios from "axios";
import {
  Zap,
  Eye,
  EyeOff,
  ArrowRight,
  Users,
  ShieldCheck,
  CheckCircle2,
  LoaderCircle
} from "lucide-react";

import { API } from "./config";

function App() {
  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(() =>
    sessionStorage.getItem("syncspaceExpired") ? "Your session expired. Please log in again." : ""
  );
  const [success, setSuccess] = useState("");
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("syncspaceUser")) || null;
    } catch {
      return null;
    }
  });

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: ""
  });

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    sessionStorage.removeItem("syncspaceExpired");
    setError("");
    setSuccess("");

    if (!form.email.trim() || !form.password) {
      setError("Please fill in all required fields.");
      return;
    }

    if (!isLogin && !form.name.trim()) {
      setError("Please enter your name.");
      return;
    }

    if (!isLogin && form.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    try {
      setLoading(true);

      const endpoint = isLogin
        ? `${API}/auth/login`
        : `${API}/auth/register`;

      const payload = isLogin
        ? {
            email: form.email.trim(),
            password: form.password
          }
        : {
            name: form.name.trim(),
            email: form.email.trim(),
            password: form.password
          };

      const response = await axios.post(endpoint, payload);

      if (isLogin) {
        const loggedInUser = response.data.user;
        const token = response.data.token;

        if (!token || !loggedInUser) {
          throw new Error("Login response is missing user or token.");
        }

        localStorage.setItem("syncspaceToken", token);
        localStorage.setItem(
          "syncspaceUser",
          JSON.stringify(loggedInUser)
        );

        setUser(loggedInUser);
      } else {
        setSuccess("Account created successfully! Please log in.");
        setIsLogin(true);
        setForm({
          name: "",
          email: form.email,
          password: ""
        });
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem("syncspaceToken");
    localStorage.removeItem("syncspaceUser");
    setUser(null);
    setForm({ name: "", email: "", password: "" });
    setSuccess("");
    setError("");
  };

  if (user) {
  return (
    <WorkspaceDashboard
      user={user}
      onLogout={logout}
    />
  );
}

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex items-center justify-center p-4 md:p-8">

      <div className="w-full max-w-6xl bg-white rounded-[30px] overflow-hidden shadow-xl grid md:grid-cols-2">

        {/* LEFT BRAND PANEL */}
        <div className="relative bg-[#DCEEFF] p-8 md:p-12 flex flex-col justify-between min-h-[620px] overflow-hidden">

          <div className="relative z-10 flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#F6D65B] flex items-center justify-center">
              <Zap size={26} />
            </div>

            <div>
              <h1 className="text-2xl font-extrabold">SyncSpace</h1>
              <p className="text-[10px] tracking-[2px] text-slate-500 font-bold">
                WORK BETTER TOGETHER
              </p>
            </div>
          </div>

          <div className="relative z-10 my-12">
            <span className="bg-white/80 px-4 py-2 rounded-full text-xs font-bold text-blue-700">
              ✦ YOUR TEAM'S CREATIVE SPACE
            </span>

            <h2 className="text-4xl lg:text-5xl font-extrabold leading-tight mt-7">
              Big ideas.
              <br />
              Better teams.
              <br />
              <span className="text-[#3975AE]">
                Amazing work.
              </span>
            </h2>

            <p className="text-slate-600 mt-5 leading-relaxed max-w-sm">
              Bring your people, projects and ideas together.
              Make collaboration feel effortless.
            </p>

            <div className="mt-9 space-y-5">
              <div className="flex items-center gap-3">
                <div className="bg-white p-2.5 rounded-xl">
                  <Users size={20} className="text-blue-600" />
                </div>
                <span className="text-sm font-semibold">
                  Collaborate with your team
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="bg-white p-2.5 rounded-xl">
                  <CheckCircle2 size={20} className="text-green-600" />
                </div>
                <span className="text-sm font-semibold">
                  Track every project milestone
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="bg-white p-2.5 rounded-xl">
                  <ShieldCheck size={20} className="text-blue-600" />
                </div>
                <span className="text-sm font-semibold">
                  Keep your workspace organized
                </span>
              </div>
            </div>
          </div>

          <div className="relative z-10 text-xs text-slate-500">
            Made for teams that make things happen.
          </div>

          <div className="absolute -right-20 -bottom-20 w-72 h-72 bg-[#BCE8D0] rounded-full" />
          <div className="absolute right-12 top-28 w-20 h-20 bg-[#F6D65B] rounded-3xl rotate-12" />
        </div>

        {/* RIGHT FORM PANEL */}
        <div className="p-8 md:p-12 lg:p-16 flex flex-col justify-center">

          <div className="mb-8">
            <p className="text-sm text-blue-600 font-bold">
              WELCOME TO SYNCSPACE
            </p>

            <h2 className="text-3xl font-extrabold mt-3">
              {isLogin ? "Welcome back!" : "Create your account"}
            </h2>

            <p className="text-sm text-slate-400 mt-2">
              {isLogin
                ? "Log in to continue collaborating with your team."
                : "Let's get your workspace journey started."}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">

            {!isLogin && (
              <div>
                <label className="block text-sm font-semibold mb-2">
                  Full name
                </label>
                <input
                  type="text"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="Enter your full name"
                  className="w-full px-4 py-3.5 rounded-xl border border-slate-200 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold mb-2">
                Email address
              </label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="you@example.com"
                className="w-full px-4 py-3.5 rounded-xl border border-slate-200 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2">
                Password
              </label>

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Enter your password"
                  className="w-full px-4 py-3.5 pr-12 rounded-xl border border-slate-200 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>

              {!isLogin && (
                <p className="text-xs text-slate-400 mt-2">
                  Use at least 8 characters.
                </p>
              )}
            </div>

            {error && (
              <div className="bg-red-50 text-red-600 text-sm p-3 rounded-xl">
                {error}
              </div>
            )}

            {success && (
              <div className="bg-green-50 text-green-700 text-sm p-3 rounded-xl">
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 bg-[#F6D65B] hover:bg-[#EEC83D] disabled:opacity-60 text-[#17243B] font-bold py-4 rounded-xl transition shadow-sm"
            >
              {loading ? (
                <>
                  <LoaderCircle className="animate-spin" size={19} />
                  Please wait...
                </>
              ) : (
                <>
                  {isLogin ? "Log in to SyncSpace" : "Create account"}
                  <ArrowRight size={19} />
                </>
              )}
            </button>
          </form>

          <div className="flex items-center gap-3 my-7">
            <div className="h-px bg-slate-100 flex-1" />
            <span className="text-xs text-slate-400">OR</span>
            <div className="h-px bg-slate-100 flex-1" />
          </div>

          <p className="text-center text-sm text-slate-500">
            {isLogin
              ? "Don't have an account?"
              : "Already have an account?"}

            <button
              onClick={() => {
                setIsLogin(!isLogin);
                setError("");
                setSuccess("");
              }}
              className="ml-2 text-blue-600 font-bold hover:underline"
            >
              {isLogin ? "Sign up" : "Log in"}
            </button>
          </p>

          <p className="text-center text-xs text-slate-400 mt-10">
            © 2026 SyncSpace. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
}

export default App;
