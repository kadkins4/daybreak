import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/**
 * Where the sign-in library keeps the session on this screen. This is its
 * own default name, spelled out so the session can be read with no
 * connection.
 */
export const sessionKey = url
  ? `sb-${new URL(url).hostname.split(".")[0]}-auth-token`
  : "";

/** False until the Supabase address and public key are set at build time. */
export const isConfigured = Boolean(url && key);

export const supabase: SupabaseClient = isConfigured
  ? createClient(url!, key!, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : (null as unknown as SupabaseClient);
