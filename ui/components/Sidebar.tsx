"use client";

import React, { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FolderGit2,
  Settings,
  KeyRound,
  UserPlus,
  FileText,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useIsAdmin } from "@/lib/useIsAdmin";

const SIDEBAR_STORAGE_KEY = "sidebar_collapsed";
const SIDEBAR_EVENT = "docvault-sidebar-toggle";

function getCollapsedSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
}

function subscribeSidebar(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === SIDEBAR_STORAGE_KEY) callback();
  };
  window.addEventListener(SIDEBAR_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(SIDEBAR_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

const NAV_ITEMS = [
  {
    href: "/repositories",
    label: "Repositories",
    icon: FolderGit2,
    match: (path: string) => path.startsWith("/repositories"),
  },
  {
    href: "/templates",
    label: "Templates",
    icon: FileText,
    match: (path: string) => path.startsWith("/templates"),
  },
  {
    href: "/access-token",
    label: "Access Token",
    icon: KeyRound,
    match: (path: string) => path.startsWith("/access-token"),
  },
  {
    href: "/add-new-user",
    label: "Users",
    icon: UserPlus,
    adminOnly: true,
    match: (path: string) => path.startsWith("/add-new-user"),
  },
  {
    href: "/profile",
    label: "Profile Settings",
    icon: Settings,
    match: (path: string) => path.startsWith("/profile"),
  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const isAdmin = useIsAdmin();
  const isCollapsed = useSyncExternalStore(
    subscribeSidebar,
    getCollapsedSnapshot,
    () => false,
  );
  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  const toggleCollapsed = () => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, isCollapsed ? "false" : "true");
    } catch {
      // Ignore storage errors
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(SIDEBAR_EVENT));
    }
  };

  return (
    <aside
      className={`hidden md:flex ${
        isCollapsed ? "w-[72px]" : "w-64"
      } border-r border-zinc-200/80 dark:border-zinc-800/80 bg-white/70 dark:bg-zinc-950/70 backdrop-blur-xs p-3.5 flex-col justify-between shrink-0 min-h-[calc(100vh-4rem)] transition-all duration-200`}
    >
      <div className="space-y-4">
        <div
          className={`flex items-center ${
            isCollapsed ? "justify-center" : "justify-between px-2"
          }`}
        >
          {!isCollapsed && (
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              Workspace
            </p>
          )}
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
          >
            {isCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className="space-y-1">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.match(pathname);

            return (
              <Link
                key={item.href}
                href={item.href}
                title={isCollapsed ? item.label : undefined}
                aria-label={item.label}
                className={`flex items-center ${
                  isCollapsed ? "justify-center px-0" : "gap-3 px-3"
                } py-2.5 text-sm font-medium rounded-xl transition-all ${
                  isActive
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 shadow-xs"
                    : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100/80 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-900"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive
                      ? "text-white dark:text-zinc-900"
                      : "text-zinc-400 dark:text-zinc-500"
                  }`}
                />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}
