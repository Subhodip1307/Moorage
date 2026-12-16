"use client";

import React, { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FolderGit2, KeyRound, Settings, UserPlus, FileText } from "lucide-react";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";
import ThemeSwitcher from "./ThemeSwitcher";
import { getAuthToken, subscribeAuthChange } from "@/lib/api";
import { useIsAdmin } from "@/lib/useIsAdmin";

const MOBILE_NAV_ITEMS = [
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
    label: "Tokens",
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
    label: "Profile",
    icon: Settings,
    match: (path: string) => path.startsWith("/profile"),
  },
];

const emptySubscribe = () => () => {};

function getHasTokenSnapshot(): boolean {
  return Boolean(getAuthToken());
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isAdmin = useIsAdmin();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const hasToken = useSyncExternalStore(
    subscribeAuthChange,
    getHasTokenSnapshot,
    () => false,
  );

  const isAuthPage = pathname === "/" || pathname === "/login";
  const visibleMobileNavItems = MOBILE_NAV_ITEMS.filter(
    (item) => !item.adminOnly || isAdmin,
  );

  useEffect(() => {
    if (!mounted) return;
    if (!isAuthPage && !hasToken) {
      router.replace("/");
    } else if (pathname === "/login") {
      router.replace(hasToken ? "/repositories" : "/");
    } else if (pathname === "/" && hasToken) {
      router.replace("/repositories");
    }
  }, [mounted, isAuthPage, hasToken, pathname, router]);

  if (isAuthPage) {
    if (!mounted || hasToken || pathname === "/login") {
      return <main className="flex-1 flex flex-col min-h-screen" />;
    }

    return (
      <main className="relative flex-1 flex flex-col min-h-screen">
        <div className="fixed top-4 right-4 z-40">
          <ThemeSwitcher />
        </div>
        {children}
      </main>
    );
  }

  // Block protected pages from rendering or firing APIs if no token exists
  if (!mounted || !hasToken) {
    return <main className="flex-1 flex flex-col min-h-screen" />;
  }

  return (
    <>
      <Navbar />

      {/* Mobile Navigation Strip */}
      <nav className="md:hidden border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/80 dark:bg-zinc-950/80 px-4 py-2 flex items-center gap-1.5 overflow-x-auto">
        {visibleMobileNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.match(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                isActive
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Main Content Area with Collapsible Sidebar */}
      <div className="flex flex-1">
        <Sidebar />
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 overflow-y-auto bg-slate-50/80 dark:bg-zinc-950 transition-colors">
          {children}
        </main>
      </div>
    </>
  );
}
