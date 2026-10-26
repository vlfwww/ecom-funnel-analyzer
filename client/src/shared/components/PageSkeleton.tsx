export const PageSkeleton = ({ rows = 4 }: { rows?: number }) => (
  <div
    aria-label="Загрузка страницы"
    aria-busy="true"
    className="mx-auto my-8 w-full max-w-6xl animate-pulse space-y-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"
  >
    <div className="mx-auto h-7 w-2/3 max-w-sm rounded-lg bg-slate-200" />
    <div className="mx-auto h-4 w-4/5 max-w-md rounded bg-slate-100" />
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="space-y-3 rounded-2xl border border-slate-100 p-4"
        >
          <div className="h-32 rounded-xl bg-slate-100" />
          <div className="h-4 w-3/4 rounded bg-slate-200" />
          <div className="h-4 w-1/2 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  </div>
);
