"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  BookOpen,
  CalendarDays,
  ChartColumnBig,
  FileText,
  FolderKanban,
  LayoutDashboard,
  NotebookPen,
  Settings,
  Shield,
  Users,
  WandSparkles
} from "lucide-react";

import { APP_NAME_SHORT, APP_SUBTITLE } from "@/lib/brand";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { ROLE_LABELS } from "@/lib/constants";
import { useAuthStore } from "@/store/auth-store";

const baseItems = [
  { href: "/dashboard", label: "Главная", icon: LayoutDashboard },
  { href: "/reports", label: "Мои отчеты", icon: FileText },
  { href: "/generator", label: "ГОСТ-генератор", icon: WandSparkles },
  { href: "/tasks", label: "Задания", icon: FolderKanban },
  { href: "/calendar", label: "Календарь", icon: CalendarDays },
  { href: "/notifications", label: "Уведомления", icon: Bell },
  { href: "/analytics", label: "Аналитика", icon: ChartColumnBig },
  { href: "/settings", label: "Настройки", icon: Settings }
];

const teacherItems = [
  { href: "/teacher", label: "Проверка отчетов", icon: NotebookPen }
];

const adminItems = [
  { href: "/admin/users", label: "Пользователи", icon: Users },
  { href: "/admin/groups", label: "Группы", icon: Shield },
  { href: "/admin/subjects", label: "Дисциплины", icon: BookOpen },
  { href: "/admin/deadlines", label: "Дедлайны", icon: CalendarDays }
];

export function Sidebar() {
  const pathname = usePathname();
  const user = useAuthStore((state) => state.user);
  const items = [
    ...baseItems,
    ...(user?.role === "TEACHER" || user?.role === "ADMIN" ? teacherItems : []),
    ...(user?.role === "ADMIN" ? adminItems : [])
  ];

  return (
    <aside className="hidden w-[280px] shrink-0 flex-col rounded-[32px] border border-border/70 bg-secondary p-5 text-secondary-foreground shadow-panel lg:flex">
      <Link className="mb-8 flex items-center gap-3 px-2" href="/dashboard">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10">
          <FileText className="h-6 w-6" />
        </div>
        <div>
          <p className="text-lg font-semibold">{APP_NAME_SHORT}</p>
          <p className="text-xs text-white/60">{APP_SUBTITLE}</p>
        </div>
      </Link>

      <nav className="space-y-2">
        {items.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-2xl px-4 py-3 text-sm text-white/70 transition hover:bg-white/10 hover:text-white",
                active && "bg-violet text-white shadow-soft"
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto rounded-[28px] border border-white/10 bg-white/5 p-4">
        {user ? (
          <div className="flex items-center gap-3">
            <Avatar fullName={user.fullName} />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{user.fullName}</p>
              <p className="text-xs text-white/60">{ROLE_LABELS[user.role]}</p>
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
