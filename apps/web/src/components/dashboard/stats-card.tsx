import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function StatsCard({
  value,
  label,
  accent,
  href,
  onClick
}: {
  value: number | string;
  label: string;
  accent: string;
  href?: string;
  onClick?: () => void;
}) {
  const clickable = Boolean(href || onClick);
  const content = (
    <Card className="relative overflow-hidden border-border/80 bg-card/92 transition hover:-translate-y-1 hover:shadow-panel">
      <div
        className="absolute right-0 top-0 h-20 w-20 rounded-full blur-3xl"
        style={{ backgroundColor: accent, opacity: 0.18 }}
      />
      <div className="flex items-start justify-between">
        <div>
          <p className="text-3xl font-semibold text-navy">{value}</p>
          <p className="mt-2 text-sm text-muted-foreground">{label}</p>
        </div>
        {clickable ? (
          <div className="rounded-2xl border border-border/80 bg-muted/70 p-2 shadow-sm">
            <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
          </div>
        ) : null}
      </div>
    </Card>
  );

  if (href) {
    return (
      <Link className="block" href={href}>
        {content}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button
        className={cn("block w-full text-left", clickable && "cursor-pointer")}
        onClick={onClick}
        type="button"
      >
        {content}
      </button>
    );
  }

  return content;
}
