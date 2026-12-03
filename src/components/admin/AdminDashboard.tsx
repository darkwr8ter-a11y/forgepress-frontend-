"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Download,
  FileArchive,
  FileSpreadsheet,
  Filter,
  Lock,
  Mail,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  Users,
  X,
  AlertCircle,
  Printer,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { apiDownloadBlob, apiFetch } from "@/lib/api";
import { formatMoney } from "@/lib/pricingClient";
import {
  OrderRecord,
  OrderStatus,
  PIPELINE_STAGES,
  Product,
  ProductionFileRecord,
} from "@/lib/types";

type AdminTab = "pipeline" | "analytics" | "products" | "users" | "emails";

interface AdminAnalytics {
  currency: string;
  currencySymbol: string;
  summary: {
    totalOrders: number;
    paidOrders: number;
    unlockedOrders: number;
    lockedOrders: number;
    csvMergeOrders: number;
    revenueExVat: number;
    totalVat: number;
    revenueIncVat: number;
    totalUnits: number;
    registeredUsers: number;
    generatedProductionFiles: number;
  };
  byStage: Record<OrderStatus, number>;
  byDivision: Array<{
    division: string;
    orders: number;
    units: number;
    revenueIncVat: number;
  }>;
}

interface AdminUserRow {
  id: string;
  email: string;
  full_name: string;
  company_name: string;
  role: "customer" | "admin";
  order_count: number;
  total_spend: number;
  created_at: string;
}

interface AdminEmailLog {
  id: string;
  order_id: string | null;
  recipient_email: string;
  event_type: string;
  subject: string;
  body_preview: string;
  provider: string;
  status: string;
  created_at: string;
}

