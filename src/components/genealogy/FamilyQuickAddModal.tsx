import React, { useState, useMemo, useEffect } from 'react';
import { X, UserPlus, Link2, Search, Check, CheckCircle2, Heart } from 'lucide-react';
import { FamilyMember, RelationshipType, Gender } from '../../types/genealogy';

interface FamilyQuickAddModalProps {
  isOpen: boolean;
  fromMember: FamilyMember | null;
  relationType: RelationshipType;
  allMembers: FamilyMember[];
  onClose: () => void;
  onSubmitNew: (relativeData: Partial<FamilyMember>) => void;
  onLinkExisting: (targetMemberId: string, coParentId?: string) => void;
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

  const [mode, setMode] = useState<'create' | 'link'>('link'); // Ưu tiên tab liên kết có sẵn khi gõ gợi ý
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

  // State chọn Cha/Mẹ thứ 2 (co-parent) khi thêm con cái
  const [coParentId, setCoParentId] = useState<string>(() => {
    if (relationType === 'child' && fromMember.spouseIds && fromMember.spouseIds.length > 0) {
      return fromMember.spouseIds[0];
    }
    return '';
  });
  const [showOtherCoParentSelector, setShowOtherCoParentSelector] = useState(false);

  // Reset khi đổi người hoặc mở modal
  useEffect(() => {
    if (relationType === 'child' && fromMember.spouseIds && fromMember.spouseIds.length > 0) {
      setCoParentId(fromMember.spouseIds[0]);
    } else {
      setCoParentId('');
    }
    setShowOtherCoParentSelector(false);
    setSearchExistingName('');
    setSelectedExistingId('');
    setShowAllCandidates(false);
  }, [isOpen, fromMember, relationType]);

  // State cho tìm kiếm và gợi ý ở Tab "Chọn người có sẵn"
  const [searchExistingName, setSearchExistingName] = useState('');
  const [selectedExistingId, setSelectedExistingId] = useState('');
  const [showAllCandidates, setShowAllCandidates] = useState(false);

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

  // Danh sách vợ/chồng đã kết nối của fromMember
  const existingSpouses = useMemo(() => {
    if (!fromMember.spouseIds || fromMember.spouseIds.length === 0) return [];
    return allMembers.filter((m) => fromMember.spouseIds?.includes(m.id));
  }, [allMembers, fromMember.spouseIds]);

  // Các thành viên khác có thể chọn làm cha/mẹ thứ 2 (co-parent)
  const otherCoParentCandidates = useMemo(() => {
    return allMembers.filter((m) => {
      if (m.id === fromMember.id) return false;
      if (fromMember.spouseIds?.includes(m.id)) return false;
      if (m.id === selectedExistingId) return false;
      return true;
    });
  }, [allMembers, fromMember.id, fromMember.spouseIds, selectedExistingId]);

  const availableToLink = useMemo(() => {
    return allMembers.filter((m) => {
      if (m.id === fromMember.id) return false;
      // Không chặn theo giới tính để người dùng linh hoạt chọn (nhiều khi chưa điền hoặc điền nhầm giới tính)
      if (relationType === 'spouse') {
        return !fromMember.spouseIds?.includes(m.id);
      }
      if (relationType === 'child') {
        return !fromMember.childrenIds?.includes(m.id);
      }
      return true;
    });
  }, [allMembers, fromMember, relationType]);

