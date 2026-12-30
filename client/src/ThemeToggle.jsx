import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export default function ThemeToggle() {
    const [dark, setDark] = useState(() => {
        const saved = localStorage.getItem("syncspaceTheme");
        return saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    });
    useEffect(() => { document.documentElement.classList.toggle("dark", dark); }, [dark]);
    const flip = () => {
        localStorage.setItem("syncspaceTheme", dark ? "light" : "dark");
        setDark(!dark);
    };
    const label = dark ? "Switch to light mode" : "Switch to night mode";
    return (
        <button onClick={flip} aria-label={label} title={label}
            className="fixed bottom-5 right-5 z-40 p-3 rounded-full bg-[#F6D65B] text-[#17243B] shadow-lg">
            {dark ? <Sun size={20} /> : <Moon size={20} />}
        </button>
    );
}