export function AdminDashboard() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<AdminTab>("pipeline");
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [emailLogs, setEmailLogs] = useState<AdminEmailLog[]>([]);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [divisionFilter, setDivisionFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [archiveOnly, setArchiveOnly] = useState(false);

  // Selected Job Drawer
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [stageNote, setStageNote] = useState("");

  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadOrders = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    if (divisionFilter !== "all") params.set("division", divisionFilter);
    if (searchQuery.trim()) params.set("search", searchQuery.trim());
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    if (archiveOnly) params.set("archived", "true");

    const res = await apiFetch<{ orders: OrderRecord[] }>(
      `/api/v1/admin/orders?${params.toString()}`,
      {},
      true
    );
    setOrders(res.orders || []);
  }, [statusFilter, divisionFilter, searchQuery, dateFrom, dateTo, archiveOnly]);

  const loadConsoleData = useCallback(async () => {
    setLoading(true);
    setBanner(null);
    try {
      const [anRes, prodRes, usrRes, logRes] = await Promise.all([
        apiFetch<AdminAnalytics>("/api/v1/admin/analytics", {}, true),
        apiFetch<{ products: Product[] }>("/api/v1/admin/products", {}, true),
        apiFetch<{ users: AdminUserRow[] }>("/api/v1/admin/users", {}, true),
        apiFetch<{ logs: AdminEmailLog[] }>("/api/v1/admin/email-logs", {}, true),
      ]);
      setAnalytics(anRes);
      setProducts(prodRes.products || []);
      setUsers(usrRes.users || []);
      setEmailLogs(logRes.logs || []);
      await loadOrders();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to load production console.",
      });
    } finally {
      setLoading(false);
    }
  }, [loadOrders]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
      return;
    }
    if (user?.role === "admin") {
      loadConsoleData();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, user, router, loadConsoleData]);

  useEffect(() => {
    if (user?.role === "admin") {
      loadOrders().catch(() => {});
    }
  }, [user, loadOrders]);

  async function inspectOrder(orderId: string) {
    setBusyKey(`inspect-${orderId}`);
    try {
      const res = await apiFetch<{ order: OrderRecord }>(
        `/api/v1/admin/orders/${orderId}`,
        {},
        true
      );
      setSelectedOrder(res.order);
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Could not load order details.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleAdvanceStage(orderId: string, nextStatus: OrderStatus) {
    setBanner(null);
    setBusyKey(`stage-${nextStatus}`);
    try {
      await apiFetch(
        `/api/v1/admin/orders/${orderId}/status`,
        { method: "PATCH", body: JSON.stringify({ status: nextStatus, note: stageNote.trim() }) },
        true
      );
      setStageNote("");
      setBanner({ type: "ok", text: `Job moved to ${nextStatus} and customer notified.` });
      await Promise.all([inspectOrder(orderId), loadConsoleData()]);
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Stage update blocked.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRegenerateFiles(orderId: string) {
    setBanner(null);
    setBusyKey(`regen-${orderId}`);
    try {
      const res = await apiFetch<{ folderName: string; count: number }>(
        `/api/v1/admin/orders/${orderId}/generate-files`,
        { method: "POST" },
        true
      );
      setBanner({
        type: "ok",
        text: `Generated ${res.count} server-side production file(s) in ${res.folderName}/`,
      });
      await Promise.all([inspectOrder(orderId), loadConsoleData()]);
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "File generation failed.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDownloadProductionFile(file: ProductionFileRecord) {
    setBusyKey(`dl-${file.id}`);
    try {
      await apiDownloadBlob(
        `/api/v1/admin/production-files/${file.id}/download`,
        file.file_name
      );
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Download failed.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleXeroExport(format: "csv" | "json") {
    setBusyKey(`xero-${format}`);
    try {
      await apiDownloadBlob(
        `/api/v1/admin/xero-export?format=${format}`,
        `ForgePress_Xero_Export.${format}`
      );
      setBanner({
        type: "ok",
        text: `Xero-ready ${format.toUpperCase()} accounting export downloaded.`,
      });
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Export failed.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleToggleUserRole(usr: AdminUserRow) {
    const nextRole = usr.role === "admin" ? "customer" : "admin";
    setBusyKey(`role-${usr.id}`);
    try {
      await apiFetch(
        `/api/v1/admin/users/${usr.id}/role`,
        { method: "PATCH", body: JSON.stringify({ role: nextRole }) },
        true
      );
      setUsers((prev) => prev.map((u) => (u.id === usr.id ? { ...u, role: nextRole } : u)));
      setBanner({ type: "ok", text: `Updated ${usr.email} role to ${nextRole.toUpperCase()}.` });
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Role update failed.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleUpdateProduct(prod: Product, patch: Partial<Product>) {
    setBusyKey(`prod-${prod.id}`);
    try {
      const res = await apiFetch<{ product: Product }>(
        `/api/v1/admin/products/${prod.id}`,
        { method: "PATCH", body: JSON.stringify(patch) },
        true
      );
      setProducts((prev) => prev.map((p) => (p.id === prod.id ? { ...p, ...res.product } : p)));
      setBanner({ type: "ok", text: `Updated ${prod.name} parameters.` });
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Could not update product.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  if (authLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center font-mono text-sm text-ink-500">
        Verifying administrator credentials...
      </div>
    );
  }

  // Strict RBAC isolation guard (§03, §10)
  if (!user || user.role !== "admin") {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-2xl border border-red-300 bg-paper-50 p-8 shadow-card">
          <ShieldAlert className="mx-auto h-10 w-10 text-red-600" />
          <h1 className="mt-4 font-display text-2xl font-bold text-ink-950">
            Administrator Access Required
          </h1>
          <p className="mt-2 text-sm text-ink-600">
            Production files, pipeline controls, and customer order databases are strictly isolated
            to Administrator accounts.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/dashboard"
              className="rounded-lg bg-forest-900 px-5 py-2.5 text-sm font-semibold text-white"
            >
              Go to Customer Dashboard
            </Link>
            <Link
              href="/login"
              className="rounded-lg border border-paper-300 bg-white px-5 py-2.5 text-sm font-semibold text-ink-800"
            >
              Sign In as Admin
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Admin Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-forest-800 bg-forest-950 p-6 text-paper-50 sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-signal-500">
            <ShieldCheck className="h-3.5 w-3.5" /> INTERNAL PRODUCTION CONSOLE · ADMIN ONLY
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
            One Queue, Quote to Production
          </h1>
          <p className="mt-1 font-mono text-xs text-paper-400">
            Signed in as {user.email} · Full Pipeline, Server Print Files & Xero Export Access
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busyKey === "xero-csv"}
            onClick={() => handleXeroExport("csv")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-signal-500 px-4 py-2.5 text-xs font-semibold text-white hover:bg-signal-600"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export Xero CSV
          </button>
          <button
            type="button"
            onClick={loadConsoleData}
            className="inline-flex items-center gap-1.5 rounded-lg border border-forest-700 bg-forest-900 px-3.5 py-2.5 text-xs font-semibold text-paper-200 hover:bg-forest-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sync Queue
          </button>
        </div>
      </div>

      {/* Top KPI Strip */}
      {analytics && (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-xl border border-paper-300 bg-paper-50 p-4">
            <div className="font-mono text-[10px] text-ink-500">TOTAL JOBS</div>
            <div className="mt-1 font-display text-2xl font-bold text-ink-950">
              {analytics.summary.totalOrders}
            </div>
          </div>
          <div className="rounded-xl border border-paper-300 bg-paper-50 p-4">
            <div className="font-mono text-[10px] text-ink-500">REVENUE (INC VAT)</div>
            <div className="mt-1 font-mono text-xl font-bold text-forest-900">
              {formatMoney(analytics.summary.revenueIncVat)}
            </div>
          </div>
          <div className="rounded-xl border border-paper-300 bg-paper-50 p-4">
            <div className="font-mono text-[10px] text-ink-500">READY / UNLOCKED</div>
            <div className="mt-1 font-display text-2xl font-bold text-emerald-700">
              {analytics.summary.unlockedOrders}
            </div>
          </div>
          <div className="rounded-xl border border-paper-300 bg-paper-50 p-4">
            <div className="font-mono text-[10px] text-ink-500">LOCKED (AWAITING PROOF)</div>
            <div className="mt-1 font-display text-2xl font-bold text-amber-700">
              {analytics.summary.lockedOrders}
            </div>
          </div>
          <div className="rounded-xl border border-paper-300 bg-paper-50 p-4">
            <div className="font-mono text-[10px] text-ink-500">PRESS FILES GENERATED</div>
            <div className="mt-1 font-display text-2xl font-bold text-signal-600">
              {analytics.summary.generatedProductionFiles}
            </div>
          </div>
          <div className="rounded-xl border border-paper-300 bg-paper-50 p-4">
            <div className="font-mono text-[10px] text-ink-500">USERS</div>
            <div className="mt-1 font-display text-2xl font-bold text-ink-950">
              {analytics.summary.registeredUsers}
            </div>
          </div>
        </div>
      )}

      {banner && (
        <div
          className={`mt-5 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            banner.type === "ok"
              ? "border-emerald-300 bg-emerald-50 text-emerald-950"
              : "border-red-300 bg-red-50 text-red-900"
          }`}
        >
          {banner.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Admin Console Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-paper-300 pb-3">
        {[
          { id: "pipeline", label: "Production Pipeline", icon: Printer },
          { id: "analytics", label: "Reports & Xero", icon: BarChart3 },
          { id: "products", label: "Products & Parameters", icon: Settings },
          { id: "users", label: `Users (${users.length})`, icon: Users },
          { id: "emails", label: `Email Logs (${emailLogs.length})`, icon: Mail },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as AdminTab)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                active
                  ? "bg-forest-900 text-paper-50 shadow-sm"
                  : "bg-paper-200/70 text-ink-700 hover:bg-paper-200"
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {loading ? (
          <div className="rounded-xl border border-paper-300 bg-paper-50 p-10 text-center font-mono text-sm text-ink-500">
            Loading production database...
          </div>
        ) : activeTab === "pipeline" ? (
          <div className="space-y-4">
            {/* Pipeline Stage Strip & Search/Filter Controls (§11) */}
            <div className="rounded-2xl border border-paper-300 bg-paper-50 p-4 shadow-card">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter("ALL");
                    setArchiveOnly(false);
                  }}
                  className={`rounded-md px-3 py-1.5 font-mono text-xs font-semibold ${
                    statusFilter === "ALL" && !archiveOnly
                      ? "bg-forest-900 text-white"
                      : "bg-paper-200 text-ink-700"
                  }`}
                >
                  ALL ({analytics?.summary.totalOrders || orders.length})
                </button>
                {PIPELINE_STAGES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setStatusFilter(st);
                      setArchiveOnly(false);
                    }}
                    className={`rounded-md px-3 py-1.5 font-mono text-xs font-semibold ${
                      statusFilter === st && !archiveOnly
                        ? "bg-signal-500 text-white"
                        : "bg-paper-200 text-ink-700 hover:bg-paper-300"
                    }`}
                  >
                    {st} ({analytics?.byStage?.[st] ?? 0})
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setArchiveOnly(!archiveOnly);
                    setStatusFilter("ALL");
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 font-mono text-xs font-semibold sm:ml-auto ${
                    archiveOnly
                      ? "bg-ink-900 text-white"
                      : "border border-paper-300 bg-white text-ink-700"
                  }`}
                >
                  <Archive className="h-3.5 w-3.5" />
                  Completed Archive
                </button>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-500">
                    Search Jobs
                  </label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Order #, Customer, Product..."
                      className="h-10 w-full rounded-lg border border-paper-300 bg-white pl-9 pr-3 text-xs text-ink-900 focus:border-signal-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-500">
                    Print Division
                  </label>
                  <div className="relative">
                    <Filter className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" />
                    <select
                      value={divisionFilter}
                      onChange={(e) => setDivisionFilter(e.target.value)}
                      className="h-10 w-full appearance-none rounded-lg border border-paper-300 bg-white pl-9 pr-9 text-xs font-medium text-ink-900 focus:border-signal-500 focus:outline-none"
                    >
                      <option value="all">All 6 Divisions</option>
                      <option value="labels-stickers">Labels &amp; Stickers</option>
                      <option value="race-event-numbers">Race &amp; Event Numbers</option>
                      <option value="mtb-boards">MTB Boards</option>
                      <option value="stamps">Stamps</option>
                      <option value="trophies">Trophies</option>
                      <option value="laser-cut-work">Laser-Cut Work</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:col-span-2">
                  <div>
                    <label className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-500">
                      From Date
                    </label>
                    <input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="h-10 w-full rounded-lg border border-paper-300 bg-white px-2.5 font-mono text-xs text-ink-900 focus:border-signal-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-500">
                      To Date
                    </label>
                    <input
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="h-10 w-full rounded-lg border border-paper-300 bg-white px-2.5 font-mono text-xs text-ink-900 focus:border-signal-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Mobile Card Queue (< md) — Zero horizontal clipping on phones */}
            <div className="space-y-3 md:hidden">
              {orders.length === 0 ? (
                <div className="rounded-2xl border border-paper-300 bg-paper-50 p-8 text-center text-xs text-ink-500">
                  No jobs match the current filters.
                </div>
              ) : (
                orders.map((order) => {
                  const fileCount = order.production_files?.length || 0;
                  return (
                    <div
                      key={order.id}
                      className="rounded-2xl border border-paper-300 bg-paper-50 p-4 shadow-card"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono text-sm font-bold text-ink-950">
                            {order.order_number}
                          </div>
                          <div className="font-mono text-[10px] text-ink-500">
                            {order.created_at.slice(0, 10)}
                          </div>
                        </div>
                        <span className="rounded-full bg-forest-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-forest-900">
                          {order.status}
                        </span>
                      </div>

                      <div className="mt-2.5">
                        <div className="font-display text-sm font-bold text-ink-950">
                          {order.product_name}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-ink-600">
                          {order.configuration.widthMm}×{order.configuration.heightMm}mm ·{" "}
                          {order.configuration.quantity} units
                          {order.has_csv_merge ? ` · CSV (${order.csv_row_count})` : ""}
                        </div>
                        <div className="mt-1 text-xs text-ink-600">
                          {order.profiles?.full_name || "Customer"}{" "}
                          <span className="font-mono text-[10px] text-ink-500">
                            ({order.profiles?.email})
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-paper-200 pt-3">
                        {order.production_files_unlocked ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-900">
                            <Unlock className="h-3 w-3" /> UNLOCKED · v
                            {order.approved_proof_version} ({fileCount})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber-900">
                            <Lock className="h-3 w-3" /> LOCKED · v
                            {order.current_proof_version}
                          </span>
                        )}
                        <span className="font-mono text-sm font-bold text-ink-950">
                          {formatMoney(order.total_inc_vat)}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => inspectOrder(order.id)}
                        className="mt-3 w-full rounded-lg bg-forest-900 py-2.5 text-xs font-semibold text-white transition hover:bg-signal-500"
                      >
                        {busyKey === `inspect-${order.id}` ? "Opening Job..." : "Run Job & Files →"}
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Searchable Job Database Table (md+) */}
            <div className="hidden overflow-hidden rounded-2xl border border-paper-300 bg-paper-50 shadow-card md:block">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-paper-300 bg-paper-200/80 font-mono text-[10px] uppercase text-ink-600">
                    <tr>
                      <th className="whitespace-nowrap px-4 py-3">Order / Date</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Product &amp; Specs</th>
                      <th className="whitespace-nowrap px-4 py-3">Pipeline Stage</th>
                      <th className="whitespace-nowrap px-4 py-3">Production Gate</th>
                      <th className="whitespace-nowrap px-4 py-3">Total (inc VAT)</th>
                      <th className="whitespace-nowrap px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-paper-200">
                    {orders.map((order) => {
                      const fileCount = order.production_files?.length || 0;
                      return (
                        <tr key={order.id} className="hover:bg-paper-100/70">
                          <td className="whitespace-nowrap px-4 py-3">
                            <div className="font-mono font-bold text-ink-950">
                              {order.order_number}
                            </div>
                            <div className="font-mono text-[10px] text-ink-500">
                              {order.created_at.slice(0, 10)}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-ink-900">
                              {order.profiles?.full_name || "Customer"}
                            </div>
                            <div className="font-mono text-[10px] text-ink-500">
                              {order.profiles?.email}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-ink-900">{order.product_name}</div>
                            <div className="font-mono text-[10px] text-ink-500">
                              {order.configuration.widthMm}×{order.configuration.heightMm}mm ·{" "}
                              {order.configuration.quantity}u
                              {order.has_csv_merge ? ` · CSV(${order.csv_row_count})` : ""}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <span className="rounded-full bg-forest-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-forest-900">
                              {order.status}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            {order.production_files_unlocked ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-900">
                                <Unlock className="h-3 w-3" /> UNLOCKED · v
                                {order.approved_proof_version} ({fileCount} files)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber-900">
                                <Lock className="h-3 w-3" /> LOCKED · Proof v
                                {order.current_proof_version}
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono font-bold text-ink-950">
                            {formatMoney(order.total_inc_vat)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => inspectOrder(order.id)}
                              className="rounded-md bg-forest-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-signal-500"
                            >
                              {busyKey === `inspect-${order.id}` ? "Opening..." : "Run Job →"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {orders.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center text-ink-500">
                          No jobs match the current filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : activeTab === "analytics" && analytics ? (
          /* Reports & Analytics + Xero Export (§11) */
          <div className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-paper-300 bg-paper-50 p-6 shadow-card">
                <h3 className="font-display text-lg font-bold text-ink-950">
                  Pipeline Stage Distribution
                </h3>
                <div className="mt-4 space-y-3">
                  {PIPELINE_STAGES.map((st) => {
                    const count = analytics.byStage[st] || 0;
                    const pct =
                      analytics.summary.totalOrders > 0
                        ? Math.round((count / analytics.summary.totalOrders) * 100)
                        : 0;
                    return (
                      <div key={st}>
                        <div className="flex justify-between font-mono text-xs">
                          <span className="font-bold text-ink-800">{st}</span>
                          <span className="text-ink-500">
                            {count} jobs ({pct}%)
                          </span>
                        </div>
                        <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-paper-200">
                          <div
                            className="h-full rounded-full bg-forest-800"
                            style={{ width: `${Math.max(pct, count > 0 ? 6 : 0)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-paper-300 bg-paper-50 p-6 shadow-card">
                <h3 className="font-display text-lg font-bold text-ink-950">
                  Division Throughput & Revenue
                </h3>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left font-mono text-xs">
                    <thead className="border-b border-paper-300 text-[10px] uppercase text-ink-500">
                      <tr>
                        <th className="py-2">Division</th>
                        <th className="py-2">Orders</th>
                        <th className="py-2">Units</th>
                        <th className="py-2 text-right">Paid Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-paper-200">
                      {analytics.byDivision.map((d) => (
                        <tr key={d.division}>
                          <td className="py-2.5 font-bold text-ink-900">{d.division}</td>
                          <td className="py-2.5">{d.orders}</td>
                          <td className="py-2.5">{d.units.toLocaleString()}</td>
                          <td className="py-2.5 text-right font-bold text-forest-900">
                            {formatMoney(d.revenueIncVat)}
                          </td>
                        </tr>
                      ))}
                      {analytics.byDivision.length === 0 && (
                        <tr>
                          <td colSpan={4} className="py-6 text-center text-ink-500">
                            No orders recorded yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-paper-300 bg-paper-100 p-4">
                  <div>
                    <div className="font-mono text-xs font-bold text-forest-900">
                      XERO ACCOUNTING EXPORT (§05, §14)
                    </div>
                    <p className="text-xs text-ink-600">
                      Ex-VAT: {formatMoney(analytics.summary.revenueExVat)} · VAT:{" "}
                      {formatMoney(analytics.summary.totalVat)} · Total:{" "}
                      {formatMoney(analytics.summary.revenueIncVat)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleXeroExport("csv")}
                      className="rounded-md bg-forest-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-800"
                    >
                      Xero CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => handleXeroExport("json")}
                      className="rounded-md border border-paper-300 bg-white px-3 py-1.5 text-xs font-semibold text-ink-800"
                    >
                      Xero JSON
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : activeTab === "products" ? (
          /* Parameter-Driven Products & Templates Manager (§03, §04) */
          <div className="grid gap-4 md:grid-cols-2">
            {products.map((prod) => (
              <div
                key={prod.id}
                className="rounded-2xl border border-paper-300 bg-paper-50 p-5 shadow-card"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] font-bold uppercase text-signal-600">
                      {prod.divisions?.name} · Account #{prod.xero_account_code}
                    </span>
                    <h3 className="font-display text-lg font-bold text-ink-950">{prod.name}</h3>
                  </div>
                  <span className="rounded bg-forest-100 px-2 py-0.5 font-mono text-[10px] font-bold text-forest-900">
                    {prod.templates?.length || 0} template(s)
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block font-mono text-[10px] font-semibold uppercase text-ink-500">
                      Setup Fee (£)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      defaultValue={prod.base_setup_fee}
                      onBlur={(e) =>
                        handleUpdateProduct(prod, { base_setup_fee: Number(e.target.value) })
                      }
                      className="h-9 w-full rounded-lg border border-paper-300 bg-white px-3 font-mono text-xs font-semibold text-ink-950 focus:border-signal-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] font-semibold uppercase text-ink-500">
                      Unit Rate (£)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      defaultValue={prod.base_unit_rate}
                      onBlur={(e) =>
                        handleUpdateProduct(prod, { base_unit_rate: Number(e.target.value) })
                      }
                      className="h-9 w-full rounded-lg border border-paper-300 bg-white px-3 font-mono text-xs font-semibold text-ink-950 focus:border-signal-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] font-semibold uppercase text-ink-500">
                      Bleed (mm)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      defaultValue={prod.bleed_mm}
                      onBlur={(e) =>
                        handleUpdateProduct(prod, { bleed_mm: Number(e.target.value) })
                      }
                      className="h-9 w-full rounded-lg border border-paper-300 bg-white px-3 font-mono text-xs font-semibold text-ink-950 focus:border-signal-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-paper-200 pt-3 font-mono text-[11px] text-ink-600">
                  <span>
                    Bounds: {prod.min_width_mm}–{prod.max_width_mm} × {prod.min_height_mm}–
                    {prod.max_height_mm}mm · {prod.dpi} DPI
                  </span>
                  <label className="inline-flex items-center gap-1.5 font-semibold">
                    <input
                      type="checkbox"
                      checked={prod.supports_csv_merge}
                      onChange={(e) =>
                        handleUpdateProduct(prod, { supports_csv_merge: e.target.checked })
                      }
                      className="accent-signal-500"
                    />
                    CSV Merge
                  </label>
                </div>
              </div>
            ))}
          </div>
        ) : activeTab === "users" ? (
          /* User Management (§03, §15) — Mobile Cards + Desktop Table */
          <div>
            <div className="space-y-3 md:hidden">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="rounded-2xl border border-paper-300 bg-paper-50 p-4 shadow-card"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-ink-950">{u.full_name || "—"}</div>
                      <div className="truncate font-mono text-[11px] text-ink-500">{u.email}</div>
                      {u.company_name && (
                        <div className="mt-0.5 text-xs text-ink-600">{u.company_name}</div>
                      )}
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                        u.role === "admin"
                          ? "bg-signal-100 text-signal-700"
                          : "bg-forest-100 text-forest-900"
                      }`}
                    >
                      {u.role.toUpperCase()}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-paper-200 pt-3 font-mono text-xs">
                    <span className="text-ink-600">{u.order_count} orders</span>
                    <span className="font-bold text-ink-950">{formatMoney(u.total_spend)}</span>
                  </div>
                  <button
                    type="button"
                    disabled={u.id === user.id || busyKey === `role-${u.id}`}
                    onClick={() => handleToggleUserRole(u)}
                    className="mt-3 w-full rounded-lg border border-paper-300 bg-white py-2 text-xs font-semibold text-ink-800 hover:border-signal-500 disabled:opacity-40"
                  >
                    {u.role === "admin" ? "Demote to Customer" : "Promote to Admin"}
                  </button>
                </div>
              ))}
            </div>

            <div className="hidden overflow-hidden rounded-2xl border border-paper-300 bg-paper-50 shadow-card md:block">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-paper-300 bg-paper-200/80 font-mono text-[10px] uppercase text-ink-600">
                    <tr>
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Company</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Orders</th>
                      <th className="px-4 py-3">Paid Spend</th>
                      <th className="px-4 py-3 text-right">Role Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-paper-200">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-ink-950">{u.full_name || "—"}</div>
                          <div className="font-mono text-[10px] text-ink-500">{u.email}</div>
                        </td>
                        <td className="px-4 py-3 text-ink-700">{u.company_name || "—"}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                              u.role === "admin"
                                ? "bg-signal-100 text-signal-700"
                                : "bg-forest-100 text-forest-900"
                            }`}
                          >
                            {u.role.toUpperCase()}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono">{u.order_count}</td>
                        <td className="px-4 py-3 font-mono font-semibold">
                          {formatMoney(u.total_spend)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={u.id === user.id || busyKey === `role-${u.id}`}
                            onClick={() => handleToggleUserRole(u)}
                            className="rounded-md border border-paper-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-ink-800 hover:border-signal-500 disabled:opacity-40"
                          >
                            {u.role === "admin" ? "Demote to Customer" : "Promote to Admin"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          /* Email Notification Audit Logs (§13) — Mobile Cards + Desktop Table */
          <div>
            <div className="space-y-3 md:hidden">
              {emailLogs.length === 0 ? (
                <div className="rounded-2xl border border-paper-300 bg-paper-50 p-8 text-center text-xs text-ink-500">
                  No email events dispatched yet.
                </div>
              ) : (
                emailLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-2xl border border-paper-300 bg-paper-50 p-4 shadow-card"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold text-forest-900">
                        {log.event_type}
                      </span>
                      <span className="rounded bg-paper-200 px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-800">
                        {log.status.toUpperCase()}
                      </span>
                    </div>
                    <div className="mt-1.5 text-xs font-semibold text-ink-950">{log.subject}</div>
                    <p className="mt-1 text-[11px] text-ink-600">{log.body_preview}</p>
                    <div className="mt-2.5 flex items-center justify-between border-t border-paper-200 pt-2 font-mono text-[10px] text-ink-500">
                      <span className="truncate">{log.recipient_email}</span>
                      <span className="shrink-0">{new Date(log.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="hidden overflow-hidden rounded-2xl border border-paper-300 bg-paper-50 shadow-card md:block">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-paper-300 bg-paper-200/80 font-mono text-[10px] uppercase text-ink-600">
                    <tr>
                      <th className="px-4 py-3">Timestamp</th>
                      <th className="px-4 py-3">Event</th>
                      <th className="px-4 py-3">Recipient</th>
                      <th className="px-4 py-3">Subject</th>
                      <th className="px-4 py-3">Delivery</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-paper-200">
                    {emailLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-[10px] text-ink-500">
                          {new Date(log.created_at).toLocaleString()}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-[10px] font-bold text-forest-900">
                          {log.event_type}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px]">{log.recipient_email}</td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-ink-900">{log.subject}</div>
                          <div className="max-w-md truncate text-[11px] text-ink-500">
                            {log.body_preview}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span className="rounded bg-paper-200 px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-800">
                            {log.status.toUpperCase()} ({log.provider})
                          </span>
                        </td>
                      </tr>
                    ))}
                    {emailLogs.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-ink-500">
                          No email events dispatched yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Job Inspector Modal — Pipeline Controls & Production File Downloads (§11) */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/65 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-paper-300 bg-paper-50 shadow-elevated">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-forest-800 bg-forest-950 px-6 py-4 text-paper-50">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-widest text-signal-500">
                  JOB INSPECTOR · {selectedOrder.division_slug.toUpperCase()}
                </div>
                <h2 className="font-display text-xl font-bold text-white">
                  {selectedOrder.order_number} — {selectedOrder.product_name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-md p-1.5 text-paper-300 hover:bg-forest-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-6 p-6">
              {/* Stage Pipeline Advancer */}
              <div className="rounded-xl border border-paper-300 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold uppercase text-ink-700">
                    Advance Pipeline Stage (Current: {selectedOrder.status})
                  </span>
                  {selectedOrder.production_files_unlocked ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-900">
                      <Unlock className="h-3.5 w-3.5" /> Approval Gate Unlocked (v
                      {selectedOrder.approved_proof_version})
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-900">
                      <Lock className="h-3.5 w-3.5" /> Approval Gate Locked
                    </span>
                  )}
                </div>

                <input
                  type="text"
                  value={stageNote}
                  onChange={(e) => setStageNote(e.target.value)}
                  placeholder="Optional production floor note (sent in status email)..."
                  className="mt-3 w-full rounded-lg border border-paper-300 px-3 py-2 text-xs"
                />

                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-6">
                  {PIPELINE_STAGES.map((st) => {
                    const isCurrent = selectedOrder.status === st;
                    const lockedStage =
                      (st === "PRODUCTION" || st === "COMPLETED") &&
                      !selectedOrder.production_files_unlocked;
                    return (
                      <button
                        key={st}
                        type="button"
                        disabled={isCurrent || busyKey === `stage-${st}`}
                        onClick={() => handleAdvanceStage(selectedOrder.id, st)}
                        className={`rounded-lg px-2.5 py-2 font-mono text-[11px] font-bold transition ${
                          isCurrent
                            ? "bg-signal-500 text-white"
                            : lockedStage
                              ? "border border-amber-300 bg-amber-50 text-amber-800 opacity-75"
                              : "border border-paper-300 bg-paper-100 text-ink-800 hover:border-forest-900 hover:bg-forest-900 hover:text-white"
                        }`}
                      >
                        {st}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Server-Side Production Files Download Panel (§07, §11) */}
              <div className="rounded-xl border border-forest-800 bg-forest-950 p-5 text-paper-50">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-widest text-signal-500">
                      SERVER-SIDE PRINT-READY OUTPUTS (ADMIN ONLY)
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-emerald-300">
                      {selectedOrder.output_folder_name ||
                        "Folder created upon proof approval (OrderID_ProductType_Date_Output)"}
                    </div>
                  </div>

                  {selectedOrder.production_files_unlocked && (
                    <button
                      type="button"
                      disabled={busyKey === `regen-${selectedOrder.id}`}
                      onClick={() => handleRegenerateFiles(selectedOrder.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-signal-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-signal-600 disabled:opacity-60"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      {busyKey === `regen-${selectedOrder.id}`
                        ? "Rendering 300 DPI Files..."
                        : "Regenerate PDF / PNG / CSV"}
                    </button>
                  )}
                </div>

                {!selectedOrder.production_files_unlocked ? (
                  <div className="mt-4 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-950/50 p-4 text-xs text-amber-200">
                    <Lock className="h-4 w-4 shrink-0" />
                    Print-ready files are locked until the customer approves a proof revision.
                  </div>
                ) : (selectedOrder.production_files || []).length === 0 ? (
                  <div className="mt-4 rounded-lg border border-forest-800 bg-forest-900/60 p-4 text-xs text-paper-300">
                    No files persisted yet. Click <strong>Regenerate PDF / PNG / CSV</strong> above
                    to run the server-side print engine now.
                  </div>
                ) : (
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {(selectedOrder.production_files || []).map((f) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-forest-800 bg-forest-900/80 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-mono text-xs font-semibold text-white">
                            {f.file_name}
                          </div>
                          <div className="font-mono text-[10px] text-paper-400">
                            {f.file_type.toUpperCase()} · {f.dpi} DPI · +{f.bleed_mm}mm bleed ·{" "}
                            {Math.max(1, Math.round(f.file_size_bytes / 1024))} KB
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={busyKey === `dl-${f.id}`}
                          onClick={() => handleDownloadProductionFile(f)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-md bg-paper-50 px-2.5 py-1.5 font-mono text-[11px] font-bold text-ink-950 hover:bg-signal-500 hover:text-white"
                        >
                          {f.file_type === "csv_zip" ? (
                            <FileArchive className="h-3.5 w-3.5" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
                          )}
                          Pull
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Specs & Approval Audit Trail */}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-paper-300 bg-white p-4 text-xs">
                  <div className="font-mono text-[10px] font-bold uppercase text-ink-500">
                    CONFIGURATION & ACCOUNTING
                  </div>
                  <dl className="mt-2 space-y-1.5 font-mono">
                    <div className="flex justify-between">
                      <dt className="text-ink-500">Customer:</dt>
                      <dd className="font-semibold text-ink-950">
                        {selectedOrder.profiles?.full_name} ({selectedOrder.profiles?.email})
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-ink-500">Dimensions:</dt>
                      <dd>
                        {selectedOrder.configuration.widthMm} ×{" "}
                        {selectedOrder.configuration.heightMm}mm ({selectedOrder.configuration.orientation})
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-ink-500">Material:</dt>
                      <dd>{selectedOrder.configuration.materialName}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-ink-500">Quantity:</dt>
                      <dd>{selectedOrder.configuration.quantity} units</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-ink-500">Xero Invoice:</dt>
                      <dd className="font-semibold text-forest-900">
                        {selectedOrder.invoice_number} ({selectedOrder.accounting_sync_status})
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="rounded-xl border border-paper-300 bg-white p-4 text-xs">
                  <div className="font-mono text-[10px] font-bold uppercase text-ink-500">
                    PROOF APPROVAL LOGS
                  </div>
                  <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto">
                    {(selectedOrder.proof_approval_logs || []).map((log) => (
                      <div key={log.id} className="rounded bg-paper-100 px-2.5 py-1.5 font-mono text-[10px]">
                        <span className="font-bold text-forest-900">
                          v{log.version_number} {log.action.toUpperCase()}
                        </span>{" "}
                        · {log.actor_email} · {new Date(log.created_at).toLocaleString()}
                        {log.comment && <div className="text-ink-600">{log.comment}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

