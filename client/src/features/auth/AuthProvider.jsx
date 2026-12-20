import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { readSession, refreshSession, signIn, signOut, subscribeSession } from "../../lib/api.js";
import { queryClient } from "../../lib/query.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const session = useSyncExternalStore(subscribeSession, readSession, readSession);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    refreshSession().catch(() => null).finally(() => {
      if (active) setReady(true);
    });
    return () => { active = false; };
  }, []);

  const userId = session?.user?.id;
  useEffect(() => {
    queryClient.clear();
  }, [userId]);

  return (
    <AuthContext.Provider value={{ user: session?.user ?? null, ready, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
