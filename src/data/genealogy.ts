import { FamilyMember } from '../types/genealogy';
import { Employee } from '../types/employee';
import { MOCK_EMPLOYEES } from './employees';

/**
 * Kiểm tra xem một thành viên có đang chưa liên kết với ai không
 */
export function isMemberUnlinked(m: FamilyMember): boolean {
  const hasFather = Boolean(m.fatherId && m.fatherId.trim());
  const hasMother = Boolean(m.motherId && m.motherId.trim());
  const hasSpouses = Boolean(m.spouseIds && m.spouseIds.length > 0);
  const hasChildren = Boolean(m.childrenIds && m.childrenIds.length > 0);
  return !hasFather && !hasMother && !hasSpouses && !hasChildren;
}

/**
 * Chuyển đổi danh sách nhân sự (DSNV) thành các node trong Gia phả
 * - Người nào chưa có liên kết thì xếp thành 1 CỘT BÊN TRÁI (x = 60, y = 80 + index * 180)
 * - Để trống fatherId, motherId, spouseIds, childrenIds để người dùng tự do kết nối
 */
export function createGenealogyFromEmployees(employees: Employee[]): FamilyMember[] {
  const UNLINKED_X = 60;
  const START_Y = 80;
  const CARD_GAP_Y = 180;

  return employees.map((emp, index) => {
    const isFemale =
      (emp.gender || '').toLowerCase().includes('nữ') ||
      (emp.gender || '').toLowerCase().includes('female');

    const birthYear = emp.dob
      ? parseInt(emp.dob.split(/[-/.]/).pop() || '', 10) || undefined
      : undefined;

    return {
      id: emp.id ? `gp-${emp.id}` : `gp-emp-${index + 1}`,
      code: emp.code
        ? `GP-${emp.code.replace(/^emp-/i, '').padStart(3, '0')}`
        : `GP-${String(index + 1).padStart(3, '0')}`,
      fullName: emp.name,
      gender: isFemale ? 'female' : 'male',
      generation: 1,
      birthDate: emp.dob || undefined,
      birthYear: birthYear && birthYear > 1900 && birthYear < 2030 ? birthYear : undefined,
      phone: emp.phone || undefined,
      email: emp.email || emp.personalEmail || undefined,
      hometown: emp.hometown || undefined,
      address: emp.currentAddress || emp.permanentAddress || undefined,
      roleInFamily: emp.role || emp.department || 'Nhân sự',
      bio: emp.department ? `Bộ phận: ${emp.department}` : undefined,
      avatarUrl:
        emp.avatarUrl ||
        `https://ui-avatars.com/api/?name=${encodeURIComponent(emp.name)}&background=1d4ed8&color=fff`,
      isAlive: emp.status !== 'resigned',
      // Chưa liên kết: để trống toàn bộ
      fatherId: undefined,
      motherId: undefined,
      spouseIds: [],
      childrenIds: [],
      // Xếp thành cột bên trái theo yêu cầu
      x: UNLINKED_X,
      y: START_Y + index * CARD_GAP_Y,
    };
  });
}

// Khởi tạo danh sách mặc định trực tiếp từ Danh sách nhân sự
export const INITIAL_FAMILY_MEMBERS: FamilyMember[] = createGenealogyFromEmployees(MOCK_EMPLOYEES);
