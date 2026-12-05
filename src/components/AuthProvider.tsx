import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

export type CustomerProfile = {
  id: string;
  role: "customer" | "tailor" | "admin";
  display_name: string;
  neighborhood: string;
  avatar_path: string | null;
  style_preferences: string[];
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
};

const AVATAR_BUCKET = "profile-avatars";

const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchCustomerProfile(userId: string): Promise<CustomerProfile | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, role, display_name, neighborhood, avatar_path, style_preferences, created_at")
    .eq("id", userId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data as CustomerProfile;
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
        .select("id, role, display_name, neighborhood, avatar_path, style_preferences, created_at")
        .single();

      if (error || !data) {
        throw new Error(error?.message ?? "Unable to save profile changes.");
      }

      setProfile(data as CustomerProfile);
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
