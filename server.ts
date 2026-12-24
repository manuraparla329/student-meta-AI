import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { runAgentQuery } from './server/agent.ts';
import {
  DatasetError,
  getDashboardData,
  get_attendance,
  get_student,
  list_below_attendance,
  loadStudents,
  resolveCsvPath,
} from './server/tools.ts';

const PORT = 3000;

async function startServer() {
  const app = express();
  app.use(express.json());

  // GET /api/system/status
  app.get('/api/system/status', (_req, res) => {
    const csvPath = resolveCsvPath();
    try {
      const students = loadStudents(csvPath);
      res.json({
        status: 'healthy',
        service: 'StudentMate AI',
        data_source: 'backend/data/students.csv',
        csv_available: true,
        csv_error: null,
        record_count: students.length,
        is_sample_data: true,
        agent_mode: process.env.OLLAMA_URL ? 'Ollama-ready hybrid agent' : 'Local rule-based tool agent',
        ollama_configured: Boolean(process.env.OLLAMA_URL),
        tools: ['get_student', 'get_attendance', 'list_below_attendance'],
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to read student CSV file.';
      res.status(503).json({
        status: 'error',
        service: 'StudentMate AI',
        data_source: 'backend/data/students.csv',
        csv_available: false,
        csv_error: message,
        record_count: 0,
        is_sample_data: true,
        agent_mode: 'Local rule-based tool agent',
        ollama_configured: Boolean(process.env.OLLAMA_URL),
        tools: ['get_student', 'get_attendance', 'list_below_attendance'],
      });
    }
  });

  // GET /api/dashboard
  app.get('/api/dashboard', (_req, res) => {
    try {
      res.json(getDashboardData());
    } catch (err) {
      if (err instanceof DatasetError) {
        return res.status(503).json({ status: 'error', code: err.code, message: err.message });
      }
      return res.status(500).json({ status: 'error', message: 'Unexpected server error.' });
    }
  });

  // GET /api/students
  app.get('/api/students', (req, res) => {
    try {
      let students = loadStudents();
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const sortBy = typeof req.query.sort_by === 'string' ? req.query.sort_by : 'roll_no';
      const order = req.query.order === 'desc' ? -1 : 1;

      if (search) {
        students = students.filter(
          (s) =>
            s.roll_no.toLowerCase().includes(search) ||
            s.student_name.toLowerCase().includes(search),
        );
      }

      students = [...students].sort((a, b) => {
        if (sortBy === 'total_marks') return (a.total_marks - b.total_marks) * order;
        if (sortBy === 'attendance_percentage') return (a.attendance_percentage - b.attendance_percentage) * order;
        if (sortBy === 'student_name') return a.student_name.localeCompare(b.student_name) * order;
        return a.roll_no.localeCompare(b.roll_no) * order;
      });

      res.json({
        status: 'ok',
        is_sample_data: true,
        count: students.length,
        students,
      });
    } catch (err) {
      if (err instanceof DatasetError) {
        return res.status(503).json({ status: 'error', code: err.code, message: err.message });
      }
      return res.status(500).json({ status: 'error', message: 'Unexpected server error.' });
    }
  });

  // IMPORTANT: Define before /api/students/:roll_no
  // GET /api/students/below-attendance?percent=75
  app.get('/api/students/below-attendance', (req, res) => {
    const rawPercent = req.query.percent !== undefined ? String(req.query.percent) : '75';
    const percent = Number(rawPercent);
    if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
      return res.status(400).json({
        status: 'error',
        message: 'Query parameter "percent" must be a number between 0 and 100.',
      });
    }

    try {
      const result = list_below_attendance(percent);
      return res.json(result);
    } catch (err) {
      if (err instanceof DatasetError) {
        return res.status(503).json({ status: 'error', code: err.code, message: err.message });
      }
      return res.status(500).json({ status: 'error', message: 'Unexpected server error.' });
    }
  });

  // GET /api/students/:roll_no/attendance
  app.get('/api/students/:roll_no/attendance', (req, res) => {
    try {
      const result = get_attendance(req.params.roll_no);
      if (result.status === 'not_found') {
        return res.status(404).json(result);
      }
      return res.json(result);
    } catch (err) {
      if (err instanceof DatasetError) {
        return res.status(503).json({ status: 'error', code: err.code, message: err.message });
      }
      return res.status(500).json({ status: 'error', message: 'Unexpected server error.' });
    }
  });

  // GET /api/students/:roll_no
  app.get('/api/students/:roll_no', (req, res) => {
    try {
      const result = get_student(req.params.roll_no);
      if (result.status === 'not_found') {
        return res.status(404).json(result);
      }
      return res.json(result);
    } catch (err) {
      if (err instanceof DatasetError) {
        return res.status(503).json({ status: 'error', code: err.code, message: err.message });
      }
      return res.status(500).json({ status: 'error', message: 'Unexpected server error.' });
    }
  });

  // POST /api/chat/ask
  app.post('/api/chat/ask', async (req, res) => {
    const message = typeof req.body?.message === 'string' ? req.body.message : '';
    try {
      const result = await runAgentQuery(message);
      return res.json(result);
    } catch (err) {
      if (err instanceof DatasetError) {
        return res.status(503).json({ status: 'error', code: err.code, message: err.message });
      }
      return res.status(500).json({ status: 'error', message: 'Unexpected agent error.' });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudentMate AI running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start StudentMate AI server:', err);
  process.exit(1);
});
