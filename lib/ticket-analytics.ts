import { ZendeskTicket } from '@/types/zendesk';
import { classifyTicket } from './ticket-classifier';

export interface TicketAnalytics {
  total: number;
  byStatus: Record<string, number>;
  byPriority: Record<string, number>;
  byProduct: Record<string, number>;
  byTicketType: Record<string, number>;
  byMonth: Array<{ month: string; monthNum: number; count: number }>;
  bySource: Record<string, number>;
  byRegion: Record<string, number>;
  bySupportLevel: Record<string, number>;
  unassignedCount: number;
  assignedCount: number;
  averageAge: number; // in days
  oldestTicket: { id: number; age: number; created_at: string };
  trends: {
    monthlyGrowth: Array<{ month: string; growth: number; count: number }>;
    statusDistribution: Record<string, number>;
    priorityDistribution: Record<string, number>;
  };
  topTags: Array<{ tag: string; count: number }>;
  insights: string[];
  // Enhanced metrics
  performance: {
    medianAge: number;
    p95Age: number;
    p99Age: number;
  };
  velocity: {
    ticketsCreatedPerDay: number;
    backlogGrowthRate: number;
  };
  distribution: {
    byDayOfWeek: Record<string, number>;
    byHourOfDay: Record<string, number>;
    byWeek: Array<{ week: string; count: number }>;
  };
  health: {
    staleTickets: number; // tickets older than 30 days
    veryStaleTickets: number; // tickets older than 90 days
    urgentBacklog: number;
    highPriorityBacklog: number;
  };
  anomalies: string[];
  period: {
    startDate: string;
    endDate: string;
    days: number;
  };
}

export interface ComparisonAnalytics {
  totalGrowth: number;
  statusChanges: Record<string, {
    current: number;
    previous: number;
    change: number;
    changePercent: number;
  }>;
  productChanges: Record<string, {
    current: number;
    previous: number;
    change: number;
    changePercent: number;
  }>;
  averageAgeChange: number;
  assignmentChange: {
    current: { assigned: number; unassigned: number };
    previous: { assigned: number; unassigned: number };
    change: { assigned: number; unassigned: number };
  };
}

