import {
  DatasetError,
  getDashboardData,
  get_attendance,
  get_student,
  list_below_attendance,
  normalizeRollNo,
  resolveCsvPath,
} from './tools.ts';

export type AgentIntent =
  | 'get_student'
  | 'get_attendance'
  | 'list_below_attendance'
  | 'dashboard_summary'
  | 'unsupported';

const SUGGESTIONS = [
  'Show details of DS101.',
  'What is DS101 attendance?',
  'Who is below 75% attendance, and what are their marks?',
  'What is DS114 attendance?',
  'Show details of DS999.',
];

function extractRollNo(message: string): string | null {
  const explicitMatch = message.match(/\b(DS\d{2,6})\b/i);
  if (explicitMatch) {
    return normalizeRollNo(explicitMatch[1]);
  }
  const genericRoll = message.match(/\broll\s*(?:no|number|#|:)?\s*([A-Za-z]{1,5}\d{2,6})\b/i);
  if (genericRoll) {
    return normalizeRollNo(genericRoll[1]);
  }
  const fallbackCode = message.match(/\b([A-Za-z]{2,4}\d{3,5})\b/);
  if (fallbackCode) {
    return normalizeRollNo(fallbackCode[1]);
  }
  return null;
}

function extractAttendanceThreshold(message: string): number {
  const percentMatch = message.match(/(\d+(?:\.\d+)?)\s*(?:%|percent|per\s*cent)/i);
  if (percentMatch) {
    const val = Number(percentMatch[1]);
    if (Number.isFinite(val) && val >= 0 && val <= 100) {
      return val;
    }
  }
  const bareMatch = message.match(/\b(?:below|under|less\s+than)\s+(\d+(?:\.\d+)?)\b/i);
  if (bareMatch) {
    const val = Number(bareMatch[1]);
    if (Number.isFinite(val) && val >= 0 && val <= 100) {
      return val;
    }
  }
  return 75;
}

export function classifyIntent(message: string): {
  intent: AgentIntent;
  rollNo: string | null;
  threshold: number;
} {
  const text = message.trim();
  const lower = text.toLowerCase();
  const rollNo = extractRollNo(text);
  const threshold = extractAttendanceThreshold(text);

  const hasLowAttendanceKeywords =
    /\b(below|under|less\s+than|lower\s+than|shortage|low\s+attendance|defaulter|defaulters|risk|at\s+risk)\b/i.test(
      lower,
    ) && /\b(attendance|percent|%|who|list|students|shortage|defaulter|defaulters)\b/i.test(lower);

  if (hasLowAttendanceKeywords && !rollNo) {
    return { intent: 'list_below_attendance', rollNo: null, threshold };
  }

  const hasAttendanceWord = /\b(attendance|present|absent|percentage)\b/i.test(lower);
  const hasMarksOrDetailWord = /\b(detail|details|mark|marks|score|scores|record|profile|info|information|result|results|about|subject|subjects|total)\b/i.test(
    lower,
  );

  if (rollNo && hasAttendanceWord && !hasMarksOrDetailWord) {
    return { intent: 'get_attendance', rollNo, threshold };
  }

  if (rollNo && hasAttendanceWord && hasMarksOrDetailWord) {
    // Asking both details and attendance for a student -> get_student includes attendance too
    return { intent: 'get_student', rollNo, threshold };
  }

  if (rollNo) {
    return { intent: 'get_student', rollNo, threshold };
  }

  if (hasLowAttendanceKeywords) {
    return { intent: 'list_below_attendance', rollNo: null, threshold };
  }

  if (
    /\b(how\s+many\s+students|total\s+students|class\s+average|average\s+marks|average\s+attendance|overview|summary|statistics|stats)\b/i.test(
      lower,
    )
  ) {
    return { intent: 'dashboard_summary', rollNo: null, threshold };
  }

  return { intent: 'unsupported', rollNo: null, threshold };
}

export async function runAgentQuery(message: string, csvPath = resolveCsvPath()) {
  const cleaned = String(message ?? '').trim();
  if (!cleaned) {
    return {
      status: 'unsupported' as const,
      answer: 'Please enter a question about a student record, attendance percentage, or students below an attendance threshold.',
      trace: {
        intent: 'empty_input',
        tool_name: 'none',
        arguments: {},
        result_status: 'unsupported' as const,
        verified_from_csv: false,
        engine: 'rule-based-tool-agent' as const,
      },
      data: null,
      suggestions: SUGGESTIONS,
    };
  }

  const { intent, rollNo, threshold } = classifyIntent(cleaned);

  try {
    if (intent === 'get_student' && rollNo) {
      const result = get_student(rollNo, csvPath);
      if (result.status === 'not_found') {
        return {
          status: 'not_found' as const,
          answer: 'Student record not found. Please check the roll number.',
          trace: {
            intent: 'get_student',
            tool_name: 'get_student',
            arguments: { roll_no: rollNo },
            result_status: 'not_found' as const,
            verified_from_csv: true,
            engine: 'rule-based-tool-agent' as const,
          },
          data: null,
          suggestions: SUGGESTIONS,
        };
      }

      const s = result.student;
      return {
        status: 'ok' as const,
        answer: `Here are the complete CSV records for ${s.student_name} (${s.roll_no}), ${s.department}, ${s.semester}. Total marks: ${s.total_marks}/500 (${s.percentage_score}%). Attendance: ${s.attendance_percentage}% (${s.attendance_status}).`,
        trace: {
          intent: 'get_student',
          tool_name: 'get_student',
          arguments: { roll_no: rollNo },
          result_status: 'found' as const,
          verified_from_csv: true,
          engine: 'rule-based-tool-agent' as const,
        },
        data: {
          type: 'student' as const,
          student: s,
        },
      };
    }

    if (intent === 'get_attendance' && rollNo) {
      const result = get_attendance(rollNo, csvPath);
      if (result.status === 'not_found') {
        return {
          status: 'not_found' as const,
          answer: 'Student record not found. Please check the roll number.',
          trace: {
            intent: 'get_attendance',
            tool_name: 'get_attendance',
            arguments: { roll_no: rollNo },
            result_status: 'not_found' as const,
            verified_from_csv: true,
            engine: 'rule-based-tool-agent' as const,
          },
          data: null,
          suggestions: SUGGESTIONS,
        };
      }

      const statusNote =
        result.attendance_status === 'Below 75%'
          ? 'This is strictly below the 75% threshold.'
          : result.attendance_status === 'Exactly 75%'
            ? 'This equals 75% and is excluded from strictly below 75% lists.'
            : 'This meets and exceeds the 75% threshold.';

      return {
        status: 'ok' as const,
        answer: `${result.student_name} (${result.roll_no}) has ${result.attendance_percentage}% attendance. ${statusNote}`,
        trace: {
          intent: 'get_attendance',
          tool_name: 'get_attendance',
          arguments: { roll_no: rollNo },
          result_status: 'found' as const,
          verified_from_csv: true,
          engine: 'rule-based-tool-agent' as const,
        },
        data: {
          type: 'attendance' as const,
          roll_no: result.roll_no,
          student_name: result.student_name,
          department: result.department,
          semester: result.semester,
          attendance_percentage: result.attendance_percentage,
          attendance_status: result.attendance_status,
          total_marks: result.total_marks,
        },
      };
    }

    if (intent === 'list_below_attendance') {
      const result = list_below_attendance(threshold, csvPath);
      const excludedNote =
        result.excluded_at_boundary.length > 0
          ? ` Note: ${result.excluded_at_boundary.length} student${result.excluded_at_boundary.length === 1 ? '' : 's'} with exactly ${threshold}% (${result.excluded_at_boundary.map((s) => s.roll_no).join(', ')}) ${result.excluded_at_boundary.length === 1 ? 'is' : 'are'} excluded.`
          : '';

      if (result.status === 'empty') {
        return {
          status: 'ok' as const,
          answer: `${result.message}${excludedNote}`,
          trace: {
            intent: 'list_below_attendance',
            tool_name: 'list_below_attendance',
            arguments: { percent: threshold },
            result_status: 'empty' as const,
            verified_from_csv: true,
            engine: 'rule-based-tool-agent' as const,
          },
          data: {
            type: 'below_attendance' as const,
            threshold,
            students: [],
            excluded_at_boundary: result.excluded_at_boundary,
          },
        };
      }

      return {
        status: 'ok' as const,
        answer: `${result.message} Listed below with their attendance percentages and total marks.${excludedNote}`,
        trace: {
          intent: 'list_below_attendance',
          tool_name: 'list_below_attendance',
          arguments: { percent: threshold },
          result_status: 'ok' as const,
          verified_from_csv: true,
          engine: 'rule-based-tool-agent' as const,
        },
        data: {
          type: 'below_attendance' as const,
          threshold,
          students: result.students,
          excluded_at_boundary: result.excluded_at_boundary,
        },
      };
    }

    if (intent === 'dashboard_summary') {
      const dashboard = getDashboardData(csvPath);
      const s = dashboard.summary;
      return {
        status: 'ok' as const,
        answer: `The sample CSV contains ${s.total_students} students. Average marks: ${s.average_marks}/500 (${s.average_percentage}%). Average attendance: ${s.average_attendance}%. Students strictly below 75% attendance: ${s.below_75_count} (with ${s.equal_75_count} at exactly 75% and ${s.above_75_count} above 75%).`,
        trace: {
          intent: 'dashboard_summary',
          tool_name: 'get_dashboard_stats',
          arguments: {},
          result_status: 'ok' as const,
          verified_from_csv: true,
          engine: 'rule-based-tool-agent' as const,
        },
        data: {
          type: 'summary' as const,
          summary: s,
        },
      };
    }

    return {
      status: 'unsupported' as const,
      answer:
        'I can only answer questions using the student CSV dataset. Try asking for a student’s details (e.g., "Show details of DS101"), their attendance (e.g., "What is DS101 attendance?"), or students strictly below an attendance threshold (e.g., "Who is below 75% attendance, and what are their marks?").',
      trace: {
        intent: 'unsupported',
        tool_name: 'none',
        arguments: {},
        result_status: 'unsupported' as const,
        verified_from_csv: false,
        engine: 'rule-based-tool-agent' as const,
      },
      data: null,
      suggestions: SUGGESTIONS,
    };
  } catch (err) {
    if (err instanceof DatasetError) {
      return {
        status: 'error' as const,
        answer: `Unable to retrieve student records: ${err.message} No fabricated data has been returned.`,
        trace: {
          intent,
          tool_name: intent === 'get_student' ? 'get_student' : intent === 'get_attendance' ? 'get_attendance' : 'list_below_attendance',
          arguments: rollNo ? { roll_no: rollNo } : { percent: threshold },
          result_status: 'error' as const,
          verified_from_csv: false,
          engine: 'rule-based-tool-agent' as const,
        },
        data: null,
      };
    }
    throw err;
  }
}
