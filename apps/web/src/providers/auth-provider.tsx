"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Toaster } from "sonner";

import { PageLoader } from "@/components/common/page-loader";
import { api } from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import { useThemeStore } from "@/store/theme-store";
import type { User } from "@/types";
import { RealtimeProvider } from "./realtime-provider";

const authRoutes = new Set(["/login", "/register"]);
const landingRoutes = new Set(["/"]);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { accessToken, hydrated, setSession, clearSession } = useAuthStore();
  const theme = useThemeStore((state) => state.theme);
  const [bootstrapped, setBootstrapped] = useState(false);
  const anonymousRefreshAttemptedRef = useRef(false);
  const isAuthRoute = authRoutes.has(pathname);
  const isLandingRoute = landingRoutes.has(pathname);
  const isPublicRoute = isAuthRoute || isLandingRoute;

  useEffect(() => {
    const persistApi = useAuthStore.persist;

    if (!persistApi) {
      useAuthStore.getState().setHydrated(true);
      return;
    }

    if (persistApi.hasHydrated()) {
      useAuthStore.getState().setHydrated(true);
      return;
    }

    const unsubscribeHydrate = persistApi.onHydrate(() => {
      useAuthStore.getState().setHydrated(false);
    });
    const unsubscribeFinish = persistApi.onFinishHydration(() => {
      useAuthStore.getState().setHydrated(true);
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

    let cancelled = false;
    const accessTokenAtStart = accessToken;

    const requestRefresh = async () => {
      anonymousRefreshAttemptedRef.current = true;

      try {
        return await api.post<{ accessToken: string; user: User }>(
          "/auth/refresh",
          undefined,
          false
        );
      } catch {
        return null;
      }
    };

    const bootstrap = async () => {
      try {
        if (accessTokenAtStart) {
          try {
            const user = await api.get<User>("/auth/me");

            if (
              cancelled ||
              useAuthStore.getState().accessToken !== accessTokenAtStart
            ) {
              return;
            }

            setSession({ accessToken: accessTokenAtStart, user });
          } catch {
            const refreshed = await requestRefresh();

            if (!refreshed) {
              throw new Error("UNAUTHORIZED");
            }

            if (
              cancelled ||
              useAuthStore.getState().accessToken !== accessTokenAtStart
            ) {
              return;
            }

            setSession(refreshed);
          }
        } else {
          if (anonymousRefreshAttemptedRef.current) {
            throw new Error("UNAUTHORIZED");
          }

          const refreshed = await requestRefresh();

          if (!refreshed) {
            throw new Error("UNAUTHORIZED");
          }

          if (
            cancelled ||
            useAuthStore.getState().accessToken !== accessTokenAtStart
          ) {
            return;
          }

          setSession(refreshed);
        }

        if (isAuthRoute) {
          router.replace("/dashboard");
        }
      } catch {
        if (
          cancelled ||
          useAuthStore.getState().accessToken !== accessTokenAtStart
        ) {
          return;
        }

        clearSession();
        if (!isPublicRoute) {
          router.replace("/login");
        }
      } finally {
        if (!cancelled) {
          setBootstrapped(true);
        }
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
    };
  }, [accessToken, clearSession, hydrated, isAuthRoute, isPublicRoute, router, setSession]);

  return (
    <>
      {bootstrapped ? (
        <RealtimeProvider>{children}</RealtimeProvider>
      ) : (
        <PageLoader label="Проверяем сессию и права доступа..." />
      )}
      <Toaster richColors position="top-right" theme={theme} />
    </>
  );
}
