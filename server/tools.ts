import fs from 'fs';
import path from 'path';

export const REQUIRED_COLUMNS = [
  'roll_no',
  'student_name',
  'department',
  'semester',
  'subject_1_marks',
  'subject_2_marks',
  'subject_3_marks',
  'subject_4_marks',
  'subject_5_marks',
  'total_marks',
  'attendance_percentage',
] as const;

export const SUBJECT_LABELS: Record<string, string> = {
  subject_1_marks: 'Data Structures',
  subject_2_marks: 'Machine Learning',
  subject_3_marks: 'Database Systems',
  subject_4_marks: 'Statistics',
  subject_5_marks: 'Python Programming',
};

export interface StudentRecord {
  roll_no: string;
  student_name: string;
  department: string;
  semester: string;
  subject_1_marks: number;
  subject_2_marks: number;
  subject_3_marks: number;
  subject_4_marks: number;
  subject_5_marks: number;
  total_marks: number;
  attendance_percentage: number;
  percentage_score: number;
  attendance_status: 'Below 75%' | 'Exactly 75%' | 'Above 75%';
}

export interface LowAttendanceStudent {
  roll_no: string;
  student_name: string;
  department: string;
  semester: string;
  attendance_percentage: number;
  total_marks: number;
  percentage_score: number;
  deficit_percentage: number;
}

export class DatasetError extends Error {
  public readonly code: 'csv_missing' | 'csv_empty' | 'csv_corrupted';

  constructor(code: 'csv_missing' | 'csv_empty' | 'csv_corrupted', message: string) {
    super(message);
    this.name = 'DatasetError';
    this.code = code;
  }
}

export function resolveCsvPath(): string {
  if (process.env.STUDENTS_CSV_PATH) {
    return path.resolve(process.env.STUDENTS_CSV_PATH);
  }
  return path.resolve(process.cwd(), 'backend', 'data', 'students.csv');
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }

  if (inQuotes) {
    throw new DatasetError('csv_corrupted', 'The student CSV file has malformed quoted text.');
  }
  fields.push(current.trim());
  return fields;
}

function parseNumberInRange(raw: string, fieldName: string, rowNum: number, min: number, max: number): number {
  if (raw === '') {
    throw new DatasetError('csv_corrupted', `Row ${rowNum} is missing numeric value for "${fieldName}".`);
  }
  const num = Number(raw);
  if (!Number.isFinite(num) || num < min || num > max) {
    throw new DatasetError(
      'csv_corrupted',
      `Row ${rowNum} has invalid value "${raw}" for "${fieldName}" (expected ${min} to ${max}).`,
    );
  }
  return num;
}

export function normalizeRollNo(rollNo: string): string {
  return String(rollNo ?? '').trim().toUpperCase();
}

export function isValidRollNoFormat(rollNo: string): boolean {
  return /^[A-Z]{2,5}\d{2,6}$/.test(normalizeRollNo(rollNo));
}

function getAttendanceStatus(attendance: number): 'Below 75%' | 'Exactly 75%' | 'Above 75%' {
  if (attendance < 75) return 'Below 75%';
  if (attendance === 75) return 'Exactly 75%';
  return 'Above 75%';
}

