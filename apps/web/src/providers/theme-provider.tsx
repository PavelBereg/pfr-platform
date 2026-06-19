"use client";

import { useEffect } from "react";

import { useThemeStore } from "@/store/theme-store";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { hydrated, theme } = useThemeStore();

  useEffect(() => {
    const persistApi = useThemeStore.persist;

    if (!persistApi) {
      useThemeStore.getState().setHydrated(true);
      return;
    }

    if (persistApi.hasHydrated()) {
      useThemeStore.getState().setHydrated(true);
      return;
    }

    const unsubscribeHydrate = persistApi.onHydrate(() => {
      useThemeStore.getState().setHydrated(false);
    });
    const unsubscribeFinish = persistApi.onFinishHydration(() => {
      useThemeStore.getState().setHydrated(true);
    });

    void persistApi.rehydrate();

    return () => {
      unsubscribeHydrate();
      unsubscribeFinish();
    };
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
  }, [hydrated, theme]);

  return children;
}
