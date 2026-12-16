"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  FileText,
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  Eye,
  Copy,
  Check,
  X,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { api, API_BASE_URL, MarkdownTemplate } from "@/lib/api";
import GitHubMarkdown from "@/components/GitHubMarkdown";
import PaginationBar, { extractPaginationMeta } from "@/components/PaginationBar";

function normalizeTemplates(data: unknown): MarkdownTemplate[] {
  if (Array.isArray(data)) return data as MarkdownTemplate[];
  if (data && typeof data === "object") {
    const d = data as Record<string, unknown>;
    if (Array.isArray(d.results)) return d.results as MarkdownTemplate[];
    if (Array.isArray(d.templates)) return d.templates as MarkdownTemplate[];
    if (Array.isArray(d.items)) return d.items as MarkdownTemplate[];
    if (Array.isArray(d.data)) return d.data as MarkdownTemplate[];
  }
  return [];
}

function normalizeSingleTemplate(data: unknown): MarkdownTemplate | null {
  if (Array.isArray(data)) {
    return (data[0] as MarkdownTemplate) || null;
  }
  if (data && typeof data === "object") {
    return data as MarkdownTemplate;
  }
  return null;
}

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<MarkdownTemplate[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [copiedId, setCopiedId] = useState<string | number | null>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState<number | null>(null);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [hasNext, setHasNext] = useState<boolean | null>(null);
  const [hasPrev, setHasPrev] = useState<boolean | null>(null);

  // Create modal state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [name, setName] = useState("");
  const [markdown, setMarkdown] = useState("");
  const [createTab, setCreateTab] = useState<"write" | "preview">("write");
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  // View modal state
  const [viewTarget, setViewTarget] = useState<MarkdownTemplate | null>(null);
  const [viewMode, setViewMode] = useState<"rendered" | "raw">("rendered");
  const [isLoadingSingle, setIsLoadingSingle] = useState(false);

  // Edit modal state
  const [editTarget, setEditTarget] = useState<MarkdownTemplate | null>(null);
  const [editName, setEditName] = useState("");
  const [editMarkdown, setEditMarkdown] = useState("");
  const [editTab, setEditTab] = useState<"write" | "preview">("write");
  const [isLoadingEdit, setIsLoadingEdit] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState("");

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<MarkdownTemplate | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleRefresh = () => setRefreshKey((k) => k + 1);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage === currentPage || isLoading) return;
    if (totalPages !== null && newPage > totalPages) return;
    setCurrentPage(newPage);
  };

  const handleCopyMarkdown = async (text: string, id: string | number) => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  // Close modals on Escape
  useEffect(() => {
    if (!viewTarget && !editTarget && !deleteTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (viewTarget) setViewTarget(null);
      if (editTarget && !isSavingEdit) {
        setEditTarget(null);
        setEditError("");
      }
      if (deleteTarget && !isDeleting) setDeleteTarget(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewTarget, editTarget, deleteTarget, isSavingEdit, isDeleting]);

  // GET /logic/views/view/markdown-template/
  useEffect(() => {
    let isCancelled = false;

    async function loadTemplates() {
      setIsLoading(true);
      setErrorMsg("");

      try {
        const res = await api.getMarkdownTemplates(currentPage);
        if (isCancelled) return;

        if (res.RES) {
          const meta = extractPaginationMeta(res);
          setTemplates(normalizeTemplates(res.data));
          setTotalCount(meta.count);
          setTotalPages(meta.totalPages);
          setHasNext(meta.hasNext);
          setHasPrev(meta.hasPrev);
        } else {
          setTemplates([]);
          if (currentPage > 1) {
            setHasNext(false);
          }
          if (res.msg) setErrorMsg(res.msg);
        }
      } catch {
        if (!isCancelled) {
          setErrorMsg("Could not connect to API server at " + API_BASE_URL);
          setTemplates([]);
        }
      } finally {
        if (!isCancelled) setIsLoading(false);
      }
    }

    loadTemplates();
    return () => {
      isCancelled = true;
    };
  }, [refreshKey, currentPage]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter(
      (t) =>
        t.name?.toLowerCase().includes(q) ||
        t.markdown?.toLowerCase().includes(q),
    );
  }, [templates, searchQuery]);

  // Open Create Modal
  const handleOpenCreateModal = () => {
    setErrorMsg("");
    setSuccessMsg("");
    setCreateError("");
    setName("");
    setMarkdown("");
    setCreateTab("write");
    setShowCreateForm(true);
  };

  // POST /logic/views/create/markdown-template/
  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError("");
    setSuccessMsg("");

    const trimmedName = name.trim();
    if (!trimmedName) {
      setCreateError("Template name is required.");
      return;
    }
    if (!markdown.trim()) {
      setCreateError("Markdown content is required.");
      return;
    }

    setIsCreating(true);
    try {
      const res = await api.createMarkdownTemplate({
        name: trimmedName,
        markdown,
      });

      if (res.RES) {
        setSuccessMsg(res.msg || `Template "${trimmedName}" created successfully.`);
        setName("");
        setMarkdown("");
        setCreateTab("write");
        setShowCreateForm(false);
        if (currentPage !== 1) {
          setCurrentPage(1);
        } else {
          handleRefresh();
        }
      } else {
        setCreateError(res.msg || "Failed to create markdown template.");
      }
    } catch {
      setCreateError("Failed to create template: Could not reach API server.");
    } finally {
      setIsCreating(false);
    }
  };

  // GET /logic/views/view/markdown-template/<id>/
  const handleOpenView = async (template: MarkdownTemplate) => {
    setViewTarget(template);
    setViewMode("rendered");
    setIsLoadingSingle(true);
    try {
      const res = await api.getMarkdownTemplate(template.id);
      const fresh = res.RES ? normalizeSingleTemplate(res.data) : null;
      if (fresh) {
        setViewTarget(fresh);
      }
    } catch {
      // Keep row snapshot if fetch fails
    } finally {
      setIsLoadingSingle(false);
    }
  };

  // Open Edit Modal & fetch latest template via GET /logic/views/view/markdown-template/<id>/
  const handleOpenEdit = async (template: MarkdownTemplate) => {
    setEditTarget(template);
    setEditName(template.name || "");
    setEditMarkdown(template.markdown || "");
    setEditTab("write");
    setEditError("");
    setSuccessMsg("");
    setErrorMsg("");
    setIsLoadingEdit(true);

    try {
      const res = await api.getMarkdownTemplate(template.id);
      const fresh = res.RES ? normalizeSingleTemplate(res.data) : null;
      if (fresh) {
        setEditTarget(fresh);
        setEditName(fresh.name || "");
        setEditMarkdown(fresh.markdown || "");
      }
    } catch {
      // Fall back to row data
    } finally {
      setIsLoadingEdit(false);
    }
  };

  // POST /logic/views/edit/markdown-template/
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;

    const trimmedName = editName.trim();
    if (!trimmedName) {
      setEditError("Template name is required.");
      return;
    }
    if (!editMarkdown.trim()) {
      setEditError("Markdown content is required.");
      return;
    }

    setIsSavingEdit(true);
    setEditError("");
    try {
      const res = await api.editMarkdownTemplate({
        id: editTarget.id,
        name: trimmedName,
        markdown: editMarkdown,
      });

      if (res.RES) {
        setEditTarget(null);
        setSuccessMsg(res.msg || `Template "${trimmedName}" updated successfully.`);
        handleRefresh();
      } else {
        setEditError(res.msg || "Failed to update markdown template.");
      }
    } catch {
      setEditError("Failed to update template: Could not reach API server.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  // POST /logic/views/create/markdown-template/  Body: { id }
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const res = await api.deleteMarkdownTemplate(deleteTarget.id);
      if (res.RES) {
        const deletedName = deleteTarget.name;
        setDeleteTarget(null);
        setSuccessMsg(res.msg || `Template "${deletedName}" deleted successfully.`);
        if (templates.length === 1 && currentPage > 1) {
          setCurrentPage((p) => p - 1);
        } else {
          handleRefresh();
        }
      } else {
        setDeleteTarget(null);
        setErrorMsg(res.msg || "Failed to delete markdown template.");
      }
    } catch {
      setDeleteTarget(null);
      setErrorMsg("Failed to delete template: Could not reach API server.");
    } finally {
      setIsDeleting(false);
    }
  };

  const inputClass =
    "w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:focus:ring-zinc-100";
  const labelClass =
    "block text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5";
  const primaryBtn =
    "px-4 py-2 text-xs font-medium rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-900 transition-colors shadow-xs inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";
  const secondaryBtn =
    "px-4 py-2 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50";

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Templates
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Create, preview, edit, and manage reusable Markdown templates.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isLoading}
            className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400 transition-colors cursor-pointer"
            title="Refresh templates"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
          </button>

          {!showCreateForm && (
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className={primaryBtn}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create template</span>
            </button>
          )}
        </div>
      </div>

      {/* Error Alert */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Success Banner */}
      {successMsg && (
        <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="font-medium">{successMsg}</span>
        </div>
      )}

      {/* Create Template Form Card */}
      {showCreateForm && (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Create Markdown Template
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Define a template name and reusable Markdown content.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowCreateForm(false);
                setCreateError("");
              }}
              disabled={isCreating}
              className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleCreateTemplate} className="p-5 space-y-4">
            {createError && (
              <div className="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            <div>
              <label htmlFor="template-name" className={labelClass}>
                Name <span className="text-red-500">*</span>
              </label>
              <input
                id="template-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Django API Documentation"
                className={inputClass}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="template-markdown" className={labelClass}>
                  Markdown <span className="text-red-500">*</span>
                </label>
                <div className="flex gap-1 p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800">
                  <button
                    type="button"
                    onClick={() => setCreateTab("write")}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      createTab === "write"
                        ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-2xs"
                        : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
                    }`}
                  >
                    Write
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateTab("preview")}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      createTab === "preview"
                        ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-2xs"
                        : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
                    }`}
                  >
                    Preview
                  </button>
                </div>
              </div>

              {createTab === "write" ? (
                <textarea
                  id="template-markdown"
                  rows={10}
                  value={markdown}
                  onChange={(e) => setMarkdown(e.target.value)}
                  placeholder={"# API Documentation\n\n## Overview\n\nThis API manages repositories."}
                  className="w-full p-3.5 text-xs font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:focus:ring-zinc-100 resize-y"
                />
              ) : (
                <div className="min-h-[220px] p-4 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/30">
                  <GitHubMarkdown content={markdown} />
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-zinc-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  setShowCreateForm(false);
                  setCreateError("");
                }}
                disabled={isCreating}
                className={secondaryBtn}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreating}
                className={primaryBtn}
              >
                {isCreating ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Creating...</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create template</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Templates Table */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-400">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search templates by name or markdown..."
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
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <FileText className="w-3.5 h-3.5" />
            <span>
              {filteredTemplates.length} of {templates.length} templates
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-50 dark:bg-zinc-800/50 text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Markdown Snippet</th>
                <th className="px-4 py-3 font-medium">Updated</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {isLoading && templates.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-zinc-500">
                    Loading templates...
                  </td>
                </tr>
              ) : filteredTemplates.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-zinc-500">
                    {templates.length === 0
                      ? "No templates found. Click 'Create template' to add one."
                      : "No templates match your search query."}
                  </td>
                </tr>
              ) : (
                filteredTemplates.map((template) => (
                  <tr
                    key={String(template.id)}
                    onClick={() => handleOpenView(template)}
                    className="hover:bg-zinc-50/60 dark:hover:bg-zinc-800/30 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3 font-semibold text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-zinc-400 shrink-0" />
                        <span>{template.name}</span>
                      </div>
                    </td>

                    <td className="px-4 py-3 font-mono text-[11px] text-zinc-500 dark:text-zinc-400 max-w-md truncate">
                      {template.markdown
                        ? template.markdown.replace(/\s+/g, " ").trim()
                        : "—"}
                    </td>

                    <td className="px-4 py-3 text-zinc-500 text-[11px] whitespace-nowrap">
                      {template.updated_at
                        ? new Date(template.updated_at).toLocaleString()
                        : template.created_at
                          ? new Date(template.created_at).toLocaleString()
                          : "—"}
                    </td>

                    <td
                      className="px-4 py-3 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end gap-1.5">

                        <button
                          type="button"
                          onClick={() => handleOpenEdit(template)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
                          title="Edit template"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTarget(template)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 dark:text-red-400 transition-colors cursor-pointer"
                          title="Delete template"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {(totalPages !== null || hasNext !== null || hasPrev !== null) && (
          <PaginationBar
            currentPage={currentPage}
            totalPages={totalPages}
            totalCount={totalCount}
            hasNext={hasNext}
            hasPrev={hasPrev}
            itemCount={templates.length}
            isLoading={isLoading}
            onPageChange={handlePageChange}
          />
        )}
      </div>

      {/* View Template Modal */}
      {viewTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setViewTarget(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[85vh] flex flex-col bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-2 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {viewTarget.name}
                  </h3>
                  {isLoadingSingle && (
                    <p className="text-[11px] text-zinc-400">Refreshing...</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="flex gap-1 p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800">
                  <button
                    type="button"
                    onClick={() => setViewMode("rendered")}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      viewMode === "rendered"
                        ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-2xs"
                        : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
                    }`}
                  >
                    Rendered
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("raw")}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      viewMode === "raw"
                        ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-2xs"
                        : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
                    }`}
                  >
                    Raw
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleCopyMarkdown(viewTarget.markdown || "", viewTarget.id)
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer"
                >
                  {copiedId === viewTarget.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setViewTarget(null)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              {viewMode === "rendered" ? (
                <GitHubMarkdown content={viewTarget.markdown || ""} />
              ) : (
                <pre className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-mono text-zinc-800 dark:text-zinc-200 overflow-x-auto whitespace-pre-wrap">
                  {viewTarget.markdown || ""}
                </pre>
              )}
            </div>

            <div className="px-6 py-4 bg-zinc-50/50 dark:bg-zinc-950/30 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = viewTarget;
                  setViewTarget(null);
                  handleOpenEdit(target);
                }}
                className={primaryBtn}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit template</span>
              </button>
              <button
                type="button"
                onClick={() => setViewTarget(null)}
                className={secondaryBtn}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Template Modal */}
      {editTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => {
            if (!isSavingEdit) {
              setEditTarget(null);
              setEditError("");
            }
          }}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    Edit Template
                  </h3>
                  <p className="text-xs text-zinc-500">{editTarget.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!isSavingEdit) {
                    setEditTarget(null);
                    setEditError("");
                  }
                }}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveEdit}
              className="p-6 space-y-4 overflow-y-auto flex-1"
            >
              {isLoadingEdit && (
                <div className="text-xs text-zinc-400 flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Loading latest template...</span>
                </div>
              )}

              {editError && (
                <div className="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              <div>
                <label htmlFor="edit-template-name" className={labelClass}>
                  Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="edit-template-name"
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="edit-template-markdown" className={labelClass}>
                    Markdown <span className="text-red-500">*</span>
                  </label>
                  <div className="flex gap-1 p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800">
                    <button
                      type="button"
                      onClick={() => setEditTab("write")}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        editTab === "write"
                          ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-2xs"
                          : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
                      }`}
                    >
                      Write
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditTab("preview")}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        editTab === "preview"
                          ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-2xs"
                          : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
                      }`}
                    >
                      Preview
                    </button>
                  </div>
                </div>

                {editTab === "write" ? (
                  <textarea
                    id="edit-template-markdown"
                    rows={11}
                    value={editMarkdown}
                    onChange={(e) => setEditMarkdown(e.target.value)}
                    className="w-full p-3.5 text-xs font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:focus:ring-zinc-100 resize-y"
                  />
                ) : (
                  <div className="min-h-[240px] p-4 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/30">
                    <GitHubMarkdown content={editMarkdown} />
                  </div>
                )}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-zinc-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    setEditTarget(null);
                    setEditError("");
                  }}
                  disabled={isSavingEdit}
                  className={secondaryBtn}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className={primaryBtn}
                >
                  {isSavingEdit ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Save changes</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Template Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => {
            if (!isDeleting) setDeleteTarget(null);
          }}
        >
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
                  Delete template
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Are you sure you want to delete &quot;{deleteTarget.name}&quot;?
                </p>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className={secondaryBtn}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors shadow-xs disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5"
              >
                {isDeleting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Delete template</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
