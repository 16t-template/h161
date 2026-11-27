import React, { useState } from 'react';
import {
  KeyRound,
  Eye,
  EyeOff,
  Copy,
  Check,
  ExternalLink,
  Star,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { DetailDrawerShell } from '../common/DetailDrawerShell';
import { PasswordItem } from '../../types/password';
import { PASSWORD_CATEGORIES } from '../../data/passwords';
import { formatDate } from '../../utils/dateUtils';

interface PasswordDetailDrawerProps {
  item: PasswordItem;
  currentIndex: number;
  totalCount: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onEdit: (item: PasswordItem) => void;
  onDelete: (id: string) => void;
  onToggleFavorite: (id: string) => void;
}

export const PasswordDetailDrawer: React.FC<PasswordDetailDrawerProps> = ({
  item,
  currentIndex,
  totalCount,
  onClose,
  onPrev,
  onNext,
  onEdit,
  onDelete,
  onToggleFavorite,
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const handleCopy = (text: string, fieldName: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleCopyAll = () => {
    const text = `TÀI KHOẢN: ${item.title} (${item.code})
Tên đăng nhập: ${item.username || '—'}
URL: ${item.url || '—'}
Ghi chú: ${item.note || '—'}`;
    navigator.clipboard.writeText(text);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  };

  const categoryInfo = PASSWORD_CATEGORIES.find((c) => c.id === item.category);

  return (
    <DetailDrawerShell
      ariaLabel={`Chi tiết tài khoản ${item.title}`}
      icon={<KeyRound className="w-5 h-5" />}
      title="Chi tiết Tài khoản"
      subtitle={`${item.code} • ${item.title}`}
      headerBadges={
        <button
          type="button"
          onClick={() => onToggleFavorite(item.id)}
          className={`p-1 rounded-lg transition-colors cursor-pointer ${
            item.isFavorite
              ? 'text-amber-500 bg-amber-500/10'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
          title="Yêu thích"
        >
          <Star className={`w-3.5 h-3.5 ${item.isFavorite ? 'fill-amber-500' : ''}`} />
        </button>
      }
      currentIndex={currentIndex}
      totalCount={totalCount}
      onPrev={onPrev}
      onNext={onNext}
      onClose={onClose}
      onCopy={handleCopyAll}
      copied={copiedAll}
      onEdit={() => onEdit(item)}
      onDelete={() => onDelete(item.id)}
      deleteConfirmMessage={`Bạn có chắc chắn muốn xóa tài khoản "${item.title}"?`}
      bodyClassName="flex-1 overflow-y-auto p-4 md:p-6 space-y-5 custom-scrollbar"
    >
            {/* Top Overview Card */}
            <div className="bg-muted/40 p-4 rounded-2xl border border-border space-y-3">
              <div className="flex items-center justify-between">
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${categoryInfo?.badgeBg || 'bg-muted'} ${categoryInfo?.color || 'text-foreground'}`}>
                  {categoryInfo?.name || item.category}
                </span>

                {item.url && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    <span>Mở trang đăng nhập</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              <h1 className="text-base font-bold text-foreground">
                {item.title}
              </h1>

              {item.url && (
                <div className="text-xs text-muted-foreground font-mono truncate">
                  {item.url}
                </div>
              )}
            </div>

            {/* Credentials Card */}
            <div className="bg-card p-4 rounded-2xl border border-border shadow-xs space-y-4">
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                Thông tin xác thực & Mật khẩu
              </h3>

              {/* Username Field */}
              <div className="p-3 rounded-xl bg-muted/40 border border-border flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <span className="text-[11px] text-muted-foreground block mb-0.5">Tên đăng nhập / Email:</span>
                  <div className="font-semibold text-xs text-foreground truncate select-all">
                    {item.username}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(item.username, 'username')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-background border border-border text-xs font-semibold text-foreground hover:bg-muted transition-colors shrink-0"
                >
                  {copiedField === 'username' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedField === 'username' ? 'Đã chép' : 'Sao chép'}</span>
                </button>
              </div>

              {/* Password Field */}
              <div className="p-3 rounded-xl bg-muted/40 border border-border space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <span className="text-[11px] text-muted-foreground block mb-0.5">Mật khẩu:</span>
                    <div className="font-mono text-sm font-bold text-primary tracking-wide break-all select-all">
                      {showPassword ? item.password : '••••••••••••••••'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="p-1.5 rounded-lg bg-background border border-border text-muted-foreground hover:text-foreground"
                      title={showPassword ? 'Ẩn' : 'Hiện'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(item.password, 'password')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold shadow-xs"
                    >
                      {copiedField === 'password' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedField === 'password' ? 'Đã chép' : 'Sao chép'}</span>
                    </button>
                  </div>
                </div>

                {/* Password Strength Score */}
                <div className="flex items-center gap-2 pt-1 border-t border-border/50 text-[11px]">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span className="text-muted-foreground">Độ mạnh mật khẩu:</span>
                  <span className="font-bold text-foreground">
                    {item.securityScore || 90}/100
                  </span>
                </div>
              </div>

              {/* 2FA / PIN Field if available */}
              {item.pinOr2FA && (
                <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/20 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <span className="text-[11px] text-amber-600 font-semibold block mb-0.5">Mã PIN / 2FA:</span>
                    <div className="font-mono text-xs font-bold text-foreground select-all">
                      {item.pinOr2FA}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(item.pinOr2FA || '', 'pin')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-background border border-border text-xs font-semibold text-foreground hover:bg-muted transition-colors shrink-0"
                  >
                    {copiedField === 'pin' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedField === 'pin' ? 'Đã chép' : 'Sao chép'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Tags & Notes */}
            {(item.tags?.length || item.note) && (
              <div className="bg-card p-4 rounded-2xl border border-border space-y-3">
                {item.tags && item.tags.length > 0 && (
                  <div>
                    <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1 mb-1.5">
                      <Tag className="w-3.5 h-3.5" /> Nhãn phân loại:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {item.tags.map((t) => (
                        <span
                          key={t}
                          className="px-2.5 py-0.5 rounded-lg bg-muted text-foreground text-xs font-medium border border-border"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {item.note && (
                  <div className="pt-2 border-t border-border">
                    <span className="text-xs font-semibold text-muted-foreground block mb-1">
                      Ghi chú:
                    </span>
                    <p className="text-xs text-foreground whitespace-pre-line leading-relaxed bg-muted/30 p-2.5 rounded-xl border border-border/60">
                      {item.note}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Audit Dates */}
            <div className="p-3 bg-muted/20 rounded-xl border border-border text-[11px] text-muted-foreground space-y-1">
              <div className="flex items-center justify-between">
                <span>Ngày đổi mật khẩu gần nhất:</span>
                <span className="font-semibold text-foreground">{item.lastChangedDate ? formatDate(item.lastChangedDate) : 'Chưa cập nhật'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Khởi tạo lúc:</span>
                <span className="font-semibold text-foreground">{item.createdAt ? formatDate(item.createdAt) : '—'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Cập nhật lần cuối:</span>
                <span className="font-semibold text-foreground">{item.updatedAt ? formatDate(item.updatedAt) : '—'}</span>
              </div>
            </div>
    </DetailDrawerShell>
  );
};
