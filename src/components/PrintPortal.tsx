import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

interface PrintPortalProps {
  children: React.ReactNode;
}

export function PrintPortal({ children }: PrintPortalProps) {
  useEffect(() => {
    const currentCount = Number(document.body.dataset.printPortalCount || '0');
    document.body.dataset.printPortalCount = String(currentCount + 1);
    document.body.classList.add('has-print-portal');

    return () => {
      const nextCount = Math.max(0, Number(document.body.dataset.printPortalCount || '1') - 1);
      if (nextCount === 0) {
        delete document.body.dataset.printPortalCount;
        document.body.classList.remove('has-print-portal');
      } else {
        document.body.dataset.printPortalCount = String(nextCount);
      }
    };
  }, []);

  if (typeof document === 'undefined') return null;

  return createPortal(<div className="print-only-root hidden">{children}</div>, document.body);
}
