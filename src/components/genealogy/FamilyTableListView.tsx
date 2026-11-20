import React, { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  Edit3,
  Trash2,
  Crosshair,
} from 'lucide-react';
import { FamilyMember } from '../../types/genealogy';

interface FamilyTableListViewProps {
  members: FamilyMember[];
  onSelectMember: (member: FamilyMember) => void;
  onEditMember: (member: FamilyMember) => void;
  onDeleteMember: (id: string) => void;
  onOpenAddNewModal: () => void;
  onLocateOnCanvas: (memberId: string) => void;
}

export const FamilyTableListView: React.FC<FamilyTableListViewProps> = ({
  members,
  onSelectMember,
  onEditMember,
  onDeleteMember,
  onOpenAddNewModal,
  onLocateOnCanvas,
}) => {
  const [search, setSearch] = useState('');
  const [filterGeneration, setFilterGeneration] = useState<string>('all');
  const [filterGender, setFilterGender] = useState<string>('all');
  const [filterBranch, setFilterBranch] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  // Map of ID -> Member for quick relation lookup
  const memberMap = useMemo(() => {
    const map = new Map<string, FamilyMember>();
    members.forEach((m) => map.set(m.id, m));
    return map;
  }, [members]);

  // Unique generations and branches
  const generations = useMemo(() => {
    const set = new Set<number>();
    members.forEach((m) => {
      if (m.generation) set.add(m.generation);
    });
    return Array.from(set).sort((a, b) => a - b);
  }, [members]);

  const branches = useMemo(() => {
    const set = new Set<string>();
    members.forEach((m) => {
      if (m.branch) set.add(m.branch);
    });
    return Array.from(set);
  }, [members]);

  // Filtered members
  const filtered = useMemo(() => {
    return members.filter((m) => {
      // Search text
      if (search.trim()) {
        const q = search.toLowerCase().trim();
        const matchName = m.fullName.toLowerCase().includes(q);
        const matchCode = m.code && m.code.toLowerCase().includes(q);
        const matchBio = m.bio && m.bio.toLowerCase().includes(q);
        const matchHometown = m.hometown && m.hometown.toLowerCase().includes(q);
        if (!matchName && !matchCode && !matchBio && !matchHometown) return false;
      }

      // Generation
      if (filterGeneration !== 'all' && m.generation !== parseInt(filterGeneration, 10)) {
        return false;
      }

      // Gender
      if (filterGender !== 'all' && m.gender !== filterGender) {
        return false;
      }

      // Branch
      if (filterBranch !== 'all' && m.branch !== filterBranch) {
        return false;
      }

      // Status (alive / deceased)
      if (filterStatus === 'alive' && !m.isAlive) return false;
      if (filterStatus === 'deceased' && m.isAlive) return false;

      return true;
    });
  }, [members, search, filterGeneration, filterGender, filterBranch, filterStatus]);

  return (
    <div className="space-y-4">
      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 bg-card border border-border rounded-2xl shadow-xs">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Tìm theo tên thành viên, mã, quê quán, tiểu sử..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-border bg-background text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Generation */}
          <select
            value={filterGeneration}
            onChange={(e) => setFilterGeneration(e.target.value)}
            className="h-9 px-2.5 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-medium"
          >
            <option value="all">Tất cả thế hệ (Đời)</option>
            {generations.map((g) => (
              <option key={g} value={g}>
                Đời F{g}
              </option>
            ))}
          </select>

          {/* Gender */}
          <select
            value={filterGender}
            onChange={(e) => setFilterGender(e.target.value)}
            className="h-9 px-2.5 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-medium"
          >
            <option value="all">Tất cả giới tính</option>
            <option value="male">Nam</option>
            <option value="female">Nữ</option>
          </select>

          {/* Branch */}
          {branches.length > 0 && (
            <select
              value={filterBranch}
              onChange={(e) => setFilterBranch(e.target.value)}
              className="h-9 px-2.5 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-medium"
            >
              <option value="all">Tất cả chi tộc</option>
              {branches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          )}

          {/* Status */}
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="h-9 px-2.5 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-medium"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="alive">Còn sống</option>
            <option value="deceased">Đã qua đời</option>
          </select>

          {/* Add Member button */}
          <button
            type="button"
            onClick={onOpenAddNewModal}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold shadow-xs transition-colors shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Thêm người</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-card border border-border rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/30 text-muted-foreground font-bold">
                <th className="py-3 px-3.5 whitespace-nowrap">Mã</th>
                <th className="py-3 px-3.5 whitespace-nowrap min-w-[180px]">Họ và tên</th>
                <th className="py-3 px-3 whitespace-nowrap">Giới tính</th>
                <th className="py-3 px-3 whitespace-nowrap">Đời (Thế hệ)</th>
                <th className="py-3 px-3 whitespace-nowrap">Năm sinh / mất</th>
                {/* 4 Cột Quan Hệ quan trọng theo yêu cầu người dùng */}
                <th className="py-3 px-3.5 whitespace-nowrap bg-sky-500/5 text-sky-700 dark:text-sky-300">
                  Cha
                </th>
                <th className="py-3 px-3.5 whitespace-nowrap bg-pink-500/5 text-pink-700 dark:text-pink-300">
                  Mẹ
                </th>
                <th className="py-3 px-3.5 whitespace-nowrap bg-rose-500/5 text-rose-700 dark:text-rose-300">
                  Vợ / Chồng
                </th>
                <th className="py-3 px-3.5 whitespace-nowrap bg-emerald-500/5 text-emerald-700 dark:text-emerald-300">
                  Con cái
                </th>
                <th className="py-3 px-3.5 whitespace-nowrap">Chi tộc & Quê quán</th>
                <th className="py-3 px-3.5 whitespace-nowrap text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-muted-foreground">
                    Không tìm thấy thành viên gia phả nào phù hợp với bộ lọc.
                  </td>
                </tr>
              ) : (
                filtered.map((member) => {
                  const father = member.fatherId ? memberMap.get(member.fatherId) : null;
                  const mother = member.motherId ? memberMap.get(member.motherId) : null;
                  const spouses = (member.spouseIds || [])
                    .map((sId) => memberMap.get(sId))
                    .filter(Boolean) as FamilyMember[];
                  const children = (member.childrenIds || [])
                    .map((cId) => memberMap.get(cId))
                    .filter(Boolean) as FamilyMember[];

                  const isMale = member.gender === 'male';

                  return (
                    <tr
                      key={member.id}
                      className="hover:bg-muted/30 transition-colors group cursor-pointer"
                      onClick={() => onSelectMember(member)}
                    >
                      {/* Mã */}
                      <td className="py-3 px-3.5 font-mono text-[11px] text-muted-foreground font-semibold">
                        {member.code || member.id}
                      </td>

                      {/* Họ và tên + Avatar */}
                      <td className="py-3 px-3.5">
                        <div className="flex items-center gap-2.5">
                          {member.avatarUrl ? (
                            <img
                              src={member.avatarUrl}
                              alt={member.fullName}
                              className="w-8 h-8 rounded-full object-cover border border-border shrink-0"
                            />
                          ) : (
                            <div
                              className={`w-8 h-8 rounded-full border flex items-center justify-center font-bold text-xs shrink-0 ${
                                isMale
                                  ? 'bg-sky-500/10 border-sky-500/30 text-sky-600'
                                  : 'bg-pink-500/10 border-pink-500/30 text-pink-600'
                              }`}
                            >
                              {member.fullName.charAt(0)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <span className="font-bold text-foreground text-xs hover:text-primary transition-colors block truncate">
                              {member.fullName}
                            </span>
                            {member.roleInFamily && (
                              <span className="text-[10px] text-primary font-medium block truncate">
                                {member.roleInFamily}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Giới tính */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isMale
                              ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20'
                              : 'bg-pink-500/10 text-pink-600 dark:text-pink-400 border border-pink-500/20'
                          }`}
                        >
                          {isMale ? 'Nam' : 'Nữ'}
                        </span>
                      </td>

                      {/* Thế hệ */}
                      <td className="py-3 px-3 whitespace-nowrap font-bold text-foreground">
                        <span className="px-2 py-0.5 rounded-md bg-muted text-[11px] font-extrabold">
                          Đời F{member.generation || 1}
                        </span>
                      </td>

                      {/* Năm sinh / Năm mất */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex flex-col text-[11px]">
                          <span className="font-medium text-foreground">
                            {member.birthYear || (member.birthDate ? member.birthDate.substring(0, 4) : '---')}
                          </span>
                          <span
                            className={`text-[10px] ${
                              member.isAlive ? 'text-emerald-600 font-semibold' : 'text-muted-foreground'
                            }`}
                          >
                            {member.isAlive ? 'Còn sống' : `Mất: ${member.deathYear || '---'}`}
                          </span>
                        </div>
                      </td>

                      {/* CỘT CHA */}
                      <td className="py-3 px-3.5 bg-sky-500/5">
                        {father ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectMember(father);
                            }}
                            className="text-sky-700 dark:text-sky-400 font-semibold hover:underline truncate max-w-[140px] block cursor-pointer"
                          >
                            {father.fullName}
                          </button>
                        ) : (
                          <span className="text-muted-foreground/50 text-[11px]">---</span>
                        )}
                      </td>

                      {/* CỘT MẸ */}
                      <td className="py-3 px-3.5 bg-pink-500/5">
                        {mother ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectMember(mother);
                            }}
                            className="text-pink-700 dark:text-pink-400 font-semibold hover:underline truncate max-w-[140px] block cursor-pointer"
                          >
                            {mother.fullName}
                          </button>
                        ) : (
                          <span className="text-muted-foreground/50 text-[11px]">---</span>
                        )}
                      </td>

                      {/* CỘT VỢ / CHỒNG */}
                      <td className="py-3 px-3.5 bg-rose-500/5">
                        {spouses.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {spouses.map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectMember(s);
                                }}
                                className="text-rose-600 dark:text-rose-400 font-semibold hover:underline truncate max-w-[140px] block cursor-pointer"
                              >
                                {s.fullName}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted-foreground/50 text-[11px]">---</span>
                        )}
                      </td>

                      {/* CỘT CON CÁI */}
                      <td className="py-3 px-3.5 bg-emerald-500/5">
                        {children.length > 0 ? (
                          <div className="flex flex-wrap gap-1 max-w-[180px]">
                            {children.map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectMember(c);
                                }}
                                className="inline-block px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold hover:bg-emerald-500/20 cursor-pointer"
                              >
                                {c.fullName}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted-foreground/50 text-[11px]">Chưa có</span>
                        )}
                      </td>

                      {/* Chi tộc & Quê quán */}
                      <td className="py-3 px-3.5 text-muted-foreground">
                        <div className="truncate max-w-[160px]">
                          <span className="font-medium text-foreground block">{member.branch || '---'}</span>
                          <span className="text-[10px] text-muted-foreground block truncate">
                            {member.hometown || member.address || '---'}
                          </span>
                        </div>
                      </td>

                      {/* Thao tác */}
                      <td className="py-3 px-3.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onLocateOnCanvas(member.id)}
                            title="Định vị trên sơ đồ Workflow"
                            className="p-1.5 rounded-lg hover:bg-sky-500/10 text-muted-foreground hover:text-sky-600 transition-colors cursor-pointer"
                          >
                            <Crosshair className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditMember(member)}
                            title="Sửa thông tin"
                            className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Xóa thành viên "${member.fullName}" khỏi gia phả?`)) {
                                onDeleteMember(member.id);
                              }
                            }}
                            title="Xóa thành viên"
                            className="p-1.5 rounded-lg hover:bg-rose-500/10 text-muted-foreground hover:text-rose-600 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
