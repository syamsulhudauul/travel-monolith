"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  clearSession,
  createSession,
  getStoredSession,
  subscribeAuthSession,
} from "@/lib/auth";
import type { AuthSession } from "@/lib/types";

interface AuthContextValue {
  session: AuthSession | null;
  signingIn: boolean;
  signIn: (email: string, name?: string) => Promise<AuthSession>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    setSession(getStoredSession());
    return subscribeAuthSession((next) => setSession(next));
  }, []);

  const signIn = useCallback(async (email: string, name?: string) => {
    setSigningIn(true);
    try {
      const next = await createSession(email, name);
      setSession(next);
      return next;
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = useCallback(() => {
    clearSession();
    setSession(null);
  }, []);

  return (
    <AuthContext.Provider value={{ session, signingIn, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
