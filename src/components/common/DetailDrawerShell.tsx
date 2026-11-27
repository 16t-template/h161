import React, { useState, useEffect } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  SquarePen,
  Trash2,
  Copy,
  Check,
  PanelRightClose,
  PanelRight,
  PanelRightOpen,
  Maximize2,
  Minimize2,
  AlertCircle,
} from 'lucide-react';

export type DrawerWidthMode = 'narrow' | 'normal' | 'wide' | 'fullscreen';

export interface DetailDrawerShellProps {
  /** ARIA label for the dialog */
  ariaLabel?: string;
  /** Icon rendered in the top-left badge */
  icon: React.ReactNode;
  /** Main title in the top-left header */
  title: React.ReactNode;
  /** Subtitle (e.g., item code or name) below the title */
  subtitle?: React.ReactNode;
  /** Optional badges or extra elements next to the title */
  headerBadges?: React.ReactNode;
  /** Initial width mode (defaults to 'normal') */
  defaultWidthMode?: DrawerWidthMode;
  /** Current 0-based index for record navigation */
  currentIndex?: number;
  /** Total record count for record navigation */
  totalCount?: number;
  /** Previous record handler */
  onPrev?: () => void;
  /** Next record handler */
  onNext?: () => void;
  /** Explicit hasPrev override when totalCount/currentIndex aren't used */
  hasPrev?: boolean;
  /** Explicit hasNext override when totalCount/currentIndex aren't used */
  hasNext?: boolean;
  /** Close drawer handler */
  onClose: () => void;
  /** Edit handler (shows 'Sửa' button in footer when provided) */
  onEdit?: () => void;
  /** Delete handler (shows 'Xóa' button in footer when provided) */
  onDelete?: () => void;
  /** Whether to show inline delete confirmation bar before calling onDelete (default: true) */
  confirmDelete?: boolean;
  /** Custom delete confirmation prompt text */
  deleteConfirmMessage?: string;
  /** Copy handler (shows 'Sao chép' button in footer when provided) */
  onCopy?: () => void;
  /** Whether copy succeeded recently */
  copied?: boolean;
  /** Optional extra action buttons placed before Sao chép / Sửa / Xóa in the footer */
  footerExtraActions?: React.ReactNode;
  /** Optional custom className for the scrollable body container */
  bodyClassName?: string;
  /** Drawer body content */
  children: React.ReactNode;
}

