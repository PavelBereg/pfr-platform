"use client";

import Link from "next/link";
import { ArrowRight, Inbox } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type StateAction = {
  label: string;
  href?: string;
  onClick?: () => void;
};

export function EmptyState({
  title,
  description,
  eyebrow = "Пока пусто",
  hints = [],
  primaryAction,
  secondaryAction,
  icon: Icon = Inbox
}: {
  title: string;
  description: string;
  eyebrow?: string;
  hints?: string[];
  primaryAction?: StateAction;
  secondaryAction?: StateAction;
  icon?: typeof Inbox;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="relative flex min-h-[260px] flex-col items-center justify-center px-6 py-10 text-center">
        <div className="absolute inset-x-8 top-0 h-24 rounded-b-[36px] bg-gradient-to-b from-primary/12 to-transparent" />
        <div className="relative flex h-16 w-16 items-center justify-center rounded-[24px] bg-accent text-secondary shadow-soft">
          <Icon className="h-7 w-7" />
        </div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.28em] text-secondary">{eyebrow}</p>
        <h3 className="mt-3 text-xl font-semibold text-navy">{title}</h3>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>

        {hints.length ? (
          <div className="mt-6 grid w-full max-w-2xl gap-3 text-left md:grid-cols-2">
            {hints.map((hint) => (
              <div
                className="rounded-[22px] border border-border bg-muted/55 px-4 py-3 text-sm text-muted-foreground"
                key={hint}
              >
                {hint}
              </div>
            ))}
          </div>
        ) : null}

        {primaryAction || secondaryAction ? (
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            {primaryAction?.href ? (
              <Link className={buttonVariants()} href={primaryAction.href}>
                {primaryAction.label}
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : primaryAction ? (
              <Button onClick={primaryAction.onClick}>
                {primaryAction.label}
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : null}

            {secondaryAction?.href ? (
              <Link
                className={cn(buttonVariants({ variant: "secondary" }), "justify-center")}
                href={secondaryAction.href}
              >
                {secondaryAction.label}
              </Link>
            ) : secondaryAction ? (
              <Button onClick={secondaryAction.onClick} variant="secondary">
                {secondaryAction.label}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </Card>
  );
}