export function loadStudents(csvPath = resolveCsvPath()): StudentRecord[] {
  if (!fs.existsSync(csvPath)) {
    throw new DatasetError('csv_missing', 'Student data file (students.csv) is unavailable.');
  }

  let content: string;
  try {
    content = fs.readFileSync(csvPath, 'utf-8');
  } catch {
    throw new DatasetError('csv_corrupted', 'Unable to read student data file (students.csv).');
  }

  const lines = content
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    throw new DatasetError('csv_empty', 'The student CSV file is empty.');
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const missingColumns = REQUIRED_COLUMNS.filter((col) => !headers.includes(col));
  if (missingColumns.length > 0) {
    throw new DatasetError(
      'csv_corrupted',
      `The student CSV file is missing required columns: ${missingColumns.join(', ')}.`,
    );
  }

  if (lines.length === 1) {
    throw new DatasetError('csv_empty', 'The student CSV file contains headers but no student records.');
  }

  const seenRollNos = new Set<string>();
  const students: StudentRecord[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]);
    if (values.length !== headers.length) {
      throw new DatasetError(
        'csv_corrupted',
        `Row ${i + 1} has ${values.length} columns; expected ${headers.length}.`,
      );
    }

    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = values[idx];
    });

    const rollNo = normalizeRollNo(row.roll_no);
    if (!rollNo) {
      throw new DatasetError('csv_corrupted', `Row ${i + 1} is missing a roll number.`);
    }
    if (seenRollNos.has(rollNo)) {
      throw new DatasetError('csv_corrupted', `Duplicate roll number "${rollNo}" found in CSV.`);
    }
    seenRollNos.add(rollNo);

    const s1 = parseNumberInRange(row.subject_1_marks, 'subject_1_marks', i + 1, 0, 100);
    const s2 = parseNumberInRange(row.subject_2_marks, 'subject_2_marks', i + 1, 0, 100);
    const s3 = parseNumberInRange(row.subject_3_marks, 'subject_3_marks', i + 1, 0, 100);
    const s4 = parseNumberInRange(row.subject_4_marks, 'subject_4_marks', i + 1, 0, 100);
    const s5 = parseNumberInRange(row.subject_5_marks, 'subject_5_marks', i + 1, 0, 100);
    const csvTotal = parseNumberInRange(row.total_marks, 'total_marks', i + 1, 0, 500);
    const expectedTotal = Math.round((s1 + s2 + s3 + s4 + s5) * 100) / 100;
    if (Math.abs(csvTotal - expectedTotal) > 0.01) {
      throw new DatasetError(
        'csv_corrupted',
        `Row ${i + 1} (${rollNo}) total_marks (${csvTotal}) does not match sum of subjects (${expectedTotal}).`,
      );
    }

    const attendance = parseNumberInRange(row.attendance_percentage, 'attendance_percentage', i + 1, 0, 100);

    students.push({
      roll_no: rollNo,
      student_name: row.student_name,
      department: row.department,
      semester: row.semester,
      subject_1_marks: s1,
      subject_2_marks: s2,
      subject_3_marks: s3,
      subject_4_marks: s4,
      subject_5_marks: s5,
      total_marks: expectedTotal,
      attendance_percentage: attendance,
      percentage_score: Math.round((expectedTotal / 5) * 10) / 10,
      attendance_status: getAttendanceStatus(attendance),
    });
  }

  return students;
}

/**
 * Tool 1: get_student(roll_no)
 */
export function get_student(rollNo: string, csvPath = resolveCsvPath()) {
  const normalized = normalizeRollNo(rollNo);
  if (!normalized || !isValidRollNoFormat(normalized)) {
    return {
      status: 'not_found' as const,
      message: 'Student record not found.',
    };
  }

  const students = loadStudents(csvPath);
  const found = students.find((s) => s.roll_no === normalized);
  if (!found) {
    return {
      status: 'not_found' as const,
      message: 'Student record not found.',
    };
  }

  return {
    status: 'found' as const,
    student: found,
  };
}

/**
 * Tool 2: get_attendance(roll_no)
 */
export function get_attendance(rollNo: string, csvPath = resolveCsvPath()) {
  const normalized = normalizeRollNo(rollNo);
  if (!normalized || !isValidRollNoFormat(normalized)) {
    return {
      status: 'not_found' as const,
      message: 'Student record not found.',
    };
  }

  const students = loadStudents(csvPath);
  const found = students.find((s) => s.roll_no === normalized);
  if (!found) {
    return {
      status: 'not_found' as const,
      message: 'Student record not found.',
    };
  }

  return {
    status: 'found' as const,
    roll_no: found.roll_no,
    student_name: found.student_name,
    department: found.department,
    semester: found.semester,
    attendance_percentage: found.attendance_percentage,
    attendance_status: found.attendance_status,
    total_marks: found.total_marks,
  };
}

