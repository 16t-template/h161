import React, { useState } from 'react';
import {
  FolderTree,
  Layers,
  Copy,
  Check,
  User,
  Clock,
  FileText,
} from 'lucide-react';
import { DetailDrawerShell } from '../../../components/common/DetailDrawerShell';
import { FinanceCategory } from '../../../types/financeMaster';
import { formatDate } from '../../../utils/dateUtils';

interface FinanceCategoryDetailDrawerProps {
  category: FinanceCategory;
  currentIndex: number;
  totalCount: number;
  allCategories?: FinanceCategory[];
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onEdit: (cat: FinanceCategory) => void;
  onDelete: (id: string) => void;
  onTogglePin?: (cat: FinanceCategory) => void;
}

export const FinanceCategoryDetailDrawer: React.FC<FinanceCategoryDetailDrawerProps> = ({
  category,
  currentIndex,
  totalCount,
  allCategories = [],
  onClose,
  onPrev,
  onNext,
  onEdit,
  onDelete,
}) => {
  const [copiedAll, setCopiedAll] = useState(false);

  const handleCopyAll = () => {
    const text = `DANH MỤC TÀI CHÍNH: ${category.name}
Mã: ${category.code}
Loại: ${category.type === 'income' ? 'Thu tiền' : category.type === 'expense' ? 'Chi tiền' : 'Luân chuyển'}
Cấp độ: Cấp ${category.level}
Nhóm cha: ${category.parentCategory || '—'}
Trạng thái: ${category.status === 'active' ? 'Đang hoạt động' : 'Tạm ngừng'}
Mô tả: ${category.description || '—'}
Người tạo: ${category.createdBy || '—'}
Ngày tạo: ${category.createdAt ? formatDate(category.createdAt) : '—'}`;

    navigator.clipboard.writeText(text);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  };

  // Find child categories if this is level 1
  const childCategories =
    category.level === 1
      ? allCategories.filter((c) => c.parentCategory === category.name || c.parentCategory === category.code)
      : [];

  const typeConfig = {
    income: { label: 'Khoản mục Thu', color: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' },
    expense: { label: 'Khoản mục Chi', color: 'bg-rose-500/10 text-rose-600 border-rose-500/20' },
    transfer: { label: 'Luân chuyển nội bộ', color: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
  }[category.type] || { label: category.type, color: 'bg-muted text-muted-foreground border-border' };

  return (
    <DetailDrawerShell
      ariaLabel={`Chi tiết khoản mục ${category.name}`}
      icon={<FolderTree className="w-5 h-5" />}
      title="Danh mục Tài chính"
      subtitle={`${category.code} • ${category.name}`}
      currentIndex={currentIndex}
      totalCount={totalCount}
      onPrev={onPrev}
      onNext={onNext}
      onClose={onClose}
      onCopy={handleCopyAll}
      copied={copiedAll}
      onEdit={() => onEdit(category)}
      onDelete={() => onDelete(category.code || category.id)}
      deleteConfirmMessage={`Xác nhận xoá khoản mục ${category.name}?`}
      bodyClassName="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 custom-scrollbar"
    >
            {/* Quick Hero Banner */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-border bg-muted/20">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
                  <FolderTree className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-base font-bold text-foreground">{category.name}</span>
                    <span className={`text-[11px] px-2 py-0.5 rounded-full border font-medium ${typeConfig.color}`}>
                      {typeConfig.label}
                    </span>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                        category.status === 'active'
                          ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                          : 'bg-muted text-muted-foreground border border-border'
                      }`}
                    >
                      {category.status === 'active' ? 'Đang sử dụng' : 'Tạm ngưng'}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 font-mono">
                    Mã hệ thống: {category.code}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyAll}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-border bg-background hover:bg-muted text-foreground transition-colors"
                >
                  {copiedAll ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedAll ? 'Đã sao chép' : 'Sao chép tất cả'}</span>
                </button>
              </div>
            </div>

            {/* General Info Grid */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider border-b border-primary/20 pb-1">
                <Layers className="w-3.5 h-3.5" />
                <span>Thông tin phân cấp & danh mục</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg border border-border bg-card">
                  <span className="text-muted-foreground block mb-1">Cấp bậc danh mục</span>
                  <div className="font-semibold text-foreground flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-primary" />
                    <span>{category.level === 1 ? 'Cấp 1 (Nhóm danh mục cha)' : 'Cấp 2 (Khoản mục chi tiết)'}</span>
                  </div>
                </div>

                <div className="p-3 rounded-lg border border-border bg-card">
                  <span className="text-muted-foreground block mb-1">Nhóm cha trực thuộc</span>
                  <div className="font-semibold text-foreground">
                    {category.level === 1 ? (
                      <span className="text-muted-foreground font-normal italic">— (Đây là danh mục Cấp 1)</span>
                    ) : (() => {
                      const parent = (allCategories || []).find(
                        (c) => c.code === category.parentCategory || c.name === category.parentCategory || c.id === category.parentCategory
                      );
                      return parent ? (
                        <div className="flex items-center gap-1.5">
                          <span>{parent.name}</span>
                          <span className="text-[10px] font-mono bg-muted px-1.5 py-0.5 rounded text-muted-foreground border border-border/50">
                            {parent.code}
                          </span>
                        </div>
                      ) : (
                        category.parentCategory || '—'
                      );
                    })()}
                  </div>
                </div>

                <div className="p-3 rounded-lg border border-border bg-card">
                  <span className="text-muted-foreground block mb-1">Thứ tự hiển thị</span>
                  <div className="font-semibold text-foreground">
                    {category.order !== undefined ? category.order : '—'}
                  </div>
                </div>

                <div className="p-3 rounded-lg border border-border bg-card">
                  <span className="text-muted-foreground block mb-1">Người tạo / Cập nhật</span>
                  <div className="font-semibold text-foreground flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-muted-foreground" />
                    <span>{category.createdBy || 'Lê Minh Công'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider border-b border-primary/20 pb-1">
                <FileText className="w-3.5 h-3.5" />
                <span>Mô tả & Hướng dẫn hạch toán</span>
              </div>
              <div className="p-3.5 rounded-lg border border-border bg-card text-xs text-foreground leading-relaxed whitespace-pre-wrap">
                {category.description || 'Không có mô tả chi tiết cho khoản mục này.'}
              </div>
            </div>

            {/* Sub-categories List (If level 1) */}
            {category.level === 1 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between border-b border-primary/20 pb-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider">
                    <FolderTree className="w-3.5 h-3.5" />
                    <span>Khoản mục con trực thuộc ({childCategories.length})</span>
                  </div>
                </div>

                {childCategories.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-3 italic">Chưa có khoản mục cấp 2 nào trực thuộc nhóm này.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {childCategories.map((child) => (
                      <div
                        key={child.id}
                        className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/30 text-xs"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                          <span className="font-medium truncate text-foreground">{child.name}</span>
                          <span className="font-mono text-[10px] text-muted-foreground shrink-0">({child.code})</span>
                        </div>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
                            child.status === 'active' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          {child.status === 'active' ? 'Bật' : 'Tắt'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Metadata & Audit */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider border-b border-primary/20 pb-1">
                <Clock className="w-3.5 h-3.5" />
                <span>Nhật ký khởi tạo</span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg border border-border bg-muted/20">
                  <span className="text-muted-foreground block mb-1">Ngày tạo</span>
                  <span className="font-medium text-foreground">{category.createdAt ? formatDate(category.createdAt) : '—'}</span>
                </div>
                <div className="p-3 rounded-lg border border-border bg-muted/20">
                  <span className="text-muted-foreground block mb-1">Cập nhật lần cuối</span>
                  <span className="font-medium text-foreground">{category.updatedAt ? formatDate(category.updatedAt) : '—'}</span>
                </div>
              </div>
            </div>
    </DetailDrawerShell>
  );
};
