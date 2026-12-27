import { isAuthRetryableFetchError, type Session } from "@supabase/supabase-js";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { forgetReminder } from "./reminder";
import { readJson } from "./storage";
import { isConfigured, sessionKey, supabase } from "./supabase";

interface SessionState {
  session: Session | null;
  /** True until the saved session has been read from storage. */
  loading: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(isConfigured);

  useEffect(() => {
    if (!isConfigured) return;
    let cancelled = false;
    (async () => {
      // The session saved on this screen first, so Daybreak opens at once
      // and opens with no connection. It only shows what this screen
      // already holds: the server still checks every request.
      const kept = await readJson<Session>(sessionKey);
      if (cancelled) return;
      if (kept?.user && kept.refresh_token) {
        setSession(kept);
        setLoading(false);
      }
      const { data, error } = await supabase.auth.getSession();
      if (cancelled) return;
      // No connection to renew it: keep the saved one until there is.
      if (!data.session && isAuthRetryableFetchError(error)) {
        setLoading(false);
        return;
      }
      setSession(data.session);
      setLoading(false);
    })();
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      // The first report is empty when the session could not be renewed
      // offline. The check above decides that case.
      if (event === "INITIAL_SESSION" && !next) return;
      setSession(next);
    });
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<SessionState>(
    () => ({
      session,
      loading,
      async signIn(email, password) {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        return error ? error.message : null;
      },
      async signOut() {
        // A signed-out screen gets no more reminders.
        await forgetReminder();
        await supabase.auth.signOut();
      },
    }),
    [session, loading]
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionState {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}
