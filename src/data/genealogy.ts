import { FamilyMember } from '../types/genealogy';
import { Employee } from '../types/employee';
import { MOCK_EMPLOYEES } from './employees';

/**
 * Chuyển đổi danh sách nhân sự (DSNV) thành các node trong Gia phả
 * Lưu ý quan trọng theo yêu cầu người dùng:
 * - KHÔNG tự động kết nối cha mẹ, vợ chồng, con cái ("từ từ hãy kết nối để tự tôi kết nối")
 * - Để trống fatherId, motherId, spouseIds, childrenIds để người dùng tự do kéo dây và gắn kết
 * - Xếp layout dạng lưới (Grid) khoa học, tránh đè lên nhau
 */
export function createGenealogyFromEmployees(employees: Employee[]): FamilyMember[] {
  const COLS = 4;
  const CARD_WIDTH = 260;
  const CARD_HEIGHT = 250;
  const START_X = 80;
  const START_Y = 80;

  return employees.map((emp, index) => {
    const col = index % COLS;
    const row = Math.floor(index / COLS);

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
      generation: 1, // Bắt đầu từ đời 1 hoặc người dùng tự tùy chỉnh
      birthDate: emp.dob || undefined,
      birthYear: birthYear && birthYear > 1900 && birthYear < 2030 ? birthYear : undefined,
      phone: emp.phone || undefined,
      email: emp.email || emp.personalEmail || undefined,
      hometown: emp.hometown || undefined,
      address: emp.currentAddress || emp.permanentAddress || undefined,
      roleInFamily: emp.role || emp.department || 'Thành viên',
      bio: emp.department ? `Bộ phận: ${emp.department}` : undefined,
      avatarUrl:
        emp.avatarUrl ||
        `https://ui-avatars.com/api/?name=${encodeURIComponent(emp.name)}&background=1d4ed8&color=fff`,
      isAlive: emp.status !== 'resigned',
      // Không kết nối trước: người dùng tự kết nối bằng kéo thả dây hoặc nút trên node
      fatherId: undefined,
      motherId: undefined,
      spouseIds: [],
      childrenIds: [],
      x: START_X + col * (CARD_WIDTH + 60),
      y: START_Y + row * (CARD_HEIGHT + 30),
    };
  });
}

// Khởi tạo danh sách mặc định trực tiếp từ Danh sách nhân sự
export const INITIAL_FAMILY_MEMBERS: FamilyMember[] = createGenealogyFromEmployees(MOCK_EMPLOYEES);
