import { useEffect, useRef } from 'react';
import {
  Chart,
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  type Plugin,
} from 'chart.js';
import type { StudentRecord, SubjectAverage } from '../types/student.ts';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

const thresholdLinePlugin: Plugin<'bar'> = {
  id: 'thresholdLine75',
  afterDatasetsDraw(chart) {
    const { ctx, chartArea, scales } = chart;
    const yScale = scales.y;
    if (!yScale || !chartArea) return;
    const y = yScale.getPixelForValue(75);
    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = '#DC6B45';
    ctx.lineWidth = 1.5;
    ctx.moveTo(chartArea.left, y);
    ctx.lineTo(chartArea.right, y);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.font = '500 11px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#B84F2D';
    ctx.textAlign = 'right';
    ctx.fillText('75% threshold', chartArea.right - 2, y - 6);
    ctx.restore();
  },
};

interface AttendanceChartProps {
  students: StudentRecord[];
  onSelectStudent?: (student: StudentRecord) => void;
}

export function AttendanceChart({ students, onSelectStudent }: AttendanceChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<'bar'> | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (chartRef.current) {
      chartRef.current.destroy();
    }

    const labels = students.map((s) => s.roll_no);
    const data = students.map((s) => s.attendance_percentage);
    const colors = students.map((s) => {
      if (s.attendance_percentage < 75) return '#DC6B45';
      if (s.attendance_percentage === 75) return '#6B8B77';
      return '#16834A';
    });

    chartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Attendance %',
            data,
            backgroundColor: colors,
            borderRadius: 4,
            borderSkipped: 'bottom',
            maxBarThickness: 28,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_event, elements) => {
          if (elements.length > 0 && onSelectStudent) {
            const idx = elements[0].index;
            const student = students[idx];
            if (student) onSelectStudent(student);
          }
        },
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: {
            display: false,
          },
          tooltip: {
            backgroundColor: '#123D2A',
            titleFont: { family: '"IBM Plex Mono", monospace', size: 12, weight: 'bold' },
            bodyFont: { family: '"DM Sans", sans-serif', size: 12 },
            padding: 12,
            cornerRadius: 6,
            displayColors: false,
            callbacks: {
              title: (items) => {
                const idx = items[0]?.dataIndex ?? 0;
                const s = students[idx];
                return s ? `${s.roll_no} — ${s.student_name}` : '';
              },
              label: (item) => {
                const s = students[item.dataIndex];
                if (!s) return '';
                return [
                  `Attendance: ${s.attendance_percentage.toFixed(1)}% (${s.attendance_status})`,
                  `Total marks: ${s.total_marks} / 500 (${s.percentage_score}%)`,
                ];
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              color: '#51665A',
              font: { family: '"IBM Plex Mono", monospace', size: 10 },
              maxRotation: 45,
              minRotation: 0,
            },
            border: { color: '#DCE5DE' },
          },
          y: {
            min: 0,
            max: 105,
            grid: { color: '#EDF2EE' },
            ticks: {
              color: '#51665A',
              font: { family: '"IBM Plex Mono", monospace', size: 11 },
              stepSize: 25,
              callback: (value) => (Number(value) <= 100 ? `${value}%` : ''),
            },
            border: { display: false },
          },
        },
      },
      plugins: [thresholdLinePlugin],
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [students, onSelectStudent]);

  return (
    <div className="relative h-[280px] w-full">
      <canvas ref={canvasRef} aria-label="Attendance percentage bar chart across 20 students" />
    </div>
  );
}

interface SubjectAveragesChartProps {
  subjects: SubjectAverage[];
}

export function SubjectAveragesChart({ subjects }: SubjectAveragesChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<'bar'> | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (chartRef.current) {
      chartRef.current.destroy();
    }

    chartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: subjects.map((s) => s.label),
        datasets: [
          {
            label: 'Average marks',
            data: subjects.map((s) => s.average),
            backgroundColor: '#16834A',
            borderRadius: 4,
            maxBarThickness: 22,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#123D2A',
            titleFont: { family: '"DM Sans", sans-serif', size: 12, weight: 'bold' },
            bodyFont: { family: '"IBM Plex Mono", monospace', size: 12 },
            padding: 10,
            cornerRadius: 6,
            displayColors: false,
            callbacks: {
              label: (item) => `${Number(item.raw).toFixed(1)} / 100 average`,
            },
          },
        },
        scales: {
          x: {
            min: 0,
            max: 100,
            grid: { color: '#EDF2EE' },
            ticks: {
              color: '#51665A',
              font: { family: '"IBM Plex Mono", monospace', size: 10 },
              stepSize: 25,
            },
            border: { display: false },
          },
          y: {
            grid: { display: false },
            ticks: {
              color: '#1D3025',
              font: { family: '"DM Sans", sans-serif', size: 12, weight: 500 },
            },
            border: { color: '#DCE5DE' },
          },
        },
      },
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [subjects]);

  return (
    <div className="relative h-[280px] w-full">
      <canvas ref={canvasRef} aria-label="Average marks by subject bar chart" />
    </div>
  );
}
