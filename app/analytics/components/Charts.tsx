'use client';

import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

const COLORS = {
  status: {
    open: '#4caf50',
    hold: '#ff9800',
    pending: '#2196f3',
    new: '#9e9e9e',
  },
  priority: {
    urgent: '#f44336',
    high: '#ff9800',
    normal: '#4caf50',
    low: '#9e9e9e',
    none: '#e0e0e0',
  },
  default: '#8884d8',
};

interface StatusChartProps {
  data: Record<string, number>;
  onBarClick?: (status: string) => void;
}

export function StatusChart({ data, onBarClick }: StatusChartProps) {
  const chartData = Object.entries(data)
    .map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }))
    .sort((a, b) => b.value - a.value);

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart
        data={chartData}
        onClick={(event: any) => {
          if (onBarClick && event?.activePayload?.[0]) {
            onBarClick(event.activePayload[0].payload.name.toLowerCase());
          }
        }}
        style={{ cursor: onBarClick ? 'pointer' : 'default' }}
      >
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="name" />
        <YAxis />
        <Tooltip />
        <Bar dataKey="value" fill="#8884d8" radius={[8, 8, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

interface MonthlyTrendChartProps {
  data: Array<{ month: string; count: number }>;
}

export function MonthlyTrendChart({ data }: MonthlyTrendChartProps) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="month" />
        <YAxis />
        <Tooltip />
        <Legend />
        <Line
          type="monotone"
          dataKey="count"
          stroke="#8884d8"
          strokeWidth={2}
          dot={{ r: 4 }}
          activeDot={{ r: 6 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

interface ProductChartProps {
  data: Record<string, number>;
  onSliceClick?: (product: string) => void;
}

export function ProductChart({ data, onSliceClick }: ProductChartProps) {
  const chartData = Object.entries(data)
    .map(([name, value]) => ({ name: name.toUpperCase(), value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8); // Top 8 products

  return (
    <ResponsiveContainer width="100%" height={300}>
      <PieChart>
        <Pie
          data={chartData}
          cx="50%"
          cy="50%"
          labelLine={false}
          label={(props: any) => {
            const name = props.name || '';
            const percent = props.percent || 0;
            return `${name}: ${(percent * 100).toFixed(0)}%`;
          }}
          outerRadius={80}
          fill="#8884d8"
          dataKey="value"
          onClick={(event: any) => {
            if (onSliceClick && event?.name) {
              onSliceClick(event.name.toLowerCase());
            }
          }}
          style={{ cursor: onSliceClick ? 'pointer' : 'default' }}
        >
          {chartData.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={COLORS.default} />
          ))}
        </Pie>
        <Tooltip />
      </PieChart>
    </ResponsiveContainer>
  );
}

interface PriorityChartProps {
  data: Record<string, number>;
}

export function PriorityChart({ data }: PriorityChartProps) {
  const priorityOrder: Record<string, number> = { urgent: 4, high: 3, normal: 2, low: 1, none: 0 };
  const chartData = Object.entries(data)
    .map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }))
    .sort((a, b) => (priorityOrder[b.name.toLowerCase()] || 0) - (priorityOrder[a.name.toLowerCase()] || 0));

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={chartData}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="name" />
        <YAxis />
        <Tooltip />
        <Bar dataKey="value" radius={[8, 8, 0, 0]}>
          {chartData.map((entry, index) => (
            <Cell
              key={`cell-${index}`}
              fill={COLORS.priority[entry.name.toLowerCase() as keyof typeof COLORS.priority] || COLORS.default}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

interface DayOfWeekChartProps {
  data: Record<string, number>;
}

export function DayOfWeekChart({ data }: DayOfWeekChartProps) {
  const dayOrder = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const chartData = dayOrder
    .map((day) => ({ name: day.slice(0, 3), value: data[day] || 0 }));

  return (
    <ResponsiveContainer width="100%" height={250}>
      <BarChart data={chartData}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="name" />
        <YAxis />
        <Tooltip />
        <Bar dataKey="value" fill="#9c27b0" radius={[8, 8, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

interface HourOfDayChartProps {
  data: Record<string, number>;
}

export function HourOfDayChart({ data }: HourOfDayChartProps) {
  const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0') + ':00');
  const chartData = hours.map((hour) => ({ name: hour, value: data[hour] || 0 }));

  return (
    <ResponsiveContainer width="100%" height={250}>
      <LineChart data={chartData}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} />
        <YAxis />
        <Tooltip />
        <Line type="monotone" dataKey="value" stroke="#ff9800" strokeWidth={2} dot={{ r: 3 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

interface GrowthChartProps {
  data: Array<{ month: string; growth: number; count: number }>;
}

export function GrowthChart({ data }: GrowthChartProps) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="month" />
        <YAxis />
        <Tooltip />
        <Bar dataKey="growth" radius={[8, 8, 0, 0]}>
          {data.map((entry, index) => (
            <Cell
              key={`cell-${index}`}
              fill={entry.growth >= 0 ? '#4caf50' : '#f44336'}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

