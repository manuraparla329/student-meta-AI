import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, Info, MessageSquare, Search } from 'lucide-react';
import type { BelowAttendanceResponse } from '../types/student.ts';

interface AttendanceReportViewProps {
  onAskAI: (prompt: string) => void;
}

const PRESETS = [65, 70, 75, 80, 85];

export function AttendanceReportView({ onAskAI }: AttendanceReportViewProps) {
  const [threshold, setThreshold] = useState<number>(75);
  const [inputValue, setInputValue] = useState('75');
  const [report, setReport] = useState<BelowAttendanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const fetchReport = useCallback(async (pct: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/students/below-attendance?percent=${encodeURIComponent(pct)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.message || 'Unable to load attendance report.');
      }
      setReport(data as BelowAttendanceResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch attendance report.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchReport(threshold);
  }, [threshold, fetchReport]);

  const applyThreshold = (val: number) => {
    if (!Number.isFinite(val) || val < 0 || val > 100) return;
    setThreshold(val);
    setInputValue(String(val));
  };

  const filteredStudents = useMemo(() => {
    if (!report) return [];
    const q = search.trim().toLowerCase();
    if (!q) return report.students;
    return report.students.filter(
      (s) => s.roll_no.toLowerCase().includes(q) || s.student_name.toLowerCase().includes(q),
    );
  }, [report, search]);

  const exportCsv = () => {
    if (!report) return;
    const headers = ['roll_no', 'student_name', 'department', 'semester', 'attendance_percentage', 'deficit_percentage', 'total_marks'];
    const rows = filteredStudents.map((s) =>
      [s.roll_no, `"${s.student_name}"`, `"${s.department}"`, `"${s.semester}"`, s.attendance_percentage, s.deficit_percentage, s.total_marks].join(','),
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance_below_${threshold}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-[#DCE5DE] bg-white p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#1D3025]">
              Students strictly below {threshold}% attendance
            </h2>
            <p className="mt-1 text-xs text-[#51665A]">
              Uses strict less-than comparison (<span className="font-mono text-[#1D3025]">attendance &lt; {threshold}%</span>).
              Students with exactly {threshold}% attendance are excluded.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1 rounded-md bg-[#F0F5F1] p-1">
              {PRESETS.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => applyThreshold(pct)}
                  className={`rounded px-3 py-1.5 font-mono text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    threshold === pct
                      ? 'bg-white text-[#1D3025] shadow-xs'
                      : 'text-[#51665A] hover:text-[#1D3025]'
                  }`}
                >
                  &lt;{pct}%
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = Number(inputValue);
                if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 100) {
                  applyThreshold(parsed);
                }
              }}
              className="inline-flex items-center gap-2"
            >
              <label htmlFor="custom-threshold" className="text-xs text-[#51665A] whitespace-nowrap">
                Custom %
              </label>
              <input
                id="custom-threshold"
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                className="w-20 rounded-md border border-[#C3D2C7] bg-[#F8FBF8] px-2.5 py-1.5 font-mono text-xs text-[#1D3025] focus:border-[#16834A] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-md bg-[#16834A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#126B3D] transition-colors cursor-pointer"
              >
                Apply
              </button>
            </form>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-[#EDF2EE] flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#51665A]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter report by roll no or name..."
              className="w-full rounded-md border border-[#C3D2C7] bg-[#F8FBF8] pl-9 pr-3 py-1.5 text-xs text-[#1D3025] placeholder:text-[#6D8276] focus:border-[#16834A] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onAskAI(`Who is below ${threshold}% attendance, and what are their marks?`)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#C3D2C7] bg-white px-3 py-1.5 text-xs font-medium text-[#1D3025] hover:bg-[#F4F8F4] transition-colors cursor-pointer whitespace-nowrap"
            >
              <MessageSquare className="h-3.5 w-3.5 text-[#16834A]" />
              <span>Ask AI</span>
            </button>
            <button
              type="button"
              onClick={exportCsv}
              disabled={filteredStudents.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#C3D2C7] bg-white px-3 py-1.5 text-xs font-medium text-[#1D3025] hover:bg-[#F4F8F4] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="h-64 rounded-lg border border-[#DCE5DE] bg-white animate-pulse" />
      ) : error ? (
        <div className="rounded-lg border border-[#EBC7BA] bg-[#FDF3EF] p-5 text-sm text-[#B84F2D]">
          {error}
        </div>
      ) : report ? (
        <>
          {report.excluded_at_boundary.length > 0 && (
            <div className="flex items-start gap-2.5 rounded-lg border border-[#DCE5DE] bg-white px-4 py-3 text-xs text-[#51665A]">
              <Info className="h-4 w-4 text-[#16834A] shrink-0 mt-0.5" />
              <span>
                <strong className="font-semibold text-[#1D3025]">Exact boundary exclusion:</strong>{' '}
                {report.excluded_at_boundary.length} student
                {report.excluded_at_boundary.length === 1 ? '' : 's'} with{' '}
                <strong className="font-mono text-[#1D3025]">exactly {threshold}%</strong> attendance{' '}
                {report.excluded_at_boundary.length === 1 ? 'is' : 'are'} excluded:{' '}
                <span className="font-mono text-[#1D3025]">
                  {report.excluded_at_boundary
                    .map((s) => `${s.roll_no} (${s.student_name}, ${s.total_marks}/500)`)
                    .join(' · ')}
                </span>
              </span>
            </div>
          )}

          <div className="rounded-lg border border-[#DCE5DE] bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#DCE5DE] px-5 py-3 text-xs text-[#51665A]">
              <span>
                {report.count === 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-[#16834A] font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    No students strictly below {threshold}%
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[#B84F2D] font-medium">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {filteredStudents.length} student{filteredStudents.length === 1 ? '' : 's'} flagged below {threshold}%
                  </span>
                )}
              </span>
              <span className="font-mono">Endpoint: /api/students/below-attendance?percent={threshold}</span>
            </div>

            {filteredStudents.length === 0 ? (
              <div className="px-5 py-12 text-center text-sm text-[#51665A]">
                {report.count === 0
                  ? report.message
                  : 'No flagged students match your search filter.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#DCE5DE] bg-[#F8FBF8] text-xs font-medium text-[#51665A]">
                      <th className="px-5 py-3">Roll no</th>
                      <th className="px-5 py-3">Student name</th>
                      <th className="px-5 py-3">Department</th>
                      <th className="px-5 py-3 text-right">Attendance</th>
                      <th className="px-5 py-3 text-right">Gap to {threshold}%</th>
                      <th className="px-5 py-3 text-right">Total marks</th>
                      <th className="px-5 py-3 text-right">Score %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF2EE]">
                    {filteredStudents.map((s) => (
                      <tr key={s.roll_no} className="bg-[#FDF8F6] hover:bg-[#FDF3EF] transition-colors">
                        <td className="px-5 py-3.5 font-mono text-xs font-medium text-[#1D3025] whitespace-nowrap">
                          {s.roll_no}
                        </td>
                        <td className="px-5 py-3.5 font-medium text-[#1D3025] whitespace-nowrap">
                          {s.student_name}
                        </td>
                        <td className="px-5 py-3.5 text-[#51665A] whitespace-nowrap">
                          {s.department} · {s.semester}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#DC6B45] tabular-nums">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            {s.attendance_percentage.toFixed(1)}%
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-xs text-[#B84F2D] tabular-nums whitespace-nowrap">
                          -{s.deficit_percentage.toFixed(1)}%
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-medium text-[#1D3025] tabular-nums whitespace-nowrap">
                          {s.total_marks} <span className="text-xs font-normal text-[#51665A]">/ 500</span>
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-xs text-[#51665A] tabular-nums whitespace-nowrap">
                          {s.percentage_score.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
