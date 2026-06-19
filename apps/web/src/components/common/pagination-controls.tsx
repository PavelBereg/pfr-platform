import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";

export function PaginationControls({
  page,
  totalPages,
  total,
  itemLabel,
  onPageChange
}: {
  page: number;
  totalPages: number;
  total: number;
  itemLabel: string;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) {
    return null;
  }

  const pages = Array.from({ length: totalPages }, (_, index) => index + 1).filter(
    (value) =>
      value === 1 ||
      value === totalPages ||
      Math.abs(value - page) <= 1
  );

  return (
    <div className="flex flex-col gap-3 rounded-[24px] border border-white/70 bg-white/80 px-4 py-4 shadow-panel md:flex-row md:items-center md:justify-between">
      <p className="text-sm text-slate-500">
        Всего: <span className="font-semibold text-navy">{total}</span> {itemLabel}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          size="sm"
          variant="secondary"
        >
          <ChevronLeft className="h-4 w-4" />
          Назад
        </Button>

        {pages.map((value, index) => {
          const previous = pages[index - 1];
          const needsGap = previous && value - previous > 1;

          return (
            <div className="flex items-center gap-2" key={value}>
              {needsGap ? <span className="px-1 text-slate-400">…</span> : null}
              <button
                className={`flex h-9 w-9 items-center justify-center rounded-2xl text-sm font-medium transition ${
                  value === page
                    ? "bg-violet text-white shadow-soft"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
                onClick={() => onPageChange(value)}
                type="button"
              >
                {value}
              </button>
            </div>
          );
        })}

        <Button
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          size="sm"
          variant="secondary"
        >
          Вперед
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