/**
 * Tool 3: list_below_attendance(percent)
 * Strictly less than `percent` (< percent). Boundary matches (=== percent) are excluded.
 */
export function list_below_attendance(percent: number, csvPath = resolveCsvPath()) {
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    throw new Error('Attendance percentage threshold must be between 0 and 100.');
  }

  const students = loadStudents(csvPath);
  const below: LowAttendanceStudent[] = students
    .filter((s) => s.attendance_percentage < percent)
    .sort((a, b) => a.attendance_percentage - b.attendance_percentage)
    .map((s) => ({
      roll_no: s.roll_no,
      student_name: s.student_name,
      department: s.department,
      semester: s.semester,
      attendance_percentage: s.attendance_percentage,
      total_marks: s.total_marks,
      percentage_score: s.percentage_score,
      deficit_percentage: Math.round((percent - s.attendance_percentage) * 10) / 10,
    }));

  const excludedAtBoundary: LowAttendanceStudent[] = students
    .filter((s) => s.attendance_percentage === percent)
    .sort((a, b) => a.roll_no.localeCompare(b.roll_no))
    .map((s) => ({
      roll_no: s.roll_no,
      student_name: s.student_name,
      department: s.department,
      semester: s.semester,
      attendance_percentage: s.attendance_percentage,
      total_marks: s.total_marks,
      percentage_score: s.percentage_score,
      deficit_percentage: 0,
    }));

  if (below.length === 0) {
    return {
      status: 'empty' as const,
      threshold: percent,
      comparison: 'strictly_less_than' as const,
      count: 0,
      message: `No students have attendance strictly below ${percent}%.`,
      students: [],
      excluded_at_boundary: excludedAtBoundary,
    };
  }

  return {
    status: 'ok' as const,
    threshold: percent,
    comparison: 'strictly_less_than' as const,
    count: below.length,
    message: `Found ${below.length} student${below.length === 1 ? '' : 's'} with attendance strictly below ${percent}%.`,
    students: below,
    excluded_at_boundary: excludedAtBoundary,
  };
}

export function getDashboardData(csvPath = resolveCsvPath()) {
  const students = loadStudents(csvPath);
  const totalStudents = students.length;
  const averageMarks =
    Math.round((students.reduce((sum, s) => sum + s.total_marks, 0) / totalStudents) * 10) / 10;
  const averagePercentage = Math.round((averageMarks / 5) * 10) / 10;
  const averageAttendance =
    Math.round((students.reduce((sum, s) => sum + s.attendance_percentage, 0) / totalStudents) * 10) / 10;

  const below75Count = students.filter((s) => s.attendance_percentage < 75).length;
  const equal75Count = students.filter((s) => s.attendance_percentage === 75).length;
  const above75Count = students.filter((s) => s.attendance_percentage > 75).length;

  const subjectKeys = [
    'subject_1_marks',
    'subject_2_marks',
    'subject_3_marks',
    'subject_4_marks',
    'subject_5_marks',
  ] as const;

  const subjectAverages = subjectKeys.map((key) => ({
    key,
    label: SUBJECT_LABELS[key],
    average: Math.round((students.reduce((sum, s) => sum + s[key], 0) / totalStudents) * 10) / 10,
  }));

  const recentStudents = students.slice(-6).reverse();

  return {
    status: 'ok' as const,
    is_sample_data: true as const,
    data_notice: 'Sample dataset for demonstration purposes only — not real student records.',
    summary: {
      total_students: totalStudents,
      average_marks: averageMarks,
      average_percentage: averagePercentage,
      average_attendance: averageAttendance,
      below_75_count: below75Count,
      equal_75_count: equal75Count,
      above_75_count: above75Count,
    },
    subject_averages: subjectAverages,
    students,
    recent_students: recentStudents,
  };
}
