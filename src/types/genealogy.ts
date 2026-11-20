export type Gender = 'male' | 'female' | 'other';

export type RelationshipType = 'father' | 'mother' | 'spouse' | 'child';

export interface FamilyMember {
  id: string;
  code?: string;
  fullName: string;
  gender: Gender;
  generation: number; // Đời / Thế hệ: 1 (Cụ tổ), 2, 3, 4...
  birthDate?: string; // YYYY-MM-DD hoặc năm sinh
  birthYear?: number;
  deathDate?: string; // Nếu đã mất
  deathYear?: number;
  isAlive: boolean; // Còn sống hoặc Đã mất
  restingPlace?: string; // Nơi an nghỉ / Mộ phần
  avatarUrl?: string;
  phone?: string;
  address?: string;
  hometown?: string; // Quê quán / Nguyên quán
  branch?: string; // Chi tộc: Chi Trưởng, Chi Thứ...
  roleInFamily?: string; // Vai trò: Cụ Tổ, Trưởng tộc, Con trưởng...
  bio?: string; // Tiểu sử, công trạng, sự nghiệp
  education?: string; // Học vị / Nghề nghiệp
  notes?: string;

  // Quan hệ gia phả
  fatherId?: string; // ID Cha
  motherId?: string; // ID Mẹ
  spouseIds?: string[]; // Danh sách ID Vợ hoặc Chồng
  childrenIds?: string[]; // Danh sách ID Con cái

  // Tọa độ trên Workflow Canvas kéo thả
  x: number;
  y: number;

  createdAt?: string;
  updatedAt?: string;
}

export interface FamilyConnection {
  id: string;
  fromId: string;
  toId: string;
  type: 'parent-child' | 'spouse';
  color?: string;
}

export interface FamilyTreeStats {
  totalMembers: number;
  maleCount: number;
  femaleCount: number;
  aliveCount: number;
  deceasedCount: number;
  generationCount: number;
  oldestMember?: FamilyMember;
}
