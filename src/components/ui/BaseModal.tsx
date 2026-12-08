import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';

export interface BaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '5xl';
  compact?: boolean;
  hideCloseButton?: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

const SIZE_CLASSES: Record<NonNullable<BaseModalProps['size']>, string> = {
  sm: 'max-w-[360px] sm:max-w-[390px]',
  md: 'max-w-[420px] sm:max-w-[450px]',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
  '5xl': 'max-w-5xl',
};

export const BaseModal: React.FC<BaseModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  size = 'md',
  compact = true,
  hideCloseButton = false,
  children,
  footer,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !hideCloseButton) {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, hideCloseButton]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-3"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          {/* Backdrop layer — Framer Motion controls opacity only */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={hideCloseButton ? undefined : onClose}
            className="fixed inset-0 bg-slate-900/35"
            aria-hidden="true"
          />

          {/* Modal Card — Framer Motion controls transform & opacity; CSS handles layout */}
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{
              opacity: { duration: 0.1, ease: 'easeOut' },
              y: { type: 'spring', stiffness: 480, damping: 34 },
              scale: { type: 'spring', stiffness: 480, damping: 34 },
            }}
            className={`base-modal-card relative z-10 w-full ${SIZE_CLASSES[size]} max-h-[88dvh] flex flex-col bg-white rounded-t-2xl sm:rounded-2xl border border-[#E2E8F5] shadow-[0_20px_48px_rgba(48,62,102,0.18)] overflow-hidden`}
          >
            {/* Mobile Bottom Sheet Handle */}
            <div className="sm:hidden pt-1.5 pb-0.5 bg-[#FAFBFD] flex justify-center" aria-hidden="true">
              <div className="w-9 h-1 rounded-full bg-slate-300" />
            </div>

            <div
              className={`base-modal-header flex items-center justify-between gap-2.5 border-b border-[#EEF2FA] bg-[#FAFBFD] shrink-0 ${
                compact ? 'px-3.5 py-2 sm:px-4 sm:py-2.5' : 'px-4 sm:px-5 py-3'
              }`}
            >
              <div className="min-w-0 flex-1">
                <h2 className={`${compact ? 'text-sm sm:text-[15px]' : 'text-base sm:text-lg'} font-bold text-slate-800 leading-tight truncate`}>
                  {title}
                </h2>
                {subtitle && (
                  <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 leading-snug truncate">
                    {subtitle}
                  </p>
                )}
              </div>
              {!hideCloseButton && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={`ปิดหน้าต่าง ${title}`}
                  className="shrink-0 w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-[#EEF2FF] transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div
              className={`base-modal-body flex-1 overflow-y-auto scroll-touch ${
                compact ? 'p-3 sm:p-3.5' : 'px-4 sm:px-5 py-3.5 sm:py-4'
              }`}
            >
              {children}
            </div>

            {footer && (
              <div
                className={`base-modal-footer pb-safe border-t border-[#EEF2FA] bg-[#FAFBFD] flex flex-wrap items-center justify-end gap-2 shrink-0 ${
                  compact ? 'px-3.5 py-2.5 sm:px-4 sm:py-2.5' : 'px-4 sm:px-5 py-3'
                }`}
              >
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
