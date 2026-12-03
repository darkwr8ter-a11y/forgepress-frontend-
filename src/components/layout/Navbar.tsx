"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Layers,
  Menu,
  X,
  User,
  ShieldCheck,
  LogOut,
  ArrowRight,
  Calculator,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export function Navbar() {
  const { user, loading, signOut } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: "/#divisions", label: "6 Divisions" },
    { href: "/#calculator", label: "Instant Pricing" },
    { href: "/gallery", label: "Work Gallery" },
    { href: "/configure/tyvek-race-bibs", label: "Design Studio" },
  ];

  async function handleSignOut() {
    await signOut();
    setMobileOpen(false);
    router.push("/");
  }

  return (
    <header className="sticky top-0 z-40 border-b border-paper-300/90 bg-paper-50/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand mark */}
        <Link href="/" className="group flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-forest-900 text-paper-50 shadow-sm transition-transform group-hover:scale-[1.03]">
            <Layers className="h-5 w-5 text-signal-500" />
          </div>
          <div className="leading-none">
            <span className="font-display text-base font-bold tracking-tight text-ink-950">
              FORGEPRESS
            </span>
            <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-ink-500">
              PRINTWORKS · 6 DIVISIONS
            </span>
          </div>
        </Link>

        {/* Desktop links */}
        <nav className="hidden items-center gap-1 md:flex">
          {navLinks.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-paper-200 text-ink-950"
                    : "text-ink-700 hover:bg-paper-200/70 hover:text-ink-950"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Auth & Role-aware Actions */}
        <div className="hidden items-center gap-2.5 md:flex">
          {!loading && user ? (
            <>
              <Link
                href="/dashboard"
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
                  pathname.startsWith("/dashboard")
                    ? "border-forest-900 bg-forest-900 text-paper-50"
                    : "border-paper-300 bg-paper-50 text-ink-800 hover:border-ink-400"
                }`}
              >
                <User className="h-4 w-4" />
                My Dashboard
              </Link>

              {user.role === "admin" && (
                <Link
                  href="/admin"
                  className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
                    pathname.startsWith("/admin")
                      ? "border-signal-500 bg-signal-500 text-white"
                      : "border-forest-800 bg-forest-100 text-forest-900 hover:bg-forest-900 hover:text-paper-50"
                  }`}
                >
                  <ShieldCheck className="h-4 w-4" />
                  Production Console
                </Link>
              )}

              <button
                onClick={handleSignOut}
                title={`Sign out (${user.email})`}
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-mono text-ink-500 hover:bg-paper-200 hover:text-ink-900"
              >
                <LogOut className="h-3.5 w-3.5" />
                Out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-md px-3 py-2 text-sm font-medium text-ink-700 hover:bg-paper-200 hover:text-ink-950"
              >
                Sign In
              </Link>
              <Link
                href="/configure/custom-vinyl-labels"
                className="inline-flex items-center gap-1.5 rounded-md bg-signal-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-signal-600"
              >
                Start Print Job
                <ArrowRight className="h-4 w-4" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="inline-flex items-center justify-center rounded-md border border-paper-300 p-2 text-ink-800 md:hidden"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-paper-300 bg-paper-50 px-4 pb-5 pt-3 md:hidden">
          <div className="flex flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-3 py-2.5 text-sm font-medium text-ink-800 hover:bg-paper-200"
              >
                {link.label}
              </Link>
            ))}
          </div>

          <div className="mt-3 flex flex-col gap-2 border-t border-paper-200 pt-3">
            {user ? (
              <>
                <div className="px-3 text-xs font-mono text-ink-500">
                  Signed in as {user.email} ({user.role.toUpperCase()})
                </div>
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-forest-900 px-4 py-2.5 text-sm font-semibold text-paper-50"
                >
                  <User className="h-4 w-4" />
                  Customer Dashboard
                </Link>
                {user.role === "admin" && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex items-center justify-center gap-2 rounded-md bg-signal-500 px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Production Console (Admin)
                  </Link>
                )}
                <button
                  onClick={handleSignOut}
                  className="rounded-md border border-paper-300 px-4 py-2 text-sm font-medium text-ink-700"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md border border-paper-300 px-4 py-2.5 text-center text-sm font-medium text-ink-900"
                >
                  Sign In / Register
                </Link>
                <Link
                  href="/#calculator"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-signal-500 px-4 py-2.5 text-sm font-semibold text-white"
                >
                  <Calculator className="h-4 w-4" />
                  Instant Price Calculator
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

