import React, { useState } from 'react';
import { X, UserPlus, Link2 } from 'lucide-react';
import { FamilyMember, RelationshipType, Gender } from '../../types/genealogy';

interface FamilyQuickAddModalProps {
  isOpen: boolean;
  fromMember: FamilyMember | null;
  relationType: RelationshipType;
  allMembers: FamilyMember[];
  onClose: () => void;
  onSubmitNew: (relativeData: Partial<FamilyMember>) => void;
  onLinkExisting: (targetMemberId: string) => void;
}

export const FamilyQuickAddModal: React.FC<FamilyQuickAddModalProps> = ({
  isOpen,
  fromMember,
  relationType,
  allMembers,
  onClose,
  onSubmitNew,
  onLinkExisting,
}) => {
  if (!isOpen || !fromMember) return null;

  const [mode, setMode] = useState<'create' | 'link'>('create');
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<Gender>(() => {
    if (relationType === 'father') return 'male';
    if (relationType === 'mother') return 'female';
    if (relationType === 'spouse') return fromMember.gender === 'male' ? 'female' : 'male';
    return 'male';
  });
  const [birthYear, setBirthYear] = useState<string>(() => {
    if (relationType === 'father' || relationType === 'mother') {
      return fromMember.birthYear ? String(fromMember.birthYear - 25) : '';
    }
    if (relationType === 'child') {
      return fromMember.birthYear ? String(fromMember.birthYear + 25) : '';
    }
    return fromMember.birthYear ? String(fromMember.birthYear) : '';
  });
  const [isAlive, setIsAlive] = useState(true);
  const [hometown, setHometown] = useState(fromMember.hometown || '');
  const [bio, setBio] = useState('');
  const [selectedExistingId, setSelectedExistingId] = useState('');

  const getRelationLabel = () => {
    switch (relationType) {
      case 'father':
        return 'Thêm Cha cho';
      case 'mother':
        return 'Thêm Mẹ cho';
      case 'spouse':
        return fromMember.gender === 'male' ? 'Thêm Vợ cho' : 'Thêm Chồng cho';
      case 'child':
        return 'Thêm Con cái cho';
    }
  };

  const availableToLink = allMembers.filter((m) => {
    if (m.id === fromMember.id) return false;
    if (relationType === 'father') return m.gender === 'male';
    if (relationType === 'mother') return m.gender === 'female';
    if (relationType === 'spouse') {
      return !fromMember.spouseIds?.includes(m.id);
    }
    if (relationType === 'child') {
      return !fromMember.childrenIds?.includes(m.id);
    }
    return true;
  });

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;

    onSubmitNew({
      fullName: fullName.trim(),
      gender,
      birthYear: birthYear ? parseInt(birthYear, 10) : undefined,
      isAlive,
      hometown: hometown.trim() || undefined,
      bio: bio.trim() || undefined,
    });
    onClose();
  };

  const handleLinkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExistingId) return;
    onLinkExisting(selectedExistingId);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="bg-card border border-border rounded-2xl p-5 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-150 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                relationType === 'father'
                  ? 'bg-sky-500/10 text-sky-600'
                  : relationType === 'mother'
                  ? 'bg-pink-500/10 text-pink-600'
                  : relationType === 'spouse'
                  ? 'bg-rose-500/10 text-rose-600'
                  : 'bg-emerald-500/10 text-emerald-600'
              }`}
            >
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground leading-tight">
                {getRelationLabel()} <span className="text-primary font-extrabold">{fromMember.fullName}</span>
              </h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Đời F{fromMember.generation} • {fromMember.branch || 'Gia tộc họ Lâm'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode switcher tabs */}
        <div className="grid grid-cols-2 p-0.5 rounded-xl border border-border bg-muted/30 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setMode('create')}
            className={`py-1.5 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === 'create'
                ? 'bg-card text-foreground shadow-2xs font-bold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Tạo người mới</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('link')}
            className={`py-1.5 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === 'link'
                ? 'bg-card text-foreground shadow-2xs font-bold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Chọn người có sẵn</span>
          </button>
        </div>

        {/* Tab 1: Tạo người mới */}
        {mode === 'create' ? (
          <form onSubmit={handleCreateSubmit} className="space-y-3 pt-1">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">
                Họ và tên <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                autoFocus
                placeholder="VD: Lâm Quang Bảo..."
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-semibold"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Giới tính</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as Gender)}
                  className="w-full h-9 px-2 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="male">Nam</option>
                  <option value="female">Nữ</option>
                  <option value="other">Khác</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Năm sinh</label>
                <input
                  type="number"
                  placeholder="VD: 1980"
                  value={birthYear}
                  onChange={(e) => setBirthYear(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Tình trạng</label>
                <select
                  value={isAlive ? 'true' : 'false'}
                  onChange={(e) => setIsAlive(e.target.value === 'true')}
                  className="w-full h-9 px-2 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="true">Còn sống</option>
                  <option value="false">Đã qua đời</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Quê quán / Nơi sinh</label>
                <input
                  type="text"
                  placeholder="VD: Nam Định"
                  value={hometown}
                  onChange={(e) => setHometown(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Tiểu sử / Ghi chú</label>
              <textarea
                rows={2}
                placeholder="Ghi chép công trạng, nghề nghiệp..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg border border-input bg-background hover:bg-muted text-xs font-medium text-foreground transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                Xác nhận thêm
              </button>
            </div>
          </form>
        ) : (
          /* Tab 2: Chọn từ danh sách có sẵn */
          <form onSubmit={handleLinkSubmit} className="space-y-3 pt-1">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">
                Chọn thành viên đã có trong gia phả:
              </label>
              <select
                value={selectedExistingId}
                onChange={(e) => setSelectedExistingId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-medium"
                required
              >
                <option value="">-- Chọn thành viên để liên kết --</option>
                {availableToLink.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.gender === 'male' ? 'Nam' : 'Nữ'}, Đời F{m.generation || 1}
                    {m.birthYear ? ` - Sinh ${m.birthYear}` : ''})
                  </option>
                ))}
              </select>
            </div>

            <p className="text-[11px] text-muted-foreground leading-relaxed">
              💡 Liên kết người này sẽ tự động tạo đường dây quan hệ trực quan trên sơ đồ giữa{' '}
              <strong className="text-foreground">{fromMember.fullName}</strong> và thành viên được chọn.
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg border border-input bg-background hover:bg-muted text-xs font-medium text-foreground transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={!selectedExistingId}
                className="px-4 py-2 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                Liên kết ngay
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
