import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { ToastMessage } from '../hooks/useAuth';

interface NotificationProps {
  items: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function Notification({ items, onDismiss }: NotificationProps) {
  if (!items.length) return null;

  return (
    <div className="no-print fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2">
      {items.map((item) => {
        const style =
          item.type === 'success'
            ? 'border-[#0FA968]/30 bg-[#E7F7EF] text-[#0B5D3B]'
            : item.type === 'error'
              ? 'border-red-300 bg-red-50 text-red-800'
              : 'border-[#0755B8]/30 bg-blue-50 text-[#0B2B4C]';

        return (
          <div
            key={item.id}
            role="status"
            className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm shadow-lg ${style}`}
          >
            {item.type === 'success' && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0FA968]" />}
            {item.type === 'error' && <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />}
            {item.type === 'info' && <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0755B8]" />}
            <span className="flex-1 font-medium leading-snug">{item.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(item.id)}
              className="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
