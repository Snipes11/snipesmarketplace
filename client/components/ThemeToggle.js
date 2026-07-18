//ThemeToggle.js
"use client";
import { useTheme } from "./ThemeContext";

export default function ThemeToggle({ className = "" }) {
  const { theme, toggleTheme } = useTheme();
  return (
    <button onClick={toggleTheme} className={className} aria-label="Toggle theme">
      {theme === "light" ? "🌙" : "☀"}
    </button>
  );
}