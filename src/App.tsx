import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  GraduationCap,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Users,
  X,
} from 'lucide-react';
import { AssistantView } from './components/AssistantView.tsx';
import { AttendanceReportView } from './components/AttendanceReportView.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { StudentDetailDrawer } from './components/StudentDetailDrawer.tsx';
import { StudentsView } from './components/StudentsView.tsx';
import type {
  ActivePage,
  DashboardResponse,
  StudentRecord,
  SystemStatusResponse,
} from './types/student.ts';

const NAV_ITEMS: { id: ActivePage; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'students', label: 'Student Records', icon: Users },
  { id: 'assistant', label: 'AI Assistant', icon: Bot },
  { id: 'attendance', label: 'Attendance Report', icon: AlertTriangle },
];

const PAGE_TITLES: Record<ActivePage, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Sample student performance and attendance overview from students.csv',
  },
  students: {
    title: 'Student Records',
    subtitle: 'Searchable and sortable roster of 20 sample student records (DS101–DS120)',
  },
  assistant: {
    title: 'AI Assistant',
    subtitle: 'Ask questions backed directly by CSV retrieval tools',
  },
  attendance: {
    title: 'Attendance Report',
    subtitle: 'Identify students strictly below a chosen attendance threshold',
  },
};

export default function App() {
  const [activePage, setActivePage] = useState<ActivePage>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dashboardData, setDashboardData] = useState<DashboardResponse | null>(null);
  const [systemStatus, setSystemStatus] = useState<SystemStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<StudentRecord | null>(null);
  const [queuedPrompt, setQueuedPrompt] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashRes, statusRes] = await Promise.all([
        fetch('/api/dashboard'),
        fetch('/api/system/status'),
      ]);

      const dashJson = await dashRes.json();
      if (!dashRes.ok) {
        throw new Error(dashJson?.message || 'Unable to load student dataset.');
      }
      setDashboardData(dashJson as DashboardResponse);

      const statusJson = await statusRes.json();
      setSystemStatus(statusJson as SystemStatusResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to the backend server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleNavigate = (page: ActivePage) => {
    setActivePage(page);
    setMobileMenuOpen(false);
  };

  const handleAskAI = (prompt: string) => {
    setQueuedPrompt(prompt);
    setActivePage('assistant');
    setMobileMenuOpen(false);
  };

  const pageMeta = PAGE_TITLES[activePage];

  return (
    <div className="min-h-screen flex bg-[#F4F8F4] text-[#1D3025]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#123D2A] text-white">
        <div className="flex items-center gap-3 px-6 py-6 border-b border-white/10">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#16834A] text-white shrink-0">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-base font-semibold tracking-tight whitespace-nowrap truncate">
              StudentMate AI
            </div>
            <div className="text-[11px] text-[#B7CFC1] whitespace-nowrap truncate">
              Student Information Agent
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activePage === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavigate(id)}
                className={`w-full flex items-center gap-3 rounded-md px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#1F5E42] text-white'
                    : 'text-[#C8DBD0] hover:bg-[#194E37] hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 px-6 py-5 text-xs text-[#B7CFC1] space-y-1">
          <p className="font-medium text-white">Dataset notice</p>
          <p className="leading-relaxed">
            Sample CSV data (20 fictional students, DS101–DS120). Not real records.
          </p>
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative flex w-64 flex-col bg-[#123D2A] text-white shadow-xl">
            <div className="flex items-center justify-between px-5 py-5 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#16834A] text-white">
                  <GraduationCap className="h-4 w-4" />
                </div>
                <span className="font-display text-base font-semibold">StudentMate AI</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 text-[#C8DBD0] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleNavigate(id)}
                  className={`w-full flex items-center gap-3 rounded-md px-3.5 py-2.5 text-sm font-medium whitespace-nowrap cursor-pointer ${
                    activePage === id
                      ? 'bg-[#1F5E42] text-white'
                      : 'text-[#C8DBD0] hover:bg-[#194E37] hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </button>
              ))}
            </nav>

            <div className="border-t border-white/10 px-5 py-4 text-xs text-[#B7CFC1]">
              Sample CSV data only (DS101–DS120).
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[#DCE5DE] bg-white px-4 sm:px-6 lg:px-8 h-16">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden flex h-9 w-9 items-center justify-center rounded-md text-[#1D3025] hover:bg-[#F4F8F4] cursor-pointer shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-lg font-semibold text-[#1D3025] truncate whitespace-nowrap">
                {pageMeta.title}
              </h1>
              <p className="hidden sm:block text-xs text-[#51665A] truncate">
                {pageMeta.subtitle}
              </p>
            </div>
          </div>

          {activePage !== 'assistant' && (
            <button
              type="button"
              onClick={() => handleNavigate('assistant')}
              className="inline-flex items-center gap-2 rounded-md bg-[#16834A] px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-[#126B3D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MessageSquare className="h-4 w-4" />
              <span>Ask AI Assistant</span>
            </button>
          )}
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {activePage === 'dashboard' && (
            <DashboardView
              data={dashboardData}
              loading={loading}
              error={error}
              onRetry={() => void loadData()}
              onNavigate={handleNavigate}
              onSelectStudent={setSelectedStudent}
            />
          )}

          {activePage === 'students' && (
            <StudentsView
              students={dashboardData?.students ?? []}
              loading={loading}
              error={error}
              onRetry={() => void loadData()}
              onSelectStudent={setSelectedStudent}
            />
          )}

          {activePage === 'assistant' && (
            <AssistantView
              queuedPrompt={queuedPrompt}
              onConsumeQueuedPrompt={() => setQueuedPrompt(null)}
              onSelectStudent={setSelectedStudent}
              agentMode={systemStatus?.agent_mode ?? 'Local rule-based tool agent'}
            />
          )}

          {activePage === 'attendance' && (
            <AttendanceReportView onAskAI={handleAskAI} />
          )}
        </main>
      </div>

      <StudentDetailDrawer
        student={selectedStudent}
        onClose={() => setSelectedStudent(null)}
        onAskAI={handleAskAI}
      />
    </div>
  );
}
