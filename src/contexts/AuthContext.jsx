import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AUTH_ENABLED_STORAGE_KEY, GUEST_STORAGE_KEY } from "../lib/config.js";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isGuest, setIsGuest] = useState(() => localStorage.getItem(GUEST_STORAGE_KEY) === "1");
  const [authEnabled, setAuthEnabledState] = useState(() => localStorage.getItem(AUTH_ENABLED_STORAGE_KEY) !== "false");
  const configured = isSupabaseConfigured();

  const loadSessionAndProfile = useCallback(async (activeSession) => {
    setSession(activeSession);
    if (activeSession?.user && supabase) {
      localStorage.removeItem(GUEST_STORAGE_KEY);
      setIsGuest(false);
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url, role, created_at")
        .eq("id", activeSession.user.id)
        .maybeSingle();
      setProfile(data || null);
    } else {
      setProfile(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!configured || !supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) {
        loadSessionAndProfile(data?.session || null);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) {
        loadSessionAndProfile(nextSession || null);
      }
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [configured, loadSessionAndProfile]);

  const signInWithGoogle = async (redirectPath = "/exams") => {
    if (!configured || !supabase) {
      throw new Error("Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.");
    }
    localStorage.removeItem(GUEST_STORAGE_KEY);
    setIsGuest(false);
    const redirectTo = new URL(redirectPath, window.location.origin).href;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo }
    });
    if (error) {
      throw error;
    }
  };

  const signInWithPassword = async (email, password) => {
    if (!configured || !supabase) {
      throw new Error("Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.");
    }
    localStorage.removeItem(GUEST_STORAGE_KEY);
    setIsGuest(false);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password
    });
    if (error) {
      throw error;
    }
    const userId = data?.user?.id;
    if (!userId) {
      throw new Error("Could not verify user session.");
    }
    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, avatar_url, role, created_at")
      .eq("id", userId)
      .maybeSingle();
    if (profileError) {
      throw profileError;
    }
    if (profileData?.role !== "admin") {
      await supabase.auth.signOut();
      throw new Error("This account does not have admin access.");
    }
    setSession(data.session);
    setProfile(profileData);
    return profileData;
  };

  const enterAsGuest = () => {
    localStorage.setItem(GUEST_STORAGE_KEY, "1");
    setIsGuest(true);
  };

  const signOut = async () => {
    localStorage.removeItem(GUEST_STORAGE_KEY);
    setIsGuest(false);
    setSession(null);
    setProfile(null);
    if (supabase) {
      await supabase.auth.signOut();
    }
  };

  const setAuthEnabled = (enabled) => {
    const next = Boolean(enabled);
    localStorage.setItem(AUTH_ENABLED_STORAGE_KEY, String(next));
    setAuthEnabledState(next);
  };

  const value = {
    configured,
    loading,
    session,
    user: session?.user || null,
    profile,
    isAuthenticated: Boolean(session?.user),
    isAdmin: profile?.role === "admin",
    isGuest: !session?.user && isGuest,
    authEnabled,
    setAuthEnabled,
    signInWithGoogle,
    signInWithPassword,
    enterAsGuest,
    signOut
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
