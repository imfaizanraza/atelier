import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

let browserClient: SupabaseClient | null = null;
let serverClient: SupabaseClient | null = null;

function assertSupabaseConfig(): { url: string; key: string } {
  const missing: string[] = [];
  if (!supabaseUrl) missing.push("VITE_SUPABASE_URL");
  if (!supabasePublishableKey) missing.push("VITE_SUPABASE_PUBLISHABLE_KEY");

  if (missing.length > 0) {
    throw new Error(
      `Missing Supabase environment variable(s): ${missing.join(", ")}. Add them to .env.local (see .env.example) and restart the dev server.`,
    );
  }

  return { url: supabaseUrl, key: supabasePublishableKey };
}

/**
 * Returns whether the public Supabase client environment variables are configured.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabasePublishableKey);
}

/**
 * Returns a singleton Supabase client configured for the current runtime (browser or SSR).
 * Browser-only session persistence is enabled only when `window` is defined.
 */
export function getSupabaseClient(): SupabaseClient {
  const { url, key } = assertSupabaseConfig();
  const isBrowser = typeof window !== "undefined";

  if (isBrowser) {
    if (!browserClient) {
      browserClient = createClient(url, key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storage: window.localStorage,
        },
      });
    }
    return browserClient;
  }

  if (!serverClient) {
    serverClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
  return serverClient;
}
