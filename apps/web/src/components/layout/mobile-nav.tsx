"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  CalendarDays,
  FileText,
  LayoutDashboard,
  NotebookPen,
  UserCircle2,
  WandSparkles
} from "lucide-react";

import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";

export function MobileNav() {
  const pathname = usePathname();
  const user = useAuthStore((state) => state.user);
  const items = [
    { href: "/dashboard", label: "Главная", icon: LayoutDashboard },
    { href: "/reports", label: "Отчеты", icon: FileText },
    {
      href: user?.role === "TEACHER" || user?.role === "ADMIN" ? "/teacher" : "/generator",
      label: user?.role === "TEACHER" || user?.role === "ADMIN" ? "Проверка" : "Генератор",
      icon: user?.role === "TEACHER" || user?.role === "ADMIN" ? NotebookPen : WandSparkles
    },
    { href: "/calendar", label: "Календарь", icon: CalendarDays },
    { href: "/notifications", label: "Уведомления", icon: Bell },
    { href: "/settings", label: "Профиль", icon: UserCircle2 }
  ];

  return (
    <div className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-24px)] -translate-x-1/2 rounded-[28px] border border-border/80 bg-card/90 p-2 shadow-panel backdrop-blur lg:hidden">
      <div className="grid grid-cols-6 items-center">
        {items.map((item, index) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);

          if (index === 2) {
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex flex-col items-center gap-1 text-xs text-muted-foreground"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-white shadow-soft">
                  <Icon className="h-5 w-5" />
                </span>
                {item.label}
              </Link>
            );
          }

          return (
            <Link
                key={item.href}
                href={item.href}
                className={cn(
                "flex flex-col items-center gap-1 py-2 text-xs text-muted-foreground",
                active && "text-secondary"
              )}
            >
              <Icon className="h-5 w-5" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
