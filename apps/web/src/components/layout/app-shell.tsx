"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { PageLoader } from "@/components/common/page-loader";
import { useAuthStore } from "@/store/auth-store";

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { hydrated, user } = useAuthStore();
  const isAdminRoute = pathname.startsWith("/admin");

  useEffect(() => {
    if (hydrated && user && isAdminRoute && user.role !== "ADMIN") {
      router.replace("/dashboard");
    }
  }, [hydrated, isAdminRoute, router, user]);

  if (!hydrated || !user) {
    return <PageLoader label="Подготавливаем рабочее пространство..." />;
  }

  if (isAdminRoute && user.role !== "ADMIN") {
    return <PageLoader label="Проверяем права доступа к разделу..." />;
  }

  return (
    <div className="min-h-screen bg-page-glow px-3 pb-24 pt-3 text-foreground md:px-5 md:pb-5 md:pt-5">
      <div className="mx-auto flex max-w-[1680px] gap-5">
        <Sidebar />
        <main className="flex min-h-screen flex-1 flex-col gap-5 lg:pb-5">
          <Topbar />
          {children}
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
