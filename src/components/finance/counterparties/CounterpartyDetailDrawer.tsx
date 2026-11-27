import React, { useState } from 'react';
import {
  Users,
  Building,
  UserCheck,
  Briefcase,
  Phone,
  Landmark,
  Copy,
  Check,
  User,
  Clock,
  FileText,
} from 'lucide-react';
import { DetailDrawerShell } from '../../../components/common/DetailDrawerShell';
import { Counterparty } from '../../../types/financeMaster';
import { formatDate } from '../../../utils/dateUtils';

interface CounterpartyDetailDrawerProps {
  counterparty: Counterparty;
  currentIndex: number;
  totalCount: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onEdit: (c: Counterparty) => void;
  onDelete: (id: string) => void;
}

export const CounterpartyDetailDrawer: React.FC<CounterpartyDetailDrawerProps> = ({
  counterparty,
  currentIndex,
  totalCount,
  onClose,
  onPrev,
  onNext,
  onEdit,
  onDelete,
}) => {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const handleCopy = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleCopyAll = () => {
    const text = `ĐỐI TƯỢNG THU CHI: ${counterparty.name}
Mã: ${counterparty.code}
Phân loại: ${
      counterparty.type === 'customer'
        ? 'Khách hàng'
        : counterparty.type === 'vendor'
        ? 'Nhà cung cấp'
        : counterparty.type === 'employee'
        ? 'Nhân viên nội bộ'
        : counterparty.type === 'partner'
        ? 'Đối tác'
        : 'Khác'
    }
SĐT: ${counterparty.phone || '—'}
Email: ${counterparty.email || '—'}
Địa chỉ: ${counterparty.address || '—'}
Mã số thuế: ${counterparty.taxCode || '—'}
Số tài khoản: ${counterparty.bankAccount || '—'} (${counterparty.bankName || '—'}${counterparty.bankBranch ? ` - CN: ${counterparty.bankBranch}` : ''})
Người liên hệ: ${counterparty.contactPerson || '—'} (${counterparty.contactPersonPhone || '—'})
Trạng thái: ${counterparty.status === 'active' ? 'Đang giao dịch' : 'Tạm dừng'}
Ghi chú: ${counterparty.note || '—'}`;

    navigator.clipboard.writeText(text);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  };

  const typeConfig = {
    customer: { label: 'Khách hàng', icon: UserCheck, color: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' },
    vendor: { label: 'Nhà cung cấp', icon: Building, color: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
    employee: { label: 'Nhân viên nội bộ', icon: User, color: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
    partner: { label: 'Đối tác liên kết', icon: Briefcase, color: 'bg-purple-500/10 text-purple-600 border-purple-500/20' },
    other: { label: 'Đối tượng khác', icon: Users, color: 'bg-muted text-muted-foreground border-border' },
  }[counterparty.type] || { label: counterparty.type, icon: Users, color: 'bg-muted text-muted-foreground border-border' };

  const TypeIcon = typeConfig.icon;

  return (
    <DetailDrawerShell
      ariaLabel={`Chi tiết đối tượng ${counterparty.name}`}
      icon={<TypeIcon className="w-5 h-5" />}
      title="Đối tượng Thu Chi"
      subtitle={`${counterparty.code} • ${counterparty.name}`}
      currentIndex={currentIndex}
      totalCount={totalCount}
      onPrev={onPrev}
      onNext={onNext}
      onClose={onClose}
      onCopy={handleCopyAll}
      copied={copiedAll}
      onEdit={() => onEdit(counterparty)}
      onDelete={() => onDelete(counterparty.code || counterparty.id)}
      deleteConfirmMessage={`Xác nhận xoá đối tượng ${counterparty.name}?`}
      bodyClassName="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 custom-scrollbar"
    >
            {/* Hero Profile Banner */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-border bg-muted/20">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-bold text-lg shrink-0">
                  <TypeIcon className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-base font-bold text-foreground">{counterparty.name}</span>
                    <span className={`text-[11px] px-2 py-0.5 rounded-full border font-medium ${typeConfig.color}`}>
                      {typeConfig.label}
                    </span>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                        counterparty.status === 'active'
                          ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                          : 'bg-muted text-muted-foreground border border-border'
                      }`}
                    >
                      {counterparty.status === 'active' ? 'Đang giao dịch' : 'Tạm ngưng'}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 font-mono">
                    Mã số thuế: {counterparty.taxCode || 'Chưa cập nhật MST'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyAll}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-border bg-background hover:bg-muted text-foreground transition-colors shrink-0"
              >
                {copiedAll ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedAll ? 'Đã sao chép' : 'Sao chép thông tin'}</span>
              </button>
            </div>

            {/* Contact Details Grid */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider border-b border-primary/20 pb-1">
                <Phone className="w-3.5 h-3.5" />
                <span>Thông tin liên lạc & Địa chỉ</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg border border-border bg-card flex items-center justify-between">
                  <div>
                    <span className="text-muted-foreground block mb-0.5">Số điện thoại</span>
                    <span className="font-semibold text-foreground">{counterparty.phone || '—'}</span>
                  </div>
                  {counterparty.phone && (
                    <button
                      type="button"
                      onClick={() => handleCopy(counterparty.phone || '', 'phone')}
                      className="p-1 rounded hover:bg-muted text-muted-foreground"
                    >
                      {copiedField === 'phone' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>

                <div className="p-3 rounded-lg border border-border bg-card flex items-center justify-between">
                  <div>
                    <span className="text-muted-foreground block mb-0.5">Email</span>
                    <span className="font-semibold text-foreground">{counterparty.email || '—'}</span>
                  </div>
                  {counterparty.email && (
                    <button
                      type="button"
                      onClick={() => handleCopy(counterparty.email || '', 'email')}
                      className="p-1 rounded hover:bg-muted text-muted-foreground"
                    >
                      {copiedField === 'email' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>

                <div className="sm:col-span-2 p-3 rounded-lg border border-border bg-card">
                  <span className="text-muted-foreground block mb-0.5">Địa chỉ trụ sở / Giao dịch</span>
                  <span className="font-medium text-foreground">{counterparty.address || '—'}</span>
                </div>
              </div>
            </div>

            {/* Banking & Invoicing */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider border-b border-primary/20 pb-1">
                <Landmark className="w-3.5 h-3.5" />
                <span>Tài khoản Ngân hàng & Hoá đơn</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg border border-border bg-card flex items-center justify-between">
                  <div>
                    <span className="text-muted-foreground block mb-0.5">Mã số thuế (MST)</span>
                    <span className="font-mono font-bold text-foreground">{counterparty.taxCode || '—'}</span>
                  </div>
                  {counterparty.taxCode && (
                    <button
                      type="button"
                      onClick={() => handleCopy(counterparty.taxCode || '', 'tax')}
                      className="p-1 rounded hover:bg-muted text-muted-foreground"
                    >
                      {copiedField === 'tax' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>

                <div className="p-3 rounded-lg border border-border bg-card flex items-center justify-between">
                  <div>
                    <span className="text-muted-foreground block mb-0.5">Số tài khoản (STK)</span>
                    <span className="font-mono font-bold text-foreground">{counterparty.bankAccount || '—'}</span>
                  </div>
                  {counterparty.bankAccount && (
                    <button
                      type="button"
                      onClick={() => handleCopy(counterparty.bankAccount || '', 'bankAcc')}
                      className="p-1 rounded hover:bg-muted text-muted-foreground"
                    >
                      {copiedField === 'bankAcc' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>

                <div className="p-3 rounded-lg border border-border bg-card">
                  <span className="text-muted-foreground block mb-0.5">Tên ngân hàng</span>
                  <span className="font-semibold text-foreground">{counterparty.bankName || '—'}</span>
                </div>

                <div className="p-3 rounded-lg border border-border bg-card">
                  <span className="text-muted-foreground block mb-0.5">Chi nhánh ngân hàng</span>
                  <span className="font-semibold text-foreground">{counterparty.bankBranch || '—'}</span>
                </div>
              </div>
            </div>

            {/* Representative / Contact Person */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider border-b border-primary/20 pb-1">
                <User className="w-3.5 h-3.5" />
                <span>Người đại diện / Người liên hệ phụ trách</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg border border-border bg-card">
                  <span className="text-muted-foreground block mb-0.5">Họ và tên</span>
                  <span className="font-semibold text-foreground">{counterparty.contactPerson || '—'}</span>
                </div>

                <div className="p-3 rounded-lg border border-border bg-card">
                  <span className="text-muted-foreground block mb-0.5">SĐT người liên hệ</span>
                  <span className="font-semibold text-foreground">{counterparty.contactPersonPhone || '—'}</span>
                </div>
              </div>
            </div>

            {/* Note */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider border-b border-primary/20 pb-1">
                <FileText className="w-3.5 h-3.5" />
                <span>Ghi chú bổ sung</span>
              </div>
              <div className="p-3.5 rounded-lg border border-border bg-card text-xs text-foreground leading-relaxed whitespace-pre-wrap">
                {counterparty.note || 'Không có ghi chú thêm.'}
              </div>
            </div>

            {/* Metadata & Audit */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider border-b border-primary/20 pb-1">
                <Clock className="w-3.5 h-3.5" />
                <span>Nhật ký khởi tạo</span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg border border-border bg-muted/20">
                  <span className="text-muted-foreground block mb-1">Ngày tạo</span>
                  <span className="font-medium text-foreground">{counterparty.createdAt ? formatDate(counterparty.createdAt) : '—'}</span>
                </div>
                <div className="p-3 rounded-lg border border-border bg-muted/20">
                  <span className="text-muted-foreground block mb-1">Cập nhật lần cuối</span>
                  <span className="font-medium text-foreground">{counterparty.updatedAt ? formatDate(counterparty.updatedAt) : '—'}</span>
                </div>
              </div>
            </div>
    </DetailDrawerShell>
  );
};