export function analyzeTickets(
  tickets: ZendeskTicket[],
  startDate?: Date,
  endDate?: Date
): TicketAnalytics {
  const now = new Date();
  const analytics: TicketAnalytics = {
    total: tickets.length,
    byStatus: {},
    byPriority: {},
    byProduct: {},
    byTicketType: {},
    byMonth: [],
    bySource: {},
    byRegion: {},
    bySupportLevel: {},
    unassignedCount: 0,
    assignedCount: 0,
    averageAge: 0,
    oldestTicket: { id: 0, age: 0, created_at: '' },
    trends: {
      monthlyGrowth: [],
      statusDistribution: {},
      priorityDistribution: {},
    },
    topTags: [],
    insights: [],
    performance: {
      medianAge: 0,
      p95Age: 0,
      p99Age: 0,
    },
    velocity: {
      ticketsCreatedPerDay: 0,
      backlogGrowthRate: 0,
    },
    distribution: {
      byDayOfWeek: {},
      byHourOfDay: {},
      byWeek: [],
    },
    health: {
      staleTickets: 0,
      veryStaleTickets: 0,
      urgentBacklog: 0,
      highPriorityBacklog: 0,
    },
    anomalies: [],
    period: {
      startDate: startDate?.toISOString() || '',
      endDate: endDate?.toISOString() || '',
      days: startDate && endDate ? Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) : 0,
    },
  };

  // Initialize month array
  const monthCounts: Record<string, number> = {};
  const weekCounts: Record<string, number> = {};
  const dayOfWeekCounts: Record<string, number> = {};
  const hourOfDayCounts: Record<string, number> = {};
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 
                      'July', 'August', 'September', 'October', 'November', 'December'];
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  
  // Tag frequency
  const tagCounts: Record<string, number> = {};
  
  // Age tracking
  const ages: number[] = [];
  let totalAge = 0;
  let oldestAge = 0;
  let oldestTicket: ZendeskTicket | null = null as ZendeskTicket | null;

  tickets.forEach((ticket) => {
    // Status
    const status = ticket.status || 'unknown';
    analytics.byStatus[status] = (analytics.byStatus[status] || 0) + 1;

    // Priority
    const priority = ticket.priority || 'none';
    analytics.byPriority[priority] = (analytics.byPriority[priority] || 0) + 1;

    // Classification
    const classification = classifyTicket(ticket);
    const product = classification.product || 'unknown';
    const ticketType = classification.ticketType || 'unknown';
    const source = classification.source || 'unknown';
    const region = classification.region || 'unknown';
    const supportLevel = classification.supportLevel || 'unknown';

    analytics.byProduct[product] = (analytics.byProduct[product] || 0) + 1;
    analytics.byTicketType[ticketType] = (analytics.byTicketType[ticketType] || 0) + 1;
    analytics.bySource[source] = (analytics.bySource[source] || 0) + 1;
    if (region !== 'unknown') {
      analytics.byRegion[region] = (analytics.byRegion[region] || 0) + 1;
    }
    analytics.bySupportLevel[supportLevel] = (analytics.bySupportLevel[supportLevel] || 0) + 1;

    // Date analysis
    const date = new Date(ticket.created_at);
    
    // Month
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    monthCounts[monthKey] = (monthCounts[monthKey] || 0) + 1;
    
    // Week (ISO week)
    const weekKey = getWeekKey(date);
    weekCounts[weekKey] = (weekCounts[weekKey] || 0) + 1;
    
    // Day of week
    const dayOfWeek = dayNames[date.getDay()];
    dayOfWeekCounts[dayOfWeek] = (dayOfWeekCounts[dayOfWeek] || 0) + 1;
    
    // Hour of day
    const hour = String(date.getHours()).padStart(2, '0') + ':00';
    hourOfDayCounts[hour] = (hourOfDayCounts[hour] || 0) + 1;

    // Tags
    ticket.tags?.forEach((tag) => {
      if (!tag.includes('ehs_support_services_org')) {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      }
    });

    // Assignment
    if (ticket.assignee_id) {
      analytics.assignedCount++;
    } else {
      analytics.unassignedCount++;
    }

    // Age calculation
    const age = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    ages.push(age);
    totalAge += age;
    if (age > oldestAge) {
      oldestAge = age;
      oldestTicket = ticket;
    }
    
    // Health metrics
    if (age > 30) analytics.health.staleTickets++;
    if (age > 90) analytics.health.veryStaleTickets++;
    if (priority === 'urgent') analytics.health.urgentBacklog++;
    if (priority === 'high' || priority === 'urgent') analytics.health.highPriorityBacklog++;
  });

  // Convert month counts to array
  analytics.byMonth = Object.entries(monthCounts)
    .map(([key, count]) => {
      const [year, month] = key.split('-');
      return {
        month: monthNames[parseInt(month) - 1],
        monthNum: parseInt(month),
        count,
      };
    })
    .sort((a, b) => a.monthNum - b.monthNum);

  // Convert week counts to array
  analytics.distribution.byWeek = Object.entries(weekCounts)
    .map(([week, count]) => ({ week, count }))
    .sort((a, b) => a.week.localeCompare(b.week))
    .slice(-12); // Last 12 weeks

  // Day of week distribution
  analytics.distribution.byDayOfWeek = dayOfWeekCounts;
  
  // Hour of day distribution
  analytics.distribution.byHourOfDay = hourOfDayCounts;

  // Calculate trends
  const monthlyData = analytics.byMonth;
  analytics.trends.monthlyGrowth = monthlyData.map((current, index) => {
    const previous = index > 0 ? monthlyData[index - 1].count : 0;
    const growth = previous > 0 ? ((current.count - previous) / previous) * 100 : 0;
    return {
      month: current.month,
      growth: Math.round(growth * 10) / 10,
      count: current.count,
    };
  });

  // Status and priority distributions
  analytics.trends.statusDistribution = analytics.byStatus;
  analytics.trends.priorityDistribution = analytics.byPriority;

  // Top tags
  analytics.topTags = Object.entries(tagCounts)
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);

  // Age statistics
  if (ages.length > 0) {
    ages.sort((a, b) => a - b);
    analytics.averageAge = Math.round(totalAge / ages.length);
    analytics.performance.medianAge = ages[Math.floor(ages.length / 2)];
    analytics.performance.p95Age = ages[Math.floor(ages.length * 0.95)];
    analytics.performance.p99Age = ages[Math.floor(ages.length * 0.99)];
  }

  // Velocity metrics
  if (analytics.period.days > 0) {
    analytics.velocity.ticketsCreatedPerDay = Math.round((analytics.total / analytics.period.days) * 10) / 10;
  }
  
  // Backlog growth rate (compare first and last month)
  if (monthlyData.length >= 2) {
    const firstMonth = monthlyData[0].count;
    const lastMonth = monthlyData[monthlyData.length - 1].count;
    analytics.velocity.backlogGrowthRate = firstMonth > 0 
      ? Math.round(((lastMonth - firstMonth) / firstMonth) * 100 * 10) / 10 
      : 0;
  }

  // Oldest ticket
  if (oldestTicket) {
    analytics.oldestTicket = {
      id: oldestTicket.id,
      age: oldestAge,
      created_at: oldestTicket.created_at,
    };
  }

  // Generate insights and anomalies
  analytics.insights = generateInsights(analytics);
  analytics.anomalies = detectAnomalies(analytics);

  return analytics;
}

