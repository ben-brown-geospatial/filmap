import { createClient } from "@supabase/supabase-js";

// Not used by the map yet. Call this once a Supabase project exists and
// .env.local is filled in (see .env.example).
export function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Supabase is not configured. Copy .env.example to .env.local.");
  }
  return createClient(url, key);
}
