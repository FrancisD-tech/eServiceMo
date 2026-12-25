import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Supabase clients that don't use the visitor's login cookie. Server only:
// never import this file from a "use client" component.

const noSession = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

// Full access (skips RLS). Needs SUPABASE_SECRET_KEY in .env.local.
export function createAdminClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_SECRET_KEY is missing in .env.local (Supabase: Project Settings > API Keys > Secret keys).");
  }
  return createClient(url, key, noSession);
}

// A throwaway client with normal rights, used to act as a brand new user once.
export function createPlainClient(): SupabaseClient {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, noSession);
}