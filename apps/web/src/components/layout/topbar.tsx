"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useState } from "react";
import { Bell, LogOut, Search } from "lucide-react";
import { MoonStar, SunMedium } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, logoutAction } from "@/lib/api";
import { ROLE_LABELS } from "@/lib/constants";
import { useAuthStore } from "@/store/auth-store";
import { useRealtimeStore } from "@/store/realtime-store";
import { useThemeStore } from "@/store/theme-store";

export function Topbar() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const theme = useThemeStore((state) => state.theme);
  const setTheme = useThemeStore((state) => state.setTheme);
  const notificationsRevision = useRealtimeStore((state) => state.notificationsRevision);
  const [unreadCount, setUnreadCount] = useState(0);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const loadUnreadCount = async () => {
      try {
        const notifications = await api.get<Array<{ id: string }>>("/notifications?unreadOnly=true");
        setUnreadCount(notifications.length);
      } catch {
        setUnreadCount(0);
      }
    };

    void loadUnreadCount();
  }, [notificationsRevision]);

  const handleLogout = async () => {
    await logoutAction();
    toast.success("Вы вышли из системы");
    router.replace("/login");
  };

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = search.trim();

    if (!query) {
      router.push("/reports");
      return;
    }

    router.push(`/reports?search=${encodeURIComponent(query)}`);
  };

  return (
    <div className="sticky top-3 z-20 flex flex-col gap-4 rounded-[28px] border border-border/80 bg-card/86 p-4 shadow-panel backdrop-blur-xl md:top-5 md:flex-row md:items-center md:justify-between">
      <form className="relative w-full md:max-w-xl" onSubmit={handleSearchSubmit}>
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="border-border/80 bg-card/88 pl-11 shadow-sm"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Быстрый поиск по отчётам и заданиям..."
          value={search}
        />
      </form>

      <div className="flex items-center justify-between gap-4 md:justify-end">
        <button
          aria-label={theme === "dark" ? "Light mode" : "Dark mode"}
          className="flex h-11 w-11 items-center justify-center rounded-2xl border border-border/80 bg-muted/70 text-muted-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-muted hover:text-navy"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          type="button"
        >
          {theme === "dark" ? <SunMedium className="h-5 w-5" /> : <MoonStar className="h-5 w-5" />}
        </button>

        <button
          aria-label="Открыть уведомления"
          className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-border/80 bg-muted/70 text-muted-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-muted hover:text-navy"
          onClick={() => router.push("/notifications")}
          type="button"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 ? (
            <span className="absolute right-2 top-2 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-semibold text-secondary">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          ) : null}
        </button>

        {user ? (
          <Link
            className="flex items-center gap-3 rounded-2xl border border-border/80 bg-card/88 px-3 py-2 shadow-sm transition hover:-translate-y-0.5 hover:shadow-soft"
            href="/settings"
          >
            <Avatar fullName={user.fullName} className="h-9 w-9" />
            <div className="hidden text-left sm:block">
              <p className="text-sm font-semibold text-navy">{user.fullName}</p>
              <p className="text-xs text-muted-foreground">{ROLE_LABELS[user.role]}</p>
            </div>
          </Link>
        ) : null}

        <Button variant="secondary" size="sm" onClick={handleLogout}>
          <LogOut className="h-4 w-4" />
          Выйти
        </Button>
      </div>
    </div>
  );
}
