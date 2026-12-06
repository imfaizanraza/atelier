import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { normalizeCloudSizingProfile, type CloudSizingProfile } from "@/lib/atelier-store";

export type CustomerProfile = {
  id: string;
  role: "customer" | "tailor" | "admin";
  display_name: string;
  neighborhood: string;
  avatar_path: string | null;
  style_preferences: string[];
  sizing_profile: CloudSizingProfile | null;
  created_at: string;
};

type SignUpParams = {
  email: string;
  password: string;
  displayName: string;
};

type SignInParams = {
  email: string;
  password: string;
};

type UpdateProfileParams = {
  displayName: string;
  neighborhood: string;
  stylePreferences: string[];
  avatarPath?: string | null;
};

type AuthContextValue = {
  user: User | null;
  session: Session | null;
  profile: CustomerProfile | null;
  avatarUrl: string | null;
  isAuthReady: boolean;
  signUp: (params: SignUpParams) => Promise<{ needsEmailConfirmation: boolean }>;
  signIn: (params: SignInParams) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (params: UpdateProfileParams) => Promise<void>;
  updateSizingProfile: (sizingProfile: CloudSizingProfile) => Promise<void>;
};

const AVATAR_BUCKET = "profile-avatars";
const PROFILE_SELECT_WITH_SIZING =
  "id, role, display_name, neighborhood, avatar_path, style_preferences, sizing_profile, created_at";
const PROFILE_SELECT_BASE =
  "id, role, display_name, neighborhood, avatar_path, style_preferences, created_at";

const AuthContext = createContext<AuthContextValue | null>(null);

function isMissingSizingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "PGRST204" ||
    error.code === "42703" ||
    Boolean(error.message?.includes("sizing_profile"))
  );
}

function toCustomerProfile(row: Record<string, unknown>): CustomerProfile {
  return {
    id: String(row.id),
    role: (row.role as CustomerProfile["role"]) ?? "customer",
    display_name: typeof row.display_name === "string" ? row.display_name : "",
    neighborhood: typeof row.neighborhood === "string" ? row.neighborhood : "",
    avatar_path: typeof row.avatar_path === "string" ? row.avatar_path : null,
    style_preferences: Array.isArray(row.style_preferences)
      ? row.style_preferences.filter((item): item is string => typeof item === "string")
      : [],
    sizing_profile: normalizeCloudSizingProfile(row.sizing_profile),
    created_at: typeof row.created_at === "string" ? row.created_at : new Date().toISOString(),
  };
}

async function fetchCustomerProfile(userId: string): Promise<CustomerProfile | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_SELECT_WITH_SIZING)
    .eq("id", userId)
    .maybeSingle();

  if (error && isMissingSizingColumnError(error)) {
    const fallback = await supabase
      .from("profiles")
      .select(PROFILE_SELECT_BASE)
      .eq("id", userId)
      .maybeSingle();
    if (fallback.error || !fallback.data) return null;
    return toCustomerProfile(fallback.data as Record<string, unknown>);
  }

  if (error || !data) {
    return null;
  }

  return toCustomerProfile(data as Record<string, unknown>);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);

  useEffect(() => {
    let active = true;
    const avatarPath = profile?.avatar_path;

    if (!user || !avatarPath || !isSupabaseConfigured()) {
      setAvatarUrl(null);
      return;
    }

    const supabase = getSupabaseClient();
    void supabase.storage
      .from(AVATAR_BUCKET)
      .createSignedUrl(avatarPath, 3600)
      .then(({ data }) => {
        if (active) {
          setAvatarUrl(data?.signedUrl ?? null);
        }
      })
      .catch(() => {
        if (active) {
          setAvatarUrl(null);
        }
      });

    return () => {
      active = false;
    };
  }, [user, profile?.avatar_path]);

  useEffect(() => {
    if (typeof window === "undefined" || !isSupabaseConfigured()) {
      setIsAuthReady(true);
      return;
    }

    let active = true;
    const supabase = getSupabaseClient();

    async function syncSession(nextSession: Session | null) {
      if (!active) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (nextSession?.user) {
        const loadedProfile = await fetchCustomerProfile(nextSession.user.id);
        if (active) {
          setProfile(loadedProfile);
        }
      } else {
        setProfile(null);
      }
    }

    void supabase.auth
      .getSession()
      .then(({ data }) => syncSession(data.session))
      .catch(() => {
        if (active) {
          setSession(null);
          setUser(null);
          setProfile(null);
        }
      })
      .finally(() => {
        if (active) {
          setIsAuthReady(true);
        }
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      void syncSession(nextSession);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const signUp = useCallback(async ({ email, password, displayName }: SignUpParams) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          display_name: displayName.trim(),
        },
      },
    });

    if (error) {
      throw new Error(error.message);
    }

    const needsEmailConfirmation = Boolean(data.user && !data.session);
    return { needsEmailConfirmation };
  }, []);

  const signIn = useCallback(async ({ email, password }: SignInParams) => {
    const supabase = getSupabaseClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      throw new Error(error.message);
    }
  }, []);

  const signOut = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    const supabase = getSupabaseClient();
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw new Error(error.message);
    }
    setSession(null);
    setUser(null);
    setProfile(null);
  }, []);

  const updateProfile = useCallback(
    async ({ displayName, neighborhood, stylePreferences, avatarPath }: UpdateProfileParams) => {
      if (!user) {
        throw new Error("Please sign in to update your profile.");
      }
      const supabase = getSupabaseClient();
      const payload: {
        display_name: string;
        neighborhood: string;
        style_preferences: string[];
        avatar_path?: string | null;
      } = {
        display_name: displayName.trim(),
        neighborhood: neighborhood.trim(),
        style_preferences: stylePreferences,
      };
      if (avatarPath !== undefined) {
        payload.avatar_path = avatarPath;
      }

      const { data, error } = await supabase
        .from("profiles")
        .update(payload)
        .eq("id", user.id)
        .select(PROFILE_SELECT_WITH_SIZING)
        .single();

      if (error && isMissingSizingColumnError(error)) {
        const fallback = await supabase
          .from("profiles")
          .update(payload)
          .eq("id", user.id)
          .select(PROFILE_SELECT_BASE)
          .single();

        if (fallback.error || !fallback.data) {
          throw new Error(fallback.error?.message ?? "Unable to save profile changes.");
        }
        setProfile(toCustomerProfile(fallback.data as Record<string, unknown>));
        return;
      }

      if (error || !data) {
        throw new Error(error?.message ?? "Unable to save profile changes.");
      }

      setProfile(toCustomerProfile(data as Record<string, unknown>));
    },
    [user],
  );

  const updateSizingProfile = useCallback(
    async (sizingProfile: CloudSizingProfile) => {
      if (!user) {
        throw new Error("Please sign in to save your sizing profile to your account.");
      }
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from("profiles")
        .update({ sizing_profile: sizingProfile })
        .eq("id", user.id)
        .select(PROFILE_SELECT_WITH_SIZING)
        .single();

      if (error && isMissingSizingColumnError(error)) {
        throw new Error(
          "Cloud sizing storage requires applying migration 005_profile_sizing_profile.sql to Supabase.",
        );
      }

      if (error || !data) {
        throw new Error(error?.message ?? "Unable to save sizing profile to your account.");
      }

      setProfile(toCustomerProfile(data as Record<string, unknown>));
    },
    [user],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        avatarUrl,
        isAuthReady,
        signUp,
        signIn,
        signOut,
        updateProfile,
        updateSizingProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return value;
}
