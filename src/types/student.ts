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

export interface SubjectAverage {
  key: string;
  label: string;
  average: number;
}

export interface DashboardResponse {
  status: 'ok';
  is_sample_data: true;
  data_notice: string;
  summary: {
    total_students: number;
    average_marks: number;
    average_percentage: number;
    average_attendance: number;
    below_75_count: number;
    equal_75_count: number;
    above_75_count: number;
  };
  subject_averages: SubjectAverage[];
  students: StudentRecord[];
  recent_students: StudentRecord[];
}

export interface BelowAttendanceResponse {
  status: 'ok' | 'empty';
  threshold: number;
  comparison: 'strictly_less_than';
  count: number;
  message: string;
  students: LowAttendanceStudent[];
  excluded_at_boundary: LowAttendanceStudent[];
}

export interface ToolTrace {
  intent: string;
  tool_name: string;
  arguments: Record<string, string | number>;
  result_status: 'found' | 'not_found' | 'ok' | 'empty' | 'error' | 'unsupported';
  verified_from_csv: boolean;
  engine: 'rule-based-tool-agent' | 'ollama-hybrid';
}

export interface ChatResponse {
  status: 'ok' | 'not_found' | 'unsupported' | 'error';
  answer: string;
  trace: ToolTrace;
  data:
    | { type: 'student'; student: StudentRecord }
    | {
        type: 'attendance';
        roll_no: string;
        student_name: string;
        department: string;
        semester: string;
        attendance_percentage: number;
        attendance_status: 'Below 75%' | 'Exactly 75%' | 'Above 75%';
        total_marks: number;
      }
    | {
        type: 'below_attendance';
        threshold: number;
        students: LowAttendanceStudent[];
        excluded_at_boundary: LowAttendanceStudent[];
      }
    | {
        type: 'summary';
        summary: DashboardResponse['summary'];
      }
    | null;
  suggestions?: string[];
}

export interface SystemStatusResponse {
  status: 'healthy' | 'degraded' | 'error';
  service: string;
  data_source: string;
  csv_available: boolean;
  csv_error: string | null;
  record_count: number;
  is_sample_data: true;
  agent_mode: string;
  ollama_configured: boolean;
  tools: string[];
}

export type ActivePage = 'dashboard' | 'students' | 'assistant' | 'attendance';
