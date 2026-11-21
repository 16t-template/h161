import { FamilyMember, RelationshipType, FamilyTreeStats } from '../types/genealogy';
import { createGenealogyFromEmployees, INITIAL_FAMILY_MEMBERS, isMemberUnlinked } from '../data/genealogy';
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

  // Sắp xếp tự động cây gia phả:
  // 1. Người chưa liên kết: Xếp thành 1 CỘT BÊN TRÁI (x = 60, y = 80 + idx * 180)
  // 2. Người đã liên kết: Gom thành các CÂY GIA PHẢ ở giữa (x >= 420), có thể có nhiều cây độc lập cạnh nhau
  autoLayout: (members: FamilyMember[]): FamilyMember[] => {
    const updated = members.map((m) => ({ ...m }));
    const memberMap = new Map<string, FamilyMember>();
    updated.forEach((m) => memberMap.set(m.id, m));

    const unlinked: FamilyMember[] = [];
    const linked: FamilyMember[] = [];

    updated.forEach((m) => {
      if (isMemberUnlinked(m)) {
        unlinked.push(m);
      } else {
        linked.push(m);
      }
    });

    // 1. Xếp những người chưa liên kết thành cột bên trái
    const UNLINKED_X = 60;
    const START_Y = 80;
    const CARD_HEIGHT_WITH_GAP = 180;

    unlinked.forEach((m, idx) => {
      m.x = UNLINKED_X;
      m.y = START_Y + idx * CARD_HEIGHT_WITH_GAP;
    });

    // Nếu không có ai liên kết thì lưu và trả về luôn
    if (linked.length === 0) {
      genealogyService.saveMembers(updated);
      return updated;
    }

    // 2. Gom những người đã liên kết thành các Cây độc lập (Connected Components)
    const visited = new Set<string>();
    const trees: FamilyMember[][] = [];

    linked.forEach((m) => {
      if (visited.has(m.id)) return;

      const currentTree: FamilyMember[] = [];
      const queue: string[] = [m.id];
      visited.add(m.id);

      while (queue.length > 0) {
        const curId = queue.shift()!;
        const cur = memberMap.get(curId);
        if (!cur) continue;
        currentTree.push(cur);

        const neighbors: string[] = [];
        if (cur.fatherId && memberMap.has(cur.fatherId)) neighbors.push(cur.fatherId);
        if (cur.motherId && memberMap.has(cur.motherId)) neighbors.push(cur.motherId);
        if (cur.spouseIds) {
          cur.spouseIds.forEach((sid) => {
            if (memberMap.has(sid)) neighbors.push(sid);
          });
        }
        if (cur.childrenIds) {
          cur.childrenIds.forEach((cid) => {
            if (memberMap.has(cid)) neighbors.push(cid);
          });
        }

        neighbors.forEach((nbrId) => {
          if (!visited.has(nbrId)) {
            visited.add(nbrId);
            queue.push(nbrId);
          }
        });
      }

      if (currentTree.length > 0) {
        trees.push(currentTree);
      }
    });

    // 3. Sắp xếp các cây ở giữa (Bắt đầu từ x = 420 để chừa khoảng trống cho cột bên trái)
    const START_TREE_X = 420;
    const CARD_WIDTH = 240;
    const CARD_GAP_X = 40;
    const ROW_GAP_Y = 270;
    const TREE_GAP_X = 140;

    let currentTreeStartX = START_TREE_X;

    trees.forEach((treeMembers) => {
      const treeIds = new Set(treeMembers.map((m) => m.id));

      // Tính bậc thế hệ (generation level) cho các thành viên trong cây
      const levels = new Map<string, number>();
      const roots = treeMembers.filter((m) => {
        const hasParentInTree =
          (m.fatherId && treeIds.has(m.fatherId)) || (m.motherId && treeIds.has(m.motherId));
        return !hasParentInTree;
      });

      const initialRoots = roots.length > 0 ? roots : [treeMembers[0]];
      initialRoots.forEach((r) => levels.set(r.id, 1));

      // Lan truyền level qua con cái và vợ chồng
      let changed = true;
      let iterations = 0;
      while (changed && iterations < 50) {
        changed = false;
        iterations++;

        treeMembers.forEach((person) => {
          const personLevel = levels.get(person.id);

          if (personLevel !== undefined) {
            // Lan sang con cái
            if (person.childrenIds) {
              person.childrenIds.forEach((cId) => {
                if (treeIds.has(cId)) {
                  const currentChildLevel = levels.get(cId);
                  const expectedLevel = personLevel + 1;
                  if (currentChildLevel === undefined || currentChildLevel < expectedLevel) {
                    levels.set(cId, expectedLevel);
                    changed = true;
                  }
                }
              });
            }

            // Lan sang vợ/chồng (cùng level)
            if (person.spouseIds) {
              person.spouseIds.forEach((sId) => {
                if (treeIds.has(sId)) {
                  const currentSpouseLevel = levels.get(sId);
                  if (currentSpouseLevel === undefined) {
                    levels.set(sId, personLevel);
                    changed = true;
                  }
                }
              });
            }
          } else {
            // Kiểm tra cha mẹ
            let parentLevel: number | undefined = undefined;
            if (person.fatherId && levels.has(person.fatherId)) {
              parentLevel = levels.get(person.fatherId);
            }
            if (person.motherId && levels.has(person.motherId)) {
              const mLevel = levels.get(person.motherId);
              if (mLevel !== undefined && (parentLevel === undefined || mLevel > parentLevel)) {
                parentLevel = mLevel;
              }
            }
            if (parentLevel !== undefined) {
              levels.set(person.id, parentLevel + 1);
              changed = true;
            }
          }
        });
      }

      // Đảm bảo mọi thành viên trong cây đều có level
      treeMembers.forEach((m) => {
        if (!levels.has(m.id)) {
          levels.set(m.id, m.generation || 1);
        }
      });

      // Chuẩn hóa level tối thiểu là 1
      let minL = Infinity;
      treeMembers.forEach((m) => {
        const l = levels.get(m.id) || 1;
        if (l < minL) minL = l;
      });
      if (minL === Infinity) minL = 1;

      // Gom theo level
      const byLevel: Record<number, FamilyMember[]> = {};
      treeMembers.forEach((m) => {
        const normLevel = Math.max(1, (levels.get(m.id) || 1) - minL + 1);
        m.generation = normLevel;
        if (!byLevel[normLevel]) byLevel[normLevel] = [];
        byLevel[normLevel].push(m);
      });

      const sortedLevels = Object.keys(byLevel)
        .map(Number)
        .sort((a, b) => a - b);

      // Tính chiều rộng lớn nhất của cây này
      let maxMembersInLevel = 0;
      sortedLevels.forEach((lvl) => {
        if (byLevel[lvl].length > maxMembersInLevel) {
          maxMembersInLevel = byLevel[lvl].length;
        }
      });

      const treeWidth = Math.max(
        CARD_WIDTH,
        maxMembersInLevel * CARD_WIDTH + (maxMembersInLevel - 1) * CARD_GAP_X
      );

      // Định vị từng hàng thế hệ trong cây
      sortedLevels.forEach((lvl) => {
        const membersInRow = byLevel[lvl];
        const rowWidth = membersInRow.length * CARD_WIDTH + (membersInRow.length - 1) * CARD_GAP_X;
        const rowStartX = currentTreeStartX + Math.max(0, (treeWidth - rowWidth) / 2);
        const rowY = START_Y + (lvl - 1) * ROW_GAP_Y;

        // Xếp vợ chồng kề nhau
        const orderedMembers: FamilyMember[] = [];
        const placed = new Set<string>();

        membersInRow.forEach((person) => {
          if (placed.has(person.id)) return;
          orderedMembers.push(person);
          placed.add(person.id);

          if (person.spouseIds) {
            person.spouseIds.forEach((sId) => {
              const spouse = membersInRow.find((cand) => cand.id === sId);
              if (spouse && !placed.has(spouse.id)) {
                orderedMembers.push(spouse);
                placed.add(spouse.id);
              }
            });
          }
        });

        orderedMembers.forEach((m, colIdx) => {
          m.x = Math.round(rowStartX + colIdx * (CARD_WIDTH + CARD_GAP_X));
          m.y = rowY;
        });
      });

      currentTreeStartX += treeWidth + TREE_GAP_X;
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
