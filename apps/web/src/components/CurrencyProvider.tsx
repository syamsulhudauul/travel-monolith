"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  getApiMode,
  probeLiveBackend,
  subscribeApiMode,
  type ApiMode,
} from "@/lib/api";
import type { CurrencyCode } from "@/lib/types";

interface CurrencyContextValue {
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  apiMode: ApiMode;
  probing: boolean;
  retryLiveApi: () => Promise<boolean>;
}

const CurrencyContext = createContext<CurrencyContextValue | undefined>(
  undefined,
);

export function CurrencyProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [currency, setCurrency] = useState<CurrencyCode>("JPY");
  const [apiMode, setApiModeState] = useState<ApiMode>("live");
  const [probing, setProbing] = useState(false);

  useEffect(() => {
    setApiModeState(getApiMode());
    return subscribeApiMode((mode) => setApiModeState(mode));
  }, []);

  const retryLiveApi = useCallback(async () => {
    setProbing(true);
    try {
      const ok = await probeLiveBackend();
      setApiModeState(ok ? "live" : "demo");
      return ok;
    } finally {
      setProbing(false);
    }
  }, []);

  return (
    <CurrencyContext.Provider
      value={{ currency, setCurrency, apiMode, probing, retryLiveApi }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency(): CurrencyContextValue {
  const ctx = useContext(CurrencyContext);
  if (!ctx) {
    throw new Error("useCurrency must be used within CurrencyProvider");
  }
  return ctx;
}
