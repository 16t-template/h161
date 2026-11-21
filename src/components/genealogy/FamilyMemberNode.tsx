import React, { memo } from 'react';
import {
  Heart,
  Plus,
  Edit3,
  Trash2,
  MapPin,
  Calendar,
  GripVertical,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
} from 'lucide-react';
import { FamilyMember, RelationshipType } from '../../types/genealogy';

interface FamilyMemberNodeProps {
  member: FamilyMember;
  isSelected?: boolean;
  isWireDropTarget?: boolean;
  isCollapsed?: boolean;
  hasChildren?: boolean;
  descendantCount?: number;
  isBloodlineFocused?: boolean;
  onToggleCollapse?: (memberId: string) => void;
  onToggleBloodline?: (memberId: string) => void;
  onSelect: (member: FamilyMember) => void;
  onEdit: (member: FamilyMember) => void;
  onDelete: (id: string) => void;
  onStartDrag: (e: React.MouseEvent, memberId: string) => void;
  onQuickAdd: (memberId: string, relationType: RelationshipType) => void;
  onStartWireDrag: (e: React.MouseEvent, fromId: string, portType: RelationshipType) => void;
  onDropWireOnMember: (targetId: string) => void;
}

export const FamilyMemberNode: React.FC<FamilyMemberNodeProps> = memo(({
  member,
  isSelected,
  isWireDropTarget,
  isCollapsed,
  hasChildren,
  descendantCount = 0,
  isBloodlineFocused,
  onToggleCollapse,
  onToggleBloodline,
  onSelect,
  onEdit,
  onDelete,
  onStartDrag,
  onQuickAdd,
  onStartWireDrag,
  onDropWireOnMember,
}) => {
  const isMale = member.gender === 'male';
  const isFemale = member.gender === 'female';
  const dragStartPos = React.useRef<{ x: number; y: number } | null>(null);

  // Gender-based theme
  const borderClass = isWireDropTarget
    ? 'border-emerald-500 ring-4 ring-emerald-500/60 shadow-2xl scale-[1.03] z-40'
    : isSelected
    ? 'border-primary ring-2 ring-primary/40 shadow-xl'
    : isMale
    ? 'border-sky-500/40 hover:border-sky-500 shadow-md hover:shadow-lg'
    : isFemale
    ? 'border-pink-500/40 hover:border-pink-500 shadow-md hover:shadow-lg'
    : 'border-slate-500/40 hover:border-slate-500 shadow-md hover:shadow-lg';

  const avatarBorder = isMale
    ? 'border-sky-500 bg-sky-500/10 text-sky-600 dark:text-sky-400'
    : isFemale
    ? 'border-pink-500 bg-pink-500/10 text-pink-600 dark:text-pink-400'
    : 'border-slate-500 bg-slate-500/10 text-slate-600 dark:text-slate-400';

  const headerBg = isMale
    ? 'bg-gradient-to-r from-sky-500/10 to-indigo-500/5'
    : isFemale
    ? 'bg-gradient-to-r from-pink-500/10 to-rose-500/5'
    : 'bg-gradient-to-r from-slate-500/10 to-gray-500/5';

  return (
    <div
      data-member-id={member.id}
      style={{
        position: 'absolute',
        left: `${member.x}px`,
        top: `${member.y}px`,
        width: '240px',
      }}
      className={`group select-none bg-card rounded-2xl border-2 ${borderClass} transition-all duration-150 z-20 cursor-grab active:cursor-grabbing`}
      onMouseDown={(e) => {
        // Cho phép kéo thả khi nhấn chuột vào bất kỳ vị trí nào trên thẻ (trừ các nút bấm)
        if (e.button === 0 && !(e.target as HTMLElement).closest('button')) {
          onStartDrag(e, member.id);
        }
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(member);
      }}
      onMouseUp={() => {
        onDropWireOnMember(member.id);
      }}
    >
      {/* Badge thả chuột khi đang kéo dây nối tới thẻ này */}
      {isWireDropTarget && (
        <div className="absolute -top-7 left-1/2 -translate-x-1/2 z-50 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-extrabold shadow-lg animate-bounce flex items-center gap-1 whitespace-nowrap pointer-events-none">
          <span>✓ Thả chuột để kết nối</span>
        </div>
      )}

      {/* ================= PORT TRÊN (TOP): 2 NÚT THÊM CHA / MẸ ================= */}
      <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-30 opacity-90 group-hover:opacity-100 transition-opacity">
        {/* Nút + Cha */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (dragStartPos.current) {
              const dist = Math.hypot(e.clientX - dragStartPos.current.x, e.clientY - dragStartPos.current.y);
              if (dist > 6) return;
            }
            onQuickAdd(member.id, 'father');
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
            dragStartPos.current = { x: e.clientX, y: e.clientY };
            onStartWireDrag(e, member.id, 'father');
          }}
          title="Thêm Cha (hoặc kéo dây thả tới người cha để liên kết)"
          className="flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-bold shadow-md hover:scale-105 active:scale-95 transition-all cursor-pointer"
        >
          <Plus className="w-2.5 h-2.5 stroke-[3]" />
          <span>Cha</span>
        </button>

        {/* Nút + Mẹ */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (dragStartPos.current) {
              const dist = Math.hypot(e.clientX - dragStartPos.current.x, e.clientY - dragStartPos.current.y);
              if (dist > 6) return;
            }
            onQuickAdd(member.id, 'mother');
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
            dragStartPos.current = { x: e.clientX, y: e.clientY };
            onStartWireDrag(e, member.id, 'mother');
          }}
          title="Thêm Mẹ (hoặc kéo dây thả tới người mẹ để liên kết)"
          className="flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-pink-600 hover:bg-pink-700 text-white text-[10px] font-bold shadow-md hover:scale-105 active:scale-95 transition-all cursor-pointer"
        >
          <Plus className="w-2.5 h-2.5 stroke-[3]" />
          <span>Mẹ</span>
        </button>
      </div>

      {/* ================= PORT CẠNH (SIDE): NÚT THÊM VỢ / CHỒNG ================= */}
      <div className="absolute -right-3 top-1/2 -translate-y-1/2 z-30 opacity-80 group-hover:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (dragStartPos.current) {
              const dist = Math.hypot(e.clientX - dragStartPos.current.x, e.clientY - dragStartPos.current.y);
              if (dist > 6) return;
            }
            onQuickAdd(member.id, 'spouse');
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
            dragStartPos.current = { x: e.clientX, y: e.clientY };
            onStartWireDrag(e, member.id, 'spouse');
          }}
          title={isMale ? 'Thêm Vợ (hoặc kéo dây nối phối ngẫu)' : 'Thêm Chồng (hoặc kéo dây nối phối ngẫu)'}
          className="flex items-center justify-center w-6 h-6 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold shadow-md hover:scale-110 active:scale-95 transition-all cursor-pointer"
        >
          <Heart className="w-3 h-3 fill-current" />
        </button>
      </div>

      {/* ================= CARD HEADER (KÉO THẢ VÀ NÚT BÚT SỬA) ================= */}
      <div
        onMouseDown={(e) => {
          if (e.button === 0 && !(e.target as HTMLElement).closest('button')) {
            onStartDrag(e, member.id);
          }
        }}
        className={`px-3 py-2 border-b border-border/60 ${headerBg} rounded-t-2xl flex items-center justify-between cursor-grab active:cursor-grabbing hover:brightness-95 transition-all`}
        title="Nhấn giữ phía trên này để kéo thả vị trí thành viên"
      >
        <div className="flex items-center gap-1.5 min-w-0 pointer-events-none">
          <GripVertical className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
          <span className="text-[10px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-background/80 border border-border/60 text-foreground">
            Đời F{member.generation || 1}
          </span>
          {member.branch && (
            <span className="text-[10px] text-muted-foreground truncate font-medium">
              {member.branch}
            </span>
          )}
        </div>

        {/* Quick Menu: NÚT THU GỌN CON CHÁU, NÚT CON MẮT RUỘT THỊT, BÚT SỬA & XÓA */}
        <div
          className="flex items-center gap-1 shrink-0"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        >
          {/* Nút Thu gọn / Ẩn toàn bộ con cháu bên dưới */}
          {hasChildren && onToggleCollapse && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCollapse(member.id);
              }}
              title={
                isCollapsed
                  ? `Bấm để hiện lại ${descendantCount ? `${descendantCount} ` : ''}người con cháu bên dưới`
                  : `Bấm để ẩn ${descendantCount ? `${descendantCount} ` : ''}người con cháu bên dưới`
              }
              className={`p-1 rounded-md transition-all cursor-pointer flex items-center justify-center ${
                isCollapsed
                  ? 'bg-amber-500 text-white font-bold hover:bg-amber-600 shadow-xs ring-1 ring-amber-600'
                  : 'hover:bg-primary/10 text-muted-foreground hover:text-primary'
              }`}
            >
              {isCollapsed ? (
                <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 stroke-[2.5]" />
              )}
            </button>
          )}

          {/* NÚT CON MẮT: CHỈ HIỂN THỊ NGƯỜI LIÊN QUAN RUỘT THỊT */}
          {onToggleBloodline && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleBloodline(member.id);
              }}
              title={
                isBloodlineFocused
                  ? `Đang lọc trực hệ: Bấm để hiện lại toàn bộ gia phả`
                  : `Bấm vào con mắt để xem con cháu trực hệ và anh chị em của ${member.fullName} (Ẩn con cháu của anh chị em)`
              }
              className={`p-1 rounded-md transition-all cursor-pointer flex items-center justify-center ${
                isBloodlineFocused
                  ? 'bg-blue-600 text-white font-bold hover:bg-blue-700 shadow-xs ring-2 ring-blue-400'
                  : 'hover:bg-primary/10 text-muted-foreground hover:text-primary'
              }`}
            >
              {isBloodlineFocused ? (
                <EyeOff className="w-3.5 h-3.5 text-white" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(member);
            }}
            title="Bấm vào đây để chỉnh sửa thông tin (Bút sửa)"
            className="p-1 rounded-md hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (window.confirm(`Xóa thành viên "${member.fullName}" khỏi gia phả?`)) {
                onDelete(member.id);
              }
            }}
            title="Xóa thành viên"
            className="p-1 rounded-md hover:bg-rose-500/10 text-muted-foreground hover:text-rose-600 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* ================= CARD BODY ================= */}
      <div className="p-3 space-y-2">
        <div className="flex items-start gap-2.5">
          {/* Avatar */}
          <div className="relative shrink-0">
            {member.avatarUrl ? (
              <img
                src={member.avatarUrl}
                alt={member.fullName}
                className={`w-11 h-11 rounded-full object-cover border-2 ${avatarBorder} shadow-2xs`}
              />
            ) : (
              <div
                className={`w-11 h-11 rounded-full border-2 ${avatarBorder} flex items-center justify-center font-bold text-sm shadow-2xs`}
              >
                {member.fullName.charAt(0).toUpperCase()}
              </div>
            )}
            {/* Status dot */}
            <span
              title={member.isAlive ? 'Còn sống' : 'Đã khuất'}
              className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-card ${
                member.isAlive ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-500'
              }`}
            />
          </div>

          {/* Info */}
          <div className="min-w-0 flex-1">
            <h4 className="text-xs sm:text-sm font-bold text-foreground leading-tight truncate" title={member.fullName}>
              {member.fullName}
            </h4>

            {member.roleInFamily && (
              <p className="text-[11px] font-semibold text-primary truncate mt-0.5">
                {member.roleInFamily}
              </p>
            )}

            {/* Birth / Death */}
            <p className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1">
              <Calendar className="w-2.5 h-2.5 shrink-0" />
              <span>
                {member.birthYear || (member.birthDate ? member.birthDate.substring(0, 4) : '---')}
                {' - '}
                {member.isAlive
                  ? 'Nay'
                  : member.deathYear || (member.deathDate ? member.deathDate.substring(0, 4) : 'Đã mất')}
              </span>
            </p>
          </div>
        </div>

        {/* Hometown / Location */}
        {member.hometown && (
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground/90 truncate pt-1 border-t border-border/40">
            <MapPin className="w-2.5 h-2.5 shrink-0 text-amber-500" />
            <span className="truncate">{member.hometown}</span>
          </div>
        )}

        {/* Banner khi đang xem ruột thịt của người này */}
        {isBloodlineFocused && onToggleBloodline && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleBloodline(member.id);
            }}
            className="w-full py-1 px-2 rounded-xl bg-blue-600/15 hover:bg-blue-600/25 text-blue-700 dark:text-blue-300 border border-blue-500/30 text-[10px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs mt-1.5"
            title="Bấm để tắt chế độ lọc ruột thịt và hiển thị lại toàn bộ gia phả"
          >
            <EyeOff className="w-3 h-3 text-blue-600 shrink-0" />
            <span className="truncate">Đang lọc ruột thịt (Bấm để hiện tất cả)</span>
          </button>
        )}

        {/* Banner khi đang ẩn con cháu bên dưới */}
        {isCollapsed && onToggleCollapse && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(member.id);
            }}
            className="w-full py-1 px-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[10px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs mt-1.5"
            title="Bấm vào để hiển thị lại toàn bộ con cháu bên dưới"
          >
            <Eye className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="truncate">Đang ẩn {descendantCount ? `${descendantCount} ` : ''}người bên dưới (Bấm để hiện)</span>
          </button>
        )}
      </div>

      {/* ================= PORT DƯỚI (BOTTOM): NÚT THÊM CON CÁI ================= */}
      <div className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 z-30 opacity-90 group-hover:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (dragStartPos.current) {
              const dist = Math.hypot(e.clientX - dragStartPos.current.x, e.clientY - dragStartPos.current.y);
              if (dist > 6) return;
            }
            onQuickAdd(member.id, 'child');
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
            dragStartPos.current = { x: e.clientX, y: e.clientY };
            onStartWireDrag(e, member.id, 'child');
          }}
          title="Thêm Con (hoặc kéo dây thả tới người con để liên kết)"
          className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold shadow-md hover:scale-105 active:scale-95 transition-all cursor-pointer"
        >
          <Plus className="w-2.5 h-2.5 stroke-[3]" />
          <span>Thêm Con</span>
        </button>
      </div>
    </div>
  );
});
