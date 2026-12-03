"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { UserProfile } from "@/lib/types";
import { getSupabaseBrowser, isSupabaseClientConfigured } from "@/lib/supabase";
import { apiFetch } from "@/lib/api";

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  supabaseReady: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  supabaseReady: false,
  refreshProfile: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const supabaseReady = isSupabaseClientConfigured();

  const refreshProfile = useCallback(async () => {
    const supabase = getSupabaseBrowser();
    if (!supabase) {
      setUser(null);
      setLoading(false);
      return;
    }

    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const res = await apiFetch<{ profile: UserProfile }>("/api/v1/profile", {}, true);
      setUser(res.profile);
    } catch {
      // Fallback directly to Supabase profiles table if backend is offline locally
      const { data: prof } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", data.session.user.id)
        .single();
      if (prof) {
        setUser(prof as UserProfile);
      } else {
        setUser({
          id: data.session.user.id,
          email: data.session.user.email || "",
          full_name:
            (data.session.user.user_metadata?.full_name as string) ||
            data.session.user.email?.split("@")[0] ||
            "Customer",
          company_name: "",
          phone: "",
          billing_address: {},
          role: "customer",
          created_at: new Date().toISOString(),
        });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
    const supabase = getSupabaseBrowser();
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setUser(null);
        setLoading(false);
      } else {
        refreshProfile();
      }
    });

    return () => subscription.unsubscribe();
  }, [refreshProfile]);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseBrowser();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, supabaseReady, refreshProfile, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