export const DetailDrawerShell: React.FC<DetailDrawerShellProps> = ({
  ariaLabel,
  icon,
  title,
  subtitle,
  headerBadges,
  defaultWidthMode = 'normal',
  currentIndex,
  totalCount,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
  onClose,
  onEdit,
  onDelete,
  confirmDelete = true,
  deleteConfirmMessage = 'Xác nhận xóa bản ghi này?',
  onCopy,
  copied = false,
  footerExtraActions,
  bodyClassName = 'flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-muted/20 custom-scrollbar',
  children,
}) => {
  const [widthMode, setWidthMode] = useState<DrawerWidthMode>(defaultWidthMode);
  const [prevWidthMode, setPrevWidthMode] = useState<DrawerWidthMode>(defaultWidthMode);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Reset inline delete confirmation when switching records
  useEffect(() => {
    setShowDeleteConfirm(false);
  }, [currentIndex, title, subtitle]);

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const toggleFullscreen = () => {
    if (widthMode === 'fullscreen') {
      setWidthMode(prevWidthMode === 'fullscreen' ? 'normal' : prevWidthMode);
    } else {
      setPrevWidthMode(widthMode);
      setWidthMode('fullscreen');
    }
  };

  const getDrawerWidthStyle = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      return '100vw';
    }
    switch (widthMode) {
      case 'narrow':
        return 'min(540px, 100vw)';
      case 'wide':
        return 'min(1024px, 100vw)';
      case 'fullscreen':
        return '100vw';
      case 'normal':
      default:
        return 'min(768px, -6rem + 100vw)';
    }
  };

  const showNav = Boolean(onPrev || onNext || (totalCount !== undefined && totalCount > 0));
  const canPrev =
    hasPrev !== undefined
      ? hasPrev
      : currentIndex !== undefined
      ? currentIndex > 0
      : Boolean(onPrev);
  const canNext =
    hasNext !== undefined
      ? hasNext
      : currentIndex !== undefined && totalCount !== undefined
      ? currentIndex < totalCount - 1
      : Boolean(onNext);

  const handleDeleteClick = () => {
    if (!onDelete) return;
    if (confirmDelete) {
      setShowDeleteConfirm(true);
    } else {
      onDelete();
    }
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
      />

      {/* Main Drawer Container */}
      <div
        className="fixed inset-y-0 right-0 w-full bg-card shadow-2xl flex flex-col h-[100dvh] border-l border-border outline-none transform-gpu z-50 transition-[width] duration-200"
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel || (typeof title === 'string' ? title : 'Chi tiết')}
        tabIndex={-1}
        style={{
          width: getDrawerWidthStyle(),
          maxWidth: '100vw',
        }}
      >
        {/* Top Header */}
        <div
          className="flex items-center justify-between gap-3 sm:gap-4 border-b border-border bg-card shrink-0"
          style={{
            paddingTop: 'max(0.5rem, env(safe-area-inset-top, 0px))',
            paddingBottom: '0.5rem',
            paddingLeft: 'max(0.75rem, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(0.75rem, env(safe-area-inset-right, 0px))',
          }}
        >
          {/* Left Title */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0">
              {icon}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-semibold text-foreground leading-tight truncate">
                  {title}
                </h3>
                {headerBadges}
              </div>
              {subtitle && (
                <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-1 shrink-0">
            {/* Width Switcher (Tablet/Desktop) */}
            <div
              role="group"
              aria-label="Bề rộng ngăn bên"
              className="hidden sm:flex items-center gap-0.5 shrink-0 rounded-xl border border-border p-0.5"
            >
              <button
                type="button"
                aria-pressed={widthMode === 'narrow'}
                aria-label="Hẹp"
                title="Hẹp"
                onClick={() => setWidthMode('narrow')}
                className={`p-2 rounded-lg transition-colors active:scale-90 hover:bg-muted hover:text-foreground cursor-pointer ${
                  widthMode === 'narrow' ? 'bg-muted text-foreground' : 'text-muted-foreground'
                }`}
              >
                <PanelRightClose className="w-4 h-4 stroke-[2.5px]" />
              </button>
              <button
                type="button"
                aria-pressed={widthMode === 'normal'}
                aria-label="Chuẩn"
                title="Chuẩn"
                onClick={() => setWidthMode('normal')}
                className={`p-2 rounded-lg transition-colors active:scale-90 hover:bg-muted hover:text-foreground cursor-pointer ${
                  widthMode === 'normal' ? 'bg-muted text-foreground' : 'text-muted-foreground'
                }`}
              >
                <PanelRight className="w-4 h-4 stroke-[2.5px]" />
              </button>
              <button
                type="button"
                aria-pressed={widthMode === 'wide'}
                aria-label="Rộng"
                title="Rộng"
                onClick={() => setWidthMode('wide')}
                className={`p-2 rounded-lg transition-colors active:scale-90 hover:bg-muted hover:text-foreground cursor-pointer ${
                  widthMode === 'wide' ? 'bg-muted text-foreground' : 'text-muted-foreground'
                }`}
              >
                <PanelRightOpen className="w-4 h-4 stroke-[2.5px]" />
              </button>
            </div>

            {/* Prev / Next Navigation */}
            {showNav && (
              <div className="flex items-center gap-0.5 shrink-0 sm:ml-1">
                <button
                  type="button"
                  disabled={!canPrev}
                  onClick={onPrev}
                  aria-label="Bản ghi trước"
                  title="Bản ghi trước"
                  className="p-2 rounded-lg text-muted-foreground transition-colors active:scale-90 hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4 stroke-[2.5px]" />
                </button>
                {currentIndex !== undefined && totalCount !== undefined && (
                  <span className="text-xs font-medium text-muted-foreground tabular-nums px-1 select-none whitespace-nowrap">
                    {currentIndex + 1}/{totalCount}
                  </span>
                )}
                <button
                  type="button"
                  disabled={!canNext}
                  onClick={onNext}
                  aria-label="Bản ghi tiếp theo"
                  title="Bản ghi tiếp theo"
                  className="p-2 rounded-lg text-muted-foreground transition-colors active:scale-90 hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4 stroke-[2.5px]" />
                </button>
              </div>
            )}

            {/* Fullscreen Toggle */}
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={widthMode === 'fullscreen' ? 'Thu nhỏ' : 'Mở rộng toàn màn hình'}
              title={widthMode === 'fullscreen' ? 'Thu nhỏ' : 'Mở rộng toàn màn hình'}
              className="hidden sm:inline-flex p-2 rounded-lg text-muted-foreground transition-colors active:scale-90 hover:bg-muted hover:text-foreground cursor-pointer"
            >
              {widthMode === 'fullscreen' ? (
                <Minimize2 className="w-4 h-4 stroke-[2.5px]" />
              ) : (
                <Maximize2 className="w-4 h-4 stroke-[2.5px]" />
              )}
            </button>

            {/* Close */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              title="Đóng (Esc)"
              className="p-2 rounded-lg text-muted-foreground transition-colors active:scale-90 hover:bg-muted hover:text-foreground cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[2.5px]" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className={bodyClassName}>{children}</div>

        {/* Sticky Footer */}
        <div
          className="bg-card border-t border-border flex items-center shrink-0 w-full gap-2 z-10"
          style={{
            paddingTop: '0.5rem',
            paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom, 0px))',
            paddingLeft: 'max(0.75rem, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(0.75rem, env(safe-area-inset-right, 0px))',
          }}
        >
          {showDeleteConfirm && onDelete ? (
            <div className="flex items-center justify-between w-full gap-2 animate-in fade-in duration-200">
              <span className="text-xs font-semibold text-rose-600 flex items-center gap-1.5 truncate">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span className="truncate">{deleteConfirmMessage}</span>
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(false)}
                  className="px-3 py-1.5 rounded-lg border border-border text-xs font-medium hover:bg-muted cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDelete();
                    setShowDeleteConfirm(false);
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 shadow-xs cursor-pointer"
                >
                  Xác nhận xóa
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between w-full gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center justify-center whitespace-nowrap rounded-lg font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-muted h-8 px-3 text-xs text-muted-foreground hover:text-foreground border border-border cursor-pointer"
              >
                Đóng
              </button>

              <div className="flex items-center gap-1.5 sm:gap-2">
                {footerExtraActions}

                {onCopy && (
                  <button
                    type="button"
                    onClick={onCopy}
                    className="inline-flex items-center justify-center whitespace-nowrap rounded-lg font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-muted h-8 px-2.5 sm:px-3 text-xs text-muted-foreground hover:text-foreground border border-border cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 sm:mr-1.5 shrink-0 text-emerald-500" />
                        <span className="hidden xs:inline">Đã sao chép</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 sm:mr-1.5 shrink-0" />
                        <span className="hidden xs:inline">Sao chép</span>
                      </>
                    )}
                  </button>
                )}

                {onEdit && (
                  <button
                    type="button"
                    onClick={onEdit}
                    className="inline-flex items-center justify-center whitespace-nowrap rounded-lg font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 h-8 px-3 text-xs bg-primary text-primary-foreground shadow-xs hover:bg-primary/90 cursor-pointer"
                  >
                    <SquarePen className="w-3.5 h-3.5 sm:mr-1.5 shrink-0" />
                    Sửa
                  </button>
                )}

                {onDelete && (
                  <button
                    type="button"
                    onClick={handleDeleteClick}
                    className="inline-flex items-center justify-center whitespace-nowrap rounded-lg font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 h-8 px-2.5 sm:px-3 text-xs text-rose-600 hover:bg-rose-500/10 border border-rose-200 dark:border-rose-950 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 sm:mr-1.5 shrink-0" />
                    Xóa
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
