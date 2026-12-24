import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  MinusCircle,
  Send,
  Trash2,
  Wrench,
} from 'lucide-react';
import type { ChatResponse, StudentRecord } from '../types/student.ts';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  response?: ChatResponse;
  timestamp: string;
}

const SUGGESTED_QUESTIONS = [
  'Show details of DS101.',
  'What is DS101 attendance?',
  'Who is below 75% attendance, and what are their marks?',
  'What is DS114 attendance?',
  'Show details of DS999.',
  'What is the weather tomorrow?',
];

const INITIAL_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Ask me about any student record, attendance percentage, or students strictly below an attendance threshold. Every response is retrieved directly from the backend CSV tools—no invented records.',
  timestamp: 'Ready',
};

interface AssistantViewProps {
  queuedPrompt: string | null;
  onConsumeQueuedPrompt: () => void;
  onSelectStudent: (student: StudentRecord) => void;
  agentMode: string;
}

export function AssistantView({
  queuedPrompt,
  onConsumeQueuedPrompt,
  onSelectStudent,
  agentMode,
}: AssistantViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [expandedTraces, setExpandedTraces] = useState<Record<string, boolean>>({});
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: now,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/chat/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
      });

      const payload: ChatResponse = await res.json();
      const assistantMsg: ChatMessage = {
        id: `bot-${Date.now()}`,
        role: 'assistant',
        content: payload.answer || 'No response received from backend agent.',
        response: payload,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: 'Unable to reach the backend API. No fabricated student data was generated.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (queuedPrompt) {
      void sendMessage(queuedPrompt);
      onConsumeQueuedPrompt();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queuedPrompt]);

  const handleClear = () => {
    setMessages([INITIAL_MESSAGE]);
    setExpandedTraces({});
  };

  const toggleTrace = (id: string) => {
    setExpandedTraces((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderStructuredData = (response: ChatResponse) => {
    if (!response.data) return null;

    if (response.data.type === 'student') {
      const s = response.data.student;
      const isBelow = s.attendance_status === 'Below 75%';
      const isExact = s.attendance_status === 'Exactly 75%';
      const subjects = [
        { label: 'Data Structures', marks: s.subject_1_marks },
        { label: 'Machine Learning', marks: s.subject_2_marks },
        { label: 'Database Systems', marks: s.subject_3_marks },
        { label: 'Statistics', marks: s.subject_4_marks },
        { label: 'Python Programming', marks: s.subject_5_marks },
      ];

      return (
        <div className="mt-3 rounded-lg border border-[#DCE5DE] bg-[#F8FBF8] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#DCE5DE]">
            <div>
              <p className="font-mono text-xs text-[#51665A]">{s.roll_no}</p>
              <h4 className="text-sm font-semibold text-[#1D3025]">{s.student_name}</h4>
              <p className="text-xs text-[#51665A]">{s.department} · {s.semester}</p>
            </div>
            <div className="text-right">
              <p className={`font-mono text-lg font-semibold tabular-nums ${isBelow ? 'text-[#DC6B45]' : 'text-[#1D3025]'}`}>
                {s.attendance_percentage.toFixed(1)}%
              </p>
              <p className={`inline-flex items-center gap-1 text-xs font-medium ${isBelow ? 'text-[#B84F2D]' : isExact ? 'text-[#51665A]' : 'text-[#16834A]'}`}>
                {isBelow ? <AlertTriangle className="h-3 w-3" /> : isExact ? <MinusCircle className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
                <span>{s.attendance_status}</span>
              </p>
            </div>
          </div>

          <div className="divide-y divide-[#EDF2EE]">
            {subjects.map((sub) => (
              <div key={sub.label} className="flex items-center justify-between px-4 py-2 text-xs">
                <span className="text-[#1D3025]">{sub.label}</span>
                <span className="font-mono font-medium tabular-nums text-[#1D3025]">{sub.marks} / 100</span>
              </div>
            ))}
            <div className="flex items-center justify-between px-4 py-2.5 bg-white text-xs font-semibold">
              <span className="text-[#1D3025]">Total Marks ({s.percentage_score}%)</span>
              <span className="font-mono tabular-nums text-[#16834A]">{s.total_marks} / 500</span>
            </div>
          </div>

          <div className="px-4 py-2 border-t border-[#DCE5DE] bg-white flex justify-end">
            <button
              type="button"
              onClick={() => onSelectStudent(s)}
              className="text-xs font-medium text-[#16834A] hover:underline cursor-pointer"
            >
              Open full profile
            </button>
          </div>
        </div>
      );
    }

    if (response.data.type === 'attendance') {
      const a = response.data;
      const isBelow = a.attendance_status === 'Below 75%';
      const isExact = a.attendance_status === 'Exactly 75%';
      return (
        <div className="mt-3 rounded-lg border border-[#DCE5DE] bg-[#F8FBF8] px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-[#51665A]">{a.roll_no}</p>
            <p className="text-sm font-semibold text-[#1D3025]">{a.student_name}</p>
            <p className="text-xs text-[#51665A]">{a.department} · {a.semester}</p>
          </div>
          <div className="text-right">
            <p className={`font-mono text-2xl font-semibold tabular-nums ${isBelow ? 'text-[#DC6B45]' : 'text-[#1D3025]'}`}>
              {a.attendance_percentage.toFixed(1)}%
            </p>
            <p className={`inline-flex items-center gap-1 text-xs font-medium ${isBelow ? 'text-[#B84F2D]' : isExact ? 'text-[#51665A]' : 'text-[#16834A]'}`}>
              {isBelow ? <AlertTriangle className="h-3.5 w-3.5" /> : isExact ? <MinusCircle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              <span>{a.attendance_status}</span>
            </p>
          </div>
        </div>
      );
    }

    if (response.data.type === 'below_attendance') {
      const { threshold, students, excluded_at_boundary } = response.data;
      return (
        <div className="mt-3 space-y-2">
          {students.length > 0 && (
            <div className="rounded-lg border border-[#DCE5DE] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#DCE5DE] bg-[#F8FBF8] text-[#51665A]">
                    <th className="px-3.5 py-2.5 font-medium">Roll no</th>
                    <th className="px-3.5 py-2.5 font-medium">Student name</th>
                    <th className="px-3.5 py-2.5 text-right font-medium">Attendance</th>
                    <th className="px-3.5 py-2.5 text-right font-medium">Shortfall</th>
                    <th className="px-3.5 py-2.5 text-right font-medium">Total marks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2EE]">
                  {students.map((s) => (
                    <tr key={s.roll_no}>
                      <td className="px-3.5 py-2 font-mono font-medium text-[#1D3025] whitespace-nowrap">{s.roll_no}</td>
                      <td className="px-3.5 py-2 text-[#1D3025] whitespace-nowrap">{s.student_name}</td>
                      <td className="px-3.5 py-2 text-right font-mono font-semibold text-[#DC6B45] tabular-nums whitespace-nowrap">
                        {s.attendance_percentage.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2 text-right font-mono text-[#B84F2D] tabular-nums whitespace-nowrap">
                        -{s.deficit_percentage.toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2 text-right font-mono tabular-nums text-[#1D3025] whitespace-nowrap">
                        {s.total_marks} / 500
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {excluded_at_boundary.length > 0 && (
            <p className="text-xs text-[#51665A]">
              Excluded at exact {threshold}% boundary:{' '}
              <span className="font-mono text-[#1D3025]">
                {excluded_at_boundary.map((s) => `${s.roll_no} (${s.student_name})`).join(', ')}
              </span>
            </p>
          )}
        </div>
      );
    }

    if (response.data.type === 'summary') {
      const s = response.data.summary;
      return (
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-lg border border-[#DCE5DE] bg-[#F8FBF8] p-3.5">
          <div>
            <p className="text-[11px] text-[#51665A]">Total students</p>
            <p className="font-mono text-lg font-semibold tabular-nums text-[#1D3025]">{s.total_students}</p>
          </div>
          <div>
            <p className="text-[11px] text-[#51665A]">Avg marks</p>
            <p className="font-mono text-lg font-semibold tabular-nums text-[#1D3025]">{s.average_marks}</p>
          </div>
          <div>
            <p className="text-[11px] text-[#51665A]">Avg attendance</p>
            <p className="font-mono text-lg font-semibold tabular-nums text-[#1D3025]">{s.average_attendance}%</p>
          </div>
          <div>
            <p className="text-[11px] text-[#51665A]">Below 75%</p>
            <p className="font-mono text-lg font-semibold tabular-nums text-[#DC6B45]">{s.below_75_count}</p>
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
      <div className="lg:col-span-3 flex flex-col rounded-lg border border-[#DCE5DE] bg-white overflow-hidden min-h-[600px] max-h-[calc(100vh-148px)]">
        <div className="flex items-center justify-between gap-4 border-b border-[#DCE5DE] px-5 py-3.5 bg-[#F8FBF8]">
          <div>
            <h2 className="text-sm font-semibold text-[#1D3025]">Tool-calling student agent</h2>
            <p className="text-xs text-[#51665A]">{agentMode} · Grounded strictly in students.csv</p>
          </div>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#C3D2C7] bg-white px-3 py-1.5 text-xs font-medium text-[#1D3025] hover:bg-[#F4F8F4] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear chat</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[92%] sm:max-w-[82%] rounded-lg px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#123D2A] text-white'
                    : 'bg-[#FFFFFF] border border-[#DCE5DE] text-[#1D3025]'
                }`}
              >
                <p>{msg.content}</p>
                {msg.response && renderStructuredData(msg.response)}

                {msg.response && msg.response.trace && (
                  <div className="mt-3 pt-2.5 border-t border-[#EDF2EE]">
                    <button
                      type="button"
                      onClick={() => toggleTrace(msg.id)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#51665A] hover:text-[#1D3025] cursor-pointer"
                    >
                      <Wrench className="h-3 w-3" />
                      <span>
                        Tool:{' '}
                        <span className="font-mono text-[#1D3025]">
                          {msg.response.trace.tool_name}
                          {Object.keys(msg.response.trace.arguments).length > 0
                            ? `(${Object.values(msg.response.trace.arguments)
                                .map((v) => (typeof v === 'string' ? `"${v}"` : v))
                                .join(', ')})`
                            : '()'}
                        </span>
                      </span>
                      {expandedTraces[msg.id] ? (
                        <ChevronUp className="h-3 w-3" />
                      ) : (
                        <ChevronDown className="h-3 w-3" />
                      )}
                    </button>

                    {expandedTraces[msg.id] && (
                      <div className="mt-2 rounded bg-[#F4F8F4] px-3 py-2 font-mono text-[11px] text-[#51665A] space-y-0.5">
                        <div>intent: {msg.response.trace.intent}</div>
                        <div>tool_name: {msg.response.trace.tool_name}</div>
                        <div>arguments: {JSON.stringify(msg.response.trace.arguments)}</div>
                        <div>result_status: {msg.response.trace.result_status}</div>
                        <div>verified_from_csv: {String(msg.response.trace.verified_from_csv)}</div>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <span className="mt-1 text-[11px] text-[#6D8276] px-1">
                {msg.role === 'user' ? 'You' : 'StudentMate AI'} · {msg.timestamp}
              </span>
            </div>
          ))}

          {loading && (
            <div className="flex items-start">
              <div className="inline-flex items-center gap-2 rounded-lg border border-[#DCE5DE] bg-[#F8FBF8] px-4 py-3 text-sm text-[#51665A]">
                <Loader2 className="h-4 w-4 animate-spin text-[#16834A]" />
                <span>Executing backend CSV tool...</span>
              </div>
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="border-t border-[#DCE5DE] bg-[#F8FBF8] p-4 flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about DS101 details, DS114 attendance, or students below 75%..."
            aria-label="Ask StudentMate AI a question"
            className="flex-1 rounded-md border border-[#C3D2C7] bg-white px-4 py-2.5 text-sm text-[#1D3025] placeholder:text-[#6D8276] focus:border-[#16834A] focus:outline-none transition-colors"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-2 rounded-md bg-[#16834A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#126B3D] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="h-4 w-4" />
            <span>Send</span>
          </button>
        </form>
      </div>

      <aside className="space-y-4">
        <div className="rounded-lg border border-[#DCE5DE] bg-white p-4">
          <h3 className="text-sm font-semibold text-[#1D3025]">Suggested questions</h3>
          <p className="mt-1 text-xs text-[#51665A]">Click any prompt to test real tool routing.</p>
          <div className="mt-3 flex flex-col gap-2">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => void sendMessage(q)}
                className="text-left rounded-md border border-[#DCE5DE] bg-[#F8FBF8] px-3 py-2 text-xs text-[#1D3025] hover:border-[#16834A] hover:bg-[#EDF6F0] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-[#DCE5DE] bg-white p-4">
          <h3 className="text-sm font-semibold text-[#1D3025]">Available backend tools</h3>
          <ul className="mt-2.5 space-y-2 text-xs text-[#51665A]">
            <li>
              <span className="font-mono font-medium text-[#1D3025]">get_student(roll_no)</span>
              <p className="mt-0.5">Returns complete marks and record details, or NOT FOUND.</p>
            </li>
            <li className="pt-2 border-t border-[#EDF2EE]">
              <span className="font-mono font-medium text-[#1D3025]">get_attendance(roll_no)</span>
              <p className="mt-0.5">Returns exact attendance percentage from CSV.</p>
            </li>
            <li className="pt-2 border-t border-[#EDF2EE]">
              <span className="font-mono font-medium text-[#1D3025]">list_below_attendance(percent)</span>
              <p className="mt-0.5">Lists students strictly below the threshold with marks.</p>
            </li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
