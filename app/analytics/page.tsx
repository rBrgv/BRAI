'use client';

import { useState, useEffect, useMemo } from 'react';
import { TicketAnalytics, ComparisonAnalytics } from '@/lib/ticket-analytics';
import {
  StatusChart,
  MonthlyTrendChart,
  ProductChart,
  PriorityChart,
  DayOfWeekChart,
  HourOfDayChart,
  GrowthChart,
} from './components/Charts';
import { ExportButton } from './components/ExportButton';

type PeriodType = 'year' | 'month' | 'quarter' | 'custom';

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState<TicketAnalytics | null>(null);
  const [comparison, setComparison] = useState<ComparisonAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedYear, setSelectedYear] = useState('2025');
  const [period, setPeriod] = useState<PeriodType>('year');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [compareWithPrevious, setCompareWithPrevious] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<{ type: string; value: string } | null>(null);
  const [visibleWidgets, setVisibleWidgets] = useState({
    statusChart: true,
    monthlyTrend: true,
    productChart: true,
    priorityChart: true,
    dayOfWeek: true,
    hourOfDay: true,
    growthChart: true,
    topTags: true,
    comparison: true,
  });

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        setLoading(true);
        setError(null);

        const params = new URLSearchParams();
        if (period === 'custom' && startDate && endDate) {
          params.append('startDate', startDate);
          params.append('endDate', endDate);
          params.append('period', 'custom');
        } else if (period !== 'custom') {
          params.append('period', period);
          if (period === 'year' && selectedYear !== 'all') {
            params.append('year', selectedYear);
          }
        }

        if (compareWithPrevious) {
          params.append('compare', 'true');
        }

        const response = await fetch(`/api/zendesk/analytics?${params.toString()}`);
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.details || errorData.error || 'Failed to fetch analytics');
        }

        const data = await response.json();
        setAnalytics(data);
        setComparison(data.comparison || null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An unknown error occurred');
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, [selectedYear, period, startDate, endDate, compareWithPrevious]);

  // Auto-refresh
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      // Trigger a re-fetch by updating a dummy state or calling the fetch directly
      const params = new URLSearchParams();
      if (period === 'custom' && startDate && endDate) {
        params.append('startDate', startDate);
        params.append('endDate', endDate);
        params.append('period', 'custom');
      } else if (period !== 'custom') {
        params.append('period', period);
        if (period === 'year' && selectedYear !== 'all') {
          params.append('year', selectedYear);
        }
      }
      if (compareWithPrevious) {
        params.append('compare', 'true');
      }
      fetch(`/api/zendesk/analytics?${params.toString()}`)
        .then(res => res.json())
        .then(data => {
          setAnalytics(data);
          setComparison(data.comparison || null);
        })
        .catch(err => console.error('Auto-refresh error:', err));
    }, 5 * 60 * 1000); // Every 5 minutes
    return () => clearInterval(interval);
  }, [autoRefresh, selectedYear, period, startDate, endDate, compareWithPrevious]);

  // Initialize date range for current year
  useEffect(() => {
    if (period === 'custom' && !startDate && !endDate) {
      const now = new Date();
      const yearStart = new Date(now.getFullYear(), 0, 1);
      const yearEnd = new Date(now.getFullYear(), 11, 31);
      setStartDate(yearStart.toISOString().split('T')[0]);
      setEndDate(yearEnd.toISOString().split('T')[0]);
    }
  }, [period, startDate, endDate]);

  // Prepare chart data (must be before conditional returns to follow Rules of Hooks)
  const statusChartData = useMemo(() => {
    if (!analytics) return [];
    return Object.entries(analytics.byStatus)
      .map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }))
      .sort((a, b) => b.value - a.value);
  }, [analytics?.byStatus]);

  const monthlyChartData = useMemo(() => {
    if (!analytics) return [];
    return analytics.byMonth.map((m) => ({ month: m.month, count: m.count }));
  }, [analytics?.byMonth]);

  const growthChartData = useMemo(() => {
    if (!analytics) return [];
    return analytics.trends.monthlyGrowth;
  }, [analytics?.trends.monthlyGrowth]);

  if (loading && !analytics) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <p>Loading analytics...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: '2rem' }}>
        <h2 style={{ color: 'red' }}>Error</h2>
        <p>{error}</p>
        <button 
          onClick={() => {
            const params = new URLSearchParams();
            if (period === 'custom' && startDate && endDate) {
              params.append('startDate', startDate);
              params.append('endDate', endDate);
              params.append('period', 'custom');
            } else if (period !== 'custom') {
              params.append('period', period);
              if (period === 'year' && selectedYear !== 'all') {
                params.append('year', selectedYear);
              }
            }
            if (compareWithPrevious) {
              params.append('compare', 'true');
            }
            fetch(`/api/zendesk/analytics?${params.toString()}`)
              .then(res => res.json())
              .then(data => {
                setAnalytics(data);
                setComparison(data.comparison || null);
                setError(null);
              })
              .catch(err => setError(err.message));
          }}
          style={{ marginTop: '1rem', padding: '0.5rem 1rem' }}
        >
          Retry
        </button>
      </div>
    );
  }

  if (!analytics) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <p>No analytics data available</p>
      </div>
    );
  }

  return (
    <div style={{ padding: '2rem', maxWidth: '1600px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <h1 style={{ fontSize: '2rem', margin: 0 }}>Ticket Analytics Dashboard</h1>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <ExportButton analytics={analytics} />
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
            />
            Auto-refresh (5min)
          </label>
        </div>
      </div>

      {/* Filters */}
      <div style={{ marginBottom: '2rem', padding: '1.5rem', backgroundColor: '#f5f5f5', borderRadius: '8px', display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'end' }}>
        <div>
          <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.25rem', color: '#666' }}>Period</label>
          <select
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value as PeriodType);
              if (e.target.value !== 'custom') {
                setStartDate('');
                setEndDate('');
              }
            }}
            style={{ padding: '0.5rem', fontSize: '0.9rem', border: '1px solid #ddd', borderRadius: '4px' }}
          >
            <option value="year">Year</option>
            <option value="quarter">Quarter</option>
            <option value="month">Month</option>
            <option value="custom">Custom Range</option>
          </select>
        </div>

        {period === 'year' && (
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.25rem', color: '#666' }}>Year</label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              style={{ padding: '0.5rem', fontSize: '0.9rem', border: '1px solid #ddd', borderRadius: '4px' }}
            >
              <option value="all">All Years</option>
              <option value="2025">2025</option>
              <option value="2024">2024</option>
              <option value="2023">2023</option>
              <option value="2022">2022</option>
            </select>
          </div>
        )}

        {period === 'custom' && (
          <>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.25rem', color: '#666' }}>Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                style={{ padding: '0.5rem', fontSize: '0.9rem', border: '1px solid #ddd', borderRadius: '4px' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.25rem', color: '#666' }}>End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                style={{ padding: '0.5rem', fontSize: '0.9rem', border: '1px solid #ddd', borderRadius: '4px' }}
              />
            </div>
          </>
        )}

        <div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
            <input
              type="checkbox"
              checked={compareWithPrevious}
              onChange={(e) => setCompareWithPrevious(e.target.checked)}
            />
            Compare with Previous Period
          </label>
        </div>

        {selectedFilter && (
          <div style={{ padding: '0.5rem 1rem', backgroundColor: '#e3f2fd', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.85rem' }}>
              Filter: {selectedFilter.type} = {selectedFilter.value}
            </span>
            <button
              onClick={() => setSelectedFilter(null)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2rem' }}
            >
              ×
            </button>
          </div>
        )}
      </div>

      {/* Key Metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        <div style={{ padding: '1.5rem', backgroundColor: '#f5f5f5', borderRadius: '8px', textAlign: 'center' }}>
          <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: '#333' }}>{analytics.total}</div>
          <div style={{ fontSize: '0.9rem', color: '#666', marginTop: '0.5rem' }}>Total Tickets</div>
        </div>
        <div style={{ padding: '1.5rem', backgroundColor: '#e3f2fd', borderRadius: '8px', textAlign: 'center' }}>
          <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: '#1976d2' }}>{analytics.assignedCount}</div>
          <div style={{ fontSize: '0.9rem', color: '#666', marginTop: '0.5rem' }}>Assigned</div>
        </div>
        <div style={{ padding: '1.5rem', backgroundColor: '#fff3e0', borderRadius: '8px', textAlign: 'center' }}>
          <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: '#f57c00' }}>{analytics.unassignedCount}</div>
          <div style={{ fontSize: '0.9rem', color: '#666', marginTop: '0.5rem' }}>Unassigned</div>
        </div>
        <div style={{ padding: '1.5rem', backgroundColor: '#f3e5f5', borderRadius: '8px', textAlign: 'center' }}>
          <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: '#7b1fa2' }}>{analytics.averageAge}</div>
          <div style={{ fontSize: '0.9rem', color: '#666', marginTop: '0.5rem' }}>Avg Age (days)</div>
        </div>
        <div style={{ padding: '1.5rem', backgroundColor: '#e8f5e9', borderRadius: '8px', textAlign: 'center' }}>
          <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: '#2e7d32' }}>{analytics.performance.medianAge}</div>
          <div style={{ fontSize: '0.9rem', color: '#666', marginTop: '0.5rem' }}>Median Age (days)</div>
        </div>
        <div style={{ padding: '1.5rem', backgroundColor: '#fff9c4', borderRadius: '8px', textAlign: 'center' }}>
          <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: '#f57f17' }}>
            {analytics.velocity.ticketsCreatedPerDay > 0 ? analytics.velocity.ticketsCreatedPerDay.toFixed(1) : '—'}
          </div>
          <div style={{ fontSize: '0.9rem', color: '#666', marginTop: '0.5rem' }}>Tickets/Day</div>
        </div>
        {analytics.health.staleTickets > 0 && (
          <div style={{ padding: '1.5rem', backgroundColor: '#ffebee', borderRadius: '8px', textAlign: 'center' }}>
            <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: '#c62828' }}>{analytics.health.staleTickets}</div>
            <div style={{ fontSize: '0.9rem', color: '#666', marginTop: '0.5rem' }}>Stale (&gt;30 days)</div>
          </div>
        )}
        {analytics.health.urgentBacklog > 0 && (
          <div style={{ padding: '1.5rem', backgroundColor: '#ffebee', borderRadius: '8px', textAlign: 'center' }}>
            <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: '#c62828' }}>{analytics.health.urgentBacklog}</div>
            <div style={{ fontSize: '0.9rem', color: '#666', marginTop: '0.5rem' }}>Urgent Tickets</div>
          </div>
        )}
      </div>

      {/* Insights and Anomalies */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
        {analytics.insights.length > 0 && (
          <div style={{ padding: '1.5rem', backgroundColor: '#e8f5e9', borderRadius: '8px', border: '1px solid #c8e6c9' }}>
            <h2 style={{ fontSize: '1.25rem', marginBottom: '1rem', color: '#2e7d32' }}>Key Insights</h2>
            <ul style={{ margin: 0, paddingLeft: '1.5rem' }}>
              {analytics.insights.map((insight, idx) => (
                <li key={idx} style={{ marginBottom: '0.5rem', fontSize: '0.95rem', color: '#388e3c' }}>
                  {insight}
                </li>
              ))}
            </ul>
          </div>
        )}

        {analytics.anomalies.length > 0 && (
          <div style={{ padding: '1.5rem', backgroundColor: '#fff3e0', borderRadius: '8px', border: '1px solid #ffcc02' }}>
            <h2 style={{ fontSize: '1.25rem', marginBottom: '1rem', color: '#e65100' }}>⚠️ Anomalies Detected</h2>
            <ul style={{ margin: 0, paddingLeft: '1.5rem' }}>
              {analytics.anomalies.map((anomaly, idx) => (
                <li key={idx} style={{ marginBottom: '0.5rem', fontSize: '0.95rem', color: '#f57c00' }}>
                  {anomaly}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Comparison Section */}
      {comparison && visibleWidgets.comparison && (
        <div style={{ marginBottom: '2rem', padding: '1.5rem', backgroundColor: '#e1f5fe', borderRadius: '8px', border: '1px solid #b3e5fc' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '1rem', color: '#0277bd' }}>Period Comparison</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            <div>
              <div style={{ fontSize: '0.85rem', color: '#666', marginBottom: '0.25rem' }}>Total Growth</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: comparison.totalGrowth >= 0 ? '#4caf50' : '#f44336' }}>
                {comparison.totalGrowth >= 0 ? '+' : ''}{comparison.totalGrowth.toFixed(1)}%
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.85rem', color: '#666', marginBottom: '0.25rem' }}>Avg Age Change</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: comparison.averageAgeChange <= 0 ? '#4caf50' : '#f44336' }}>
                {comparison.averageAgeChange >= 0 ? '+' : ''}{comparison.averageAgeChange.toFixed(1)} days
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.85rem', color: '#666', marginBottom: '0.25rem' }}>Assignment Change</div>
              <div style={{ fontSize: '0.9rem' }}>
                <div>Assigned: <span style={{ color: comparison.assignmentChange.change.assigned >= 0 ? '#4caf50' : '#f44336' }}>
                  {comparison.assignmentChange.change.assigned >= 0 ? '+' : ''}{comparison.assignmentChange.change.assigned}
                </span></div>
                <div>Unassigned: <span style={{ color: comparison.assignmentChange.change.unassigned <= 0 ? '#4caf50' : '#f44336' }}>
                  {comparison.assignmentChange.change.unassigned >= 0 ? '+' : ''}{comparison.assignmentChange.change.unassigned}
                </span></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Charts Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(500px, 1fr))', gap: '2rem', marginBottom: '2rem' }}>
        {visibleWidgets.statusChart && (
          <div style={{ padding: '1.5rem', backgroundColor: 'white', borderRadius: '8px', border: '1px solid #e0e0e0' }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', color: '#333' }}>Tickets by Status</h3>
            <StatusChart
              data={analytics.byStatus}
              onBarClick={(status) => setSelectedFilter({ type: 'status', value: status })}
            />
          </div>
        )}

        {visibleWidgets.monthlyTrend && (
          <div style={{ padding: '1.5rem', backgroundColor: 'white', borderRadius: '8px', border: '1px solid #e0e0e0' }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', color: '#333' }}>Monthly Trend</h3>
            <MonthlyTrendChart data={monthlyChartData} />
          </div>
        )}

        {visibleWidgets.productChart && (
          <div style={{ padding: '1.5rem', backgroundColor: 'white', borderRadius: '8px', border: '1px solid #e0e0e0' }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', color: '#333' }}>Tickets by Product</h3>
            <ProductChart
              data={analytics.byProduct}
              onSliceClick={(product) => setSelectedFilter({ type: 'product', value: product })}
            />
          </div>
        )}

        {visibleWidgets.priorityChart && (
          <div style={{ padding: '1.5rem', backgroundColor: 'white', borderRadius: '8px', border: '1px solid #e0e0e0' }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', color: '#333' }}>Tickets by Priority</h3>
            <PriorityChart data={analytics.byPriority} />
          </div>
        )}

        {visibleWidgets.growthChart && growthChartData.length > 0 && (
          <div style={{ padding: '1.5rem', backgroundColor: 'white', borderRadius: '8px', border: '1px solid #e0e0e0' }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', color: '#333' }}>Monthly Growth Rate</h3>
            <GrowthChart data={growthChartData} />
          </div>
        )}

        {visibleWidgets.dayOfWeek && Object.keys(analytics.distribution.byDayOfWeek).length > 0 && (
          <div style={{ padding: '1.5rem', backgroundColor: 'white', borderRadius: '8px', border: '1px solid #e0e0e0' }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', color: '#333' }}>Tickets by Day of Week</h3>
            <DayOfWeekChart data={analytics.distribution.byDayOfWeek} />
          </div>
        )}

        {visibleWidgets.hourOfDay && Object.keys(analytics.distribution.byHourOfDay).length > 0 && (
          <div style={{ padding: '1.5rem', backgroundColor: 'white', borderRadius: '8px', border: '1px solid #e0e0e0' }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', color: '#333' }}>Tickets by Hour of Day</h3>
            <HourOfDayChart data={analytics.distribution.byHourOfDay} />
          </div>
        )}

        {visibleWidgets.topTags && (
          <div style={{ padding: '1.5rem', backgroundColor: 'white', borderRadius: '8px', border: '1px solid #e0e0e0' }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', color: '#333' }}>Top Tags</h3>
            <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
              {analytics.topTags.slice(0, 20).map((tag) => (
                <div key={tag.tag} style={{ marginBottom: '0.75rem', paddingBottom: '0.75rem', borderBottom: '1px solid #f0f0f0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '0.85rem', color: '#555', wordBreak: 'break-word', flex: 1 }}>{tag.tag}</span>
                    <span style={{ fontSize: '0.85rem', fontWeight: '500', color: '#333', marginLeft: '1rem' }}>{tag.count}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Widget Visibility Toggle */}
      <details style={{ marginTop: '2rem', padding: '1rem', backgroundColor: '#f5f5f5', borderRadius: '8px' }}>
        <summary style={{ cursor: 'pointer', fontSize: '0.9rem', fontWeight: '500' }}>Customize Dashboard</summary>
        <div style={{ marginTop: '1rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.5rem' }}>
          {Object.entries(visibleWidgets).map(([key, visible]) => (
            <label key={key} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem' }}>
              <input
                type="checkbox"
                checked={visible}
                onChange={(e) => setVisibleWidgets({ ...visibleWidgets, [key]: e.target.checked })}
              />
              {key.replace(/([A-Z])/g, ' $1').replace(/^./, (str) => str.toUpperCase())}
            </label>
          ))}
        </div>
      </details>
    </div>
  );
}
