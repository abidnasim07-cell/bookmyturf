import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import type { Profile, UserRole } from "@/lib/bookmyturf";

type AuthState = {
  user: User | null;
  profile: Profile | null;
  role: UserRole | null;
  loading: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      setUser(null);
      setProfile(null);
      setRole(null);
      setLoading(false);
      return;
    }
    const [profileResult, roleResult] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", data.user.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", data.user.id).maybeSingle(),
    ]);
    let assignedRole = roleResult.data?.role ?? null;
    if (!assignedRole) {
      // Signup could not assign a role when email confirmation delayed the session.
      // Apply the role chosen at signup now that the person is signed in.
      const wanted: unknown = data.user.user_metadata?.["role"];
      if (wanted === "player" || wanted === "owner") {
        const { data: granted, error: grantError } = await supabase.rpc("assign_initial_role", {
          p_role: wanted,
        });
        if (!grantError) assignedRole = granted;
      }
    }
    setUser(data.user);
    setProfile(profileResult.data ?? null);
    setRole(assignedRole);
    setLoading(false);
  }, []);

  useEffect(() => {
    let mounted = true;
    void refresh();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (!mounted || !["SIGNED_IN", "SIGNED_OUT", "USER_UPDATED"].includes(event)) return;
      if (event === "SIGNED_OUT") {
        setUser(null);
        setProfile(null);
        setRole(null);
        setLoading(false);
        void queryClient.cancelQueries().then(() => queryClient.clear());
      } else {
        window.setTimeout(() => {
          if (mounted) void refresh();
        }, 0);
        void queryClient.invalidateQueries();
      }
      void router.invalidate();
    });
    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, [queryClient, refresh, router]);

  const signOut = useCallback(async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setUser(null);
    setProfile(null);
    setRole(null);
    await router.navigate({ to: "/login", replace: true });
  }, [queryClient, router]);

  return (
    <AuthContext.Provider value={{ user, profile, role, loading, refresh, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const state = useContext(AuthContext);
  if (!state) throw new Error("useAuth must be used inside AuthProvider.");
  return state;
}
