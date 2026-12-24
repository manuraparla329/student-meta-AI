import { AlertTriangle, ArrowRight, CheckCircle2, Info, MinusCircle } from 'lucide-react';
import { AttendanceChart, SubjectAveragesChart } from './AttendanceChart.tsx';
import type { ActivePage, DashboardResponse, StudentRecord } from '../types/student.ts';

interface DashboardViewProps {
  data: DashboardResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onNavigate: (page: ActivePage) => void;
  onSelectStudent: (student: StudentRecord) => void;
}

export function DashboardView({
  data,
  loading,
  error,
  onRetry,
  onNavigate,
  onSelectStudent,
}: DashboardViewProps) {
  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 rounded-md bg-[#E5ECE6]" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-lg bg-white border border-[#DCE5DE]" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-80 rounded-lg bg-white border border-[#DCE5DE]" />
          <div className="h-80 rounded-lg bg-white border border-[#DCE5DE]" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-lg border border-[#EBC7BA] bg-[#FDF3EF] p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-[#DC6B45] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-semibold text-[#1D3025]">Unable to load student dataset</h2>
            <p className="mt-1 text-sm text-[#51665A]">
              {error ?? 'The CSV dataset could not be loaded. No fabricated student data is displayed.'}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 rounded-md bg-[#16834A] px-4 py-2 text-sm font-medium text-white hover:bg-[#126B3D] transition-colors cursor-pointer"
            >
              Retry loading CSV
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { summary, students, recent_students, subject_averages } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#DCE5DE] bg-white px-4 py-3 text-sm text-[#51665A]">
        <div className="flex items-center gap-2.5">
          <Info className="h-4 w-4 text-[#16834A] shrink-0" />
          <span>
            <strong className="font-semibold text-[#1D3025]">Sample data notice:</strong>{' '}
            Displaying 20 fictional sample records (DS101–DS120) from{' '}
            <span className="font-mono text-xs text-[#1D3025]">students.csv</span>, not real student records.
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('students')}
          className="text-xs font-medium text-[#16834A] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          Inspect all 20 records
        </button>
      </div>

      <section aria-label="Key metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-[#DCE5DE] bg-white px-5 py-5">
          <p className="text-xs font-medium text-[#51665A]">Total students</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#1D3025]">
            {summary.total_students}
          </p>
          <p className="mt-1.5 text-xs text-[#51665A]">Data Science · Semester 3</p>
        </div>

        <div className="rounded-lg border border-[#DCE5DE] bg-white px-5 py-5">
          <p className="text-xs font-medium text-[#51665A]">Average marks</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#1D3025]">
            {summary.average_marks.toFixed(1)}
            <span className="text-base font-normal text-[#51665A]"> / 500</span>
          </p>
          <p className="mt-1.5 text-xs text-[#51665A] tabular-nums">
            {summary.average_percentage.toFixed(1)}% class mean
          </p>
        </div>

        <div className="rounded-lg border border-[#DCE5DE] bg-white px-5 py-5">
          <p className="text-xs font-medium text-[#51665A]">Average attendance</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#1D3025]">
            {summary.average_attendance.toFixed(1)}%
          </p>
          <p className="mt-1.5 text-xs text-[#51665A] tabular-nums">
            {summary.above_75_count} above · {summary.equal_75_count} at 75%
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('attendance')}
          className="text-left rounded-lg border border-[#DCE5DE] bg-white px-5 py-5 hover:border-[#DC6B45] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#51665A]">Below 75% attendance</p>
            <AlertTriangle className="h-4 w-4 text-[#DC6B45] shrink-0" />
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#DC6B45]">
            {summary.below_75_count}
          </p>
          <p className="mt-1.5 text-xs text-[#B84F2D] flex items-center gap-1">
            <span>View shortage report</span>
            <ArrowRight className="h-3 w-3" />
          </p>
        </button>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        <div className="lg:col-span-2 rounded-lg border border-[#DCE5DE] bg-white p-5 flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#1D3025]">Attendance overview</h2>
              <p className="mt-0.5 text-xs text-[#51665A]">
                Click any bar to inspect a student. Students strictly below 75% are highlighted.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#51665A]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#16834A]" />
                Above 75%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#6B8B77]" />
                Exactly 75%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#DC6B45]" />
                Below 75%
              </span>
            </div>
          </div>
          <div className="flex-1 flex items-center">
            <AttendanceChart students={students} onSelectStudent={onSelectStudent} />
          </div>
        </div>

        <div className="rounded-lg border border-[#DCE5DE] bg-white p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-[#1D3025]">Subject averages</h2>
            <p className="mt-0.5 text-xs text-[#51665A]">Mean score out of 100 across 20 students.</p>
          </div>
          <div className="flex-1 flex items-center">
            <SubjectAveragesChart subjects={subject_averages} />
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-[#DCE5DE] bg-white overflow-hidden">
        <div className="flex items-center justify-between gap-4 border-b border-[#DCE5DE] px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#1D3025]">Recent student records</h2>
            <p className="mt-0.5 text-xs text-[#51665A]">Latest entries from students.csv (DS115–DS120).</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('students')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#16834A] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>All students</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#DCE5DE] bg-[#F8FBF8] text-xs font-medium text-[#51665A]">
                <th className="px-5 py-3">Roll no</th>
                <th className="px-5 py-3">Student name</th>
                <th className="px-5 py-3">Department</th>
                <th className="px-5 py-3 text-right">Total marks</th>
                <th className="px-5 py-3 text-right">Attendance</th>
                <th className="px-5 py-3">Standing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2EE]">
              {recent_students.map((s) => {
                const isBelow = s.attendance_status === 'Below 75%';
                const isExact = s.attendance_status === 'Exactly 75%';
                return (
                  <tr
                    key={s.roll_no}
                    onClick={() => onSelectStudent(s)}
                    className="hover:bg-[#F4F8F4] transition-colors cursor-pointer"
                  >
                    <td className="px-5 py-3 font-mono text-xs font-medium text-[#1D3025] whitespace-nowrap">
                      {s.roll_no}
                    </td>
                    <td className="px-5 py-3 font-medium text-[#1D3025] whitespace-nowrap">
                      {s.student_name}
                    </td>
                    <td className="px-5 py-3 text-[#51665A] whitespace-nowrap">
                      {s.department} · {s.semester}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-[#1D3025] whitespace-nowrap">
                      {s.total_marks} <span className="text-[#51665A] text-xs">/ 500</span>
                    </td>
                    <td
                      className={`px-5 py-3 text-right font-mono font-medium tabular-nums whitespace-nowrap ${
                        isBelow ? 'text-[#DC6B45]' : 'text-[#1D3025]'
                      }`}
                    >
                      {s.attendance_percentage.toFixed(1)}%
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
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
                        <span>{s.attendance_status}</span>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
