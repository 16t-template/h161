import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Save,
  User,
  Heart,
  Calendar,
  MapPin,
  AlertTriangle,
  Upload,
  PanelRightClose,
  PanelRight,
  PanelRightOpen,
  Maximize2,
  Minimize2,
  Users,
} from 'lucide-react';
import { FamilyMember, Gender } from '../../types/genealogy';
import { catboxService } from '../../services/catboxService';

interface FamilyMemberDrawerProps {
  isOpen: boolean;
  memberToEdit?: FamilyMember | null;
  allMembers: FamilyMember[];
  onClose: () => void;
  onSave: (memberData: FamilyMember) => void;
}

type DrawerWidthMode = 'narrow' | 'normal' | 'wide' | 'fullscreen';

export const FamilyMemberDrawer: React.FC<FamilyMemberDrawerProps> = ({
  isOpen,
  memberToEdit,
  allMembers,
  onClose,
  onSave,
}) => {
  const isEdit = !!memberToEdit;
  const [widthMode, setWidthMode] = useState<DrawerWidthMode>('wide');
  const [prevWidthMode, setPrevWidthMode] = useState<DrawerWidthMode>('wide');
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const initialValuesRef = useRef<any>(null);

  const toggleFullscreen = () => {
    if (widthMode === 'fullscreen') {
      setWidthMode(prevWidthMode || 'wide');
    } else {
      setPrevWidthMode(widthMode);
      setWidthMode('fullscreen');
    }
  };

  const getWidthStyle = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      return '100vw';
    }
    switch (widthMode) {
      case 'narrow':
        return 'min(560px, 100vw)';
      case 'normal':
        return 'min(780px, 100vw)';
      case 'wide':
        return 'min(1080px, 100vw)';
      case 'fullscreen':
      default:
        return '100vw';
    }
  };

  // Form states
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [generation, setGeneration] = useState<number>(1);
  const [branch, setBranch] = useState('Chi Trưởng');
  const [roleInFamily, setRoleInFamily] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [birthYear, setBirthYear] = useState<string>('');
  const [isAlive, setIsAlive] = useState(true);
  const [deathDate, setDeathDate] = useState('');
  const [deathYear, setDeathYear] = useState<string>('');
  const [restingPlace, setRestingPlace] = useState('');
  const [hometown, setHometown] = useState('Nam Định');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [bio, setBio] = useState('');
  const [education, setEducation] = useState('');

  // Relationships
  const [fatherId, setFatherId] = useState<string>('');
  const [motherId, setMotherId] = useState<string>('');
  const [selectedSpouseIds, setSelectedSpouseIds] = useState<string[]>([]);
  const [selectedChildrenIds, setSelectedChildrenIds] = useState<string[]>([]);

  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  // Initialize or reset
  useEffect(() => {
    if (!isOpen) return;

    if (memberToEdit) {
      setFullName(memberToEdit.fullName || '');
      setGender(memberToEdit.gender || 'male');
      setGeneration(memberToEdit.generation || 1);
      setBranch(memberToEdit.branch || 'Chi Trưởng');
      setRoleInFamily(memberToEdit.roleInFamily || '');
      setBirthDate(memberToEdit.birthDate || '');
      setBirthYear(memberToEdit.birthYear ? String(memberToEdit.birthYear) : '');
      setIsAlive(memberToEdit.isAlive !== undefined ? memberToEdit.isAlive : true);
      setDeathDate(memberToEdit.deathDate || '');
      setDeathYear(memberToEdit.deathYear ? String(memberToEdit.deathYear) : '');
      setRestingPlace(memberToEdit.restingPlace || '');
      setHometown(memberToEdit.hometown || '');
      setAddress(memberToEdit.address || '');
      setPhone(memberToEdit.phone || '');
      setAvatarUrl(memberToEdit.avatarUrl || '');
      setBio(memberToEdit.bio || '');
      setEducation(memberToEdit.education || '');
      setFatherId(memberToEdit.fatherId || '');
      setMotherId(memberToEdit.motherId || '');
      setSelectedSpouseIds(memberToEdit.spouseIds || []);
      setSelectedChildrenIds(memberToEdit.childrenIds || []);

      initialValuesRef.current = {
        fullName: memberToEdit.fullName || '',
        gender: memberToEdit.gender || 'male',
        generation: memberToEdit.generation || 1,
        branch: memberToEdit.branch || 'Chi Trưởng',
        roleInFamily: memberToEdit.roleInFamily || '',
        birthDate: memberToEdit.birthDate || '',
        birthYear: memberToEdit.birthYear ? String(memberToEdit.birthYear) : '',
        isAlive: memberToEdit.isAlive !== undefined ? memberToEdit.isAlive : true,
        deathDate: memberToEdit.deathDate || '',
        deathYear: memberToEdit.deathYear ? String(memberToEdit.deathYear) : '',
        restingPlace: memberToEdit.restingPlace || '',
        hometown: memberToEdit.hometown || '',
        address: memberToEdit.address || '',
        phone: memberToEdit.phone || '',
        avatarUrl: memberToEdit.avatarUrl || '',
        bio: memberToEdit.bio || '',
        fatherId: memberToEdit.fatherId || '',
        motherId: memberToEdit.motherId || '',
        selectedSpouseIds: memberToEdit.spouseIds || [],
        selectedChildrenIds: memberToEdit.childrenIds || [],
      };
    } else {
      setFullName('');
      setGender('male');
      setGeneration(allMembers.length > 0 ? Math.max(...allMembers.map((m) => m.generation || 1)) : 1);
      setBranch('Chi Trưởng');
      setRoleInFamily('');
      setBirthDate('');
      setBirthYear('');
      setIsAlive(true);
      setDeathDate('');
      setDeathYear('');
      setRestingPlace('');
      setHometown('Ý Yên, Nam Định');
      setAddress('');
      setPhone('');
      setAvatarUrl('');
      setBio('');
      setEducation('');
      setFatherId('');
      setMotherId('');
      setSelectedSpouseIds([]);
      setSelectedChildrenIds([]);
      initialValuesRef.current = null;
    }
  }, [isOpen, memberToEdit, allMembers]);

  // isDirty check
  const isDirty = useMemo(() => {
    if (!isEdit) {
      return Boolean(
        fullName.trim() !== '' ||
        birthYear !== '' ||
        roleInFamily.trim() !== '' ||
        address.trim() !== '' ||
        phone.trim() !== '' ||
        bio.trim() !== '' ||
        avatarUrl !== '' ||
        fatherId !== '' ||
        motherId !== '' ||
        selectedSpouseIds.length > 0 ||
        selectedChildrenIds.length > 0
      );
    }
    if (!initialValuesRef.current) return false;
    const init = initialValuesRef.current;
    return (
      fullName !== init.fullName ||
      gender !== init.gender ||
      generation !== init.generation ||
      branch !== init.branch ||
      roleInFamily !== init.roleInFamily ||
      birthDate !== init.birthDate ||
      birthYear !== init.birthYear ||
      isAlive !== init.isAlive ||
      deathDate !== init.deathDate ||
      deathYear !== init.deathYear ||
      restingPlace !== init.restingPlace ||
      hometown !== init.hometown ||
      address !== init.address ||
      phone !== init.phone ||
      avatarUrl !== init.avatarUrl ||
      bio !== init.bio ||
      fatherId !== init.fatherId ||
      motherId !== init.motherId ||
      JSON.stringify(selectedSpouseIds) !== JSON.stringify(init.selectedSpouseIds) ||
      JSON.stringify(selectedChildrenIds) !== JSON.stringify(init.selectedChildrenIds)
    );
  }, [
    isEdit,
    fullName,
    gender,
    generation,
    branch,
    roleInFamily,
    birthDate,
    birthYear,
    isAlive,
    deathDate,
    deathYear,
    restingPlace,
    hometown,
    address,
    phone,
    avatarUrl,
    bio,
    fatherId,
    motherId,
    selectedSpouseIds,
    selectedChildrenIds,
  ]);

  const handleRequestClose = () => {
    if (isDirty) {
      setShowDiscardConfirm(true);
    } else {
      onClose();
    }
  };

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingAvatar(true);
    try {
      const url = await catboxService.uploadFile(file);
      setAvatarUrl(url);
    } catch {
      const reader = new FileReader();
      reader.onload = (evt) => {
        if (evt.target?.result) setAvatarUrl(evt.target.result as string);
      };
      reader.readAsDataURL(file);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      alert('Vui lòng nhập họ và tên thành viên.');
      return;
    }

    const payload: FamilyMember = {
      ...(memberToEdit || {
        id: '',
        x: 500,
        y: 300,
      }),
      fullName: fullName.trim(),
      gender,
      generation: Number(generation) || 1,
      branch: branch.trim() || 'Chi Trưởng',
      roleInFamily: roleInFamily.trim() || undefined,
      birthDate: birthDate || undefined,
      birthYear: birthYear ? parseInt(birthYear, 10) : undefined,
      isAlive,
      deathDate: !isAlive ? deathDate || undefined : undefined,
      deathYear: !isAlive && deathYear ? parseInt(deathYear, 10) : undefined,
      restingPlace: !isAlive ? restingPlace.trim() || undefined : undefined,
      hometown: hometown.trim() || undefined,
      address: address.trim() || undefined,
      phone: phone.trim() || undefined,
      avatarUrl: avatarUrl.trim() || undefined,
      bio: bio.trim() || undefined,
      education: education.trim() || undefined,
      fatherId: fatherId || undefined,
      motherId: motherId || undefined,
      spouseIds: selectedSpouseIds,
      childrenIds: selectedChildrenIds,
    };

    onSave(payload);
    onClose();
  };

  // Candidates for father/mother/spouse/children (cho phép chọn bất kỳ ai, không chặn cứng giới tính)
  const maleCandidates = useMemo(() => {
    return allMembers.filter((m) => m.id !== memberToEdit?.id);
  }, [allMembers, memberToEdit]);

  const femaleCandidates = useMemo(() => {
    return allMembers.filter((m) => m.id !== memberToEdit?.id);
  }, [allMembers, memberToEdit]);

  const spouseCandidates = useMemo(() => {
    return allMembers.filter((m) => m.id !== memberToEdit?.id);
  }, [allMembers, memberToEdit]);

  const childrenCandidates = useMemo(() => {
    return allMembers.filter((m) => m.id !== memberToEdit?.id);
  }, [allMembers, memberToEdit]);

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 transition-opacity animate-in fade-in duration-200"
        onClick={handleRequestClose}
      />

      {/* Main Drawer Container */}
      <div
        className="fixed inset-y-0 right-0 w-full bg-card shadow-2xl flex flex-col h-[100dvh] border-l border-border outline-none transform-gpu z-50 transition-[width] duration-200"
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        style={{
          width: getWidthStyle(),
          transform: 'none',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-2 border-b border-border bg-card shrink-0 px-4 sm:px-6 h-16"
          style={{
            paddingTop: 'max(0.5rem, env(safe-area-inset-top, 0px))',
            paddingBottom: '0.5rem',
          }}
        >
          {/* Title */}
          <div className="flex items-center gap-2.5 min-w-0 w-[240px] sm:w-[280px] shrink-0">
            <div className="p-2 rounded-xl bg-primary/10 text-primary shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-foreground leading-tight truncate">
                {isEdit ? `Chỉnh sửa: ${memberToEdit.fullName}` : 'Thêm thành viên gia phả'}
              </h3>
              <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                {isEdit ? 'Cập nhật thông tin và quan hệ họ tộc' : 'Nhập thông tin người thân mới'}
              </p>
            </div>
          </div>

          {/* Width Controls & Close */}
          <div className="flex items-center justify-end gap-1 w-[240px] sm:w-[280px] shrink-0">
            <div
              role="group"
              aria-label="Bề rộng ngăn bên"
              className="hidden sm:flex items-center gap-0.5 shrink-0 rounded-xl border border-border p-0.5 bg-muted/20"
            >
              <button
                type="button"
                tabIndex={-1}
                aria-pressed={widthMode === 'narrow'}
                title="Hẹp (560px)"
                onClick={() => setWidthMode('narrow')}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  widthMode === 'narrow' ? 'bg-card text-foreground shadow-2xs font-bold' : 'text-muted-foreground'
                }`}
              >
                <PanelRightClose className="w-4 h-4 stroke-[2.5px]" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-pressed={widthMode === 'normal'}
                title="Chuẩn (780px)"
                onClick={() => setWidthMode('normal')}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  widthMode === 'normal' ? 'bg-card text-foreground shadow-2xs font-bold' : 'text-muted-foreground'
                }`}
              >
                <PanelRight className="w-4 h-4 stroke-[2.5px]" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-pressed={widthMode === 'wide'}
                title="Rộng (1080px)"
                onClick={() => setWidthMode('wide')}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  widthMode === 'wide' ? 'bg-card text-foreground shadow-2xs font-bold' : 'text-muted-foreground'
                }`}
              >
                <PanelRightOpen className="w-4 h-4 stroke-[2.5px]" />
              </button>
            </div>

            <button
              type="button"
              tabIndex={-1}
              onClick={toggleFullscreen}
              title={widthMode === 'fullscreen' ? 'Thu nhỏ' : 'Toàn màn hình'}
              className="hidden sm:flex p-1.5 rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
            >
              {widthMode === 'fullscreen' ? (
                <Minimize2 className="w-4 h-4 stroke-[2.5px]" />
              ) : (
                <Maximize2 className="w-4 h-4 stroke-[2.5px]" />
              )}
            </button>

            <button
              type="button"
              onClick={handleRequestClose}
              title="Đóng"
              className="p-1.5 sm:p-2 rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <X className="w-5 h-5 stroke-[2.5px]" />
            </button>
          </div>
        </div>

        {/* Form Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 custom-scrollbar space-y-6">
          <form id="family-member-form" onSubmit={handleSubmit} className="space-y-6">
            {/* 1. THÔNG TIN CƠ BẢN */}
            <div className="p-4 rounded-2xl border border-border bg-card space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                <User className="w-4 h-4" />
                <span>1. Thông tin cơ bản</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Họ và tên */}
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Họ và tên thành viên <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="VD: Lâm Quang Bảo..."
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-bold"
                  />
                </div>

                {/* Giới tính */}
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Thế hệ / Đời */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">Thế hệ (Đời thứ)</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={generation}
                    onChange={(e) => setGeneration(parseInt(e.target.value, 10) || 1)}
                    className="w-full h-9 px-3 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-bold"
                  />
                </div>

                {/* Chi tộc */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">Chi tộc / Nhánh</label>
                  <input
                    type="text"
                    placeholder="VD: Chi Trưởng, Chi Thứ 2..."
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                {/* Vai trò */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">Vai trò trong họ</label>
                  <input
                    type="text"
                    placeholder="VD: Trưởng họ, Dâu cả, Cháu đích tôn..."
                    value={roleInFamily}
                    onChange={(e) => setRoleInFamily(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>
            </div>

            {/* 2. NGÀY SINH, NGÀY MẤT & NƠI AN NGHỈ */}
            <div className="p-4 rounded-2xl border border-border bg-card space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                <Calendar className="w-4 h-4" />
                <span>2. Năm sinh, năm mất & Tình trạng</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">Ngày sinh chi tiết</label>
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">Tình trạng</label>
                  <select
                    value={isAlive ? 'true' : 'false'}
                    onChange={(e) => setIsAlive(e.target.value === 'true')}
                    className="w-full h-9 px-3 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-semibold"
                  >
                    <option value="true">Còn sống</option>
                    <option value="false">Đã qua đời</option>
                  </select>
                </div>
              </div>

              {!isAlive && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-3 rounded-xl bg-muted/20 border border-border/60">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">Năm mất</label>
                    <input
                      type="number"
                      placeholder="VD: 2015"
                      value={deathYear}
                      onChange={(e) => setDeathYear(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">Ngày mất chi tiết</label>
                    <input
                      type="date"
                      value={deathDate}
                      onChange={(e) => setDeathDate(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">Nơi an nghỉ / Mộ phần</label>
                    <input
                      type="text"
                      placeholder="Nghĩa trang dòng họ..."
                      value={restingPlace}
                      onChange={(e) => setRestingPlace(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 3. MỐI QUAN HỆ GIA PHẢ (CHA, MẸ, VỢ/CHỒNG, CON CÁI) */}
            <div className="p-4 rounded-2xl border border-border bg-card space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-rose-500" />
                <span>3. Mối quan hệ gia phả</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Cha */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-sky-700 dark:text-sky-300">Cha (Bố)</label>
                  <select
                    value={fatherId}
                    onChange={(e) => setFatherId(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="">-- Không xác định / Là cụ tổ --</option>
                    {maleCandidates.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName} ({m.gender === 'male' ? 'Nam' : m.gender === 'female' ? 'Nữ' : 'Chưa rõ'}, Đời F{m.generation || 1})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Mẹ */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-pink-700 dark:text-pink-300">Mẹ</label>
                  <select
                    value={motherId}
                    onChange={(e) => setMotherId(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="">-- Không xác định / Chưa có --</option>
                    {femaleCandidates.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName} ({m.gender === 'male' ? 'Nam' : m.gender === 'female' ? 'Nữ' : 'Chưa rõ'}, Đời F{m.generation || 1})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Vợ / Chồng */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  Vợ / Chồng (Phối ngẫu)
                </label>
                <div className="flex flex-wrap gap-2 p-2 rounded-xl border border-border bg-background min-h-[44px]">
                  {spouseCandidates.map((cand) => {
                    const isSelected = selectedSpouseIds.includes(cand.id);
                    return (
                      <button
                        key={cand.id}
                        type="button"
                        onClick={() => {
                          setSelectedSpouseIds((prev) =>
                            prev.includes(cand.id) ? prev.filter((id) => id !== cand.id) : [...prev, cand.id]
                          );
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-rose-600 text-white shadow-2xs'
                            : 'bg-muted/40 hover:bg-muted text-muted-foreground'
                        }`}
                      >
                        {cand.fullName}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Con cái */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Con cái</label>
                <div className="flex flex-wrap gap-2 p-2 rounded-xl border border-border bg-background min-h-[44px]">
                  {childrenCandidates.map((cand) => {
                    const isSelected = selectedChildrenIds.includes(cand.id);
                    return (
                      <button
                        key={cand.id}
                        type="button"
                        onClick={() => {
                          setSelectedChildrenIds((prev) =>
                            prev.includes(cand.id) ? prev.filter((id) => id !== cand.id) : [...prev, cand.id]
                          );
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-600 text-white shadow-2xs'
                            : 'bg-muted/40 hover:bg-muted text-muted-foreground'
                        }`}
                      >
                        {cand.fullName}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 4. LIÊN HỆ, ẢNH & TIỂU SỬ */}
            <div className="p-4 rounded-2xl border border-border bg-card space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-amber-500" />
                <span>4. Địa chỉ, ảnh đại diện & Tiểu sử</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">Quê quán / Nguyên quán</label>
                  <input
                    type="text"
                    placeholder="VD: Ý Yên, Nam Định"
                    value={hometown}
                    onChange={(e) => setHometown(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">Địa chỉ hiện tại / Nơi cư ngụ</label>
                  <input
                    type="text"
                    placeholder="VD: Cầu Giấy, Hà Nội"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">Số điện thoại</label>
                  <input
                    type="text"
                    placeholder="09..."
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>

              {/* Avatar URL + upload */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Ảnh đại diện (Avatar)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Dán đường dẫn URL ảnh hoặc chọn file tải lên..."
                    value={avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    className="flex-1 h-9 px-3 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <label className="h-9 px-3 rounded-xl border border-border bg-muted hover:bg-muted/80 text-foreground text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isUploadingAvatar ? 'Đang tải...' : 'Tải ảnh'}</span>
                    <input type="file" accept="image/*" onChange={handleUploadAvatar} className="hidden" />
                  </label>
                </div>
              </div>

              {/* Tiểu sử */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Tiểu sử, sự nghiệp & công trạng</label>
                <textarea
                  rows={4}
                  placeholder="Ghi chép quá trình công tác, thành tựu, các bài học truyền thống cho con cháu..."
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full p-3 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary resize-y leading-relaxed"
                />
              </div>
            </div>
          </form>
        </div>

        {/* Footer */}
        <div
          className="border-t border-border bg-card/95 backdrop-blur-xs shrink-0 px-4 sm:px-6 py-3 flex items-center justify-end gap-2.5 z-10"
          style={{
            paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))',
          }}
        >
          <button
            type="button"
            onClick={handleRequestClose}
            className="inline-flex items-center justify-center rounded-lg font-medium h-9 px-4 text-xs border border-input bg-background hover:bg-muted text-foreground cursor-pointer active:scale-95"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="family-member-form"
            className="inline-flex items-center justify-center rounded-lg font-medium h-9 px-4 text-xs bg-primary text-primary-foreground shadow-xs hover:bg-primary/90 cursor-pointer active:scale-95 font-bold"
          >
            <Save className="w-3.5 h-3.5 mr-1.5 shrink-0" />
            <span>{isEdit ? 'Lưu thay đổi' : 'Lưu thành viên'}</span>
          </button>
        </div>
      </div>

      {/* Discard confirmation modal */}
      {showDiscardConfirm && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className="bg-card border border-border rounded-2xl p-5 max-w-sm w-full shadow-2xl animate-in zoom-in-95 duration-150 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-foreground">Bạn có thay đổi chưa lưu</h4>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  Các thông tin vừa nhập hoặc chỉnh sửa sẽ bị mất nếu bạn đóng cửa sổ này. Bạn có chắc chắn muốn thoát không?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1 border-t border-border/50">
              <button
                type="button"
                onClick={() => setShowDiscardConfirm(false)}
                className="px-3.5 py-2 rounded-lg border border-input bg-background hover:bg-muted text-xs font-semibold text-foreground transition-colors cursor-pointer"
              >
                Tiếp tục chỉnh sửa
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDiscardConfirm(false);
                  onClose();
                }}
                className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                Đóng và hủy thay đổi
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
