import React from 'react';
import { ArrowRight, ArrowUp } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string;
  icon: React.ReactNode;
  iconBgClass: string;
  barColorClass: string;
  deltaPercent?: number | null;
  actionLabel?: string;
  onAction?: () => void;
}

export function StatCard({
  title,
  value,
  icon,
  iconBgClass,
  barColorClass,
  deltaPercent,
  actionLabel,
  onAction,
}: StatCardProps) {
  return (
    <div className="group relative flex flex-col justify-between rounded-xl border border-[#DFE6EE] bg-white p-4 shadow-[0_2px_8px_rgba(11,43,76,0.04)] transition-all duration-300 ease-out hover:-translate-y-1 hover:border-[#0755B8]/30 hover:shadow-[0_12px_24px_rgba(11,43,76,0.10)]">
      <div className="flex items-start gap-3.5">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white transition-transform duration-300 ease-out group-hover:scale-110 group-hover:rotate-3 ${iconBgClass}`}
        >
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-[#142B45]">{title}</p>
          <p className="font-mono-num mt-0.5 text-2xl font-bold tracking-tight text-[#0B2B4C]">{value}</p>
          {typeof deltaPercent === 'number' && (
            <div
              className={`mt-1 inline-flex items-center gap-0.5 text-xs font-semibold ${
                deltaPercent >= 0 ? 'text-[#0FA968]' : 'text-red-600'
              }`}
            >
              <ArrowUp className={`h-3.5 w-3.5 ${deltaPercent < 0 ? 'rotate-180' : ''}`} />
              <span>{Math.abs(deltaPercent)}%</span>
            </div>
          )}
        </div>
      </div>

      {actionLabel && onAction && (
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={onAction}
            className="group/btn inline-flex items-center gap-1 text-xs font-semibold text-red-600 transition-colors hover:text-red-700 whitespace-nowrap"
          >
            <span>{actionLabel}</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/btn:translate-x-1" />
          </button>
        </div>
      )}

      {/* Subtle 3-bar accent matching dashboard reference */}
      {!actionLabel && (
        <div className="pointer-events-none absolute bottom-3 right-3.5 flex items-end gap-1 opacity-30 transition-opacity duration-300 group-hover:opacity-65">
          <span className={`h-3 w-2 origin-bottom rounded-t-sm transition-transform duration-300 group-hover:scale-y-125 ${barColorClass}`} />
          <span className={`h-5 w-2 origin-bottom rounded-t-sm transition-transform duration-300 delay-75 group-hover:scale-y-115 ${barColorClass}`} />
          <span className={`h-7 w-2 origin-bottom rounded-t-sm transition-transform duration-300 delay-150 group-hover:scale-y-110 ${barColorClass}`} />
        </div>
      )}
    </div>
  );
}
