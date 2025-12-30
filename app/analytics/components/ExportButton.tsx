'use client';

import { TicketAnalytics } from '@/lib/ticket-analytics';

interface ExportButtonProps {
  analytics: TicketAnalytics;
  filename?: string;
}

export function ExportButton({ analytics, filename }: ExportButtonProps) {
  const exportToCSV = () => {
    const rows: string[][] = [
      ['Ticket Analytics Report'],
      ['Generated:', new Date().toISOString()],
      [''],
      ['Key Metrics'],
      ['Total Tickets', analytics.total.toString()],
      ['Assigned', analytics.assignedCount.toString()],
      ['Unassigned', analytics.unassignedCount.toString()],
      ['Average Age (days)', analytics.averageAge.toString()],
      ['Median Age (days)', analytics.performance.medianAge.toString()],
      ['P95 Age (days)', analytics.performance.p95Age.toString()],
      [''],
      ['By Status'],
      ...Object.entries(analytics.byStatus).map(([status, count]) => [status, count.toString()]),
      [''],
      ['By Priority'],
      ...Object.entries(analytics.byPriority).map(([priority, count]) => [priority, count.toString()]),
      [''],
      ['By Product'],
      ...Object.entries(analytics.byProduct).map(([product, count]) => [product, count.toString()]),
      [''],
      ['By Month'],
      ['Month', 'Count'],
      ...analytics.byMonth.map((m) => [m.month, m.count.toString()]),
      [''],
      ['Top Tags'],
      ['Tag', 'Count'],
      ...analytics.topTags.map((t) => [t.tag, t.count.toString()]),
      [''],
      ['Insights'],
      ...analytics.insights.map((insight) => [insight]),
      [''],
      ['Anomalies'],
      ...analytics.anomalies.map((anomaly) => [anomaly]),
    ];

    const csv = rows.map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || `analytics-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <button
      onClick={exportToCSV}
      style={{
        padding: '0.5rem 1rem',
        backgroundColor: '#4caf50',
        color: 'white',
        border: 'none',
        borderRadius: '4px',
        cursor: 'pointer',
        fontSize: '0.9rem',
        fontWeight: '500',
      }}
    >
      📥 Export CSV
    </button>
  );
}



