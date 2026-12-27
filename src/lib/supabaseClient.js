import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";

export function isSupabaseConfigured() {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    return false;
  }
  const hasPlaceholderUrl = SUPABASE_URL.includes("YOUR_PROJECT_REF");
  const hasPlaceholderKey = SUPABASE_PUBLISHABLE_KEY.includes("YOUR_SUPABASE_PUBLISHABLE");
  const isValidUrl = /^https?:\/\/.+/.test(SUPABASE_URL);
  return !hasPlaceholderUrl && !hasPlaceholderKey && isValidUrl;
}

export const supabase = isSupabaseConfigured()
  ? createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  : null;
