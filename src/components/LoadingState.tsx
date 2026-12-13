import { Loader2 } from 'lucide-react';

export function LoadingState({ label = 'Loading store data...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-[#DFE6EE] bg-white px-6 py-12 text-center">
      <Loader2 className="h-7 w-7 animate-spin text-[#0755B8]" />
      <p className="mt-3 text-sm font-medium text-[#64748B]">{label}</p>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2.5 p-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 w-full animate-pulse rounded-lg bg-slate-100" />
      ))}
    </div>
  );
}
