import { AlertTriangle, CheckCircle2, MessageSquare, MinusCircle, X } from 'lucide-react';
import type { StudentRecord } from '../types/student.ts';

const SUBJECT_NAMES = [
  { key: 'subject_1_marks', label: 'Data Structures' },
  { key: 'subject_2_marks', label: 'Machine Learning' },
  { key: 'subject_3_marks', label: 'Database Systems' },
  { key: 'subject_4_marks', label: 'Statistics' },
  { key: 'subject_5_marks', label: 'Python Programming' },
] as const;

interface StudentDetailDrawerProps {
  student: StudentRecord | null;
  onClose: () => void;
  onAskAI: (prompt: string) => void;
}

export function StudentDetailDrawer({ student, onClose, onAskAI }: StudentDetailDrawerProps) {
  if (!student) return null;

  const isBelow = student.attendance_status === 'Below 75%';
  const isExact = student.attendance_status === 'Exactly 75%';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#123D2A]/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-drawer-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col bg-white border-l border-[#DCE5DE] shadow-xl overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-[#DCE5DE] px-6 py-5">
          <div>
            <p className="font-mono text-xs font-medium text-[#51665A]">{student.roll_no}</p>
            <h2 id="student-drawer-title" className="mt-1 text-xl font-semibold text-[#1D3025]">
              {student.student_name}
            </h2>
            <p className="mt-1 text-xs text-[#51665A]">
              {student.department} · {student.semester}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close student details"
            className="flex h-9 w-9 items-center justify-center rounded-md text-[#51665A] hover:bg-[#F4F8F4] hover:text-[#1D3025] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 px-6 py-6">
          <div className="grid grid-cols-2 gap-4 pb-5 border-b border-[#DCE5DE]">
            <div>
              <p className="text-xs font-medium text-[#51665A]">Total marks</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#1D3025]">
                {student.total_marks}
                <span className="text-sm font-normal text-[#51665A]"> / 500</span>
              </p>
              <p className="mt-0.5 text-xs text-[#51665A] tabular-nums">{student.percentage_score}% average</p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#51665A]">Attendance</p>
              <p
                className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                  isBelow ? 'text-[#DC6B45]' : 'text-[#1D3025]'
                }`}
              >
                {student.attendance_percentage.toFixed(1)}%
              </p>
              <p
                className={`mt-1 flex items-center gap-1.5 text-xs font-medium ${
                  isBelow ? 'text-[#B84F2D]' : isExact ? 'text-[#51665A]' : 'text-[#16834A]'
                }`}
              >
                {isBelow ? (
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                ) : isExact ? (
                  <MinusCircle className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>{student.attendance_status}</span>
              </p>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#1D3025]">Subject breakdown</h3>
            <div className="mt-4 space-y-4">
              {SUBJECT_NAMES.map(({ key, label }) => {
                const score = student[key];
                return (
                  <div key={key}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[#1D3025]">{label}</span>
                      <span className="font-mono font-medium tabular-nums text-[#1D3025]">{score} / 100</span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#EBF1EC]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          score < 60 ? 'bg-[#DC6B45]' : 'bg-[#16834A]'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-[#DCE5DE]">
            <p className="text-xs leading-relaxed text-[#51665A]">
              Record retrieved directly from <span className="font-mono text-[#1D3025]">students.csv</span>.
              All figures are fictional sample data for demonstration only.
            </p>
          </div>
        </div>

        <div className="border-t border-[#DCE5DE] bg-[#F4F8F4] px-6 py-4 flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              onAskAI(`Show details of ${student.roll_no}.`);
              onClose();
            }}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-md bg-[#16834A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#126B3D] transition-colors cursor-pointer whitespace-nowrap"
          >
            <MessageSquare className="h-4 w-4" />
            <span>Ask AI about {student.roll_no}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onAskAI(`What is ${student.roll_no} attendance?`);
              onClose();
            }}
            className="rounded-md border border-[#C3D2C7] bg-white px-4 py-2.5 text-sm font-medium text-[#1D3025] hover:bg-[#EDF3EE] transition-colors cursor-pointer whitespace-nowrap"
          >
            Check attendance
          </button>
        </div>
      </div>
    </div>
  );
}