  // Lọc gợi ý theo tên người dùng gõ vào
  const filteredSuggestions = useMemo(() => {
    if (!searchExistingName.trim()) {
      return showAllCandidates ? availableToLink : [];
    }
    const q = searchExistingName.toLowerCase().trim();
    return availableToLink.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        (m.code && m.code.toLowerCase().includes(q)) ||
        (m.roleInFamily && m.roleInFamily.toLowerCase().includes(q)) ||
        (m.phone && m.phone.includes(q))
    );
  }, [availableToLink, searchExistingName, showAllCandidates]);

  // Thành viên đang được chọn để liên kết
  const selectedMember = useMemo(() => {
    if (!selectedExistingId) return null;
    return allMembers.find((m) => m.id === selectedExistingId) || null;
  }, [allMembers, selectedExistingId]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;

    let targetMotherId: string | undefined = undefined;
    let targetFatherId: string | undefined = undefined;

    if (relationType === 'child') {
      if (fromMember.gender === 'female') {
        targetMotherId = fromMember.id;
        targetFatherId = coParentId || undefined;
      } else {
        targetFatherId = fromMember.id;
        targetMotherId = coParentId || undefined;
      }
    }

    onSubmitNew({
      fullName: fullName.trim(),
      gender,
      birthYear: birthYear ? parseInt(birthYear, 10) : undefined,
      isAlive,
      hometown: hometown.trim() || undefined,
      bio: bio.trim() || undefined,
      motherId: targetMotherId,
      fatherId: targetFatherId,
    });
    onClose();
  };

  const handleLinkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExistingId) return;

    // Tự động cập nhật giới tính cho phù hợp vai trò nếu người dùng liên kết vào Cha/Mẹ
    const target = allMembers.find((m) => m.id === selectedExistingId);
    if (target) {
      if (relationType === 'father' && target.gender !== 'male') {
        target.gender = 'male';
      } else if (relationType === 'mother' && target.gender !== 'female') {
        target.gender = 'female';
      }
    }

    onLinkExisting(selectedExistingId, coParentId || undefined);
    onClose();
  };

  const renderCoParentSelector = () => {
    if (relationType !== 'child') return null;

    const coParentMember = coParentId ? allMembers.find((m) => m.id === coParentId) : null;

    return (
      <div className="space-y-2 p-2.5 rounded-xl border border-rose-500/30 bg-rose-500/5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
            <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
            <span>{fromMember.gender === 'female' ? 'Chọn Cha cho con:' : 'Chọn Mẹ cho con:'}</span>
          </span>
          <span className="text-[10px] text-muted-foreground font-normal">
            (Vợ chồng sẽ ngang hàng nhau)
          </span>
        </div>

        {/* Danh sách các nút bấm lựa chọn người phối ngẫu */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Nút Chưa xác định */}
          <button
            type="button"
            onClick={() => {
              setCoParentId('');
              setShowOtherCoParentSelector(false);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1 ${
              !coParentId
                ? 'bg-slate-700 text-white shadow-xs ring-2 ring-slate-400 font-bold'
                : 'bg-background/80 text-muted-foreground hover:text-foreground hover:bg-background border border-border'
            }`}
          >
            <span>Chưa xác định {fromMember.gender === 'female' ? 'cha' : 'mẹ'}</span>
          </button>

          {/* Các nút: Vợ/Chồng đã kết nối */}
          {existingSpouses.map((s) => {
            const isSelected = coParentId === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setCoParentId(s.id);
                  setShowOtherCoParentSelector(false);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-rose-600 text-white shadow-xs ring-2 ring-rose-400 font-bold'
                    : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 border border-rose-500/30'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${isSelected ? 'fill-white text-white' : 'fill-rose-500 text-rose-500'}`} />
                <span>{s.fullName} ({s.gender === 'female' ? 'Vợ' : 'Chồng'})</span>
              </button>
            );
          })}

          {/* Nếu đã chọn 1 người từ danh sách ứng viên khác */}
          {coParentMember && !existingSpouses.some((s) => s.id === coParentId) && (
            <button
              type="button"
              onClick={() => setCoParentId(coParentId)}
              className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 bg-rose-600 text-white shadow-xs ring-2 ring-rose-400"
            >
              <Heart className="w-3.5 h-3.5 fill-white text-white" />
              <span>{coParentMember.fullName} (Đã chọn)</span>
            </button>
          )}

          {/* Nút mở rộng chọn người khác */}
          {otherCoParentCandidates.length > 0 && (
            <button
              type="button"
              onClick={() => setShowOtherCoParentSelector((prev) => !prev)}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer border ${
                showOtherCoParentSelector
                  ? 'border-primary bg-primary/10 text-primary font-bold'
                  : 'border-dashed border-border text-muted-foreground hover:text-foreground hover:bg-background/80'
              }`}
            >
              {showOtherCoParentSelector ? 'Thu gọn' : '+ Chọn người khác'}
            </button>
          )}
        </div>

        {/* Dropdown người khác khi bấm "+ Chọn người khác" */}
        {showOtherCoParentSelector && (
          <div className="pt-1.5 animate-in fade-in duration-150">
            <select
              value={coParentId}
              onChange={(e) => setCoParentId(e.target.value)}
              className="w-full h-8 px-2.5 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-medium cursor-pointer"
            >
              <option value="">-- Chọn thành viên khác làm {fromMember.gender === 'female' ? 'cha' : 'mẹ'} --</option>
              {otherCoParentCandidates.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName} ({m.gender === 'female' ? 'Nữ' : 'Nam'} - Đời F{m.generation || 1})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Thông báo xác nhận liên kết */}
        {coParentMember ? (
          <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium pt-0.5">
            ✓ Sẽ liên kết con với cả <strong>{fromMember.fullName}</strong> và{' '}
            <strong>{coParentMember.fullName}</strong> (vợ chồng ngang hàng).
          </p>
        ) : (
          <p className="text-[11px] text-muted-foreground font-medium pt-0.5">
            (Chỉ liên kết con với {fromMember.fullName})
          </p>
        )}
      </div>
    );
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
                Đời F{fromMember.generation} • {fromMember.branch || 'Gia tộc'}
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
                <div className="grid grid-cols-3 gap-1 p-0.5 h-9 rounded-xl border border-border bg-muted/40">
                  <button
                    type="button"
                    onClick={() => setGender('male')}
                    className={`h-full rounded-lg text-xs font-bold transition-all flex items-center justify-center cursor-pointer ${
                      gender === 'male'
                        ? 'bg-sky-600 text-white shadow-xs'
                        : 'text-muted-foreground hover:text-foreground hover:bg-background/60'
                    }`}
                  >
                    Nam
                  </button>
                  <button
                    type="button"
                    onClick={() => setGender('female')}
                    className={`h-full rounded-lg text-xs font-bold transition-all flex items-center justify-center cursor-pointer ${
                      gender === 'female'
                        ? 'bg-pink-600 text-white shadow-xs'
                        : 'text-muted-foreground hover:text-foreground hover:bg-background/60'
                    }`}
                  >
                    Nữ
                  </button>
                  <button
                    type="button"
                    onClick={() => setGender('other')}
                    className={`h-full rounded-lg text-xs font-bold transition-all flex items-center justify-center cursor-pointer ${
                      gender === 'other'
                        ? 'bg-slate-600 text-white shadow-xs'
                        : 'text-muted-foreground hover:text-foreground hover:bg-background/60'
                    }`}
                  >
                    Khác
                  </button>
                </div>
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

            {/* Lựa chọn Cha/Mẹ thứ 2 khi thêm con (vợ chồng cùng hàng dạng button) */}
            {renderCoParentSelector()}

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
          /* Tab 2: Chọn từ danh sách có sẵn (Tìm kiếm & gợi ý theo tên) */
          <form onSubmit={handleLinkSubmit} className="space-y-3.5 pt-1">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground flex items-center justify-between">
                <span>Điền tên người cần liên kết:</span>
                <span className="text-[11px] text-muted-foreground font-normal">
                  {availableToLink.length} ứng viên phù hợp
                </span>
              </label>

              {/* Ô điền tên để tìm kiếm và hiện gợi ý */}
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-muted-foreground">
                  <Search className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  autoFocus
                  placeholder="Điền tên để hiện danh sách gợi ý..."
                  value={searchExistingName}
                  onChange={(e) => {
                    setSearchExistingName(e.target.value);
                    if (selectedExistingId) setSelectedExistingId('');
                  }}
                  className="w-full h-10 pl-9 pr-8 rounded-xl border border-border bg-background text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/40 font-medium"
                />
                {searchExistingName && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchExistingName('');
                      setShowAllCandidates(false);
                    }}
                    className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-muted-foreground hover:text-foreground cursor-pointer"
                    title="Xóa tìm kiếm"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Danh sách gợi ý khi người dùng gõ tên */}
              {searchExistingName.trim() ? (
                <div className="border border-border rounded-xl bg-background overflow-hidden max-h-56 overflow-y-auto divide-y divide-border/60 shadow-inner">
                  {filteredSuggestions.length > 0 ? (
                    filteredSuggestions.map((m) => {
                      const isSelected = selectedExistingId === m.id;
                      const isMale = m.gender === 'male';
                      const isFemale = m.gender === 'female';

                      return (
                        <div
                          key={m.id}
                          onClick={() => {
                            setSelectedExistingId(m.id);
                          }}
                          className={`p-2.5 flex items-center gap-2.5 cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-primary/10 border-l-4 border-l-primary'
                              : 'hover:bg-muted/60'
                          }`}
                        >
                          {/* Avatar */}
                          {m.avatarUrl ? (
                            <img
                              src={m.avatarUrl}
                              alt={m.fullName}
                              className="w-8 h-8 rounded-full object-cover border border-border shrink-0"
                            />
                          ) : (
                            <div
                              className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                                isMale
                                  ? 'bg-sky-500/10 text-sky-600 border border-sky-500/30'
                                  : isFemale
                                  ? 'bg-pink-500/10 text-pink-600 border border-pink-500/30'
                                  : 'bg-slate-500/10 text-slate-600 border border-slate-500/30'
                              }`}
                            >
                              {m.fullName.charAt(0).toUpperCase()}
                            </div>
                          )}

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-foreground truncate">
                                {m.fullName}
                              </span>
                              <span
                                className={`text-[10px] px-1.5 py-0.2 rounded-md font-semibold ${
                                  isMale
                                    ? 'bg-sky-500/10 text-sky-600'
                                    : isFemale
                                    ? 'bg-pink-500/10 text-pink-600'
                                    : 'bg-muted text-muted-foreground'
                                }`}
                              >
                                {isMale ? 'Nam' : isFemale ? 'Nữ' : 'Khác'}
                              </span>
                              <span className="text-[10px] text-muted-foreground">
                                Đời F{m.generation || 1}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5 truncate">
                              {m.birthYear && <span>Sinh: {m.birthYear}</span>}
                              {m.roleInFamily && <span>• {m.roleInFamily}</span>}
                              {m.hometown && <span>• {m.hometown}</span>}
                            </div>
                          </div>

                          {isSelected ? (
                            <span className="flex items-center gap-1 text-[11px] font-bold text-primary shrink-0 bg-primary/10 px-2 py-0.5 rounded-full">
                              <Check className="w-3.5 h-3.5" />
                              <span>Đã chọn</span>
                            </span>
                          ) : (
                            <span className="text-[11px] text-muted-foreground hover:text-foreground shrink-0 border border-border px-2 py-0.5 rounded-lg bg-card text-center">
                              Chọn
                            </span>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-4 text-center space-y-2">
                      <p className="text-xs text-muted-foreground">
                        Không tìm thấy thành viên phù hợp với từ khóa "
                        <strong className="text-foreground">{searchExistingName}</strong>"
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setFullName(searchExistingName.trim());
                          setMode('create');
                        }}
                        className="inline-flex items-center gap-1 text-xs text-primary font-bold hover:underline cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Tạo mới "{searchExistingName.trim()}"</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : selectedMember ? null : (
                /* Chưa điền tên: Hiện thông báo hướng dẫn và nút mở toàn bộ danh sách */
                <div className="p-3.5 rounded-xl border border-dashed border-border bg-muted/20 text-center space-y-2">
                  <p className="text-xs text-muted-foreground">
                    👉 Vui lòng <strong className="text-foreground font-semibold">điền tên vào ô trên</strong> để hiển thị gợi ý.
                  </p>
                  {availableToLink.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAllCandidates(!showAllCandidates)}
                      className="text-[11px] text-primary hover:underline font-semibold cursor-pointer"
                    >
                      {showAllCandidates ? 'Thu gọn danh sách' : `Hoặc bấm để xem toàn bộ ${availableToLink.length} ứng viên`}
                    </button>
                  )}
                </div>
              )}

              {/* Danh sách toàn bộ khi bấm xem tất cả mà chưa điền tên */}
              {!searchExistingName.trim() && showAllCandidates && !selectedMember && (
                <div className="border border-border rounded-xl bg-background overflow-hidden max-h-48 overflow-y-auto divide-y divide-border/60 shadow-inner">
                  {availableToLink.map((m) => {
                    const isSelected = selectedExistingId === m.id;
                    const isMale = m.gender === 'male';
                    return (
                      <div
                        key={m.id}
                        onClick={() => setSelectedExistingId(m.id)}
                        className={`p-2 flex items-center justify-between cursor-pointer hover:bg-muted/60 transition-colors ${
                          isSelected ? 'bg-primary/10' : ''
                        }`}
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <div
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                              isMale ? 'bg-sky-500/10 text-sky-600' : 'bg-pink-500/10 text-pink-600'
                            }`}
                          >
                            {m.fullName.charAt(0).toUpperCase()}
                          </div>
                          <span className="text-xs font-semibold text-foreground truncate">
                            {m.fullName}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            ({isMale ? 'Nam' : 'Nữ'}, F{m.generation || 1})
                          </span>
                        </div>
                        <span className="text-[10px] text-primary font-bold px-2 py-0.5 rounded-md hover:bg-primary/10">
                          Chọn
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Thẻ xem trước thành viên đã chọn */}
              {selectedMember && (
                <div className="p-3 rounded-xl border-2 border-primary/40 bg-primary/5 space-y-2 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-primary flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Đã chọn người để liên kết:
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedExistingId('');
                        setSearchExistingName('');
                      }}
                      className="text-[11px] text-rose-500 hover:underline font-semibold cursor-pointer"
                    >
                      Đổi người khác
                    </button>
                  </div>

                  <div className="flex items-center gap-3 bg-card p-2.5 rounded-lg border border-border">
                    {selectedMember.avatarUrl ? (
                      <img
                        src={selectedMember.avatarUrl}
                        alt={selectedMember.fullName}
                        className="w-10 h-10 rounded-full object-cover border border-primary/40 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-primary/10 text-primary border border-primary/30 flex items-center justify-center font-bold text-sm shrink-0">
                        {selectedMember.fullName.charAt(0).toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <h4 className="text-xs font-bold text-foreground truncate">
                        {selectedMember.fullName}
                      </h4>
                      <p className="text-[11px] text-muted-foreground">
                        {selectedMember.gender === 'male' ? 'Nam' : 'Nữ'} • Đời F{selectedMember.generation || 1}
                        {selectedMember.birthYear ? ` • Sinh ${selectedMember.birthYear}` : ''}
                      </p>
                      <p className="text-[10px] text-primary font-semibold mt-0.5">
                        ➡️ Sẽ liên kết làm{' '}
                        {relationType === 'father'
                          ? 'Cha'
                          : relationType === 'mother'
                          ? 'Mẹ'
                          : relationType === 'spouse'
                          ? fromMember.gender === 'male'
                            ? 'Vợ'
                            : 'Chồng'
                          : 'Con'}{' '}
                        của {fromMember.fullName}
                        {relationType === 'child' && coParentId
                          ? ` & ${allMembers.find((m) => m.id === coParentId)?.fullName}`
                          : ''}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Lựa chọn Cha/Mẹ thứ 2 khi thêm con (vợ chồng cùng hàng dạng button) */}
              {renderCoParentSelector()}
            </div>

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
