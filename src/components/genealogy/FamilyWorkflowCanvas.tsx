import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Sparkles,
  Plus,
  Search,
  Heart,
  Crosshair,
  Users,
  GitFork,
} from 'lucide-react';
import { FamilyMember, RelationshipType } from '../../types/genealogy';
import { isMemberUnlinked } from '../../data/genealogy';
import { FamilyMemberNode } from './FamilyMemberNode';
import { genealogyService } from '../../services/genealogyService';

interface FamilyWorkflowCanvasProps {
  members: FamilyMember[];
  onMembersChange: (updated: FamilyMember[]) => void;
  onSelectMember: (member: FamilyMember) => void;
  onEditMember: (member: FamilyMember) => void;
  onDeleteMember: (id: string) => void;
  onQuickAdd: (memberId: string, relationType: RelationshipType) => void;
  onOpenAddNewModal: () => void;
}

interface DragState {
  type: 'node' | 'pan' | 'wire';
  memberId?: string;
  wirePortType?: RelationshipType;
  startX: number;
  startY: number;
  initialNodeX?: number;
  initialNodeY?: number;
  initialPanX?: number;
  initialPanY?: number;
  currentMouseX?: number;
  currentMouseY?: number;
}

export const FamilyWorkflowCanvas: React.FC<FamilyWorkflowCanvasProps> = ({
  members,
  onMembersChange,
  onSelectMember,
  onEditMember,
  onDeleteMember,
  onQuickAdd,
  onOpenAddNewModal,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Pan & Zoom state
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 100, y: 40 });
  const [zoom, setZoom] = useState<number>(0.9);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Handle Wheel Zoom
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.08 : 0.92;
    setZoom((prevZoom) => {
      const nextZoom = Math.min(Math.max(prevZoom * zoomFactor, 0.35), 2.2);
      return nextZoom;
    });
  };

  // Node Drag Start
  const handleStartNodeDrag = useCallback(
    (e: React.MouseEvent, memberId: string) => {
      e.stopPropagation();
      const member = members.find((m) => m.id === memberId);
      if (!member) return;

      setSelectedMemberId(memberId);
      setDragState({
        type: 'node',
        memberId,
        startX: e.clientX,
        startY: e.clientY,
        initialNodeX: member.x,
        initialNodeY: member.y,
      });
    },
    [members]
  );

  // Wire Drag Start
  const handleStartWireDrag = useCallback(
    (e: React.MouseEvent, fromId: string, portType: RelationshipType) => {
      e.stopPropagation();
      setDragState({
        type: 'wire',
        memberId: fromId,
        wirePortType: portType,
        startX: e.clientX,
        startY: e.clientY,
        currentMouseX: e.clientX,
        currentMouseY: e.clientY,
      });
    },
    []
  );

  // Pan Canvas Start
  const handleStartPan = (e: React.MouseEvent) => {
    // Only pan on left mouse button and not on interactive items
    if (e.button !== 0) return;
    setDragState({
      type: 'pan',
      startX: e.clientX,
      startY: e.clientY,
      initialPanX: pan.x,
      initialPanY: pan.y,
    });
  };

  // Global Mouse Move
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!dragState) return;

      if (dragState.type === 'node' && dragState.memberId) {
        const deltaX = (e.clientX - dragState.startX) / zoom;
        const deltaY = (e.clientY - dragState.startY) / zoom;

        const newX = Math.round((dragState.initialNodeX || 0) + deltaX);
        const newY = Math.round((dragState.initialNodeY || 0) + deltaY);

        onMembersChange(
          members.map((m) => (m.id === dragState.memberId ? { ...m, x: newX, y: newY } : m))
        );
      } else if (dragState.type === 'pan') {
        const deltaX = e.clientX - dragState.startX;
        const deltaY = e.clientY - dragState.startY;

        setPan({
          x: (dragState.initialPanX || 0) + deltaX,
          y: (dragState.initialPanY || 0) + deltaY,
        });
      } else if (dragState.type === 'wire') {
        setDragState((prev) => (prev ? { ...prev, currentMouseX: e.clientX, currentMouseY: e.clientY } : null));
      }
    };

    const handleMouseUp = () => {
      if (dragState) {
        if (dragState.type === 'node' && dragState.memberId) {
          // Persist position
          const member = members.find((m) => m.id === dragState.memberId);
          if (member) {
            genealogyService.updatePosition(member.id, member.x, member.y);
          }
        }
        setDragState(null);
      }
    };

    if (dragState) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [dragState, zoom, members, onMembersChange, pan]);

  // Drop wire on a member to create link
  const handleDropWireOnMember = useCallback(
    (targetId: string) => {
      if (!dragState || dragState.type !== 'wire' || !dragState.memberId) return;
      const fromId = dragState.memberId;
      const portType = dragState.wirePortType;

      if (fromId === targetId) return;

      const fromMember = members.find((m) => m.id === fromId);
      const targetMember = members.find((m) => m.id === targetId);
      if (!fromMember || !targetMember) return;

      // Link relation
      if (portType === 'father') {
        fromMember.fatherId = targetId;
        if (targetMember.gender !== 'male') targetMember.gender = 'male';
      } else if (portType === 'mother') {
        fromMember.motherId = targetId;
        if (targetMember.gender !== 'female') targetMember.gender = 'female';
      } else if (portType === 'spouse') {
        if (!fromMember.spouseIds) fromMember.spouseIds = [];
        if (!fromMember.spouseIds.includes(targetId)) fromMember.spouseIds.push(targetId);
      } else if (portType === 'child') {
        if (!fromMember.childrenIds) fromMember.childrenIds = [];
        if (!fromMember.childrenIds.includes(targetId)) fromMember.childrenIds.push(targetId);
      }

      genealogyService.syncTwoWayRelationships(members, fromMember);
      genealogyService.saveMembers(members);
      onMembersChange([...members]);
      setDragState(null);
    },
    [dragState, members, onMembersChange]
  );

  // Center on member when selected from search
  const handleFocusMember = (id: string) => {
    const target = members.find((m) => m.id === id);
    if (!target || !containerRef.current) return;

    setSelectedMemberId(id);
    const rect = containerRef.current.getBoundingClientRect();
    const targetPanX = rect.width / 2 - (target.x + 120) * zoom;
    const targetPanY = rect.height / 2 - (target.y + 75) * zoom;

    setPan({ x: targetPanX, y: targetPanY });
  };

  // Phân loại thành viên chưa liên kết (ở cột trái) và đã liên kết (ở các cây giữa)
  const unlinkedMembers = useMemo(() => members.filter(isMemberUnlinked), [members]);
  const linkedMembers = useMemo(() => members.filter((m) => !isMemberUnlinked(m)), [members]);

  // Center view on members (ưu tiên cây liên kết nếu có)
  const handleCenterView = () => {
    if (members.length === 0 || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();

    const targetMembers = linkedMembers.length > 0 ? linkedMembers : members;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    targetMembers.forEach((m) => {
      if (m.x < minX) minX = m.x;
      if (m.x > maxX) maxX = m.x;
      if (m.y < minY) minY = m.y;
      if (m.y > maxY) maxY = m.y;
    });

    const centerX = (minX + maxX + 240) / 2;
    const centerY = (minY + maxY + 150) / 2;

    setPan({
      x: rect.width / 2 - centerX * zoom,
      y: rect.height / 2 - centerY * zoom,
    });
  };

  // Auto Layout: Xếp người chưa liên kết vào cột trái, xếp các cây gia phả ở giữa
  const handleAutoLayout = () => {
    const reorganized = genealogyService.autoLayout(members);
    onMembersChange([...reorganized]);
    setTimeout(handleCenterView, 80);
  };

  // Reset data to default / employees
  const handleResetSample = () => {
    if (window.confirm('Khôi phục cây gia phả mẫu ban đầu (DSNV chưa kết nối)?')) {
      const reset = genealogyService.resetToEmployees();
      onMembersChange([...reset]);
      setTimeout(handleCenterView, 50);
    }
  };

  // Sync / Import fresh from employee list
  const handleSyncFromEmployees = () => {
    if (
      window.confirm(
        'Lấy lại toàn bộ danh sách từ DS Nhân viên (DSNV)?\nToàn bộ nhân sự sẽ được đưa vào sơ đồ mà không có dây nối nào để bạn tự tay kết nối.'
      )
    ) {
      const fresh = genealogyService.resetToEmployees();
      onMembersChange([...fresh]);
      setTimeout(handleCenterView, 80);
    }
  };

  // Filtered members for quick search dropdown
  const filteredSearch = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase().trim();
    return members.filter((m) => m.fullName.toLowerCase().includes(q) || (m.code && m.code.toLowerCase().includes(q)));
  }, [members, searchQuery]);

  // Compute connections for SVG Wires
  const { parentChildWires, spouseWires } = useMemo(() => {
    const parentChild: { id: string; parentId: string; childId: string; x1: number; y1: number; x2: number; y2: number }[] = [];
    const spouse: { id: string; m1Id: string; m2Id: string; x1: number; y1: number; x2: number; y2: number }[] = [];
    const memberMap = new Map<string, FamilyMember>();
    members.forEach((m) => memberMap.set(m.id, m));

    const CARD_WIDTH = 240;
    const CARD_HEIGHT = 120;

    // 1. Parent - Child links
    members.forEach((child) => {
      const childTopX = child.x + CARD_WIDTH / 2;
      const childTopY = child.y;

      if (child.fatherId && memberMap.has(child.fatherId)) {
        const father = memberMap.get(child.fatherId)!;
        parentChild.push({
          id: `wire-f-${father.id}-${child.id}`,
          parentId: father.id,
          childId: child.id,
          x1: father.x + CARD_WIDTH / 2,
          y1: father.y + CARD_HEIGHT,
          x2: childTopX,
          y2: childTopY,
        });
      }

      if (child.motherId && memberMap.has(child.motherId)) {
        const mother = memberMap.get(child.motherId)!;
        parentChild.push({
          id: `wire-m-${mother.id}-${child.id}`,
          parentId: mother.id,
          childId: child.id,
          x1: mother.x + CARD_WIDTH / 2,
          y1: mother.y + CARD_HEIGHT,
          x2: childTopX,
          y2: childTopY,
        });
      }
    });

    // 2. Spouse links (avoid duplicates by sorting IDs)
    const seenSpouses = new Set<string>();
    members.forEach((m1) => {
      if (m1.spouseIds) {
        m1.spouseIds.forEach((sId) => {
          const key = [m1.id, sId].sort().join('--');
          if (!seenSpouses.has(key) && memberMap.has(sId)) {
            seenSpouses.add(key);
            const m2 = memberMap.get(sId)!;
            const leftNode = m1.x <= m2.x ? m1 : m2;
            const rightNode = m1.x <= m2.x ? m2 : m1;
            spouse.push({
              id: `spouse-${key}`,
              m1Id: leftNode.id,
              m2Id: rightNode.id,
              x1: leftNode.x + CARD_WIDTH,
              y1: leftNode.y + CARD_HEIGHT / 2,
              x2: rightNode.x,
              y2: rightNode.y + CARD_HEIGHT / 2,
            });
          }
        });
      }
    });

    return { parentChildWires: parentChild, spouseWires: spouse };
  }, [members]);

  // Temporary wire when dragging wire from port
  const tempWire = useMemo(() => {
    if (!dragState || dragState.type !== 'wire' || !dragState.memberId || !containerRef.current) return null;
    const member = members.find((m) => m.id === dragState.memberId);
    if (!member) return null;

    const rect = containerRef.current.getBoundingClientRect();
    const cursorCanvasX = (dragState.currentMouseX! - rect.left - pan.x) / zoom;
    const cursorCanvasY = (dragState.currentMouseY! - rect.top - pan.y) / zoom;

    let startX = member.x + 120;
    let startY = member.y + 60;

    if (dragState.wirePortType === 'father' || dragState.wirePortType === 'mother') {
      startY = member.y;
    } else if (dragState.wirePortType === 'spouse') {
      startX = member.x + 240;
      startY = member.y + 60;
    } else if (dragState.wirePortType === 'child') {
      startY = member.y + 120;
    }

    return {
      x1: startX,
      y1: startY,
      x2: cursorCanvasX,
      y2: cursorCanvasY,
    };
  }, [dragState, members, pan, zoom]);

  return (
    <div
      ref={containerRef}
      onMouseDown={handleStartPan}
      onWheel={handleWheel}
      className="relative w-full h-full min-h-[680px] bg-muted/20 overflow-hidden cursor-crosshair select-none rounded-2xl border border-border/80"
      style={{
        backgroundImage: `radial-gradient(circle, var(--color-border) 1px, transparent 1px)`,
        backgroundSize: '24px 24px',
        backgroundPosition: `${pan.x}px ${pan.y}px`,
      }}
    >
      {/* ================= FLOATING TOOLBAR CONTROLS ================= */}
      <div
        className="absolute top-4 left-4 z-40 flex items-center gap-2 bg-card/95 backdrop-blur-md p-1.5 rounded-2xl border border-border shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Quick Search */}
        <div className="relative">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-background rounded-xl border border-border text-xs w-48 sm:w-60">
            <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <input
              type="text"
              placeholder="Tìm tên trong gia phả..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-transparent text-foreground placeholder:text-muted-foreground text-xs focus:outline-none"
            />
          </div>
          {filteredSearch.length > 0 && (
            <div className="absolute top-full left-0 mt-1 w-full bg-card border border-border rounded-xl shadow-xl max-h-56 overflow-y-auto p-1 z-50">
              {filteredSearch.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    handleFocusMember(m.id);
                    setSearchQuery('');
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-muted text-xs flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span className="font-semibold text-foreground truncate">{m.fullName}</span>
                  <span className="text-[10px] text-muted-foreground shrink-0">F{m.generation}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="w-[1px] h-5 bg-border mx-0.5" />

        {/* Zoom Controls */}
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(z + 0.15, 2.2))}
          title="Thu nhỏ/Phóng to (Zoom In)"
          className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <span className="text-[11px] font-bold text-muted-foreground w-10 text-center font-mono">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(z - 0.15, 0.35))}
          title="Thu nhỏ (Zoom Out)"
          className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
        >
          <ZoomOut className="w-4 h-4" />
        </button>

        <div className="w-[1px] h-5 bg-border mx-0.5" />

        {/* Center View */}
        <button
          type="button"
          onClick={handleCenterView}
          title="Căn giữa màn hình"
          className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer flex items-center gap-1 text-xs font-medium"
        >
          <Crosshair className="w-4 h-4 text-sky-500" />
          <span className="hidden sm:inline">Căn giữa</span>
        </button>

        {/* Auto Layout */}
        <button
          type="button"
          onClick={handleAutoLayout}
          title="Tự động sắp xếp: Người chưa liên kết vào cột trái, các cây gia phả ở giữa"
          className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer flex items-center gap-1 text-xs font-medium"
        >
          <Sparkles className="w-4 h-4 text-purple-500" />
          <span className="hidden sm:inline">Sắp xếp sơ đồ</span>
        </button>

        {/* Sync from DSNV button */}
        <button
          type="button"
          onClick={handleSyncFromEmployees}
          title="Lấy lại danh sách từ DS Nhân viên (DSNV) - Chưa có dây nối để tự kết nối"
          className="px-2.5 py-1.5 rounded-lg hover:bg-muted text-foreground transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-semibold border border-border/80 bg-background/50 hover:bg-background"
        >
          <Users className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          <span className="hidden sm:inline">Lấy từ DSNV</span>
        </button>

        {/* Reset sample */}
        <button
          type="button"
          onClick={handleResetSample}
          title="Khôi phục cây gia phả DSNV"
          className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 text-amber-500" />
        </button>
      </div>

      {/* Floating Add Person Button at Bottom Right */}
      <div
        className="absolute bottom-4 right-4 z-40 flex items-center gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onOpenAddNewModal}
          className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold shadow-2xl hover:scale-105 active:scale-95 transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Thêm thành viên mới</span>
        </button>
      </div>

      {/* Floating Helper Legend at Bottom Left */}
      <div
        className="hidden md:flex absolute bottom-4 left-4 z-40 items-center gap-3 bg-card/90 backdrop-blur-xs px-3.5 py-2 rounded-2xl border border-border/80 text-[11px] text-muted-foreground shadow-md"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="flex items-center gap-1.5 font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-500" /> Nam
        </span>
        <span className="flex items-center gap-1.5 font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-pink-500" /> Nữ
        </span>
        <span className="flex items-center gap-1.5 font-medium">
          <span className="w-2 h-2 rounded-full bg-emerald-500" /> Còn sống
        </span>
        <span className="flex items-center gap-1.5 font-medium">
          <span className="w-2 h-2 rounded-full bg-slate-400" /> Đã khuất
        </span>
        <span className="flex items-center gap-1.5 text-rose-500 font-semibold">
          <Heart className="w-3 h-3 fill-current" /> Phối ngẫu
        </span>
      </div>

      {/* ================= WORKFLOW VIEWPORT (SCALED & PANNED) ================= */}
      <div
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
        }}
      >
        {/* ================= CỘT BÊN TRÁI: KHU VỰC THÀNH VIÊN CHƯA LIÊN KẾT ================= */}
        {unlinkedMembers.length > 0 && (
          <div
            style={{
              position: 'absolute',
              left: '40px',
              top: '40px',
              width: '280px',
              height: `${Math.max(500, unlinkedMembers.length * 180 + 80)}px`,
              pointerEvents: 'none',
            }}
            className="rounded-3xl border-2 border-dashed border-sky-500/25 bg-sky-500/[0.02] p-2 flex flex-col items-center select-none"
          >
            <div className="sticky top-2 px-3 py-1 rounded-full bg-card/90 backdrop-blur-xs border border-border shadow-xs flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground z-10">
              <Users className="w-3.5 h-3.5 text-blue-500" />
              <span>Chưa liên kết ({unlinkedMembers.length})</span>
            </div>
          </div>
        )}

        {/* ================= KHU VỰC CÁC CÂY GIA PHẢ Ở GIỮA ================= */}
        {linkedMembers.length > 0 && (
          <div
            style={{
              position: 'absolute',
              left: '420px',
              top: '40px',
              pointerEvents: 'none',
            }}
            className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-card/90 backdrop-blur-xs border border-border shadow-xs text-[11px] font-bold text-muted-foreground select-none z-10"
          >
            <GitFork className="w-3.5 h-3.5 text-purple-500" />
            <span>Khu vực Cây gia phả ({linkedMembers.length} người)</span>
          </div>
        )}

        {/* ================= SVG WIRES / CABLES LAYER ================= */}
        <svg
          className="absolute inset-0 pointer-events-none w-full h-full overflow-visible"
          style={{ width: '4000px', height: '4000px' }}
        >
          <defs>
            {/* Arrowhead marker for genealogy generational descent */}
            <marker
              id="wire-arrow"
              viewBox="0 0 10 10"
              refX="6"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--color-primary)" opacity="0.8" />
            </marker>
          </defs>

          {/* 1. Parent - Child Wires (Cubic Bezier curve from Parent bottom to Child top) */}
          {parentChildWires.map((wire) => {
            const dy = Math.max(40, (wire.y2 - wire.y1) * 0.5);
            const pathData = `M ${wire.x1} ${wire.y1} C ${wire.x1} ${wire.y1 + dy}, ${wire.x2} ${wire.y2 - dy}, ${wire.x2} ${wire.y2}`;
            const midX = (wire.x1 + wire.x2) / 2;
            const midY = (wire.y1 + wire.y2) / 2;
            return (
              <g key={wire.id} className="group/wire pointer-events-auto">
                {/* Wider invisible path for easier click */}
                <path
                  d={pathData}
                  fill="none"
                  stroke="transparent"
                  strokeWidth="14"
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (window.confirm('Hủy bỏ liên kết Cha/Mẹ - Con này?')) {
                      const updated = genealogyService.disconnectRelationship(wire.parentId, wire.childId, 'parent-child');
                      onMembersChange([...updated]);
                    }
                  }}
                />
                {/* Glow/Shadow path */}
                <path
                  d={pathData}
                  fill="none"
                  stroke="var(--color-primary)"
                  strokeWidth="5"
                  strokeOpacity="0.12"
                />
                {/* Main cable wire */}
                <path
                  d={pathData}
                  fill="none"
                  stroke="var(--color-primary)"
                  strokeWidth="2.5"
                  strokeOpacity="0.75"
                  markerEnd="url(#wire-arrow)"
                />
                {/* Disconnect button in middle of wire on hover */}
                <g
                  className="opacity-0 group-hover/wire:opacity-100 transition-opacity cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (window.confirm('Hủy bỏ liên kết Cha/Mẹ - Con này?')) {
                      const updated = genealogyService.disconnectRelationship(wire.parentId, wire.childId, 'parent-child');
                      onMembersChange([...updated]);
                    }
                  }}
                >
                  <circle cx={midX} cy={midY} r="8" fill="#ef4444" />
                  <text x={midX} y={midY + 3} textAnchor="middle" fill="white" fontSize="11" fontWeight="bold">
                    ×
                  </text>
                </g>
              </g>
            );
          })}

          {/* 2. Spouse - Spouse Wires (Rose red horizontal connector with wedding heart) */}
          {spouseWires.map((wire) => {
            const midX = (wire.x1 + wire.x2) / 2;
            const midY = (wire.y1 + wire.y2) / 2;
            return (
              <g
                key={wire.id}
                className="group/wire pointer-events-auto cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  if (window.confirm('Hủy bỏ liên kết Vợ / Chồng này?')) {
                    const updated = genealogyService.disconnectRelationship(wire.m1Id, wire.m2Id, 'spouse');
                    onMembersChange([...updated]);
                  }
                }}
              >
                <title>Click để hủy liên kết Vợ / Chồng</title>
                <line
                  x1={wire.x1}
                  y1={wire.y1}
                  x2={wire.x2}
                  y2={wire.y2}
                  stroke="transparent"
                  strokeWidth="14"
                />
                <line
                  x1={wire.x1}
                  y1={wire.y1}
                  x2={wire.x2}
                  y2={wire.y2}
                  stroke="#f43f5e"
                  strokeWidth="2.5"
                  strokeDasharray="4 3"
                  strokeOpacity="0.85"
                />
                {/* Heart node at center */}
                <circle cx={midX} cy={midY} r="10" fill="#f43f5e" className="hover:scale-110 transition-transform" />
                <text
                  x={midX}
                  y={midY + 3.5}
                  textAnchor="middle"
                  fill="white"
                  fontSize="9"
                  fontWeight="bold"
                >
                  ♥
                </text>
              </g>
            );
          })}

          {/* 3. Live Dragging Wire */}
          {tempWire && (
            <path
              d={`M ${tempWire.x1} ${tempWire.y1} C ${tempWire.x1} ${tempWire.y1 + 50}, ${tempWire.x2} ${tempWire.y2 - 50}, ${tempWire.x2} ${tempWire.y2}`}
              fill="none"
              stroke="#8b5cf6"
              strokeWidth="3"
              strokeDasharray="6 4"
              className="animate-pulse"
            />
          )}
        </svg>

        {/* ================= PERSON WORKFLOW NODES ================= */}
        {members.map((member) => (
          <FamilyMemberNode
            key={member.id}
            member={member}
            isSelected={selectedMemberId === member.id}
            onSelect={(m) => {
              setSelectedMemberId(m.id);
              onSelectMember(m);
            }}
            onEdit={onEditMember}
            onDelete={onDeleteMember}
            onStartDrag={handleStartNodeDrag}
            onQuickAdd={onQuickAdd}
            onStartWireDrag={handleStartWireDrag}
            onDropWireOnMember={handleDropWireOnMember}
          />
        ))}
      </div>
    </div>
  );
};
