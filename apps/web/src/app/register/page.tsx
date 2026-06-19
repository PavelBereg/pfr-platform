"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { APP_NAME_SHORT, APP_TAGLINE } from "@/lib/brand";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import type { Group, User } from "@/types";

type RegisterForm = {
  fullName: string;
  email: string;
  password: string;
  groupId?: string;
};

export default function RegisterPage() {
  const router = useRouter();
  const setSession = useAuthStore((state) => state.setSession);
  const [groups, setGroups] = useState<Group[]>([]);
  const { register, handleSubmit, formState } = useForm<RegisterForm>({
    mode: "onBlur"
  });

  useEffect(() => {
    const loadGroups = async () => {
      try {
        setGroups(await api.get<Group[]>("/groups", false));
      } catch {
        setGroups([]);
      }
    };

    void loadGroups();
  }, []);

  const onSubmit = handleSubmit(async (values) => {
    try {
      const session = await api.post<{ accessToken: string; user: User }>(
        "/auth/register",
        values,
        false
      );
      setSession(session);
      toast.success("Аккаунт создан");
      router.replace("/dashboard");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось зарегистрироваться");
    }
  });

  return (
    <div className="min-h-screen bg-background bg-page-glow px-4 py-10">
      <div className="mx-auto flex min-h-[calc(100vh-80px)] max-w-5xl items-center justify-center">
        <Card className="grid w-full gap-8 overflow-hidden p-0 md:grid-cols-[0.95fr_1.05fr]">
          <div className="bg-navy p-8 text-white">
            <p className="rounded-full bg-white/10 px-4 py-2 text-sm text-white/80">
              {APP_NAME_SHORT}
            </p>
            <h1 className="mt-6 font-[family-name:var(--font-display)] text-4xl font-semibold">
              Создайте аккаунт и начните работу без лишних шагов
            </h1>
            <p className="mt-6 max-w-md text-sm leading-6 text-white/70">{APP_TAGLINE}</p>
          </div>

          <div className="p-8">
            <h2 className="text-2xl font-semibold text-navy">Регистрация</h2>
            <p className="mt-2 text-sm text-slate-500">После регистрации вы сразу попадёте в кабинет.</p>

            <form className="mt-8 space-y-4" onSubmit={onSubmit}>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-600">ФИО</label>
                <Input
                  data-testid="register-fullname-input"
                  placeholder="ФИО"
                  {...register("fullName", {
                    required: "Укажите ФИО",
                    minLength: {
                      value: 6,
                      message: "Слишком короткое ФИО"
                    }
                  })}
                />
                {formState.errors.fullName ? (
                  <p className="text-sm text-danger">{formState.errors.fullName.message}</p>
                ) : null}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-600">Email</label>
                <Input
                  data-testid="register-email-input"
                  placeholder="Email"
                  type="email"
                  {...register("email", {
                    required: "Введите email",
                    pattern: {
                      value: /^\S+@\S+\.\S+$/,
                      message: "Укажите корректный email"
                    }
                  })}
                />
                {formState.errors.email ? (
                  <p className="text-sm text-danger">{formState.errors.email.message}</p>
                ) : null}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-600">Пароль</label>
                <Input
                  data-testid="register-password-input"
                  placeholder="Пароль"
                  type="password"
                  {...register("password", {
                    required: "Введите пароль",
                    minLength: {
                      value: 8,
                      message: "Пароль должен содержать минимум 8 символов"
                    }
                  })}
                />
                {formState.errors.password ? (
                  <p className="text-sm text-danger">{formState.errors.password.message}</p>
                ) : null}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-600">Группа</label>
                <select
                  data-testid="register-group-select"
                  className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none focus:border-secondary/40 focus:ring-4 focus:ring-secondary/10"
                  {...register("groupId")}
                >
                  <option value="">Без группы</option>
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </div>

              <Button
                className="w-full"
                data-testid="register-submit-button"
                disabled={formState.isSubmitting}
                type="submit"
              >
                {formState.isSubmitting ? "Создаем..." : "Создать аккаунт"}
              </Button>
            </form>

            <p className="mt-6 text-sm text-slate-500">
              Уже есть аккаунт?{" "}
              <Link className="font-medium text-secondary" href="/login">
                Войти
              </Link>
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
