import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  GitFork,
  LayoutGrid,
  Table,
  BarChart3,
  Plus,
  Users,
  Sparkles,
  ArrowLeft,
  RefreshCw,
} from 'lucide-react';
import { FamilyMember, RelationshipType } from '../../types/genealogy';
import { genealogyService } from '../../services/genealogyService';
import { FamilyWorkflowCanvas } from './FamilyWorkflowCanvas';
import { FamilyTableListView } from './FamilyTableListView';
import { FamilyMemberDrawer } from './FamilyMemberDrawer';
import { FamilyQuickAddModal } from './FamilyQuickAddModal';

interface GenealogyPageProps {
  onBack?: () => void;
}

type ViewMode = 'workflow' | 'table' | 'stats';

export const GenealogyPage: React.FC<GenealogyPageProps> = ({ onBack }) => {
  const [viewMode, setViewMode] = useState<ViewMode>('workflow');
  const [members, setMembers] = useState<FamilyMember[]>(() => genealogyService.getMembers());
  const [isSyncing, setIsSyncing] = useState(false);

  const syncWithSheet = useCallback(async (forcePushLocal = false) => {
    setIsSyncing(true);
    try {
      if (forcePushLocal) {
        const current = genealogyService.getMembers();
        await genealogyService.syncToSheet(current);
      } else {
        const sheetMembers = await genealogyService.fetchFromSheet();
        if (sheetMembers.length > 0) {
          genealogyService.saveMembers(sheetMembers, true);
          setMembers(sheetMembers);
        } else {
          const localMembers = genealogyService.getMembers();
          if (localMembers.length > 0) {
            await genealogyService.syncToSheet(localMembers);
          }
        }
      }
    } catch (err) {
      console.warn('Đồng bộ Gia phả với Google Sheet lỗi:', err);
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    syncWithSheet(false);
  }, [syncWithSheet]);

  // Drawer / Modal states
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [memberToEdit, setMemberToEdit] = useState<FamilyMember | null>(null);

  // Quick Add Modal state
  const [quickAddState, setQuickAddState] = useState<{
    isOpen: boolean;
    fromMemberId: string | null;
    relationType: RelationshipType;
  }>({
    isOpen: false,
    fromMemberId: null,
    relationType: 'child',
  });

  // Calculate statistics
  const stats = useMemo(() => genealogyService.getStats(members), [members]);

  const handleMembersChange = (updated: FamilyMember[]) => {
    setMembers(updated);
    genealogyService.saveMembers(updated);
  };

  const handleOpenAddNew = () => {
    setMemberToEdit(null);
    setIsDrawerOpen(true);
  };

  const handleEditMember = (member: FamilyMember) => {
    setMemberToEdit(member);
    setIsDrawerOpen(true);
  };

  const handleDeleteMember = (id: string) => {
    genealogyService.deleteMember(id);
    setMembers(genealogyService.getMembers());
  };

  const handleSaveMember = (memberData: FamilyMember) => {
    if (memberData.id) {
      genealogyService.updateMember(memberData);
    } else {
      genealogyService.addMember(memberData);
    }
    setMembers(genealogyService.getMembers());
  };

  // Triggered when clicking + Cha, + Mẹ, + Vợ/Chồng, + Con on any node
  const handleQuickAdd = (fromMemberId: string, relationType: RelationshipType) => {
    setQuickAddState({
      isOpen: true,
      fromMemberId,
      relationType,
    });
  };

  // Confirm Quick Add New
  const handleConfirmQuickAddNew = (relativeData: Partial<FamilyMember>) => {
    if (!quickAddState.fromMemberId) return;
    const fromMember = members.find((m) => m.id === quickAddState.fromMemberId);
    const coParentId = fromMember?.gender === 'male' ? relativeData.motherId : relativeData.fatherId;
    genealogyService.addRelative(
      quickAddState.fromMemberId,
      quickAddState.relationType,
      relativeData,
      coParentId
    );
    setMembers(genealogyService.getMembers());
  };

  // Confirm Quick Link Existing
  const handleConfirmQuickLinkExisting = (targetMemberId: string, coParentId?: string) => {
    if (!quickAddState.fromMemberId) return;
    const fromMember = members.find((m) => m.id === quickAddState.fromMemberId);
    if (!fromMember) return;

    const targetMember = members.find((m) => m.id === targetMemberId);

    if (quickAddState.relationType === 'father') {
      fromMember.fatherId = targetMemberId;
      if (targetMember) {
        targetMember.gender = 'male';
        targetMember.generation = Math.max(1, (fromMember.generation || 2) - 1);
        targetMember.y = fromMember.y - 270;
        targetMember.x = fromMember.x - 130;
        if (!targetMember.childrenIds) targetMember.childrenIds = [];
        if (!targetMember.childrenIds.includes(fromMember.id)) {
          targetMember.childrenIds.push(fromMember.id);
        }
        if (fromMember.motherId) {
          const mother = members.find((m) => m.id === fromMember.motherId);
          if (mother) {
            if (!targetMember.spouseIds) targetMember.spouseIds = [];
            if (!targetMember.spouseIds.includes(mother.id)) targetMember.spouseIds.push(mother.id);
            if (!mother.spouseIds) mother.spouseIds = [];
            if (!mother.spouseIds.includes(targetMember.id)) mother.spouseIds.push(targetMember.id);
            targetMember.generation = mother.generation;
            targetMember.y = mother.y;
          }
        }
      }
    } else if (quickAddState.relationType === 'mother') {
      fromMember.motherId = targetMemberId;
      if (targetMember) {
        targetMember.gender = 'female';
        targetMember.generation = Math.max(1, (fromMember.generation || 2) - 1);
        targetMember.y = fromMember.y - 270;
        targetMember.x = fromMember.x + 130;
        if (!targetMember.childrenIds) targetMember.childrenIds = [];
        if (!targetMember.childrenIds.includes(fromMember.id)) {
          targetMember.childrenIds.push(fromMember.id);
        }
        if (fromMember.fatherId) {
          const father = members.find((m) => m.id === fromMember.fatherId);
          if (father) {
            if (!targetMember.spouseIds) targetMember.spouseIds = [];
            if (!targetMember.spouseIds.includes(father.id)) targetMember.spouseIds.push(father.id);
            if (!father.spouseIds) father.spouseIds = [];
            if (!father.spouseIds.includes(targetMember.id)) father.spouseIds.push(targetMember.id);
            targetMember.generation = father.generation;
            targetMember.y = father.y;
          }
        }
      }
    } else if (quickAddState.relationType === 'spouse') {
      if (!fromMember.spouseIds) fromMember.spouseIds = [];
      if (!fromMember.spouseIds.includes(targetMemberId)) {
        fromMember.spouseIds.push(targetMemberId);
      }
      if (targetMember) {
        if (!targetMember.spouseIds) targetMember.spouseIds = [];
        if (!targetMember.spouseIds.includes(fromMember.id)) {
          targetMember.spouseIds.push(fromMember.id);
        }
        // VỢ CHỒNG BẮT BUỘC NGANG HÀNG NHAU (cùng generation và cùng Y)
        const sameGen = Math.max(fromMember.generation || 1, targetMember.generation || 1);
        fromMember.generation = sameGen;
        targetMember.generation = sameGen;
        targetMember.y = fromMember.y;
        if (Math.abs(targetMember.x - fromMember.x) < 220 || targetMember.x < 220) {
          targetMember.x = fromMember.x + 280;
        }
      }
    } else if (quickAddState.relationType === 'child') {
      if (targetMember) {
        if (fromMember.gender === 'female') {
          targetMember.motherId = fromMember.id;
          if (coParentId) targetMember.fatherId = coParentId;
        } else {
          targetMember.fatherId = fromMember.id;
          if (coParentId) targetMember.motherId = coParentId;
        }

        if (!fromMember.childrenIds) fromMember.childrenIds = [];
        if (!fromMember.childrenIds.includes(targetMemberId)) {
          fromMember.childrenIds.push(targetMemberId);
        }

        if (coParentId) {
          const coParent = members.find((m) => m.id === coParentId);
          if (coParent) {
            if (!coParent.childrenIds) coParent.childrenIds = [];
            if (!coParent.childrenIds.includes(targetMemberId)) {
              coParent.childrenIds.push(targetMemberId);
            }
            if (!fromMember.spouseIds) fromMember.spouseIds = [];
            if (!fromMember.spouseIds.includes(coParent.id)) {
              fromMember.spouseIds.push(coParent.id);
            }
            if (!coParent.spouseIds) coParent.spouseIds = [];
            if (!coParent.spouseIds.includes(fromMember.id)) {
              coParent.spouseIds.push(fromMember.id);
            }
            // VỢ CHỒNG BẮT BUỘC NGANG HÀNG NHAU
            const spouseGen = Math.max(fromMember.generation || 1, coParent.generation || 1);
            fromMember.generation = spouseGen;
            coParent.generation = spouseGen;
            coParent.y = fromMember.y;
          }
        }

        targetMember.generation = (fromMember.generation || 1) + 1;
        targetMember.y = fromMember.y + 270;
        if (targetMember.x < 220) {
          const count = fromMember.childrenIds.length;
          targetMember.x = fromMember.x + (count - 1) * 260 - 50;
        }
      }
    }

    genealogyService.syncTwoWayRelationships(members, fromMember);
    const laidOut = genealogyService.autoLayout(members);
    setMembers([...laidOut]);
  };

  // Switch to canvas and focus member
  const handleLocateOnCanvas = (_memberId: string) => {
    setViewMode('workflow');
  };

  const handleSyncFromEmployees = () => {
    if (
      window.confirm(
        'Bạn có muốn lấy lại danh sách từ DS Nhân viên (DSNV)?\nToàn bộ nhân sự sẽ được đưa vào sơ đồ mà không có dây nối nào để bạn tự tay kết nối.'
      )
    ) {
      const fresh = genealogyService.resetToEmployees();
      setMembers([...fresh]);
    }
  };

  const currentFromMember = useMemo(() => {
    if (!quickAddState.fromMemberId) return null;
    return members.find((m) => m.id === quickAddState.fromMemberId) || null;
  }, [members, quickAddState.fromMemberId]);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-background text-foreground p-4 sm:p-6 space-y-4">
      {/* Top Banner / Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              title="Quay lại"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}

          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 text-white flex items-center justify-center shadow-lg shadow-indigo-500/20 shrink-0">
            <GitFork className="w-6 h-6 stroke-[2.2]" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-extrabold text-foreground tracking-tight">
                Gia Phả & Phả Hệ Dòng Tộc
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-[10px] font-extrabold">
                {stats.totalMembers} Thành viên
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Sơ đồ gia phả kéo thả tương tác dạng Workflow • Quản lý quan hệ Cha, Mẹ, Vợ chồng, Con cái
            </p>
          </div>
        </div>

        {/* View Mode Switcher & Add Button */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center p-0.5 rounded-xl border border-border bg-muted/40 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('workflow')}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'workflow'
                  ? 'bg-card text-foreground shadow-2xs font-bold'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Sơ đồ cây (Workflow)</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-card text-foreground shadow-2xs font-bold'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Table className="w-3.5 h-3.5" />
              <span>Bảng danh sách</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('stats')}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'stats'
                  ? 'bg-card text-foreground shadow-2xs font-bold'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Thống kê</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => syncWithSheet(true)}
            disabled={isSyncing}
            title="Lưu toàn bộ sơ đồ gia phả lên Google Sheet (tab GiaPha)"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card hover:bg-muted text-foreground text-xs font-semibold border border-border shadow-2xs hover:scale-102 active:scale-98 transition-all cursor-pointer shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 ${isSyncing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{isSyncing ? 'Đang đồng bộ...' : 'Lưu Sheet'}</span>
          </button>

          <button
            type="button"
            onClick={handleSyncFromEmployees}
            title="Lấy lại danh sách từ DS Nhân viên (DSNV) - Chưa có dây nối để tự kết nối"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card hover:bg-muted text-foreground text-xs font-semibold border border-border shadow-2xs hover:scale-102 active:scale-98 transition-all cursor-pointer shrink-0"
          >
            <Users className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span className="hidden sm:inline">Lấy từ DSNV</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAddNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold shadow-xs hover:scale-102 active:scale-98 transition-all cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span className="hidden sm:inline">Thêm người</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-h-0">
        {viewMode === 'workflow' && (
          <FamilyWorkflowCanvas
            members={members}
            onMembersChange={handleMembersChange}
            onSelectMember={(_m) => {
              // Chỉ chọn/highlight thành viên trên canvas, KHÔNG mở popup sửa (chỉ mở khi bấm nút bút sửa)
            }}
            onEditMember={handleEditMember}
            onDeleteMember={handleDeleteMember}
            onQuickAdd={handleQuickAdd}
            onOpenAddNewModal={handleOpenAddNew}
          />
        )}

        {viewMode === 'table' && (
          <FamilyTableListView
            members={members}
            onSelectMember={handleEditMember}
            onEditMember={handleEditMember}
            onDeleteMember={handleDeleteMember}
            onOpenAddNewModal={handleOpenAddNew}
            onLocateOnCanvas={handleLocateOnCanvas}
          />
        )}

        {viewMode === 'stats' && (
          <div className="space-y-6 max-w-4xl">
            {/* 4 Stat Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl border border-border bg-card space-y-1 shadow-xs">
                <p className="text-xs text-muted-foreground font-medium">Tổng thành viên</p>
                <p className="text-2xl font-extrabold text-foreground">{stats.totalMembers}</p>
                <p className="text-[11px] text-primary font-semibold">Tất cả các đời</p>
              </div>

              <div className="p-4 rounded-2xl border border-border bg-card space-y-1 shadow-xs">
                <p className="text-xs text-muted-foreground font-medium">Số thế hệ (Đời)</p>
                <p className="text-2xl font-extrabold text-purple-600 dark:text-purple-400">
                  {stats.generationCount} Đời
                </p>
                <p className="text-[11px] text-muted-foreground">Từ Cụ tổ đến nay</p>
              </div>

              <div className="p-4 rounded-2xl border border-border bg-card space-y-1 shadow-xs">
                <p className="text-xs text-muted-foreground font-medium">Tỷ lệ Nam / Nữ</p>
                <p className="text-2xl font-extrabold text-foreground">
                  <span className="text-sky-600">{stats.maleCount}</span> /{' '}
                  <span className="text-pink-600">{stats.femaleCount}</span>
                </p>
                <p className="text-[11px] text-muted-foreground">Nam / Nữ trong họ</p>
              </div>

              <div className="p-4 rounded-2xl border border-border bg-card space-y-1 shadow-xs">
                <p className="text-xs text-muted-foreground font-medium">Còn sống / Đã khuất</p>
                <p className="text-2xl font-extrabold text-foreground">
                  <span className="text-emerald-600">{stats.aliveCount}</span> /{' '}
                  <span className="text-slate-500">{stats.deceasedCount}</span>
                </p>
                <p className="text-[11px] text-muted-foreground">Hiện diện gia tộc</p>
              </div>
            </div>

            {/* Chi tiết phân bố thế hệ */}
            <div className="p-5 rounded-2xl border border-border bg-card space-y-4 shadow-xs">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-500" />
                <span>Phân bố thành viên theo thế hệ (Đời F)</span>
              </h3>

              <div className="space-y-3">
                {Array.from({ length: stats.generationCount }, (_, i) => i + 1).map((gen) => {
                  const genMembers = members.filter((m) => (m.generation || 1) === gen);
                  const percent = Math.round((genMembers.length / (stats.totalMembers || 1)) * 100);
                  return (
                    <div key={gen} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-foreground">
                          Đời F{gen} ({genMembers.length} người)
                        </span>
                        <span className="text-muted-foreground font-mono">{percent}%</span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-primary to-purple-600 transition-all duration-300"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Drawer: Full View & Edit Member */}
      <FamilyMemberDrawer
        isOpen={isDrawerOpen}
        memberToEdit={memberToEdit}
        allMembers={members}
        onClose={() => setIsDrawerOpen(false)}
        onSave={handleSaveMember}
      />

      {/* Modal: Quick Add (Cha, Mẹ, Vợ/Chồng, Con) */}
      <FamilyQuickAddModal
        isOpen={quickAddState.isOpen}
        fromMember={currentFromMember}
        relationType={quickAddState.relationType}
        allMembers={members}
        onClose={() => setQuickAddState((prev) => ({ ...prev, isOpen: false }))}
        onSubmitNew={handleConfirmQuickAddNew}
        onLinkExisting={handleConfirmQuickLinkExisting}
      />
    </div>
  );
};
