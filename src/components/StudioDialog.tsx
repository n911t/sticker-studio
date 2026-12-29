import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface StudioDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export const StudioDialog: React.FC<StudioDialogProps> = ({
  open,
  onClose,
  title,
  subtitle,
  icon,
  children,
  maxWidthClass = 'w-[min(94vw,760px)]',
}) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback light-dismiss for browsers without native closedby="any"
  const isOutside = (e: React.PointerEvent<HTMLDialogElement>) => {
    const dialog = ref.current;
    if (!dialog) return false;
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
      className={`${maxWidthClass} rounded-2xl glass-panel border border-white/10 shadow-2xl overflow-hidden text-slate-100`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={() => {
        if (ref.current) ref.current.returnValue = '';
        if (open) onClose();
      }}
      onPointerDown={(e) => {
        pressedOutsideRef.current = isOutside(e);
      }}
      onPointerUp={(e) => {
        if (pressedOutsideRef.current && isOutside(e)) {
          onClose();
        }
        pressedOutsideRef.current = false;
      }}
    >
      <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-white/10 bg-[#121521]/95 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          {icon && (
            <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-400/25 flex items-center justify-center text-violet-300 shrink-0">
              {icon}
            </div>
          )}
          <div className="min-w-0">
            <h1 id={titleId} className="text-base font-bold text-white truncate">
              {title}
            </h1>
            {subtitle && <p className="text-xs text-slate-400 truncate">{subtitle}</p>}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="studio-scroll p-5 flex-1 min-h-0">{children}</div>
    </dialog>
  );
};
