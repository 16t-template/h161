import { FamilyMember, RelationshipType, FamilyTreeStats } from '../types/genealogy';
import { createGenealogyFromEmployees, INITIAL_FAMILY_MEMBERS } from '../data/genealogy';
import { employeeService } from './employeeService';
import { generateId } from '../utils/idGenerator';

const STORAGE_KEY = 'erp_genealogy_members_v1';

export const genealogyService = {
  // Tạo danh sách thành viên gia phả trực tiếp từ DSNV mà không có dây nối trước
  generateMembersFromEmployees: (): FamilyMember[] => {
    try {
      const employees = employeeService.getInitialEmployees();
      if (Array.isArray(employees) && employees.length > 0) {
        return createGenealogyFromEmployees(employees);
      }
    } catch (err) {
      console.warn('Lỗi đọc nhân viên để khởi tạo gia phả:', err);
    }
    return INITIAL_FAMILY_MEMBERS;
  },

  getMembers: (): FamilyMember[] => {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Migration check: Nếu data trong localStorage là dữ liệu mẫu cũ (Lâm Văn Khang)
          // thì tự động cập nhật sang danh sách nhân sự (DSNV) chưa kết nối theo yêu cầu người dùng
          const hasOldSample = parsed.some(
            (m: FamilyMember) => m.id === 'mem-001' || m.fullName === 'Lâm Văn Khang'
          );
          if (hasOldSample) {
            const empMembers = genealogyService.generateMembersFromEmployees();
            genealogyService.saveMembers(empMembers);
            return empMembers;
          }
          return parsed;
        }
      }
    } catch (err) {
      console.warn('Lỗi đọc dữ liệu gia phả từ localStorage, dùng dữ liệu nhân viên:', err);
    }

    const initial = genealogyService.generateMembersFromEmployees();
    genealogyService.saveMembers(initial);
    return initial;
  },

  saveMembers: (members: FamilyMember[]): void => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(members));
    } catch (err) {
      console.error('Lỗi lưu dữ liệu gia phả:', err);
    }
  },

  // Đồng bộ / Lấy lại toàn bộ từ Danh sách nhân viên (DSNV) không dây nối
  resetToEmployees: (): FamilyMember[] => {
    const freshMembers = genealogyService.generateMembersFromEmployees();
    genealogyService.saveMembers(freshMembers);
    return freshMembers;
  },

  resetToDefault: (): FamilyMember[] => {
    return genealogyService.resetToEmployees();
  },

  addMember: (memberData: Omit<FamilyMember, 'id' | 'code'> & { id?: string; code?: string }): FamilyMember => {
    const members = genealogyService.getMembers();
    const id = memberData.id || generateId('mem');
    
    // Tìm mã lớn nhất
    let maxNum = 0;
    members.forEach((m) => {
      const match = m.code?.match(/GP-(\d+)/);
      if (match) {
        const n = parseInt(match[1], 10);
        if (n > maxNum) maxNum = n;
      }
    });
    const code = memberData.code || `GP-${String(maxNum + 1).padStart(3, '0')}`;

    const newMember: FamilyMember = {
      ...memberData,
      id,
      code,
      x: memberData.x ?? 500,
      y: memberData.y ?? 300,
      spouseIds: memberData.spouseIds || [],
      childrenIds: memberData.childrenIds || [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const updated = [...members, newMember];
    genealogyService.syncTwoWayRelationships(updated, newMember);
    genealogyService.saveMembers(updated);
    return newMember;
  },

  updateMember: (member: FamilyMember): FamilyMember => {
    const members = genealogyService.getMembers();
    const index = members.findIndex((m) => m.id === member.id);
    if (index === -1) {
      return genealogyService.addMember(member);
    }

    const updated = [...members];
    updated[index] = {
      ...member,
      updatedAt: new Date().toISOString(),
    };

    genealogyService.syncTwoWayRelationships(updated, updated[index]);
    genealogyService.saveMembers(updated);
    return updated[index];
  },

  updatePosition: (id: string, x: number, y: number): void => {
    const members = genealogyService.getMembers();
    const idx = members.findIndex((m) => m.id === id);
    if (idx !== -1) {
      members[idx].x = Math.round(x);
      members[idx].y = Math.round(y);
      genealogyService.saveMembers(members);
    }
  },

  deleteMember: (id: string): void => {
    const members = genealogyService.getMembers();
    const filtered = members.filter((m) => m.id !== id);

    // Xóa liên kết của người này khỏi người khác
    filtered.forEach((m) => {
      if (m.fatherId === id) m.fatherId = undefined;
      if (m.motherId === id) m.motherId = undefined;
      if (m.spouseIds) m.spouseIds = m.spouseIds.filter((sid) => sid !== id);
      if (m.childrenIds) m.childrenIds = m.childrenIds.filter((cid) => cid !== id);
    });

    genealogyService.saveMembers(filtered);
  },

  // Ngắt kết nối trực tiếp giữa 2 người (cha/mẹ - con hoặc vợ chồng)
  disconnectRelationship: (fromId: string, toId: string, type: 'parent-child' | 'spouse'): FamilyMember[] => {
    const members = genealogyService.getMembers();
    const m1 = members.find((m) => m.id === fromId);
    const m2 = members.find((m) => m.id === toId);

    if (type === 'parent-child') {
      if (m1 && m2) {
        if (m2.fatherId === m1.id) m2.fatherId = undefined;
        if (m2.motherId === m1.id) m2.motherId = undefined;
        if (m1.fatherId === m2.id) m1.fatherId = undefined;
        if (m1.motherId === m2.id) m1.motherId = undefined;

        if (m1.childrenIds) m1.childrenIds = m1.childrenIds.filter((cid) => cid !== m2.id);
        if (m2.childrenIds) m2.childrenIds = m2.childrenIds.filter((cid) => cid !== m1.id);
      }
    } else if (type === 'spouse') {
      if (m1 && m1.spouseIds) m1.spouseIds = m1.spouseIds.filter((sid) => sid !== toId);
      if (m2 && m2.spouseIds) m2.spouseIds = m2.spouseIds.filter((sid) => sid !== fromId);
    }

    genealogyService.saveMembers(members);
    return members;
  },

  // Đồng bộ quan hệ 2 chiều giữa các thành viên
  syncTwoWayRelationships: (members: FamilyMember[], current: FamilyMember): void => {
    // 1. Nếu có Cha -> thêm current vào childrenIds của Cha
    if (current.fatherId) {
      const father = members.find((m) => m.id === current.fatherId);
      if (father) {
        if (!father.childrenIds) father.childrenIds = [];
        if (!father.childrenIds.includes(current.id)) {
          father.childrenIds.push(current.id);
        }
      }
    }

    // 2. Nếu có Mẹ -> thêm current vào childrenIds của Mẹ
    if (current.motherId) {
      const mother = members.find((m) => m.id === current.motherId);
      if (mother) {
        if (!mother.childrenIds) mother.childrenIds = [];
        if (!mother.childrenIds.includes(current.id)) {
          mother.childrenIds.push(current.id);
        }
      }
    }

    // 3. Nếu có Vợ/Chồng -> thêm current vào spouseIds của người kia
    if (current.spouseIds && current.spouseIds.length > 0) {
      current.spouseIds.forEach((sId) => {
        const spouse = members.find((m) => m.id === sId);
        if (spouse) {
          if (!spouse.spouseIds) spouse.spouseIds = [];
          if (!spouse.spouseIds.includes(current.id)) {
            spouse.spouseIds.push(current.id);
          }
        }
      });
    }

    // 4. Nếu có Con cái -> gán fatherId hoặc motherId tương ứng
    if (current.childrenIds && current.childrenIds.length > 0) {
      current.childrenIds.forEach((cId) => {
        const child = members.find((m) => m.id === cId);
        if (child) {
          if (current.gender === 'male' && child.fatherId !== current.id) {
            child.fatherId = current.id;
          } else if (current.gender === 'female' && child.motherId !== current.id) {
            child.motherId = current.id;
          }
        }
      });
    }
  },

  // Thêm nhanh người thân từ nút trên node (Cha, Mẹ, Vợ/Chồng, Con)
  addRelative: (
    fromMemberId: string,
    relationType: RelationshipType,
    relativeData: Partial<FamilyMember>
  ): FamilyMember | null => {
    const members = genealogyService.getMembers();
    const fromMember = members.find((m) => m.id === fromMemberId);
    if (!fromMember) return null;

    let x = fromMember.x;
    let y = fromMember.y;
    let generation = fromMember.generation;
    let gender = relativeData.gender;
    let fatherId: string | undefined = undefined;
    let motherId: string | undefined = undefined;
    const spouseIds: string[] = [];
    const childrenIds: string[] = [];

    if (relationType === 'father') {
      gender = 'male';
      generation = Math.max(1, fromMember.generation - 1);
      x = fromMember.x - 130;
      y = fromMember.y - 270;
      childrenIds.push(fromMember.id);
    } else if (relationType === 'mother') {
      gender = 'female';
      generation = Math.max(1, fromMember.generation - 1);
      x = fromMember.x + 130;
      y = fromMember.y - 270;
      childrenIds.push(fromMember.id);
      // Nếu fromMember đã có Cha, tự động gán Cha và Mẹ làm vợ chồng
      if (fromMember.fatherId) {
        spouseIds.push(fromMember.fatherId);
      }
    } else if (relationType === 'spouse') {
      gender = fromMember.gender === 'male' ? 'female' : 'male';
      generation = fromMember.generation;
      x = fromMember.x + 280;
      y = fromMember.y;
      spouseIds.push(fromMember.id);
      // Chia sẻ con cái
      if (fromMember.childrenIds) {
        childrenIds.push(...fromMember.childrenIds);
      }
    } else if (relationType === 'child') {
      generation = fromMember.generation + 1;
      const existingChildrenCount = fromMember.childrenIds?.length || 0;
      x = fromMember.x + (existingChildrenCount * 260) - 100;
      y = fromMember.y + 270;
      if (fromMember.gender === 'male') {
        fatherId = fromMember.id;
        if (fromMember.spouseIds && fromMember.spouseIds.length > 0) {
          motherId = fromMember.spouseIds[0];
        }
      } else {
        motherId = fromMember.id;
        if (fromMember.spouseIds && fromMember.spouseIds.length > 0) {
          fatherId = fromMember.spouseIds[0];
        }
      }
    }

    const newMember = genealogyService.addMember({
      fullName: relativeData.fullName || `Thành viên mới (${relationType})`,
      gender: gender || 'male',
      generation,
      isAlive: relativeData.isAlive !== undefined ? relativeData.isAlive : true,
      birthDate: relativeData.birthDate,
      birthYear: relativeData.birthYear,
      deathDate: relativeData.deathDate,
      deathYear: relativeData.deathYear,
      branch: relativeData.branch || fromMember.branch || 'Chi Trưởng',
      hometown: relativeData.hometown || fromMember.hometown,
      address: relativeData.address || fromMember.address,
      bio: relativeData.bio,
      avatarUrl: relativeData.avatarUrl,
      fatherId,
      motherId,
      spouseIds,
      childrenIds,
      x,
      y,
    });

    // Cập nhật lại fromMember
    if (relationType === 'father') {
      fromMember.fatherId = newMember.id;
    } else if (relationType === 'mother') {
      fromMember.motherId = newMember.id;
    } else if (relationType === 'spouse') {
      if (!fromMember.spouseIds) fromMember.spouseIds = [];
      if (!fromMember.spouseIds.includes(newMember.id)) {
        fromMember.spouseIds.push(newMember.id);
      }
    } else if (relationType === 'child') {
      if (!fromMember.childrenIds) fromMember.childrenIds = [];
      if (!fromMember.childrenIds.includes(newMember.id)) {
        fromMember.childrenIds.push(newMember.id);
      }
      // Nếu có vợ/chồng thì thêm vào con của vợ/chồng luôn
      if (fromMember.spouseIds) {
        fromMember.spouseIds.forEach((sId) => {
          const spouse = members.find((m) => m.id === sId);
          if (spouse) {
            if (!spouse.childrenIds) spouse.childrenIds = [];
            if (!spouse.childrenIds.includes(newMember.id)) {
              spouse.childrenIds.push(newMember.id);
            }
          }
        });
      }
    }

    genealogyService.saveMembers(genealogyService.getMembers());
    return newMember;
  },

  // Sắp xếp tự động cây gia phả theo tầng thế hệ (Auto-Layout)
  autoLayout: (members: FamilyMember[]): FamilyMember[] => {
    // Nhóm theo đời
    const byGen: Record<number, FamilyMember[]> = {};
    members.forEach((m) => {
      const g = m.generation || 1;
      if (!byGen[g]) byGen[g] = [];
      byGen[g].push(m);
    });

    const generations = Object.keys(byGen)
      .map(Number)
      .sort((a, b) => a - b);

    const CARD_WIDTH = 260;
    const CARD_GAP_X = 50;
    const ROW_GAP_Y = 270;
    const START_Y = 80;

    const updated = [...members];

    generations.forEach((gen, rowIdx) => {
      const list = byGen[gen];
      const totalWidth = list.length * CARD_WIDTH + (list.length - 1) * CARD_GAP_X;
      const startX = Math.max(80, 800 - totalWidth / 2);

      list.forEach((m, colIdx) => {
        const target = updated.find((u) => u.id === m.id);
        if (target) {
          target.x = Math.round(startX + colIdx * (CARD_WIDTH + CARD_GAP_X));
          target.y = Math.round(START_Y + rowIdx * ROW_GAP_Y);
        }
      });
    });

    genealogyService.saveMembers(updated);
    return updated;
  },

  getStats: (members: FamilyMember[]): FamilyTreeStats => {
    let maleCount = 0;
    let femaleCount = 0;
    let aliveCount = 0;
    let deceasedCount = 0;
    const gens = new Set<number>();
    let oldest: FamilyMember | undefined = undefined;

    members.forEach((m) => {
      if (m.gender === 'male') maleCount++;
      else if (m.gender === 'female') femaleCount++;

      if (m.isAlive) aliveCount++;
      else deceasedCount++;

      if (m.generation) gens.add(m.generation);

      if (m.birthYear) {
        if (!oldest || (oldest.birthYear && m.birthYear < oldest.birthYear)) {
          oldest = m;
        }
      }
    });

    return {
      totalMembers: members.length,
      maleCount,
      femaleCount,
      aliveCount,
      deceasedCount,
      generationCount: gens.size || 1,
      oldestMember: oldest,
    };
  },
};
