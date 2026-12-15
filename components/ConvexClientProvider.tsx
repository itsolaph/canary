"use client";

import { ConvexProvider, ConvexReactClient } from "convex/react";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

const ConvexReadyContext = createContext(false);

export function useConvexReady() {
  return useContext(ConvexReadyContext);
}

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  const [client, setClient] = useState<ConvexReactClient | null>(null);

  useEffect(() => {
    if (!convexUrl) return;
    const instance = new ConvexReactClient(convexUrl);
    setClient(instance);
    return () => {
      void instance.close();
    };
  }, []);

  if (!client) {
    return (
      <ConvexReadyContext.Provider value={false}>
        {children}
      </ConvexReadyContext.Provider>
    );
  }

  return (
    <ConvexReadyContext.Provider value={true}>
      <ConvexProvider client={client}>{children}</ConvexProvider>
    </ConvexReadyContext.Provider>
  );
}
