"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Tag as TagIcon,
  Plus,
  Search,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertCircle,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import CreateRepoModal from "@/components/CreateRepoModal";
import RepoIcon from "@/components/RepoIcon";
import {
  api,
  API_BASE_URL,
  Repository,
} from "@/lib/api";

const FRONTEND_PAGE_SIZE = 10;

export default function Home() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [refreshIndex, setRefreshIndex] = useState(0);

  // Modals state
  const [isCreateRepoOpen, setIsCreateRepoOpen] = useState(false);

  // Delete confirmation state
  const [repoToDelete, setRepoToDelete] = useState<Repository | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Data state
  const [repositories, setRepositories] = useState<Repository[]>([]);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [backendPage, setBackendPage] = useState(1);
  const [isBackendPagination, setIsBackendPagination] = useState(true);
  const [backendPageSize, setBackendPageSize] = useState<number | null>(null);
  const [totalPages, setTotalPages] = useState<number | null>(null);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [hasNext, setHasNext] = useState<boolean | null>(null);
  const [hasPrev, setHasPrev] = useState<boolean | null>(null);

  // Loading & notification states
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successToast, setSuccessToast] = useState("");

  const handleRefresh = () => {
    setRefreshIndex((prev) => prev + 1);
  };

  // Compute effective pagination metadata based on is_required (backend vs frontend)
  const effectiveTotalPages = useMemo(() => {
    if (!isBackendPagination) {
      return Math.max(1, Math.ceil(repositories.length / FRONTEND_PAGE_SIZE));
    }
    if (totalPages !== null) return totalPages;
    if (totalCount !== null && backendPageSize && backendPageSize > 0) {
      return Math.max(1, Math.ceil(totalCount / backendPageSize));
    }
    return null;
  }, [isBackendPagination, repositories.length, totalPages, totalCount, backendPageSize]);

  const effectiveHasNext = useMemo(() => {
    if (!isBackendPagination) {
      return effectiveTotalPages !== null && currentPage < effectiveTotalPages;
    }
    return hasNext;
  }, [isBackendPagination, effectiveTotalPages, currentPage, hasNext]);

  const effectiveHasPrev = useMemo(() => {
    if (!isBackendPagination) {
      return currentPage > 1;
    }
    return hasPrev;
  }, [isBackendPagination, currentPage, hasPrev]);

  const displayedRepositories = useMemo(() => {
    if (isBackendPagination) return repositories;
    const start = (currentPage - 1) * FRONTEND_PAGE_SIZE;
    return repositories.slice(start, start + FRONTEND_PAGE_SIZE);
  }, [isBackendPagination, repositories, currentPage]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage === currentPage || isLoading) return;
    if (effectiveTotalPages !== null && newPage > effectiveTotalPages) return;
    setCurrentPage(newPage);
    if (isBackendPagination) {
      setBackendPage(newPage);
    }
  };

  // Delete repository handler - calls /logic/views/create/delete-my-repository/
  const handleConfirmDelete = async () => {
    if (!repoToDelete) return;
    setIsDeleting(true);
    setErrorMsg("");

    try {
      const res = await api.deleteRepository(repoToDelete.id, repoToDelete.name);
      if (
        res.RES ||
        res.msg?.toLowerCase().includes("deleted") ||
        res.msg?.toLowerCase().includes("success")
      ) {
        setSuccessToast(`Repository "${repoToDelete.name}" deleted successfully.`);
        setRepoToDelete(null);
        handleRefresh();
      } else {
        setErrorMsg(res.msg || "Failed to delete repository.");
      }
    } catch {
      setErrorMsg("Failed to delete repository: Could not connect to API server.");
    } finally {
      setIsDeleting(false);
      setTimeout(() => setSuccessToast(""), 4000);
    }
  };

  // Debounce search query so API is only called after user stops typing
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed === debouncedSearch) return;

    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setCurrentPage(1);
      setBackendPage(1);
    }, 500);

    return () => clearTimeout(timer);
  }, [searchQuery, debouncedSearch]);

  // Fetch or search repositories with pagination
  useEffect(() => {
    let isCancelled = false;

    async function loadData() {
      setIsLoading(true);
      setErrorMsg("");

      try {
        const repoRes = debouncedSearch
          ? await api.searchRepositories(debouncedSearch, backendPage, 10)
          : await api.getRepositories(backendPage);

        if (!isCancelled) {
          if (repoRes && repoRes.RES) {
            let list: Repository[] = [];
            let count: number | null = null;
            let pages: number | null = null;
            let next: boolean | null = null;
            let prev: boolean | null = null;
            let requiredFlag: boolean | undefined = undefined;

            if (Array.isArray(repoRes.data)) {
              list = repoRes.data;
            } else if (repoRes.data && typeof repoRes.data === "object") {
              const d = repoRes.data as Record<string, unknown>;
              if (Array.isArray(d.results)) {
                list = d.results as Repository[];
              } else if (Array.isArray(d.repositories)) {
                list = d.repositories as Repository[];
              } else if (Array.isArray(d.items)) {
                list = d.items as Repository[];
              } else if (Array.isArray(d.data)) {
                list = d.data as Repository[];
              }
              if (typeof d.count === "number") count = d.count;
              if (typeof d.total === "number") count = d.total;
              if (typeof d.total_pages === "number") pages = d.total_pages;
              if (typeof d.num_pages === "number") pages = d.num_pages;
              if (d.next !== undefined) next = !!d.next;
              if (d.next_page !== undefined) next = !!d.next_page;
              if (d.previous !== undefined) prev = !!d.previous;
              if (d.previous_page !== undefined) prev = !!d.previous_page;
              if (typeof d.is_required === "boolean") requiredFlag = d.is_required;
            }

            const root = repoRes as unknown as Record<string, unknown>;
            if (typeof root.count === "number" && count === null) count = root.count;
            if (typeof root.total === "number" && count === null) count = root.total;
            if (typeof root.total_pages === "number" && pages === null) pages = root.total_pages;
            if (typeof root.num_pages === "number" && pages === null) pages = root.num_pages;
            if (root.next !== undefined && next === null) next = !!root.next;
            if (root.next_page !== undefined && next === null) next = !!root.next_page;
            if (root.previous !== undefined && prev === null) prev = !!root.previous;
            if (root.previous_page !== undefined && prev === null) prev = !!root.previous_page;
            if (typeof root.is_required === "boolean" && requiredFlag === undefined) {
              requiredFlag = root.is_required;
            }

            const useBackendPagination = requiredFlag !== false;
            setIsBackendPagination(useBackendPagination);
            if (!useBackendPagination) {
              setCurrentPage(1);
            } else if (next && list.length > 0) {
              setBackendPageSize(list.length);
            }

            setRepositories(list);
            setTotalCount(count);
            setTotalPages(pages);
            setHasNext(next);
            setHasPrev(prev);
          } else {
            setRepositories([]);
            if (backendPage > 1 && repoRes && !repoRes.RES) {
              setHasNext(false);
            }
            if (repoRes && !repoRes.RES && repoRes.msg) {
              setErrorMsg(repoRes.msg);
            }
          }
        }
      } catch {
        if (!isCancelled) {
          setErrorMsg("Failed to connect to API server at " + API_BASE_URL);
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadData();

    return () => {
      isCancelled = true;
    };
  }, [refreshIndex, backendPage, debouncedSearch]);

  // Numeric page pills
  const pageNumbers = useMemo(() => {
    if (!effectiveTotalPages || effectiveTotalPages <= 1) return [];
    const pages: (number | string)[] = [];
    if (effectiveTotalPages <= 7) {
      for (let i = 1; i <= effectiveTotalPages; i++) pages.push(i);
    } else {
      if (currentPage <= 3) {
        pages.push(1, 2, 3, 4, "...", effectiveTotalPages);
      } else if (currentPage >= effectiveTotalPages - 2) {
        pages.push(1, "...", effectiveTotalPages - 3, effectiveTotalPages - 2, effectiveTotalPages - 1, effectiveTotalPages);
      } else {
        pages.push(1, "...", currentPage - 1, currentPage, currentPage + 1, "...", effectiveTotalPages);
      }
    }
    return pages;
  }, [effectiveTotalPages, currentPage]);

  return (
    <div className="w-full space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Repositories
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 flex items-center gap-2">
            <span>Manage document and image repositories.</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isLoading}
            className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400 transition-colors cursor-pointer"
            title="Refresh repositories"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
          </button>

          <button
            type="button"
            onClick={() => setIsCreateRepoOpen(true)}
            className="px-4 py-2 text-sm font-medium bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-900 rounded-lg transition-colors shadow-xs flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create repository</span>
          </button>
        </div>
      </div>

      {/* Error Notification */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Success Notification */}
      {successToast && (
        <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2.5 transition-all">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="font-medium">{successToast}</span>
        </div>
      )}

      {/* Main Repositories Table Box */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        {/* Search Bar */}
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/30 flex items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md lg:max-w-lg">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-400">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search repositories by name or description..."
              className="w-full pl-9 pr-8 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:focus:ring-zinc-100"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <span className="text-xs text-zinc-500">
            {totalCount !== null
              ? `${displayedRepositories.length} of ${totalCount} repositories`
              : `${displayedRepositories.length} repositories`}
          </span>
        </div>

        {/* REPOSITORIES TABLE */}
        {/* Displays all fields EXCEPT id in table with View details and Delete in last column */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-50 dark:bg-zinc-800/50 text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
              <tr>
                <th className="px-4 py-3 font-medium">Icon</th>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Description</th>
                <th className="px-4 py-3 font-medium">Tag count</th>
                <th className="px-4 py-3 font-medium">Manifest count</th>
                <th className="px-4 py-3 font-medium">Created at</th>
                <th className="px-4 py-3 font-medium">Updated at</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {isLoading && repositories.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-zinc-500">
                    {debouncedSearch ? "Searching repositories..." : "Loading repositories..."}
                  </td>
                </tr>
              ) : displayedRepositories.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-zinc-500">
                    {debouncedSearch
                      ? `No repositories found matching "${debouncedSearch}".`
                      : "No repositories found. Click 'Create repository' to add one."}
                  </td>
                </tr>
              ) : (
                displayedRepositories.map((repo) => {
                  const detailsHref = `/repositories/${encodeURIComponent(repo.id)}`;
                  return (
                    <tr
                      key={repo.id}
                      onClick={() => router.push(detailsHref)}
                      className="hover:bg-zinc-50/60 dark:hover:bg-zinc-800/30 transition-colors cursor-pointer"
                    >
                      {/* 1. Icon (without id) */}
                      <td className="px-4 py-3">
                        <Link href={detailsHref} className="inline-block">
                          <RepoIcon src={repo.icon} name={repo.name} size="sm" />
                        </Link>
                      </td>

                      {/* 2. Name */}
                      <td className="px-4 py-3 font-semibold text-zinc-900 dark:text-zinc-100">
                        <Link
                          href={detailsHref}
                          className="hover:underline underline-offset-2"
                        >
                          {repo.name}
                        </Link>
                      </td>

                      {/* 3. Description */}
                      <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400 max-w-xs lg:max-w-md xl:max-w-lg truncate">
                        {repo.description || "—"}
                      </td>

                      {/* 4. Tag count */}
                      <td className="px-4 py-3 font-mono text-zinc-700 dark:text-zinc-300">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-[11px]">
                          <TagIcon className="w-3 h-3 text-zinc-400" />
                          {repo.tag_count ?? 0}
                        </span>
                      </td>

                      {/* 5. Manifest count */}
                      <td className="px-4 py-3 font-mono text-zinc-700 dark:text-zinc-300">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-[11px]">
                          {repo.manifest_count ?? 0}
                        </span>
                      </td>

                      {/* 6. Created at */}
                      <td className="px-4 py-3 text-zinc-500 text-[11px] whitespace-nowrap">
                        {repo.created_at
                          ? new Date(repo.created_at).toLocaleString()
                          : "—"}
                      </td>

                      {/* 7. Updated at */}
                      <td className="px-4 py-3 text-zinc-500 text-[11px] whitespace-nowrap">
                        {repo.updated_at
                          ? new Date(repo.updated_at).toLocaleString()
                          : "—"}
                      </td>

                      {/* 8. Actions: View details and Delete */}
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          {/* Option 1: View details (dedicated page) */}


                          {/* Option 2: Delete */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setRepoToDelete(repo);
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 dark:text-red-400 transition-colors cursor-pointer"
                            title="Delete repository"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-4 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/30 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400">
          <div>
            Page <span className="font-semibold text-zinc-900 dark:text-zinc-100">{currentPage}</span>
            {effectiveTotalPages ? (
              <> of <span className="font-semibold text-zinc-900 dark:text-zinc-100">{effectiveTotalPages}</span></>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage <= 1 || effectiveHasPrev === false || isLoading}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>

            {pageNumbers.length > 0 ? (
              <div className="hidden sm:flex items-center gap-1">
                {pageNumbers.map((p, idx) =>
                  typeof p === "number" ? (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handlePageChange(p)}
                      disabled={isLoading}
                      className={`min-w-8 h-8 px-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        p === currentPage
                          ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 shadow-xs"
                          : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800"
                      }`}
                    >
                      {p}
                    </button>
                  ) : (
                    <span key={`dots-${idx}`} className="px-1 text-zinc-400 text-xs">
                      ...
                    </span>
                  )
                )}
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={
                (effectiveTotalPages !== null && currentPage >= effectiveTotalPages) ||
                effectiveHasNext === false ||
                (displayedRepositories.length === 0 && currentPage > 1) ||
                isLoading
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Dialog Modal */}
      {repoToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div
            className="w-full max-w-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-full bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Delete repository
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Are you sure you want to delete repository &quot;{repoToDelete.name}&quot;?
                </p>
              </div>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              This action will remove the repository from the vault using <code className="text-zinc-800 dark:text-zinc-200 font-mono text-[11px]">/logic/views/create/delete-my-repository/</code>.
            </p>

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setRepoToDelete(null)}
                disabled={isDeleting}
                className="px-4 py-2 text-sm font-medium rounded-lg text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
              >
                {isDeleting ? "Deleting..." : "Delete repository"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <CreateRepoModal
        isOpen={isCreateRepoOpen}
        onClose={() => setIsCreateRepoOpen(false)}
        onSuccess={handleRefresh}
      />
    </div>
  );
}
