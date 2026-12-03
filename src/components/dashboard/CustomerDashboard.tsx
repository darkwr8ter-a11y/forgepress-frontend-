"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  FileEdit,
  History,
  Layers,
  Lock,
  Mail,
  Package,
  RefreshCw,
  ShieldCheck,
  Trash2,
  User,
  AlertCircle,
  CreditCard,
  Plus,
  ArrowUpRight,
  Sparkles,
  Tag,
  Hash,
  Bike,
  Stamp,
  Trophy,
  Scissors,
  Building2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { apiDownloadBlob, apiFetch } from "@/lib/api";
import { formatMoney } from "@/lib/pricingClient";
import {
  OrderProof,
  OrderRecord,
  PIPELINE_STAGES,
  SavedDesignRecord,
  UserProfile,
} from "@/lib/types";

type CustomerTab = "orders" | "proofs" | "designs" | "invoices" | "profile";

interface EmailNotification {
  id: string;
  order_id: string | null;
  event_type: string;
  subject: string;
  body_preview: string;
  status: string;
  created_at: string;
}

const QUICK_START_DIVISIONS = [
  {
    name: "Labels & Stickers",
    slug: "custom-vinyl-labels",
    tag: "3mm Bleed · Vinyl",
    accent: "#D9532F",
    icon: Tag,
  },
  {
    name: "Race & Event Bibs",
    slug: "tyvek-race-bibs",
    tag: "CSV Variable-Data",
    accent: "#1A302A",
    icon: Hash,
  },
  {
    name: "MTB Boards",
    slug: "mtb-handlebar-plate",
    tag: "0.7mm Rigid Plate",
    accent: "#2F584D",
    icon: Bike,
  },
  {
    name: "Stamps",
    slug: "custom-rubber-stamp",
    tag: "600 DPI Laser Die",
    accent: "#8A4B2A",
    icon: Stamp,
  },
  {
    name: "Trophies",
    slug: "custom-engraved-trophy",
    tag: "Acrylic & Walnut",
    accent: "#B57614",
    icon: Trophy,
  },
  {
    name: "Laser-Cut Work",
    slug: "custom-laser-cut-panel",
    tag: "±0.15mm Precision",
    accent: "#3C434F",
    icon: Scissors,
  },
];

