export function PageLoader({ label = "Загрузка данных..." }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <div className="space-y-4 text-center">
        <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-violet/20 border-t-violet" />
        <p className="text-sm text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}