function getWeekKey(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

function generateInsights(analytics: TicketAnalytics): string[] {
  const insights: string[] = [];

  // Unassigned tickets
  const unassignedPct = (analytics.unassignedCount / analytics.total) * 100;
  if (unassignedPct > 20) {
    insights.push(`⚠️ ${unassignedPct.toFixed(1)}% of tickets are unassigned (${analytics.unassignedCount} tickets)`);
  }

  // Peak month
  if (analytics.byMonth.length > 0) {
    const peakMonth = analytics.byMonth.reduce((max, m) => m.count > max.count ? m : max, analytics.byMonth[0]);
    if (peakMonth) {
      insights.push(`📈 Peak month: ${peakMonth.month} with ${peakMonth.count} tickets`);
    }
  }

  // Growth trend
  if (analytics.trends.monthlyGrowth.length >= 3) {
    const recentGrowth = analytics.trends.monthlyGrowth.slice(-3);
    const avgGrowth = recentGrowth.reduce((sum, g) => sum + g.growth, 0) / recentGrowth.length;
    if (avgGrowth > 10) {
      insights.push(`📊 Average monthly growth: ${avgGrowth.toFixed(1)}% (last 3 months)`);
    } else if (avgGrowth < -10) {
      insights.push(`📉 Average monthly decline: ${Math.abs(avgGrowth).toFixed(1)}% (last 3 months)`);
    }
  }

  // Status distribution
  const holdCount = analytics.byStatus['hold'] || 0;
  const holdPct = (holdCount / analytics.total) * 100;
  if (holdPct > 30) {
    insights.push(`⏸️ ${holdPct.toFixed(1)}% of tickets are on hold (${holdCount} tickets)`);
  }

  // Priority distribution
  const urgentCount = analytics.byPriority['urgent'] || 0;
  if (urgentCount > 0) {
    insights.push(`🚨 ${urgentCount} urgent priority tickets need attention`);
  }

  // Product distribution
  const topProduct = Object.entries(analytics.byProduct)
    .sort((a, b) => b[1] - a[1])[0];
  if (topProduct) {
    insights.push(`🏆 Top product: ${topProduct[0]} (${topProduct[1]} tickets, ${((topProduct[1] / analytics.total) * 100).toFixed(1)}%)`);
  }

  // Average age
  if (analytics.averageAge > 30) {
    insights.push(`⏰ Average ticket age: ${analytics.averageAge} days`);
  }

  // Source distribution
  const emailCount = analytics.bySource['email'] || 0;
  const emailPct = (emailCount / analytics.total) * 100;
  if (emailPct > 50) {
    insights.push(`📧 ${emailPct.toFixed(1)}% of tickets come from email (${emailCount} tickets)`);
  }

  // Health metrics
  if (analytics.health.staleTickets > 0) {
    const stalePct = (analytics.health.staleTickets / analytics.total) * 100;
    insights.push(`🔴 ${stalePct.toFixed(1)}% of tickets are stale (>30 days old) - ${analytics.health.staleTickets} tickets`);
  }

  if (analytics.health.veryStaleTickets > 0) {
    insights.push(`🔴 ${analytics.health.veryStaleTickets} tickets are very stale (>90 days old) - urgent review needed`);
  }

  // Velocity
  if (analytics.velocity.ticketsCreatedPerDay > 0) {
    insights.push(`📊 Average ${analytics.velocity.ticketsCreatedPerDay} tickets created per day`);
  }

  return insights;
}

function detectAnomalies(analytics: TicketAnalytics): string[] {
  const anomalies: string[] = [];

  // Detect sudden spikes
  if (analytics.byMonth.length >= 2) {
    const recent = analytics.byMonth.slice(-2);
    if (recent.length === 2) {
      const growth = ((recent[1].count - recent[0].count) / recent[0].count) * 100;
      if (growth > 50 && recent[0].count > 10) {
        anomalies.push(`🚨 Alert: ${growth.toFixed(0)}% spike in ${recent[1].month} (${recent[0].count} → ${recent[1].count} tickets) - investigate cause`);
      }
    }
  }

  // Detect unusual patterns
  if (analytics.byMonth.length > 0) {
    const avgMonthly = analytics.total / analytics.byMonth.length;
    const outliers = analytics.byMonth.filter(m => m.count > avgMonthly * 1.5);
    if (outliers.length > 0 && avgMonthly > 10) {
      anomalies.push(`📊 Unusual activity detected in: ${outliers.map(o => o.month).join(', ')} (${outliers.length} month(s) above 150% of average)`);
    }
  }

  // Detect day-of-week anomalies
  const dayCounts = Object.values(analytics.distribution.byDayOfWeek);
  if (dayCounts.length > 0) {
    const avgDay = dayCounts.reduce((a, b) => a + b, 0) / dayCounts.length;
    const weekendDays = (analytics.distribution.byDayOfWeek['Saturday'] || 0) + (analytics.distribution.byDayOfWeek['Sunday'] || 0);
    const weekdayAvg = (analytics.total - weekendDays) / 5;
    if (weekendDays > weekdayAvg * 0.5) {
      anomalies.push(`📅 Unusual weekend activity: ${weekendDays} tickets on weekends (expected < ${Math.round(weekdayAvg * 0.3)})`);
    }
  }

  // Detect priority anomalies
  const urgentPct = ((analytics.byPriority['urgent'] || 0) / analytics.total) * 100;
  if (urgentPct > 10 && analytics.total > 50) {
    anomalies.push(`⚠️ High urgent ticket rate: ${urgentPct.toFixed(1)}% (${analytics.byPriority['urgent']} tickets) - review prioritization`);
  }

  return anomalies;
}

export function compareAnalytics(
  current: TicketAnalytics,
  previous: TicketAnalytics
): ComparisonAnalytics {
  const comparison: ComparisonAnalytics = {
    totalGrowth: previous.total > 0 
      ? ((current.total - previous.total) / previous.total) * 100 
      : 0,
    statusChanges: {},
    productChanges: {},
    averageAgeChange: current.averageAge - previous.averageAge,
    assignmentChange: {
      current: {
        assigned: current.assignedCount,
        unassigned: current.unassignedCount,
      },
      previous: {
        assigned: previous.assignedCount,
        unassigned: previous.unassignedCount,
      },
      change: {
        assigned: current.assignedCount - previous.assignedCount,
        unassigned: current.unassignedCount - previous.unassignedCount,
      },
    },
  };

  // Status changes
  const allStatuses = new Set([...Object.keys(current.byStatus), ...Object.keys(previous.byStatus)]);
  allStatuses.forEach((status) => {
    const currentCount = current.byStatus[status] || 0;
    const previousCount = previous.byStatus[status] || 0;
    comparison.statusChanges[status] = {
      current: currentCount,
      previous: previousCount,
      change: currentCount - previousCount,
      changePercent: previousCount > 0 ? ((currentCount - previousCount) / previousCount) * 100 : 0,
    };
  });

  // Product changes
  const allProducts = new Set([...Object.keys(current.byProduct), ...Object.keys(previous.byProduct)]);
  allProducts.forEach((product) => {
    const currentCount = current.byProduct[product] || 0;
    const previousCount = previous.byProduct[product] || 0;
    comparison.productChanges[product] = {
      current: currentCount,
      previous: previousCount,
      change: currentCount - previousCount,
      changePercent: previousCount > 0 ? ((currentCount - previousCount) / previousCount) * 100 : 0,
    };
  });

  return comparison;
}