function getInitials(name?: string, email?: string) {
  const source = (name || email || "U").trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export function CustomerDashboard() {
  const { user, loading: authLoading, refreshProfile } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [activeTab, setActiveTab] = useState<CustomerTab>("orders");
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [designs, setDesigns] = useState<SavedDesignRecord[]>([]);
  const [notifications, setNotifications] = useState<EmailNotification[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Proof revision / change request local state
  const [changeOrderId, setChangeOrderId] = useState<string | null>(null);
  const [changeProofId, setChangeProofId] = useState<string | null>(null);
  const [changeNotes, setChangeNotes] = useState("");
  const [revisionOrderId, setRevisionOrderId] = useState<string | null>(null);
  const [revisionNote, setRevisionNote] = useState("");
  const [revisionHeadline, setRevisionHeadline] = useState("");

  // Profile form state
  const [profileForm, setProfileForm] = useState({
    full_name: "",
    company_name: "",
    phone: "",
    line1: "",
    city: "",
    postal_code: "",
    country: "United Kingdom",
  });

  const loadAll = useCallback(async () => {
    setLoadingData(true);
    try {
      const [ordRes, desRes, profRes, notifRes] = await Promise.all([
        apiFetch<{ orders: OrderRecord[] }>("/api/v1/orders", {}, true),
        apiFetch<{ designs: SavedDesignRecord[] }>("/api/v1/designs", {}, true),
        apiFetch<{ profile: UserProfile }>("/api/v1/profile", {}, true),
        apiFetch<{ notifications: EmailNotification[] }>(
          "/api/v1/profile/notifications",
          {},
          true
        ),
      ]);
      setOrders(ordRes.orders || []);
      setDesigns(desRes.designs || []);
      setNotifications(notifRes.notifications || []);

      if (profRes.profile) {
        setProfileForm({
          full_name: profRes.profile.full_name || "",
          company_name: profRes.profile.company_name || "",
          phone: profRes.profile.phone || "",
          line1: profRes.profile.billing_address?.line1 || "",
          city: profRes.profile.billing_address?.city || "",
          postal_code: profRes.profile.billing_address?.postal_code || "",
          country: profRes.profile.billing_address?.country || "United Kingdom",
        });
      }
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to load dashboard data.",
      });
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    const paidOrderId = searchParams.get("paid_order");
    const sessionId = searchParams.get("session_id");
    if (paidOrderId && user) {
      apiFetch(
        `/api/v1/orders/${paidOrderId}/pay`,
        { method: "POST", body: JSON.stringify({ stripeSessionId: sessionId }) },
        true
      )
        .then(() => {
          setBanner({
            type: "ok",
            text: "Payment confirmed! Review and approve Proof v1 below to unlock production.",
          });
          setActiveTab("proofs");
          loadAll();
        })
        .catch(() => {});
    } else if (searchParams.get("checkout") === "success") {
      setBanner({
        type: "ok",
        text: "Order paid and Proof v1 created! Approve your proof under Active Proofs to release to production.",
      });
      setActiveTab("proofs");
    }
  }, [searchParams, user, loadAll]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
      return;
    }
    if (user) {
      loadAll();
    }
  }, [authLoading, user, router, loadAll]);

  async function handleApproveProof(orderId: string, proofId: string, version: number) {
    setBanner(null);
    setActionBusy(`approve-${proofId}`);
    try {
      await apiFetch(
        `/api/v1/orders/${orderId}/proofs/${proofId}/approve`,
        {
          method: "POST",
          body: JSON.stringify({ comment: `Customer approved proof v${version} for production.` }),
        },
        true
      );
      setBanner({
        type: "ok",
        text: `Proof v${version} approved! Production files are now unlocked and your job has moved to PRODUCTION.`,
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Could not approve proof.",
      });
    } finally {
      setActionBusy(null);
    }
  }

  async function handleRequestChanges(e: React.FormEvent) {
    e.preventDefault();
    if (!changeOrderId || !changeProofId || !changeNotes.trim()) return;
    setBanner(null);
    setActionBusy(`change-${changeProofId}`);
    try {
      await apiFetch(
        `/api/v1/orders/${changeOrderId}/proofs/${changeProofId}/request-changes`,
        { method: "POST", body: JSON.stringify({ notes: changeNotes.trim() }) },
        true
      );
      setChangeOrderId(null);
      setChangeProofId(null);
      setChangeNotes("");
      setBanner({
        type: "ok",
        text: "Change request logged. You can now submit a revised proof (v2+) directly below.",
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to submit change request.",
      });
    } finally {
      setActionBusy(null);
    }
  }

  async function handleSubmitRevisedProof(order: OrderRecord) {
    setBanner(null);
    setActionBusy(`revise-${order.id}`);
    try {
      const latestProof = [...(order.order_proofs || [])].sort(
        (a, b) => b.version_number - a.version_number
      )[0];

      let updatedDesign = latestProof?.design_json ? { ...latestProof.design_json } : null;
      if (updatedDesign && revisionHeadline.trim() && Array.isArray(updatedDesign.elements)) {
        updatedDesign = {
          ...updatedDesign,
          elements: updatedDesign.elements.map((el, idx) =>
            idx === 0 && el.type === "text" ? { ...el, text: revisionHeadline.trim() } : el
          ),
        };
      }

      await apiFetch(
        `/api/v1/orders/${order.id}/proofs`,
        {
          method: "POST",
          body: JSON.stringify({
            designMode: latestProof?.design_mode || "designer",
            designJson: updatedDesign,
            uploadedFileName: latestProof?.uploaded_file_name || null,
            uploadedFileMime: latestProof?.uploaded_file_mime || null,
            previewSvg: latestProof?.preview_svg || null,
            preflightScore: latestProof?.preflight_score ?? 100,
            preflightChecks: latestProof?.preflight_checks ?? [],
            note: revisionNote.trim() || "Revised artwork proof submitted for final approval.",
          }),
        },
        true
      );

      setRevisionOrderId(null);
      setRevisionNote("");
      setRevisionHeadline("");
      setBanner({
        type: "ok",
        text: `Proof v${order.current_proof_version + 1} created for ${order.order_number}! Review and approve when ready.`,
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Could not submit revised proof.",
      });
    } finally {
      setActionBusy(null);
    }
  }

  async function handlePayOrder(orderId: string) {
    setBanner(null);
    setActionBusy(`pay-${orderId}`);
    try {
      await apiFetch(
        `/api/v1/orders/${orderId}/pay`,
        { method: "POST", body: JSON.stringify({}) },
        true
      );
      setBanner({
        type: "ok",
        text: "Payment confirmed! Your proof is now active for review and approval.",
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Payment failed.",
      });
    } finally {
      setActionBusy(null);
    }
  }

  async function handleOneClickReorder(order: OrderRecord) {
    setBanner(null);
    setActionBusy(`reorder-${order.id}`);
    try {
      const res = await apiFetch<{ order: OrderRecord }>(
        `/api/v1/orders/${order.id}/reorder`,
        { method: "POST", body: JSON.stringify({ quantity: order.configuration.quantity }) },
        true
      );
      setBanner({
        type: "ok",
        text: `One-click reorder created (${res.order.order_number}) from your saved artwork! Complete payment to move straight to proofing.`,
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Reorder failed.",
      });
    } finally {
      setActionBusy(null);
    }
  }

  async function handleDownloadInvoice(order: OrderRecord) {
    setActionBusy(`inv-${order.id}`);
    try {
      await apiDownloadBlob(
        `/api/v1/orders/${order.id}/invoice`,
        `${order.invoice_number || order.order_number}.pdf`
      );
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Could not download invoice.",
      });
    } finally {
      setActionBusy(null);
    }
  }

  async function handleDeleteDesign(designId: string) {
    setActionBusy(`del-${designId}`);
    try {
      await apiFetch(`/api/v1/designs/${designId}`, { method: "DELETE" }, true);
      setDesigns((prev) => prev.filter((d) => d.id !== designId));
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Could not delete design.",
      });
    } finally {
      setActionBusy(null);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setActionBusy("save-profile");
    try {
      await apiFetch(
        "/api/v1/profile",
        {
          method: "PATCH",
          body: JSON.stringify({
            full_name: profileForm.full_name,
            company_name: profileForm.company_name,
            phone: profileForm.phone,
            billing_address: {
              line1: profileForm.line1,
              city: profileForm.city,
              postal_code: profileForm.postal_code,
              country: profileForm.country,
            },
          }),
        },
        true
      );
      await refreshProfile();
      setBanner({ type: "ok", text: "Account profile updated." });
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Profile update failed.",
      });
    } finally {
      setActionBusy(null);
    }
  }

  if (authLoading || !user) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-20 text-center font-mono text-sm text-ink-500">
        Loading your studio workspace...
      </div>
    );
  }

  const pendingProofOrders = orders.filter(
    (o) => !o.production_files_unlocked && o.status !== "COMPLETED"
  );
  const approvedOrders = orders.filter((o) => o.production_files_unlocked);

  const navItems: Array<{
    id: CustomerTab;
    label: string;
    shortLabel: string;
    count?: number;
    accentBadge?: boolean;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "orders", label: "Orders & Reorder", shortLabel: "Orders", count: orders.length, icon: Package },
    {
      id: "proofs",
      label: "Active Proofs",
      shortLabel: "Proofs",
      count: pendingProofOrders.length || orders.length,
      accentBadge: pendingProofOrders.length > 0,
      icon: FileCheck2,
    },
    { id: "designs", label: "Saved Designs", shortLabel: "Designs", count: designs.length, icon: Layers },
    { id: "invoices", label: "Invoices & Receipts", shortLabel: "Invoices", count: orders.length, icon: Download },
    { id: "profile", label: "Account & Alerts", shortLabel: "Account", icon: User },
  ];

  return (
    <div className="min-h-[82vh] bg-paper-100 pb-16">
      {/* Top Studio Hero Band */}
      <div className="relative overflow-hidden border-b border-paper-300 bg-forest-950 text-paper-50">
        <div className="pointer-events-none absolute inset-0 opacity-15 bg-drafting-grid" />
        <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-forest-700 bg-forest-900 font-display text-lg font-bold text-signal-500 shadow-inner">
                {getInitials(user.full_name, user.email)}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-forest-700 bg-forest-900 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-paper-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Customer Account
                  </span>
                  {user.company_name && (
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-paper-400">
                      <Building2 className="h-3 w-3" /> {user.company_name}
                    </span>
                  )}
                </div>
                <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  {user.full_name || user.email.split("@")[0]}&apos;s Print Workspace
                </h1>
                <p className="mt-0.5 font-mono text-xs text-paper-400">{user.email}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/configure/tyvek-race-bibs"
                className="inline-flex items-center gap-2 rounded-lg bg-signal-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-signal-600"
              >
                <Plus className="h-4 w-4" />
                Start New Print Job
              </Link>
              <button
                type="button"
                onClick={loadAll}
                className="inline-flex items-center gap-1.5 rounded-lg border border-forest-700 bg-forest-900/80 px-3.5 py-2.5 text-xs font-semibold text-paper-200 transition hover:border-paper-400 hover:bg-forest-800"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? "animate-spin" : ""}`} />
                Sync
              </button>
            </div>
          </div>

          {/* Elevated Metric Cards overlapping cleanly */}
          <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => setActiveTab("orders")}
              className="group rounded-xl border border-forest-800 bg-forest-900/70 p-4 text-left backdrop-blur transition hover:border-forest-600 hover:bg-forest-900"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-paper-400">
                  Total Orders
                </span>
                <Package className="h-4 w-4 text-paper-400 group-hover:text-white" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-display text-3xl font-bold text-white">{orders.length}</span>
                <span className="font-mono text-[11px] text-paper-400">jobs tracked</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("proofs")}
              className="group rounded-xl border border-forest-800 bg-forest-900/70 p-4 text-left backdrop-blur transition hover:border-signal-500/70 hover:bg-forest-900"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-paper-400">
                  Proofs Pending
                </span>
                <FileCheck2 className="h-4 w-4 text-signal-500" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-display text-3xl font-bold text-signal-500">
                  {pendingProofOrders.length}
                </span>
                <span className="font-mono text-[11px] text-paper-400">awaiting sign-off</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("designs")}
              className="group rounded-xl border border-forest-800 bg-forest-900/70 p-4 text-left backdrop-blur transition hover:border-forest-600 hover:bg-forest-900"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-paper-400">
                  Saved Designs
                </span>
                <Layers className="h-4 w-4 text-paper-300" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-display text-3xl font-bold text-white">{designs.length}</span>
                <span className="font-mono text-[11px] text-paper-400">1-click ready</span>
              </div>
            </button>

            <div className="rounded-xl border border-forest-800 bg-forest-900/70 p-4 text-left backdrop-blur">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-paper-400">
                  Approved &amp; In Press
                </span>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-display text-3xl font-bold text-emerald-400">
                  {approvedOrders.length}
                </span>
                <span className="font-mono text-[11px] text-paper-400">released to floor</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Workspace Body */}
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {banner && (
          <div
            className={`mb-6 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-sm ${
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

        {/* Two-column Workspace Shell on Desktop: Left Sidebar Nav + Right Content */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Navigation Rail (Horizontal scrollable pills on mobile, sticky rail on lg+) */}
          <aside className="lg:col-span-3">
            <div className="sticky top-20 space-y-4">
              <nav className="flex gap-1.5 overflow-x-auto rounded-2xl border border-paper-300 bg-paper-50 p-2 shadow-card lg:flex-col">
                {navItems.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex shrink-0 items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition sm:text-sm ${
                        active
                          ? "bg-forest-900 text-paper-50 shadow-sm"
                          : "text-ink-700 hover:bg-paper-200/70 hover:text-ink-950"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 ${active ? "text-signal-500" : "text-ink-500"}`}
                        />
                        <span className="hidden sm:inline">{tab.label}</span>
                        <span className="sm:hidden">{tab.shortLabel}</span>
                      </span>
                      {typeof tab.count === "number" && (
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                            active
                              ? "bg-white/15 text-white"
                              : tab.accentBadge
                                ? "bg-signal-100 text-signal-700"
                                : "bg-paper-200 text-ink-600"
                          }`}
                        >
                          {tab.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              {/* Compact Role & Privacy Guarantee Card */}
              <div className="hidden rounded-2xl border border-paper-300 bg-paper-50 p-4 lg:block">
                <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider text-forest-900">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Approval-Gated Printing
                </div>
                <p className="mt-2 text-xs leading-relaxed text-ink-600">
                  Nothing hits the press until you approve your exact proof version. Every past
                  design stays saved here for instant 1-click reorders.
                </p>
                <Link
                  href="/#calculator"
                  className="mt-3 inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-signal-600 hover:underline"
                >
                  Open Price Calculator <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </aside>

          {/* Right Main Workspace Panel */}
          <div className="lg:col-span-9">
            {loadingData ? (
              <div className="rounded-2xl border border-paper-300 bg-paper-50 p-12 text-center shadow-card">
                <RefreshCw className="mx-auto h-6 w-6 animate-spin text-signal-500" />
                <p className="mt-3 font-mono text-xs text-ink-500">
                  Syncing orders, proofs, and saved designs...
                </p>
              </div>
            ) : activeTab === "orders" ? (
              orders.length === 0 ? (
                /* Rich Boutique-Industrial Quick-Launch Empty State */
                <div className="space-y-6">
                  <div className="overflow-hidden rounded-2xl border border-paper-300 bg-paper-50 shadow-card">
                    <div className="border-b border-paper-200 bg-drafting-grid px-6 py-7">
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-signal-100 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-signal-700">
                        <Sparkles className="h-3.5 w-3.5" /> Ready to Start
                      </div>
                      <h2 className="mt-3 font-display text-2xl font-bold text-ink-950">
                        Start your first print job across any division
                      </h2>
                      <p className="mt-1.5 max-w-xl text-sm text-ink-600">
                        Pick a division below to configure exact mm dimensions, design inside the
                        safe print zone (or upload a CSV for race bibs), and approve your proof.
                      </p>

                      {/* 3-Step Mini Flow */}
                      <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
                        {[
                          { n: "01", title: "Configure & Price", desc: "Dynamic mm size + volume breaks" },
                          { n: "02", title: "Design or CSV", desc: "Safe-zone editor or file upload" },
                          { n: "03", title: "Approve Proof", desc: "Unlocks 300 DPI press files" },
                        ].map((s) => (
                          <div
                            key={s.n}
                            className="rounded-xl border border-paper-300 bg-paper-50/95 px-3.5 py-2.5"
                          >
                            <span className="font-mono text-[10px] font-bold text-signal-600">
                              STEP {s.n}
                            </span>
                            <div className="text-xs font-bold text-ink-950">{s.title}</div>
                            <div className="text-[11px] text-ink-500">{s.desc}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* 6-Division Quick-Launch Tiles */}
                    <div className="p-6">
                      <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-ink-500">
                        Choose a Print Division
                      </div>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {QUICK_START_DIVISIONS.map((div) => {
                          const Icon = div.icon;
                          return (
                            <Link
                              key={div.slug}
                              href={`/configure/${div.slug}`}
                              className="group relative flex items-center justify-between overflow-hidden rounded-xl border border-paper-300 bg-white p-4 transition hover:-translate-y-0.5 hover:border-ink-900 hover:shadow-md"
                            >
                              <div
                                className="absolute inset-y-0 left-0 w-1"
                                style={{ backgroundColor: div.accent }}
                              />
                              <div className="flex items-center gap-3 pl-1">
                                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-paper-100 text-ink-800 transition group-hover:bg-forest-900 group-hover:text-white">
                                  <Icon className="h-4 w-4" />
                                </div>
                                <div>
                                  <div className="text-sm font-bold text-ink-950 group-hover:text-signal-600">
                                    {div.name}
                                  </div>
                                  <div className="font-mono text-[10px] text-ink-500">
                                    {div.tag}
                                  </div>
                                </div>
                              </div>
                              <ArrowUpRight className="h-4 w-4 text-ink-400 transition group-hover:translate-x-0.5 group-hover:text-signal-600" />
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((order) => {
                    const stageIdx = PIPELINE_STAGES.indexOf(order.status);
                    return (
                      <div
                        key={order.id}
                        className="overflow-hidden rounded-2xl border border-paper-300 bg-paper-50 shadow-card transition hover:border-ink-400"
                      >
                        <div className="p-5">
                          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-sm font-bold text-ink-950">
                                  {order.order_number}
                                </span>
                                <span className="rounded-full bg-forest-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-forest-900">
                                  {order.status}
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                                    order.payment_status === "paid"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : "bg-amber-100 text-amber-800"
                                  }`}
                                >
                                  {order.payment_status.toUpperCase()}
                                </span>
                                {order.has_csv_merge && (
                                  <span className="rounded-full bg-signal-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-signal-700">
                                    CSV MERGE · {order.csv_row_count} ROWS
                                  </span>
                                )}
                              </div>
                              <h3 className="mt-2 font-display text-lg font-bold text-ink-950">
                                {order.product_name}
                              </h3>
                              <p className="mt-0.5 font-mono text-xs text-ink-500">
                                {order.configuration.widthMm}×{order.configuration.heightMm}mm ·{" "}
                                {order.configuration.materialName} ·{" "}
                                {order.configuration.quantity.toLocaleString()} units ·{" "}
                                {order.created_at.slice(0, 10)}
                              </p>
                            </div>

                            <div className="text-left sm:text-right">
                              <div className="font-mono text-xl font-bold text-ink-950">
                                {formatMoney(order.total_inc_vat)}
                              </div>
                              <div className="font-mono text-[11px] text-ink-500">
                                inc VAT ({formatMoney(order.unit_price_ex_vat)}/u ex VAT)
                              </div>
                            </div>
                          </div>

                          {/* Visual 6-Stage Pipeline Tracker */}
                          <div className="mt-4 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                            {PIPELINE_STAGES.map((st, idx) => (
                              <div
                                key={st}
                                className={`rounded-md px-2 py-1.5 text-center font-mono text-[10px] font-bold ${
                                  idx < stageIdx
                                    ? "bg-forest-900 text-paper-50"
                                    : idx === stageIdx
                                      ? "bg-signal-500 text-white shadow-sm"
                                      : "bg-paper-200/80 text-ink-500"
                                }`}
                              >
                                {st}
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Footer Action Strip */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-paper-200 bg-paper-100/70 px-5 py-3">
                          <div className="font-mono text-xs">
                            {order.production_files_unlocked ? (
                              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Proof v
                                {order.approved_proof_version} Approved · Released to Press
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                                <Lock className="h-3.5 w-3.5" /> Proof v
                                {order.current_proof_version} Pending Your Approval
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {order.payment_status !== "paid" && (
                              <button
                                type="button"
                                disabled={actionBusy === `pay-${order.id}`}
                                onClick={() => handlePayOrder(order.id)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-signal-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-signal-600"
                              >
                                <CreditCard className="h-3.5 w-3.5" />
                                Complete Payment
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setActiveTab("proofs")}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-paper-300 bg-white px-3 py-1.5 text-xs font-semibold text-ink-800 hover:border-ink-500"
                            >
                              <FileCheck2 className="h-3.5 w-3.5" />
                              Proof v{order.current_proof_version}
                            </button>
                            <button
                              type="button"
                              disabled={actionBusy === `reorder-${order.id}`}
                              onClick={() => handleOneClickReorder(order)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-forest-900 px-3 py-1.5 text-xs font-semibold text-paper-50 hover:bg-forest-800"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              {actionBusy === `reorder-${order.id}`
                                ? "Reordering..."
                                : "1-Click Reorder"}
                            </button>
                            <button
                              type="button"
                              disabled={actionBusy === `inv-${order.id}`}
                              onClick={() => handleDownloadInvoice(order)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-paper-300 bg-white px-3 py-1.5 text-xs font-semibold text-ink-800 hover:border-ink-500"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Invoice
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : activeTab === "proofs" ? (
              /* Active Proofs & Version State + Approval Gate (§08, §10) */
              <div className="space-y-6">
                {orders.length === 0 ? (
                  <div className="rounded-2xl border border-paper-300 bg-paper-50 p-12 text-center shadow-card">
                    <FileCheck2 className="mx-auto h-9 w-9 text-ink-400" />
                    <h3 className="mt-3 font-display text-lg font-bold text-ink-950">
                      No active proofs yet
                    </h3>
                    <p className="mt-1 text-sm text-ink-600">
                      When you place an order or save a quote, Proof v1 appears here for review and
                      approval.
                    </p>
                    <Link
                      href="/configure/tyvek-race-bibs"
                      className="mt-4 inline-flex items-center gap-2 rounded-lg bg-signal-500 px-5 py-2.5 text-sm font-semibold text-white"
                    >
                      Design &amp; Create Proof v1
                    </Link>
                  </div>
                ) : (
                  orders.map((order) => {
                    const proofs: OrderProof[] = [...(order.order_proofs || [])].sort(
                      (a, b) => b.version_number - a.version_number
                    );
                    const latest = proofs[0];
                    const logs = [...(order.proof_approval_logs || [])].sort(
                      (a, b) =>
                        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
                    );

                    return (
                      <div
                        key={order.id}
                        className="overflow-hidden rounded-2xl border border-paper-300 bg-paper-50 shadow-card"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-paper-200 bg-paper-100/70 px-5 py-3.5">
                          <div>
                            <span className="font-mono text-sm font-bold text-ink-950">
                              {order.order_number}
                            </span>{" "}
                            <span className="text-sm font-semibold text-ink-700">
                              — {order.product_name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 font-mono text-xs">
                            <span className="rounded-md bg-white px-2.5 py-0.5 font-semibold text-ink-800 border border-paper-300">
                              Latest: v{order.current_proof_version}
                            </span>
                            {order.production_files_unlocked ? (
                              <span className="rounded-md bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-900">
                                APPROVED (v{order.approved_proof_version})
                              </span>
                            ) : (
                              <span className="rounded-md bg-amber-100 px-2.5 py-0.5 font-bold text-amber-900">
                                AWAITING APPROVAL
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="grid gap-6 p-5 lg:grid-cols-12">
                          {/* Proof Preview */}
                          <div className="flex flex-col items-center justify-center rounded-xl border border-paper-300 bg-drafting-grid p-5 lg:col-span-5">
                            {latest?.preview_svg ? (
                              <div
                                className="w-full max-w-sm overflow-hidden rounded-lg shadow-md [&_svg]:block [&_svg]:h-auto [&_svg]:w-full"
                                dangerouslySetInnerHTML={{ __html: latest.preview_svg }}
                              />
                            ) : (
                              <div className="rounded-lg border border-paper-300 bg-paper-50 p-6 text-center text-xs text-ink-600">
                                Uploaded Artwork:{" "}
                                <strong>{latest?.uploaded_file_name || "File"}</strong>
                              </div>
                            )}
                            <div className="mt-3 flex items-center gap-2 font-mono text-[11px] text-ink-600">
                              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                              Preflight {latest?.preflight_score ?? 100}/100 ·{" "}
                              {order.configuration.widthMm}×{order.configuration.heightMm}mm
                            </div>
                          </div>

                          {/* Version History, Actions & Approval Audit Log */}
                          <div className="space-y-4 lg:col-span-7">
                            <div className="flex flex-wrap gap-2">
                              {proofs.map((p) => (
                                <span
                                  key={p.id}
                                  className={`rounded-md border px-2.5 py-1 font-mono text-xs font-semibold ${
                                    p.status === "approved"
                                      ? "border-emerald-400 bg-emerald-50 text-emerald-900"
                                      : p.status === "changes_requested"
                                        ? "border-amber-400 bg-amber-50 text-amber-900"
                                        : "border-paper-300 bg-white text-ink-800"
                                  }`}
                                >
                                  v{p.version_number} · {p.status.replace("_", " ").toUpperCase()}
                                </span>
                              ))}
                            </div>

                            {latest && !order.production_files_unlocked && (
                              <div className="rounded-xl border border-paper-300 bg-white p-4">
                                {order.payment_status !== "paid" ? (
                                  <div className="flex items-center justify-between gap-3 text-xs text-amber-900">
                                    <span>Complete payment first to unlock proof approval.</span>
                                    <button
                                      type="button"
                                      onClick={() => handlePayOrder(order.id)}
                                      className="rounded-lg bg-signal-500 px-3.5 py-1.5 font-semibold text-white"
                                    >
                                      Pay Now
                                    </button>
                                  </div>
                                ) : (
                                  <>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <button
                                        type="button"
                                        disabled={actionBusy === `approve-${latest.id}`}
                                        onClick={() =>
                                          handleApproveProof(
                                            order.id,
                                            latest.id,
                                            latest.version_number
                                          )
                                        }
                                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
                                      >
                                        <CheckCircle2 className="h-4 w-4" />
                                        {actionBusy === `approve-${latest.id}`
                                          ? "Approving & Generating Print Files..."
                                          : `Approve Proof v${latest.version_number}`}
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          setChangeOrderId(order.id);
                                          setChangeProofId(latest.id);
                                        }}
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
                                      >
                                        <FileEdit className="h-3.5 w-3.5" />
                                        Request Changes
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => setRevisionOrderId(order.id)}
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-paper-300 bg-paper-100 px-3.5 py-2 text-xs font-semibold text-ink-800 transition hover:border-ink-500"
                                      >
                                        Upload Revision v{order.current_proof_version + 1}
                                      </button>
                                    </div>

                                    {changeOrderId === order.id && (
                                      <form onSubmit={handleRequestChanges} className="mt-3 space-y-2">
                                        <textarea
                                          required
                                          rows={2}
                                          value={changeNotes}
                                          onChange={(e) => setChangeNotes(e.target.value)}
                                          placeholder="Describe the changes required before printing..."
                                          className="w-full rounded-lg border border-paper-300 p-2.5 text-xs focus:border-signal-500 focus:outline-none"
                                        />
                                        <div className="flex gap-2">
                                          <button
                                            type="submit"
                                            className="rounded-md bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white"
                                          >
                                            Log Change Request
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setChangeOrderId(null)}
                                            className="rounded-md px-3 py-1.5 text-xs text-ink-600"
                                          >
                                            Cancel
                                          </button>
                                        </div>
                                      </form>
                                    )}

                                    {revisionOrderId === order.id && (
                                      <div className="mt-3 space-y-2 rounded-lg border border-paper-200 bg-paper-50 p-3">
                                        <div className="font-mono text-[11px] font-bold text-forest-900">
                                          CREATE PROOF REVISION v{order.current_proof_version + 1}
                                        </div>
                                        <input
                                          type="text"
                                          value={revisionHeadline}
                                          onChange={(e) => setRevisionHeadline(e.target.value)}
                                          placeholder="Optional updated primary text line"
                                          className="w-full rounded border border-paper-300 bg-white px-2.5 py-1.5 text-xs"
                                        />
                                        <input
                                          type="text"
                                          value={revisionNote}
                                          onChange={(e) => setRevisionNote(e.target.value)}
                                          placeholder="Revision summary note"
                                          className="w-full rounded border border-paper-300 bg-white px-2.5 py-1.5 text-xs"
                                        />
                                        <div className="flex gap-2">
                                          <button
                                            type="button"
                                            onClick={() => handleSubmitRevisedProof(order)}
                                            className="rounded-md bg-forest-900 px-3 py-1.5 text-xs font-semibold text-white"
                                          >
                                            Publish Proof v{order.current_proof_version + 1}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setRevisionOrderId(null)}
                                            className="rounded-md px-3 py-1.5 text-xs text-ink-600"
                                          >
                                            Cancel
                                          </button>
                                        </div>
                                      </div>
                                    )}
                                  </>
                                )}
                              </div>
                            )}

                            <div>
                              <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-ink-500">
                                <History className="h-3.5 w-3.5" /> Proof Activity History
                              </div>
                              <div className="mt-2 space-y-1.5">
                                {logs.map((log) => (
                                  <div
                                    key={log.id}
                                    className="flex flex-col justify-between gap-1 rounded-lg border border-paper-200 bg-paper-100/70 px-3 py-2 text-xs sm:flex-row sm:items-start"
                                  >
                                    <div>
                                      <span className="font-semibold text-forest-900">
                                        Version v{log.version_number} ·{" "}
                                        {log.action.replace("_", " ")}
                                      </span>
                                      <span className="text-ink-600"> by {log.actor_name}</span>
                                      {log.comment && (
                                        <p className="mt-0.5 text-[11px] text-ink-600">
                                          {log.comment}
                                        </p>
                                      )}
                                    </div>
                                    <span className="shrink-0 font-mono text-[10px] text-ink-500">
                                      {new Date(log.created_at).toLocaleString()}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            ) : activeTab === "designs" ? (
              /* Score / Configuration of Saved Designs (§10) */
              designs.length === 0 ? (
                <div className="rounded-2xl border border-paper-300 bg-paper-50 p-12 text-center shadow-card">
                  <Layers className="mx-auto h-9 w-9 text-ink-400" />
                  <h3 className="mt-3 font-display text-lg font-bold text-ink-950">
                    Your saved design vault is empty
                  </h3>
                  <p className="mt-1 text-sm text-ink-600">
                    Any artwork you design or save in the studio stays stored here with its
                    preflight readiness score for fast repeat ordering.
                  </p>
                  <Link
                    href="/configure/custom-vinyl-labels"
                    className="mt-4 inline-flex items-center gap-2 rounded-lg bg-signal-500 px-5 py-2.5 text-sm font-semibold text-white"
                  >
                    Open Design Studio
                  </Link>
                </div>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2">
                  {designs.map((d) => (
                    <div
                      key={d.id}
                      className="flex flex-col justify-between overflow-hidden rounded-2xl border border-paper-300 bg-paper-50 shadow-card transition hover:border-ink-500"
                    >
                      <div>
                        <div className="flex h-44 items-center justify-center bg-drafting-grid p-4">
                          {d.preview_svg ? (
                            <div
                              className="w-full max-w-[240px] overflow-hidden rounded shadow [&_svg]:block [&_svg]:h-auto [&_svg]:w-full"
                              dangerouslySetInnerHTML={{ __html: d.preview_svg }}
                            />
                          ) : (
                            <div className="font-mono text-xs text-ink-600">
                              {d.uploaded_file_name || "Saved Artwork"}
                            </div>
                          )}
                        </div>

                        <div className="p-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] font-semibold uppercase text-signal-600">
                              {d.products?.divisions?.name || "Print Design"}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-900">
                              <ShieldCheck className="h-3 w-3" /> Score {d.preflight_score}/100
                            </span>
                          </div>
                          <h3 className="mt-1 font-display text-base font-bold text-ink-950">
                            {d.name}
                          </h3>
                          <div className="mt-2 space-y-0.5 font-mono text-[11px] text-ink-500">
                            <div>
                              Size: {d.configuration.widthMm} × {d.configuration.heightMm}mm (
                              {d.configuration.orientation})
                            </div>
                            <div>Material: {d.configuration.materialName}</div>
                            <div>Default Qty: {d.configuration.quantity} units</div>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-paper-200 bg-paper-100/60 px-4 py-3">
                        <Link
                          href={`/configure/${d.products?.slug || "custom-vinyl-labels"}?w=${d.configuration.widthMm}&h=${d.configuration.heightMm}&m=${d.configuration.materialId}&q=${d.configuration.quantity}`}
                          className="text-xs font-semibold text-forest-900 hover:text-signal-600"
                        >
                          Re-open &amp; Order →
                        </Link>
                        <button
                          type="button"
                          disabled={actionBusy === `del-${d.id}`}
                          onClick={() => handleDeleteDesign(d.id)}
                          className="rounded p-1 text-ink-400 hover:bg-red-50 hover:text-red-600"
                          title="Delete saved design"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : activeTab === "invoices" ? (
              /* Downloadable Invoices / Receipts (§10) */
              <div className="overflow-hidden rounded-2xl border border-paper-300 bg-paper-50 shadow-card">
                <div className="border-b border-paper-200 px-5 py-4">
                  <h3 className="font-display text-lg font-bold text-ink-950">
                    Tax Invoices &amp; Paid Receipts
                  </h3>
                  <p className="text-xs text-ink-500">
                    VAT-inclusive PDF receipts structured for clean accounting reconciliation.
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-paper-300 bg-paper-200/60 font-mono text-[10px] uppercase text-ink-600">
                      <tr>
                        <th className="px-4 py-3">Invoice #</th>
                        <th className="px-4 py-3">Order Ref</th>
                        <th className="px-4 py-3">Product</th>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Total (inc VAT)</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">PDF</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-paper-200">
                      {orders.map((o) => (
                        <tr key={o.id} className="hover:bg-paper-100/60">
                          <td className="px-4 py-3 font-mono text-xs font-bold text-ink-950">
                            {o.invoice_number || `INV-${o.order_number}`}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-ink-600">
                            {o.order_number}
                          </td>
                          <td className="px-4 py-3 font-medium text-ink-900">{o.product_name}</td>
                          <td className="px-4 py-3 font-mono text-xs text-ink-500">
                            {o.created_at.slice(0, 10)}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs font-bold text-ink-950">
                            {formatMoney(o.total_inc_vat)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                                o.payment_status === "paid"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {o.payment_status.toUpperCase()}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDownloadInvoice(o)}
                              className="inline-flex items-center gap-1 rounded-md border border-paper-300 bg-white px-2.5 py-1 text-xs font-semibold text-forest-900 hover:border-signal-500"
                            >
                              <Download className="h-3.5 w-3.5" /> PDF
                            </button>
                          </td>
                        </tr>
                      ))}
                      {orders.length === 0 && (
                        <tr>
                          <td colSpan={7} className="px-4 py-10 text-center text-xs text-ink-500">
                            No invoices generated yet. Place your first order to download a VAT
                            receipt.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              /* Account & Profile Status + Notifications (§10) */
              <div className="grid gap-6 xl:grid-cols-12">
                <form
                  onSubmit={handleSaveProfile}
                  className="space-y-4 rounded-2xl border border-paper-300 bg-paper-50 p-6 shadow-card xl:col-span-7"
                >
                  <div>
                    <h3 className="font-display text-lg font-bold text-ink-950">
                      Profile &amp; Billing Details
                    </h3>
                    <p className="text-xs text-ink-500">
                      Used automatically on your VAT invoices and Xero accounting records.
                    </p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-semibold text-ink-700">Full Name</label>
                      <input
                        type="text"
                        value={profileForm.full_name}
                        onChange={(e) =>
                          setProfileForm({ ...profileForm, full_name: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-paper-300 bg-white px-3 py-2 text-sm focus:border-signal-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-ink-700">Company / Club</label>
                      <input
                        type="text"
                        value={profileForm.company_name}
                        onChange={(e) =>
                          setProfileForm({ ...profileForm, company_name: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-paper-300 bg-white px-3 py-2 text-sm focus:border-signal-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-ink-700">Phone</label>
                      <input
                        type="text"
                        value={profileForm.phone}
                        onChange={(e) =>
                          setProfileForm({ ...profileForm, phone: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-paper-300 bg-white px-3 py-2 text-sm focus:border-signal-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-ink-700">Street Address</label>
                      <input
                        type="text"
                        value={profileForm.line1}
                        onChange={(e) =>
                          setProfileForm({ ...profileForm, line1: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-paper-300 bg-white px-3 py-2 text-sm focus:border-signal-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-ink-700">City</label>
                      <input
                        type="text"
                        value={profileForm.city}
                        onChange={(e) =>
                          setProfileForm({ ...profileForm, city: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-paper-300 bg-white px-3 py-2 text-sm focus:border-signal-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-ink-700">Postal Code</label>
                      <input
                        type="text"
                        value={profileForm.postal_code}
                        onChange={(e) =>
                          setProfileForm({ ...profileForm, postal_code: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-paper-300 bg-white px-3 py-2 text-sm focus:border-signal-500 focus:outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={actionBusy === "save-profile"}
                    className="rounded-lg bg-forest-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-forest-800"
                  >
                    {actionBusy === "save-profile" ? "Saving..." : "Save Account Details"}
                  </button>
                </form>

                <div className="rounded-2xl border border-paper-300 bg-paper-50 p-6 shadow-card xl:col-span-5">
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-signal-500" />
                    <h3 className="font-display text-lg font-bold text-ink-950">
                      Order &amp; Proof Alerts
                    </h3>
                  </div>
                  <div className="mt-4 space-y-2.5">
                    {notifications.length === 0 ? (
                      <p className="rounded-lg border border-paper-200 bg-white p-4 text-xs text-ink-500">
                        Order confirmation, proof approval, and production dispatch notifications
                        appear here automatically.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className="rounded-lg border border-paper-200 bg-white p-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] font-bold text-signal-600">
                              {n.event_type}
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-ink-400">
                              <Clock className="h-3 w-3" />
                              {new Date(n.created_at).toLocaleDateString()}
                            </span>
                          </div>
                          <div className="mt-1 font-semibold text-ink-900">{n.subject}</div>
                          <p className="mt-0.5 text-[11px] text-ink-500">{n.body_preview}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
