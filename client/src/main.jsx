import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./index.css";
import axios from "axios";
import ThemeToggle from "./ThemeToggle";

// An expired or invalid token sends the user back to the login screen.
axios.interceptors.response.use(undefined, error => {
  if (error.response?.status === 401 && !error.config?.url?.endsWith("/auth/login")) {
    localStorage.removeItem("syncspaceToken");
    localStorage.removeItem("syncspaceUser");
    sessionStorage.setItem("syncspaceExpired", "1");
    window.location.reload();
  }
  return Promise.reject(error);
});

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
    <ThemeToggle />
  </React.StrictMode>
);
