import { FamilyMember, RelationshipType, FamilyTreeStats } from '../types/genealogy';
import { createGenealogyFromEmployees, INITIAL_FAMILY_MEMBERS, isMemberUnlinked } from '../data/genealogy';
import { employeeService } from './employeeService';
import { generateId } from '../utils/idGenerator';

const STORAGE_KEY = 'erp_genealogy_members_v1';

let syncTimer: ReturnType<typeof setTimeout> | null = null;

function saveLocalOnly(members: FamilyMember[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(members));
  } catch (err) {
    console.error('Lỗi lưu dữ liệu gia phả:', err);
  }
}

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

          // Chuẩn hóa và đồng bộ thế hệ gia phả:
          // - Vợ chồng luôn ngang hàng (cùng đời, cùng Y)
          // - Hơn 1 đời thì cách đúng 1 dòng: gen(Con) = gen(Cha/Mẹ) + 1, không bao giờ để Cha/Mẹ cách con 2 đời (nhảy cóc Đời 1 xuống Đời 3)
          const wasNormalized = genealogyService.normalizeAllMembers(parsed);
          if (wasNormalized) {
            genealogyService.saveMembers(parsed);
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

  saveMembers: (members: FamilyMember[], skipRemoteSync = false): void => {
    saveLocalOnly(members);
    if (!skipRemoteSync) {
      genealogyService.scheduleSyncToSheet(members);
    }
  },

  fetchFromSheet: async (): Promise<FamilyMember[]> => {
    const res = await fetch('/api/genealogy');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (!json.success || !Array.isArray(json.data)) {
      throw new Error(json.error || 'Không đọc được dữ liệu GiaPha từ Google Sheet');
    }
    return json.data as FamilyMember[];
  },

  syncToSheet: async (members: FamilyMember[]): Promise<{ success: boolean; count?: number }> => {
    const res = await fetch('/api/save-genealogy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ members }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  scheduleSyncToSheet: (members: FamilyMember[]): void => {
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      genealogyService.syncToSheet(members).catch((err) => {
        console.warn('Background GiaPha sheet sync failed:', err);
      });
    }, 800);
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

  // Chuẩn hóa và đồng bộ thế hệ gia phả:
  // 1. Lan truyền ngược từ con cái lên cha/mẹ:
  //    Cha/Mẹ bắt buộc phải ở thế hệ ngay trước con (gen Cha/Mẹ = gen Con - 1, hơn 1 đời thì cách đúng 1 dòng)
  // 2. Lan truyền xuôi từ cha/mẹ xuống con cái:
  //    Con cái bắt buộc phải ở thế hệ ngay sau cha mẹ (gen Con = max(Cha, Mẹ) + 1)
  // 3. Đồng bộ vợ chồng:
  //    Vợ chồng bắt buộc cùng đời thế hệ (gen A === gen B) và cùng hàng ngang tọa độ Y
  normalizeAllMembers: (members: FamilyMember[]): boolean => {
    let changed = false;
    let iterations = 0;
    while (iterations < 30) {
      let iterChanged = false;
      iterations++;

      // 1. Lan truyền ngược: Con cái kéo Cha/Mẹ lên đời tương ứng (hơn 1 đời thì cách đúng 1 dòng)
      members.forEach((child) => {
        const childGen = child.generation || 1;
        if (childGen > 1) {
          const targetParentGen = childGen - 1;

          if (child.fatherId) {
            const father = members.find((m) => m.id === child.fatherId);
            if (father && (father.generation || 1) < targetParentGen) {
              father.generation = targetParentGen;
              // Nếu Y của cha cách xa hơn 1 dòng so với con (> 270px), đưa cha về đúng 1 dòng trên con
              if (child.y - father.y > 270) {
                father.y = child.y - 270;
              }
              iterChanged = true;
              changed = true;
            }
          }

          if (child.motherId) {
            const mother = members.find((m) => m.id === child.motherId);
            if (mother && (mother.generation || 1) < targetParentGen) {
              mother.generation = targetParentGen;
              // Nếu Y của mẹ cách xa hơn 1 dòng so với con (> 270px), đưa mẹ về đúng 1 dòng trên con
              if (child.y - mother.y > 270) {
                mother.y = child.y - 270;
              }
              iterChanged = true;
              changed = true;
            }
          }
        }
      });

      // 2. Lan truyền xuôi: Cha/Mẹ kéo Con cái xuống đời tương ứng
      members.forEach((child) => {
        let maxParentGen = 0;
        let maxParentY = 0;
        if (child.fatherId) {
          const father = members.find((m) => m.id === child.fatherId);
          if (father) {
            maxParentGen = Math.max(maxParentGen, father.generation || 1);
            maxParentY = Math.max(maxParentY, father.y);
          }
        }
        if (child.motherId) {
          const mother = members.find((m) => m.id === child.motherId);
          if (mother) {
            maxParentGen = Math.max(maxParentGen, mother.generation || 1);
            maxParentY = Math.max(maxParentY, mother.y);
          }
        }

        if (maxParentGen > 0) {
          const expectedChildGen = maxParentGen + 1;
          if ((child.generation || 1) < expectedChildGen) {
            child.generation = expectedChildGen;
            iterChanged = true;
            changed = true;
          }
          if (child.y <= maxParentY) {
            child.y = maxParentY + 270;
            iterChanged = true;
            changed = true;
          }
        }
      });

      // 3. Đồng bộ Vợ Chồng: Cùng thế hệ và cùng hàng ngang Y
      members.forEach((person) => {
        if (person.spouseIds && person.spouseIds.length > 0) {
          person.spouseIds.forEach((sId) => {
            const spouse = members.find((other) => other.id === sId);
            if (spouse) {
              const maxGen = Math.max(person.generation || 1, spouse.generation || 1);
              if ((person.generation || 1) !== maxGen) {
                person.generation = maxGen;
                iterChanged = true;
                changed = true;
              }
              if ((spouse.generation || 1) !== maxGen) {
                spouse.generation = maxGen;
                iterChanged = true;
                changed = true;
              }
              if (spouse.y !== person.y) {
                spouse.y = person.y;
                iterChanged = true;
                changed = true;
              }
            }
          });
        }
      });

      if (!iterChanged) break;
    }

    // 4. ĐỊNH VỊ TOÀN BỘ HÀNG NGANG THEO 2 NGUYÊN TẮC:
    // (A) ƯU TIÊN VỢ CHỒNG CÙNG HÀNG: Cùng Y và luôn được xếp cặp kề sát nhau
    // (B) 1 DÒNG CÁCH ĐỀU NHAU, KHÔNG DÍNH VÀO NHAU (CARD_GAP_X = 60px, STEP = 300px)
    const CARD_WIDTH = 240;
    const CARD_GAP_X = 60;
    const STEP_X = CARD_WIDTH + CARD_GAP_X; // 300px mỗi card
    const ROW_GAP_Y = 270;
    const START_Y = 80;

    // Gom các thành viên đã liên kết theo đời thế hệ
    const byGen: Record<number, FamilyMember[]> = {};
    members.forEach((m) => {
      if (!isMemberUnlinked(m)) {
        const gen = m.generation || 1;
        if (!byGen[gen]) byGen[gen] = [];
        byGen[gen].push(m);
      }
    });

    Object.keys(byGen).forEach((genKey) => {
      const gen = Number(genKey);
      const rowMembers = byGen[gen];
      const targetY = START_Y + (gen - 1) * ROW_GAP_Y;

      // Đồng bộ Y cho tất cả thành viên trong đời này
      rowMembers.forEach((m) => {
        if (m.y !== targetY) {
          m.y = targetY;
          changed = true;
        }
      });

      // Sắp xếp thứ tự các thành viên trong hàng:
      // Giữ hướng trái/phải theo x ban đầu, đồng thời ƯU TIÊN VỢ CHỒNG KỀ NHAU
      const sorted = [...rowMembers].sort((a, b) => (a.x || 0) - (b.x || 0));
      const ordered: FamilyMember[] = [];
      const placed = new Set<string>();

      sorted.forEach((person) => {
        if (placed.has(person.id)) return;
        ordered.push(person);
        placed.add(person.id);

        if (person.spouseIds) {
          person.spouseIds.forEach((sId) => {
            const spouse = sorted.find((s) => s.id === sId);
            if (spouse && !placed.has(spouse.id)) {
              ordered.push(spouse);
              placed.add(spouse.id);
            }
          });
        }
      });

      // Đảm bảo vợ chồng đi liền kề nhau trên cùng hàng
      rowMembers.forEach((person) => {
        if (person.spouseIds) {
          person.spouseIds.forEach((sId) => {
            const spouse = rowMembers.find((s) => s.id === sId);
            if (spouse && Math.abs(spouse.x - person.x) > STEP_X * 1.5) {
              spouse.x = person.x + STEP_X;
              changed = true;
            }
          });
        }
      });

      // Chống chồng đè giữa các thẻ trên cùng 1 hàng:
      // CHỈ đẩy thẻ khi có va chạm thực tế (next.x < curr.x + STEP_X)
      // TUYỆT ĐỐI KHÔNG ép lại từ đầu colIdx * STEP_X làm mất vị trí trung tâm cha mẹ
      const sortedByX = [...rowMembers].sort((a, b) => (a.x || 0) - (b.x || 0));
      for (let i = 0; i < sortedByX.length - 1; i++) {
        const curr = sortedByX[i];
        const next = sortedByX[i + 1];
        if (next.x < curr.x + STEP_X) {
          next.x = curr.x + STEP_X;
          changed = true;
        }
      }
    });

    return changed;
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
    // ĐỒNG BỘ: VỢ CHỒNG BẮT BUỘC NGANG HÀNG NHAU (cùng generation và cùng Y)
    if (current.spouseIds && current.spouseIds.length > 0) {
      current.spouseIds.forEach((sId) => {
        const spouse = members.find((m) => m.id === sId);
        if (spouse) {
          if (!spouse.spouseIds) spouse.spouseIds = [];
          if (!spouse.spouseIds.includes(current.id)) {
            spouse.spouseIds.push(current.id);
          }
          // Vợ chồng cùng thế hệ và cùng hàng ngang
          const maxGen = Math.max(current.generation || 1, spouse.generation || 1);
          current.generation = maxGen;
          spouse.generation = maxGen;
          spouse.y = current.y;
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

    // 5. Chuẩn hóa lại toàn bộ thế hệ gia phả (hơn 1 đời thì cách đúng 1 dòng)
    genealogyService.normalizeAllMembers(members);
  },

  // Thêm nhanh người thân từ nút trên node (Cha, Mẹ, Vợ/Chồng, Con)
  addRelative: (
    fromMemberId: string,
    relationType: RelationshipType,
    relativeData: Partial<FamilyMember>,
    coParentId?: string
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
      generation = Math.max(1, (fromMember.generation || 2) - 1);
      x = fromMember.x - 130;
      y = fromMember.y - 270;
      childrenIds.push(fromMember.id);
      if (fromMember.motherId) {
        spouseIds.push(fromMember.motherId);
      }
    } else if (relationType === 'mother') {
      gender = 'female';
      generation = Math.max(1, (fromMember.generation || 2) - 1);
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
      x = fromMember.x + 300;
      y = fromMember.y;
      spouseIds.push(fromMember.id);
      // Chia sẻ con cái
      if (fromMember.childrenIds) {
        childrenIds.push(...fromMember.childrenIds);
      }
    } else if (relationType === 'child') {
      generation = (fromMember.generation || 1) + 1;
      const existingChildrenCount = fromMember.childrenIds?.length || 0;
      x = fromMember.x + (existingChildrenCount * 300) - 100;
      y = fromMember.y + 270;
      if (fromMember.gender === 'male') {
        fatherId = fromMember.id;
        motherId = coParentId || relativeData.motherId || (fromMember.spouseIds && fromMember.spouseIds.length > 0 ? fromMember.spouseIds[0] : undefined);
      } else {
        motherId = fromMember.id;
        fatherId = coParentId || relativeData.fatherId || (fromMember.spouseIds && fromMember.spouseIds.length > 0 ? fromMember.spouseIds[0] : undefined);
      }
    }

    const id = generateId('mem');
    // Tìm mã lớn nhất
    let maxNum = 0;
    members.forEach((m) => {
      const match = m.code?.match(/GP-(\d+)/);
      if (match) {
        const n = parseInt(match[1], 10);
        if (n > maxNum) maxNum = n;
      }
    });
    const code = relativeData.code || `GP-${String(maxNum + 1).padStart(3, '0')}`;

    const newMember: FamilyMember = {
      ...relativeData,
      id,
      code,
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
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Cập nhật lại fromMember
    if (relationType === 'father') {
      fromMember.fatherId = newMember.id;
      if (fromMember.motherId) {
        const mother = members.find((m) => m.id === fromMember.motherId);
        if (mother) {
          if (!mother.spouseIds) mother.spouseIds = [];
          if (!mother.spouseIds.includes(newMember.id)) mother.spouseIds.push(newMember.id);
          mother.generation = newMember.generation;
          mother.y = newMember.y;
        }
      }
    } else if (relationType === 'mother') {
      fromMember.motherId = newMember.id;
      if (fromMember.fatherId) {
        const father = members.find((m) => m.id === fromMember.fatherId);
        if (father) {
          if (!father.spouseIds) father.spouseIds = [];
          if (!father.spouseIds.includes(newMember.id)) father.spouseIds.push(newMember.id);
          father.generation = newMember.generation;
          father.y = newMember.y;
        }
      }
    } else if (relationType === 'spouse') {
      if (!fromMember.spouseIds) fromMember.spouseIds = [];
      if (!fromMember.spouseIds.includes(newMember.id)) {
        fromMember.spouseIds.push(newMember.id);
      }
      newMember.generation = fromMember.generation;
      newMember.y = fromMember.y;
    } else if (relationType === 'child') {
      if (!fromMember.childrenIds) fromMember.childrenIds = [];
      if (!fromMember.childrenIds.includes(newMember.id)) {
        fromMember.childrenIds.push(newMember.id);
      }

      // Người cha/mẹ thứ 2 (coParent)
      const effectiveCoParentId = coParentId || (fromMember.gender === 'male' ? newMember.motherId : newMember.fatherId);
      if (effectiveCoParentId) {
        const coParent = members.find((m) => m.id === effectiveCoParentId);
        if (coParent) {
          if (!coParent.childrenIds) coParent.childrenIds = [];
          if (!coParent.childrenIds.includes(newMember.id)) {
            coParent.childrenIds.push(newMember.id);
          }
          // Liên kết vợ chồng giữa fromMember và coParent nếu chưa có
          if (!fromMember.spouseIds) fromMember.spouseIds = [];
          if (!fromMember.spouseIds.includes(effectiveCoParentId)) {
            fromMember.spouseIds.push(effectiveCoParentId);
          }
          if (!coParent.spouseIds) coParent.spouseIds = [];
          if (!coParent.spouseIds.includes(fromMember.id)) {
            coParent.spouseIds.push(fromMember.id);
          }
          // Đồng bộ đời thế hệ và hàng ngang (y) cho vợ chồng
          const sameGen = Math.max(fromMember.generation || 1, coParent.generation || 1);
          fromMember.generation = sameGen;
          coParent.generation = sameGen;
          coParent.y = fromMember.y;
        }
      }
    }

    // Đưa newMember vào mảng
    const updated = [...members, newMember];
    genealogyService.syncTwoWayRelationships(updated, newMember);

    // Tự động sắp xếp sơ đồ chuẩn hóa: Cha mẹ ở giữa con cái, vợ chồng cùng hàng
    const laidOut = genealogyService.autoLayout(updated);
    genealogyService.saveMembers(laidOut);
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
    const CARD_GAP_X = 60;
    const ROW_GAP_Y = 270;
    const TREE_GAP_X = 140;

    let currentTreeStartX = START_TREE_X;

    trees.forEach((treeMembers) => {
      const treeIds = new Set(treeMembers.map((m) => m.id));
      const treeMemberMap = new Map<string, FamilyMember>();
      treeMembers.forEach((m) => treeMemberMap.set(m.id, m));

      // Tính bậc thế hệ (generation level) cho các thành viên trong cây
      const levels = new Map<string, number>();
      const roots = treeMembers.filter((m) => {
        const hasParentInTree =
          (m.fatherId && treeIds.has(m.fatherId)) || (m.motherId && treeIds.has(m.motherId));
        return !hasParentInTree;
      });

      const initialRoots = roots.length > 0 ? roots : [treeMembers[0]];
      initialRoots.forEach((r) => levels.set(r.id, 1));

      // Lan truyền level:
      // QUY TẮC CỐT LÕI: VỢ CHỒNG BẮT BUỘC PHẢI CÙNG THẾ HỆ VÀ CÙNG HÀNG NGANG (level A === level B)
      let changed = true;
      let iterations = 0;
      while (changed && iterations < 100) {
        changed = false;
        iterations++;

        // 1. Lan truyền từ Cha/Mẹ sang Con cái: Con = max(Cha, Mẹ) + 1
        treeMembers.forEach((person) => {
          let maxParentLvl = 0;
          if (person.fatherId && levels.has(person.fatherId)) {
            maxParentLvl = Math.max(maxParentLvl, levels.get(person.fatherId)!);
          }
          if (person.motherId && levels.has(person.motherId)) {
            maxParentLvl = Math.max(maxParentLvl, levels.get(person.motherId)!);
          }

          if (maxParentLvl > 0) {
            const expectedChildLevel = maxParentLvl + 1;
            const currentLevel = levels.get(person.id);
            if (currentLevel === undefined || currentLevel < expectedChildLevel) {
              levels.set(person.id, expectedChildLevel);
              changed = true;
            }
          }
        });

        // 2. Lan truyền NGƯỢC từ Con cái lên Cha/Mẹ: Cha/Mẹ = Con - 1
        // Hơn 1 đời thì cách đúng 1 dòng (không bao giờ để Cha/Mẹ cách con 2 dòng, ví dụ F1 nhảy cóc xuống F3)
        treeMembers.forEach((person) => {
          const childLvl = levels.get(person.id);
          if (childLvl !== undefined && childLvl > 1) {
            const requiredParentLvl = childLvl - 1;

            if (person.fatherId && treeIds.has(person.fatherId)) {
              const curFLvl = levels.get(person.fatherId);
              if (curFLvl === undefined || curFLvl < requiredParentLvl) {
                levels.set(person.fatherId, requiredParentLvl);
                changed = true;
              }
            }

            if (person.motherId && treeIds.has(person.motherId)) {
              const curMLvl = levels.get(person.motherId);
              if (curMLvl === undefined || curMLvl < requiredParentLvl) {
                levels.set(person.motherId, requiredParentLvl);
                changed = true;
              }
            }
          }
        });

        // 3. Đồng bộ Vợ Chồng: level(A) === level(B) = max(level(A), level(B))
        treeMembers.forEach((person) => {
          if (person.spouseIds && person.spouseIds.length > 0) {
            const pLvl = levels.get(person.id);
            person.spouseIds.forEach((sId) => {
              if (treeIds.has(sId)) {
                const sLvl = levels.get(sId);
                if (pLvl !== undefined || sLvl !== undefined) {
                  const targetLvl = Math.max(pLvl || 1, sLvl || 1);
                  if (pLvl !== targetLvl) {
                    levels.set(person.id, targetLvl);
                    changed = true;
                  }
                  if (sLvl !== targetLvl) {
                    levels.set(sId, targetLvl);
                    changed = true;
                  }
                }
              }
            });
          }
        });
      }

      // 3. Đảm bảo 100% mọi cặp vợ chồng đều có level bằng nhau tuyệt đối
      treeMembers.forEach((person) => {
        if (person.spouseIds) {
          person.spouseIds.forEach((sId) => {
            if (treeIds.has(sId)) {
              const maxL = Math.max(levels.get(person.id) || 1, levels.get(sId) || 1);
              levels.set(person.id, maxL);
              levels.set(sId, maxL);
            }
          });
        }
      });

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

      // Chuẩn hóa generation và gán toạ độ Y:
      // Vợ chồng cùng thế hệ, cùng toạ độ Y
      // Mỗi đời cách đúng 1 hàng (ROW_GAP_Y = 270)
      treeMembers.forEach((m) => {
        const normLevel = Math.max(1, (levels.get(m.id) || 1) - minL + 1);
        m.generation = normLevel;
        m.y = START_Y + (normLevel - 1) * ROW_GAP_Y;
      });

      // -------------------------------------------------------------
      // BƯỚC B: XÂY DỰNG CÁC HẠT NHÂN GIA ĐÌNH (FAMILY UNITS)
      // VÀ SẮP XẾP: "CHA MẸ Ở GIỮA CÁC CON. LẤY CON LÀM TRUNG TÂM"
      // -------------------------------------------------------------
      interface FamilyUnit {
        id: string;
        primary: FamilyMember;
        spouses: FamilyMember[];
        children: FamilyUnit[];
        width: number;
      }

      // Helper tìm con cái của một cụm cha mẹ
      const getChildrenOfUnit = (parentIds: string[]): FamilyMember[] => {
        const res: FamilyMember[] = [];
        const seen = new Set<string>();
        const parentIdSet = new Set(parentIds);

        treeMembers.forEach((m) => {
          if (parentIdSet.has(m.id)) return;
          const isChild =
            (m.fatherId && parentIdSet.has(m.fatherId)) ||
            (m.motherId && parentIdSet.has(m.motherId)) ||
            parentIds.some((pId) => treeMemberMap.get(pId)?.childrenIds?.includes(m.id));

          if (isChild && !seen.has(m.id)) {
            seen.add(m.id);
            res.push(m);
          }
        });

        // Sắp xếp các con: ưu tiên theo năm sinh, nếu không có năm sinh thì giữ thứ tự x hiện tại
        return res.sort((a, b) => (a.birthYear || 0) - (b.birthYear || 0) || (a.x || 0) - (b.x || 0));
      };

      const visitedInUnits = new Set<string>();

      const buildUnitRecursive = (primary: FamilyMember): FamilyUnit => {
        visitedInUnits.add(primary.id);

        const spouses: FamilyMember[] = [];
        if (primary.spouseIds && primary.spouseIds.length > 0) {
          primary.spouseIds.forEach((sId) => {
            if (treeIds.has(sId) && !visitedInUnits.has(sId)) {
              const sp = treeMemberMap.get(sId);
              if (sp) {
                visitedInUnits.add(sp.id);
                spouses.push(sp);
              }
            }
          });
        }

        const parentIds = [primary.id, ...spouses.map((s) => s.id)];
        const rawChildren = getChildrenOfUnit(parentIds);
        const childUnits: FamilyUnit[] = [];

        rawChildren.forEach((child) => {
          if (!visitedInUnits.has(child.id)) {
            childUnits.push(buildUnitRecursive(child));
          }
        });

        return {
          id: `unit-${primary.id}`,
          primary,
          spouses,
          children: childUnits,
          width: 0,
        };
      };

      // Tìm các Root units (thành viên không có cha mẹ trong cây này)
      const rootCandidates = treeMembers.filter((m) => {
        const hasParent = (m.fatherId && treeIds.has(m.fatherId)) || (m.motherId && treeIds.has(m.motherId));
        return !hasParent;
      });

      // Sắp xếp roots theo thế hệ và vị trí x hiện tại
      rootCandidates.sort((a, b) => (a.generation || 1) - (b.generation || 1) || (a.x || 0) - (b.x || 0));

      const rootUnits: FamilyUnit[] = [];
      rootCandidates.forEach((r) => {
        if (!visitedInUnits.has(r.id)) {
          rootUnits.push(buildUnitRecursive(r));
        }
      });

      // Nếu còn thành viên nào trong cây chưa vào unit (ví dụ vòng liên kết phụ)
      treeMembers.forEach((m) => {
        if (!visitedInUnits.has(m.id)) {
          rootUnits.push(buildUnitRecursive(m));
        }
      });

      // -------------------------------------------------------------
      // BƯỚC C: TÍNH CHIỀU RỘNG BOTTOM-UP CHO TỪNG NHÁNH GIA ĐÌNH
      // -------------------------------------------------------------
      const computeUnitWidth = (unit: FamilyUnit): number => {
        const memberCount = 1 + unit.spouses.length;
        const parentW = memberCount * CARD_WIDTH + (memberCount - 1) * CARD_GAP_X;

        if (unit.children.length === 0) {
          unit.width = parentW;
          return unit.width;
        }

        let childrenTotalW = 0;
        unit.children.forEach((cUnit, idx) => {
          const cw = computeUnitWidth(cUnit);
          childrenTotalW += cw;
          if (idx > 0) childrenTotalW += CARD_GAP_X;
        });

        unit.width = Math.max(parentW, childrenTotalW);
        return unit.width;
      };

      rootUnits.forEach((ru) => computeUnitWidth(ru));

      // -------------------------------------------------------------
      // BƯỚC D: ĐẶT VỊ TRÍ TOP-DOWN
      // NGUYÊN TẮC: "CHA MẸ Ở GIỮA CÁC CON. LẤY CON LÀM TRUNG TÂM"
      // -------------------------------------------------------------
      const layoutUnitRecursive = (unit: FamilyUnit, startX: number) => {
        const memberCount = 1 + unit.spouses.length;
        const parentW = memberCount * CARD_WIDTH + (memberCount - 1) * CARD_GAP_X;

        if (unit.children.length === 0) {
          // Không có con: Xếp cha mẹ liền kề nhau
          const allMembers = [unit.primary, ...unit.spouses];
          // Nếu có 1 nam 1 nữ: xếp Nam bên trái, Nữ bên phải
          if (allMembers.length === 2) {
            const male = allMembers.find((m) => m.gender === 'male');
            const female = allMembers.find((m) => m.gender === 'female');
            if (male && female) {
              male.x = Math.round(startX);
              female.x = Math.round(startX + CARD_WIDTH + CARD_GAP_X);
              return;
            }
          }
          allMembers.forEach((m, idx) => {
            m.x = Math.round(startX + idx * (CARD_WIDTH + CARD_GAP_X));
          });
          return;
        }

        // Có con: Tính tổng chiều rộng của các con
        let childrenTotalW = 0;
        unit.children.forEach((cUnit, idx) => {
          childrenTotalW += cUnit.width;
          if (idx > 0) childrenTotalW += CARD_GAP_X;
        });

        // Nếu cha mẹ rộng hơn con (ví dụ 1 con duy nhất): con căn giữa dưới cha mẹ
        // Nếu các con rộng hơn cha mẹ: con dàn đều từ startX
        const childrenStartX = childrenTotalW < parentW
          ? startX + (parentW - childrenTotalW) / 2
          : startX;

        // Đặt vị trí đệ quy cho từng nhánh con
        let curChildX = childrenStartX;
        unit.children.forEach((cUnit) => {
          layoutUnitRecursive(cUnit, curChildX);
          curChildX += cUnit.width + CARD_GAP_X;
        });

        // TÂM TRUNG TÂM CỦA CÁC CON:
        // Lấy mép trái của con đầu tiên và mép phải của con cuối cùng
        const firstChildUnit = unit.children[0];
        const lastChildUnit = unit.children[unit.children.length - 1];

        const firstChildLeft = Math.min(
          firstChildUnit.primary.x,
          ...firstChildUnit.spouses.map((s) => s.x)
        );
        const lastChildRight = Math.max(
          firstChildUnit.primary.x + CARD_WIDTH,
          lastChildUnit.primary.x + CARD_WIDTH,
          ...lastChildUnit.spouses.map((s) => s.x + CARD_WIDTH)
        );

        const childrenCenter = (firstChildLeft + lastChildRight) / 2;

        // ĐẶT CHA MẸ VÀO CHÍNH GIỮA CÁC CON:
        // Tâm cha mẹ trùng khớp với childrenCenter
        const parentLeft = Math.round(childrenCenter - parentW / 2);

        const allParents = [unit.primary, ...unit.spouses];
        if (allParents.length === 2) {
          const male = allParents.find((m) => m.gender === 'male');
          const female = allParents.find((m) => m.gender === 'female');
          if (male && female) {
            male.x = parentLeft;
            female.x = parentLeft + CARD_WIDTH + CARD_GAP_X;
            return;
          }
        }
        allParents.forEach((m, idx) => {
          m.x = parentLeft + idx * (CARD_WIDTH + CARD_GAP_X);
        });
      };

      // Đặt các root units cạnh nhau
      let curRootX = currentTreeStartX;
      rootUnits.forEach((ru) => {
        layoutUnitRecursive(ru, curRootX);
        curRootX += ru.width + CARD_GAP_X * 2;
      });

      // -------------------------------------------------------------
      // BƯỚC E: CHỐNG CHỒNG ĐÈ (ANTI-COLLISION) TRÊN TỪNG THẾ HỆ
      // Quét từng hàng, nếu có 2 thẻ gần hơn CARD_GAP_X thì dịch chuyển
      // thẻ bên phải và toàn bộ con cháu của nó sang phải
      // -------------------------------------------------------------
      // Helper lấy toàn bộ con cháu của một người
      const getDescendantsOf = (rootId: string): Set<string> => {
        const desc = new Set<string>();
        const q: string[] = [rootId];
        while (q.length > 0) {
          const cid = q.shift()!;
          treeMembers.forEach((m) => {
            if (m.fatherId === cid || m.motherId === cid || treeMemberMap.get(cid)?.childrenIds?.includes(m.id)) {
              if (!desc.has(m.id)) {
                desc.add(m.id);
                q.push(m.id);
                if (m.spouseIds) {
                  m.spouseIds.forEach((spId) => {
                    if (treeIds.has(spId) && !desc.has(spId)) {
                      desc.add(spId);
                      q.push(spId);
                    }
                  });
                }
              }
            }
          });
        }
        return desc;
      };

      const byGen: Record<number, FamilyMember[]> = {};
      treeMembers.forEach((m) => {
        const g = m.generation || 1;
        if (!byGen[g]) byGen[g] = [];
        byGen[g].push(m);
      });

      const sortedGenNums = Object.keys(byGen).map(Number).sort((a, b) => a - b);
      sortedGenNums.forEach((g) => {
        const row = byGen[g].sort((a, b) => a.x - b.x);
        for (let i = 0; i < row.length - 1; i++) {
          const curr = row[i];
          const next = row[i + 1];
          const minNextX = curr.x + CARD_WIDTH + CARD_GAP_X;
          if (next.x < minNextX) {
            const shift = minNextX - next.x;
            next.x += shift;

            // Dịch con cháu của next theo để không bị lệch tâm
            const nextDescendants = getDescendantsOf(next.id);
            nextDescendants.forEach((dId) => {
              const dMem = treeMemberMap.get(dId);
              if (dMem) dMem.x += shift;
            });

            // Nếu next có vợ/chồng cùng hàng chưa được dịch
            if (next.spouseIds) {
              next.spouseIds.forEach((sId) => {
                const sp = treeMemberMap.get(sId);
                if (sp && sp.generation === g && sp.x < next.x + CARD_WIDTH + CARD_GAP_X) {
                  sp.x += shift;
                }
              });
            }
          }
        }
      });

      // -------------------------------------------------------------
      // BƯỚC F: ĐỊNH VỊ VÀ CĂN TÂM CHA MẸ THEO VỊ TRÍ CỦA CÁC CON (BOTTOM-UP)
      // Mọi cặp cha mẹ đều được đặt trực tiếp ngay phía trên các con của họ,
      // theo đúng thứ tự trái-phải của các cụm con cái bên dưới
      // -------------------------------------------------------------
      const allGensDesc = [...sortedGenNums].sort((a, b) => b - a);
      allGensDesc.forEach((g) => {
        const parentsInGen = treeMembers.filter((m) => (m.generation || 1) === g);
        const processedCouples = new Set<string>();

        interface ParentPlacement {
          parent: FamilyMember;
          spouses: FamilyMember[];
          coupleWidth: number;
          idealLeft: number;
          hasChildren: boolean;
        }

        const placements: ParentPlacement[] = [];

        parentsInGen.forEach((parent) => {
          const coupleKey = [parent.id, ...(parent.spouseIds || [])].sort().join('--');
          if (processedCouples.has(coupleKey)) return;
          processedCouples.add(coupleKey);

          const spouses = (parent.spouseIds || [])
            .map((sId) => treeMemberMap.get(sId))
            .filter(Boolean) as FamilyMember[];
          const allParentIds = [parent.id, ...spouses.map((s) => s.id)];
          const rawChildren = getChildrenOfUnit(allParentIds);

          const memberCount = allParentIds.length;
          const coupleWidth = memberCount * CARD_WIDTH + (memberCount - 1) * CARD_GAP_X;

          if (rawChildren.length > 0) {
            // Lọc cụm con cái chính:
            // Nếu có con cái kết hôn sang nhánh gia đình khác ở xa (> 600px),
            // chỉ căn tâm cha mẹ theo cụm con cái chính của dòng họ này
            const sortedChildren = [...rawChildren].sort((a, b) => a.x - b.x);
            let targetChildren = sortedChildren;

            if (sortedChildren.length > 2) {
              const clusters: FamilyMember[][] = [];
              let curCluster: FamilyMember[] = [sortedChildren[0]];
              for (let i = 1; i < sortedChildren.length; i++) {
                if (sortedChildren[i].x - sortedChildren[i - 1].x > 600) {
                  clusters.push(curCluster);
                  curCluster = [sortedChildren[i]];
                } else {
                  curCluster.push(sortedChildren[i]);
                }
              }
              clusters.push(curCluster);
              // Lấy cụm có đông thành viên nhất
              clusters.sort((a, b) => b.length - a.length);
              targetChildren = clusters[0];
            }

            let minChildX = Infinity;
            let maxChildX = -Infinity;
            targetChildren.forEach((c) => {
              if (c.x < minChildX) minChildX = c.x;
              if (c.x > maxChildX) maxChildX = c.x;
              if (c.spouseIds) {
                c.spouseIds.forEach((sId) => {
                  const sp = treeMemberMap.get(sId);
                  if (sp && sp.generation === c.generation) {
                    if (sp.x < minChildX) minChildX = sp.x;
                    if (sp.x > maxChildX) maxChildX = sp.x;
                  }
                });
              }
            });

            const actualChildrenCenter = (minChildX + maxChildX + CARD_WIDTH) / 2;
            const idealLeft = Math.round(actualChildrenCenter - coupleWidth / 2);
            placements.push({
              parent,
              spouses,
              coupleWidth,
              idealLeft,
              hasChildren: true,
            });
          } else {
            // Không có con: Giữ vị trí hiện tại
            placements.push({
              parent,
              spouses,
              coupleWidth,
              idealLeft: parent.x,
              hasChildren: false,
            });
          }
        });

        // Sắp xếp các cụm cha mẹ trên hàng g theo idealLeft (từ trái qua phải theo đúng dàn con)
        placements.sort((a, b) => a.idealLeft - b.idealLeft);

        // Đặt vị trí chống va chạm: đảm bảo không ai đè lên ai
        let minAllowableX = currentTreeStartX;
        placements.forEach((item) => {
          const finalX = Math.max(item.idealLeft, minAllowableX);

          const allP = [item.parent, ...item.spouses];
          if (allP.length === 2) {
            const male = allP.find((m) => m.gender === 'male');
            const female = allP.find((m) => m.gender === 'female');
            if (male && female) {
              male.x = finalX;
              female.x = finalX + CARD_WIDTH + CARD_GAP_X;
            } else {
              allP.forEach((m, idx) => {
                m.x = finalX + idx * (CARD_WIDTH + CARD_GAP_X);
              });
            }
          } else {
            allP.forEach((m, idx) => {
              m.x = finalX + idx * (CARD_WIDTH + CARD_GAP_X);
            });
          }

          minAllowableX = finalX + item.coupleWidth + CARD_GAP_X;
        });
      });

      // Cập nhật currentTreeStartX cho cây tiếp theo
      let maxTreeX = 0;
      treeMembers.forEach((m) => {
        if (m.x + CARD_WIDTH > maxTreeX) maxTreeX = m.x + CARD_WIDTH;
      });
      currentTreeStartX = Math.max(currentTreeStartX + 500, maxTreeX + TREE_GAP_X);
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
