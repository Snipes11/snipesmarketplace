"use client";

import Sidebar from "../components/Sidebar";
import { useSidebar } from "../contexts/SidebarContext";
import styles from "../styles/Layout.module.css";

export default function RootLayout({ children }) {
  const { collapsed, setCollapsed } = useSidebar();

  return (
    <div className={`${styles.shell} ${collapsed ? styles.collapsed : ""}`}>
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
      <div className={styles.mainArea}>
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
