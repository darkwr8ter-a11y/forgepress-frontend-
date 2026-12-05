"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Layers, Lock, Mail, User, Building2, ArrowRight, AlertCircle } from "lucide-react";
import { getSupabaseBrowser, isSupabaseClientConfigured } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

export default function LoginPage() {
  const router = useRouter();
  const { refreshProfile } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const configured = isSupabaseClientConfigured();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const supabase = getSupabaseBrowser();
    if (!supabase) {
      setError(
        "Supabase environment variables are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to frontend/.env.local."
      );
      return;
    }

    setLoading(true);
    try {
      if (mode === "signup") {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/dashboard`,
            data: {
              full_name: fullName.trim() || email.split("@")[0],
              company_name: companyName.trim(),
            },
          },
        });
        if (signUpErr) throw signUpErr;

        if (data.session) {
          await refreshProfile();
          router.push("/dashboard");
        } else {
          setNotice(
            "Account created! Check your inbox to confirm your email, or sign in right away if email confirmation is disabled."
          );
          setMode("login");
        }
      } else {
        const { data, error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        await refreshProfile();

        // Check role to send Admins straight to Production Console or Customers to Dashboard
        const { data: prof } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", data.user.id)
          .single();

        router.push(prof?.role === "admin" ? "/admin" : "/dashboard");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-7xl items-center justify-center px-4 py-14 sm:px-6">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-paper-300 bg-paper-50 shadow-elevated md:grid-cols-12">
        {/* Left Industrial Info Panel */}
        <div className="flex flex-col justify-between bg-forest-950 p-8 text-paper-50 md:col-span-5">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-forest-800">
                <Layers className="h-4 w-4 text-signal-500" />
              </div>
              <span className="font-display text-sm font-bold tracking-tight">FORGEPRESS</span>
            </div>

            <h1 className="mt-6 font-display text-2xl font-bold text-white">
              {mode === "login"
                ? "Sign in to your print account."
                : "Create your customer account."}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-paper-300">
              Save configured designs, approve versioned proofs, download VAT invoices, and reorder
              past print jobs in one click.
            </p>
          </div>

          <div className="mt-8 space-y-2.5 border-t border-forest-800 pt-5 font-mono text-[11px] text-paper-400">
            <div>✓ Strictly role-isolated (Customer vs Admin)</div>
            <div>✓ JWT session authentication via Supabase</div>
            <div>✓ Saved designs & proof audit trail</div>
          </div>
        </div>

        {/* Right Form */}
        <div className="p-8 md:col-span-7">
          <div className="flex rounded-lg border border-paper-300 bg-paper-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`flex-1 rounded-md py-2 text-sm font-semibold transition ${
                mode === "login"
                  ? "bg-white text-ink-950 shadow-sm"
                  : "text-ink-500 hover:text-ink-800"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              className={`flex-1 rounded-md py-2 text-sm font-semibold transition ${
                mode === "signup"
                  ? "bg-white text-ink-950 shadow-sm"
                  : "text-ink-500 hover:text-ink-800"
              }`}
            >
              Create Account
            </button>
          </div>

          {!configured && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Connect your new Supabase project in{" "}
                <code className="font-mono font-semibold">frontend/.env.local</code> to enable
                authentication.
              </span>
            </div>
          )}

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="mt-4 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900">
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === "signup" && (
              <>
                <div>
                  <label className="text-xs font-semibold text-ink-700">Full Name</label>
                  <div className="relative mt-1">
                    <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-400" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alex Mercer"
                      className="w-full rounded-lg border border-paper-300 bg-white py-2 pl-9 pr-3 text-sm text-ink-950 focus:border-signal-500 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-ink-700">
                    Company / Race Club (optional)
                  </label>
                  <div className="relative mt-1">
                    <Building2 className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-400" />
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Apex Trail Events Ltd"
                      className="w-full rounded-lg border border-paper-300 bg-white py-2 pl-9 pr-3 text-sm text-ink-950 focus:border-signal-500 focus:outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="text-xs font-semibold text-ink-700">Email Address</label>
              <div className="relative mt-1">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@studio.com"
                  className="w-full rounded-lg border border-paper-300 bg-white py-2 pl-9 pr-3 text-sm text-ink-950 focus:border-signal-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-ink-700">Password</label>
              <div className="relative mt-1">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-paper-300 bg-white py-2 pl-9 pr-3 text-sm text-ink-950 focus:border-signal-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-signal-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-signal-600 disabled:opacity-60"
            >
              {loading
                ? "Please wait..."
                : mode === "login"
                  ? "Sign In"
                  : "Create Customer Account"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-ink-500">
            Just browsing?{" "}
            <Link href="/#calculator" className="font-semibold text-forest-900 underline">
              Use the instant price calculator
            </Link>{" "}
            without signing in.
          </p>
        </div>
      </div>
    </div>
  );
}

