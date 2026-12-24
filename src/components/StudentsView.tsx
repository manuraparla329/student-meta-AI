import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  Download,
  MinusCircle,
  Search,
  X,
} from 'lucide-react';
import type { StudentRecord } from '../types/student.ts';

type SortKey = 'roll_no' | 'student_name' | 'total_marks' | 'attendance_percentage';
type StatusFilter = 'all' | 'below' | 'exact' | 'above';

interface StudentsViewProps {
  students: StudentRecord[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelectStudent: (student: StudentRecord) => void;
}

export function StudentsView({
  students,
  loading,
  error,
  onRetry,
  onSelectStudent,
}: StudentsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortBy, setSortBy] = useState<SortKey>('roll_no');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const toggleSort = (key: SortKey) => {
    if (sortBy === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortDir(key === 'total_marks' || key === 'attendance_percentage' ? 'desc' : 'asc');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => {
        if (q && !s.roll_no.toLowerCase().includes(q) && !s.student_name.toLowerCase().includes(q)) {
          return false;
        }
        if (statusFilter === 'below') return s.attendance_percentage < 75;
        if (statusFilter === 'exact') return s.attendance_percentage === 75;
        if (statusFilter === 'above') return s.attendance_percentage > 75;
        return true;
      })
      .sort((a, b) => {
        const dir = sortDir === 'asc' ? 1 : -1;
        if (sortBy === 'total_marks') return (a.total_marks - b.total_marks) * dir;
        if (sortBy === 'attendance_percentage') return (a.attendance_percentage - b.attendance_percentage) * dir;
        if (sortBy === 'student_name') return a.student_name.localeCompare(b.student_name) * dir;
        return a.roll_no.localeCompare(b.roll_no) * dir;
      });
  }, [students, search, statusFilter, sortBy, sortDir]);

  const exportCsv = () => {
    const headers = [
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
    ];
    const rows = filtered.map((s) =>
      [
        s.roll_no,
        `"${s.student_name.replace(/"/g, '""')}"`,
        `"${s.department}"`,
        `"${s.semester}"`,
        s.subject_1_marks,
        s.subject_2_marks,
        s.subject_3_marks,
        s.subject_4_marks,
        s.subject_5_marks,
        s.total_marks,
        s.attendance_percentage,
      ].join(','),
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'studentmate_records.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortBy !== key) return <ArrowUpDown className="h-3.5 w-3.5 text-[#8AA093]" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-[#16834A]" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-[#16834A]" />
    );
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-12 rounded-lg bg-white border border-[#DCE5DE]" />
        <div className="h-96 rounded-lg bg-white border border-[#DCE5DE]" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-[#EBC7BA] bg-[#FDF3EF] p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-[#DC6B45] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-semibold text-[#1D3025]">Student records unavailable</h2>
            <p className="mt-1 text-sm text-[#51665A]">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 rounded-md bg-[#16834A] px-4 py-2 text-sm font-medium text-white hover:bg-[#126B3D] transition-colors cursor-pointer"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const belowCount = students.filter((s) => s.attendance_percentage < 75).length;
  const exactCount = students.filter((s) => s.attendance_percentage === 75).length;
  const aboveCount = students.filter((s) => s.attendance_percentage > 75).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-lg border border-[#DCE5DE] bg-white p-4">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#51665A]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by roll number or student name..."
            aria-label="Search students by roll number or name"
            className="w-full rounded-md border border-[#C3D2C7] bg-[#F8FBF8] pl-9 pr-9 py-2 text-sm text-[#1D3025] placeholder:text-[#6D8276] focus:border-[#16834A] focus:bg-white focus:outline-none transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#51665A] hover:text-[#1D3025] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 rounded-md bg-[#F0F5F1] p-1" role="group" aria-label="Filter by attendance standing">
            {(
              [
                { id: 'all', label: `All (${students.length})` },
                { id: 'below', label: `Below 75% (${belowCount})` },
                { id: 'exact', label: `At 75% (${exactCount})` },
                { id: 'above', label: `Above 75% (${aboveCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-white text-[#1D3025] shadow-xs'
                    : 'text-[#51665A] hover:text-[#1D3025]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 rounded-md border border-[#C3D2C7] bg-white px-3.5 py-2 text-xs font-medium text-[#1D3025] hover:bg-[#F4F8F4] disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-[#DCE5DE] bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#DCE5DE] px-5 py-3 text-xs text-[#51665A]">
          <span>
            Showing <strong className="font-mono text-[#1D3025] tabular-nums">{filtered.length}</strong> of{' '}
            <strong className="font-mono text-[#1D3025] tabular-nums">{students.length}</strong> sample records
          </span>
          <span>Click any row to view full subject breakdown</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#DCE5DE] bg-[#F8FBF8] text-xs font-medium text-[#51665A]">
                <th className="px-4 py-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('roll_no')}
                    className="inline-flex items-center gap-1 hover:text-[#1D3025] cursor-pointer"
                  >
                    <span>Roll no</span>
                    {renderSortIcon('roll_no')}
                  </button>
                </th>
                <th className="px-4 py-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('student_name')}
                    className="inline-flex items-center gap-1 hover:text-[#1D3025] cursor-pointer"
                  >
                    <span>Student name</span>
                    {renderSortIcon('student_name')}
                  </button>
                </th>
                <th className="px-3 py-3 text-right whitespace-nowrap" title="Data Structures">S1</th>
                <th className="px-3 py-3 text-right whitespace-nowrap" title="Machine Learning">S2</th>
                <th className="px-3 py-3 text-right whitespace-nowrap" title="Database Systems">S3</th>
                <th className="px-3 py-3 text-right whitespace-nowrap" title="Statistics">S4</th>
                <th className="px-3 py-3 text-right whitespace-nowrap" title="Python Programming">S5</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('total_marks')}
                    className="inline-flex items-center gap-1 hover:text-[#1D3025] cursor-pointer"
                  >
                    <span>Total marks</span>
                    {renderSortIcon('total_marks')}
                  </button>
                </th>
                <th className="px-4 py-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('attendance_percentage')}
                    className="inline-flex items-center gap-1 hover:text-[#1D3025] cursor-pointer"
                  >
                    <span>Attendance</span>
                    {renderSortIcon('attendance_percentage')}
                  </button>
                </th>
                <th className="px-4 py-3 whitespace-nowrap">Standing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2EE]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-5 py-12 text-center text-sm text-[#51665A]">
                    No student records match your current search or filter.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => {
                  const isBelow = s.attendance_status === 'Below 75%';
                  const isExact = s.attendance_status === 'Exactly 75%';
                  return (
                    <tr
                      key={s.roll_no}
                      onClick={() => onSelectStudent(s)}
                      className="hover:bg-[#F4F8F4] transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-3 font-mono text-xs font-medium text-[#1D3025] whitespace-nowrap">
                        {s.roll_no}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#1D3025] whitespace-nowrap">
                        {s.student_name}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-[#51665A]">{s.subject_1_marks}</td>
                      <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-[#51665A]">{s.subject_2_marks}</td>
                      <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-[#51665A]">{s.subject_3_marks}</td>
                      <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-[#51665A]">{s.subject_4_marks}</td>
                      <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-[#51665A]">{s.subject_5_marks}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#1D3025] whitespace-nowrap">
                        {s.total_marks}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono font-medium tabular-nums whitespace-nowrap ${
                          isBelow ? 'text-[#DC6B45]' : 'text-[#1D3025]'
                        }`}
                      >
                        {s.attendance_percentage.toFixed(1)}%
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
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
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-xs text-[#51665A]">
        Subject key: S1 Data Structures · S2 Machine Learning · S3 Database Systems · S4 Statistics · S5 Python Programming.
        Sample data only.
      </p>
    </div>
  );
}
