import { NextRequest, NextResponse } from 'next/server';
import { ZendeskTicket } from '@/types/zendesk';
import { analyzeTickets, compareAnalytics } from '@/lib/ticket-analytics';

/**
 * API Route: GET /api/zendesk/analytics
 * 
 * Generates analytics and trends for Zendesk tickets.
 * 
 * Query parameters:
 * - year: Filter by year (default: 'all')
 * - startDate: Start date in ISO format (YYYY-MM-DD)
 * - endDate: End date in ISO format (YYYY-MM-DD)
 * - period: 'month', 'quarter', 'year', 'custom' (default: 'year')
 * - compare: 'true' to include comparison with previous period
 * 
 * Returns comprehensive analytics including:
 * - Ticket counts by status, priority, product, type, month, source, region
 * - Assignment statistics
 * - Age metrics and performance indicators
 * - Trends and growth patterns
 * - Top tags
 * - Actionable insights and anomalies
 * - Comparison data (if compare=true)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const year = searchParams.get('year') || 'all';
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const period = searchParams.get('period') || 'year';
    const compare = searchParams.get('compare') === 'true';

    // Fetch tickets from the open-tickets endpoint
    const baseUrl = request.nextUrl.origin;
    const response = await fetch(`${baseUrl}/api/zendesk/open-tickets`, {
      cache: 'no-store', // Always fetch fresh data
    });

    if (!response.ok) {
      throw new Error('Failed to fetch tickets');
    }

    let tickets: ZendeskTicket[] = await response.json();

    // Determine date range
    let start: Date | undefined;
    let end: Date | undefined;

    if (startDate && endDate) {
      start = new Date(startDate);
      end = new Date(endDate);
      end.setHours(23, 59, 59, 999); // Include full end date
    } else if (period === 'month') {
      const now = new Date();
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      start = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (period === 'quarter') {
      const now = new Date();
      const quarter = Math.floor(now.getMonth() / 3);
      end = new Date(now.getFullYear(), (quarter + 1) * 3, 0);
      start = new Date(now.getFullYear(), quarter * 3, 1);
    } else if (period === 'year' || year !== 'all') {
      const yearNum = year !== 'all' ? parseInt(year) : new Date().getFullYear();
      if (isNaN(yearNum)) {
        return NextResponse.json(
          { error: 'Invalid year parameter' },
          { status: 400 }
        );
      }
      end = new Date(yearNum, 11, 31, 23, 59, 59, 999);
      start = new Date(yearNum, 0, 1);
    }

    // Filter tickets by date range
    if (start && end) {
      tickets = tickets.filter((ticket) => {
        const created = new Date(ticket.created_at);
        return created >= start! && created <= end!;
      });
    } else if (year !== 'all') {
      const yearNum = parseInt(year);
      if (isNaN(yearNum)) {
        return NextResponse.json(
          { error: 'Invalid year parameter' },
          { status: 400 }
        );
      }
      tickets = tickets.filter((ticket) => {
        const date = new Date(ticket.created_at);
        return date.getFullYear() === yearNum;
      });
      const yearNumParsed = parseInt(year);
      end = new Date(yearNumParsed, 11, 31, 23, 59, 59, 999);
      start = new Date(yearNumParsed, 0, 1);
    }

    // Analyze current period
    const analytics = analyzeTickets(tickets, start, end);

    // If comparison requested, analyze previous period
    let comparison = null;
    if (compare && start && end) {
      const periodLength = end.getTime() - start.getTime();
      const previousEnd = new Date(start.getTime() - 1);
      const previousStart = new Date(previousEnd.getTime() - periodLength);

      const previousTickets = tickets.filter((ticket) => {
        const created = new Date(ticket.created_at);
        return created >= previousStart && created <= previousEnd;
      });

      const previousAnalytics = analyzeTickets(previousTickets, previousStart, previousEnd);
      comparison = compareAnalytics(analytics, previousAnalytics);
    }

    return NextResponse.json(
      {
        ...analytics,
        comparison,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error generating analytics:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
