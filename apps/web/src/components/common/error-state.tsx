"use client";

import Link from "next/link";
import { AlertTriangle, LifeBuoy, RotateCcw } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type StateAction = {
  label: string;
  href?: string;
  onClick?: () => void;
};

export function ErrorState({
  title,
  description,
  actionLabel = "Повторить попытку",
  onRetry,
  hints = [],
  secondaryAction
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onRetry?: () => void;
  hints?: string[];
  secondaryAction?: StateAction;
}) {
  return (
    <Card className="overflow-hidden border-danger/10">
      <div className="relative flex min-h-[280px] flex-col items-center justify-center px-6 py-10 text-center">
        <div className="absolute inset-x-8 top-0 h-24 rounded-b-[36px] bg-gradient-to-b from-danger/10 to-transparent" />
        <div className="relative flex h-16 w-16 items-center justify-center rounded-[24px] bg-danger/10 text-danger shadow-soft">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.28em] text-danger">Нужна помощь</p>
        <h3 className="mt-3 text-xl font-semibold text-navy">{title}</h3>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>

        {hints.length ? (
          <div className="mt-6 grid w-full max-w-2xl gap-3 text-left md:grid-cols-2">
            {hints.map((hint) => (
              <div
                className="rounded-[22px] border border-danger/10 bg-danger/5 px-4 py-3 text-sm text-muted-foreground"
                key={hint}
              >
                {hint}
              </div>
            ))}
          </div>
        ) : null}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          {onRetry ? (
            <Button onClick={onRetry} variant="secondary">
              <RotateCcw className="h-4 w-4" />
              {actionLabel}
            </Button>
          ) : null}

          {secondaryAction?.href ? (
            <Link
              className={cn(buttonVariants({ variant: "ghost" }), "justify-center")}
              href={secondaryAction.href}
            >
              <LifeBuoy className="h-4 w-4" />
              {secondaryAction.label}
            </Link>
          ) : secondaryAction ? (
            <Button onClick={secondaryAction.onClick} variant="ghost">
              <LifeBuoy className="h-4 w-4" />
              {secondaryAction.label}
            </Button>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
