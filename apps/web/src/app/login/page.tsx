"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { APP_NAME, APP_TAGLINE } from "@/lib/brand";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import type { User } from "@/types";

type LoginForm = {
  email: string;
  password: string;
};

export default function LoginPage() {
  const router = useRouter();
  const setSession = useAuthStore((state) => state.setSession);
  const { register, handleSubmit, formState, setValue } = useForm<LoginForm>({
    mode: "onBlur",
    defaultValues: {
      email: "student@dpo.local",
      password: "Password123!"
    }
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      const session = await api.post<{ accessToken: string; user: User }>(
        "/auth/login",
        values,
        false
      );
      setSession(session);
      toast.success("Вход выполнен");
      router.replace("/dashboard");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось войти");
    }
  });

  const demoProfiles = [
    { email: "student@dpo.local", role: "Студент" },
    { email: "teacher@dpo.local", role: "Преподаватель" },
    { email: "admin@dpo.local", role: "Администратор" }
  ];

  return (
    <div className="min-h-screen bg-background bg-page-glow px-4 py-10">
      <div className="mx-auto grid min-h-[calc(100vh-80px)] max-w-6xl gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="flex flex-col justify-center">
          <p className="mb-4 inline-flex w-fit rounded-full bg-accent px-4 py-2 text-sm font-medium text-secondary">
            Финальная версия платформы
          </p>
          <h1 className="font-[family-name:var(--font-display)] text-5xl font-semibold leading-tight text-navy">
            {APP_NAME}
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
            {APP_TAGLINE}
          </p>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {demoProfiles.map(({ email, role }) => (
              <button
                className="text-left"
                key={email}
                onClick={() => {
                  setValue("email", email, { shouldValidate: true });
                  setValue("password", "Password123!", { shouldValidate: true });
                }}
                type="button"
              >
                <Card className="h-full bg-card/78 p-5 transition hover:-translate-y-1 hover:shadow-panel">
                <p className="text-sm font-semibold text-navy">{role}</p>
                <p className="mt-2 text-sm text-muted-foreground">{email}</p>
                <p className="mt-3 text-xs text-muted-foreground">Нажмите, чтобы подставить вход</p>
                </Card>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center">
          <Card className="w-full bg-card/86 p-8">
            <div className="mb-8">
              <h2 className="text-2xl font-semibold text-navy">Вход в систему</h2>
              <p className="mt-2 text-sm text-muted-foreground">Войдите и продолжите работу.</p>
            </div>

            <form className="space-y-4" onSubmit={onSubmit}>
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Email</label>
                <Input
                  data-testid="login-email-input"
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
                <label className="text-sm font-medium text-muted-foreground">Пароль</label>
                <Input
                  data-testid="login-password-input"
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

              <Button
                className="w-full"
                data-testid="login-submit-button"
                disabled={formState.isSubmitting}
                type="submit"
              >
                {formState.isSubmitting ? "Входим..." : "Войти"}
              </Button>
            </form>

            <p className="mt-6 text-sm text-muted-foreground">
              Нет аккаунта?{" "}
              <Link className="font-medium text-secondary" href="/register">
                Зарегистрироваться
              </Link>
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
