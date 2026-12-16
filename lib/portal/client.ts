import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { portalPublicConfig } from "./config";

let client: SupabaseClient | undefined;
export function getPortalClient() {
  const config = portalPublicConfig();
  if (!config || typeof window === "undefined")
    throw Error("Portal unavailable.");
  client ??= createClient(config.url, config.key, {
    auth: {
      storage: window.sessionStorage,
      storageKey: "unity-portal-session",
      detectSessionInUrl: false,
    },
  });
  return client;
}
