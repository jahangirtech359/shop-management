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
    <div className="relative flex flex-col justify-between rounded-xl border border-[#DFE6EE] bg-white p-4 shadow-[0_2px_8px_rgba(11,43,76,0.04)]">
      <div className="flex items-start gap-3.5">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white ${iconBgClass}`}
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
            className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700 whitespace-nowrap"
          >
            <span>{actionLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Subtle 3-bar accent matching dashboard reference */}
      {!actionLabel && (
        <div className="pointer-events-none absolute bottom-3 right-3.5 flex items-end gap-1 opacity-30">
          <span className={`h-3 w-2 rounded-t-sm ${barColorClass}`} />
          <span className={`h-5 w-2 rounded-t-sm ${barColorClass}`} />
          <span className={`h-7 w-2 rounded-t-sm ${barColorClass}`} />
        </div>
      )}
    </div>
  );
}
