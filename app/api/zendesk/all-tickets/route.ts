import { NextRequest, NextResponse } from 'next/server';
import { ZendeskRawTicket } from '@/types/zendesk';
import {
  ensureZendeskEnv,
  getZendeskBaseUrl,
  getZendeskAuthHeader,
  mapZendeskTicketToUI,
} from '@/lib/zendesk';

export const dynamic = 'force-dynamic';

/**
 * API Route: GET /api/zendesk/all-tickets
 * 
 * Fetches ALL tickets (open + resolved/closed) for comprehensive intelligence analysis.
 * This is different from /api/zendesk/open-tickets which only fetches open tickets.
 * 
 * Uses Tickets API endpoint and fetches all tickets regardless of status.
 * 
 * Environment variables required:
 * - ZENDESK_SUBDOMAIN: Your Zendesk subdomain
 * - ZENDESK_EMAIL: Your Zendesk account email
 * - ZENDESK_API_TOKEN: Your Zendesk API token
 * 
 * @param request - Next.js request object
 * @returns JSON response with array of all tickets
 */
export async function GET(request: NextRequest) {
  try {
    const config = ensureZendeskEnv();
    const authHeader = getZendeskAuthHeader(config.email, config.apiToken);
    const baseUrl = getZendeskBaseUrl(config.subdomain);
    
    const allTickets: ZendeskRawTicket[] = [];
    const perPage = 100;
    let nextPageUrl: string | null = `${baseUrl}/api/v2/tickets.json?per_page=${perPage}&sort_by=created_at&sort_order=desc`;
    let pageCount = 0;
    const maxPages = 100; // Zendesk limit: 100 pages (10,000 tickets) for offset pagination
    
    while (nextPageUrl && pageCount < maxPages) {
      pageCount++;
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      let response;
      try {
        response = await fetch(nextPageUrl, {
          method: 'GET',
          headers: { ...authHeader, 'Content-Type': 'application/json' },
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
      } catch (fetchError: any) {
        clearTimeout(timeoutId);
        if (fetchError.name === 'AbortError') {
          return NextResponse.json(
            { error: 'Request timeout', details: 'Zendesk API request timed out' },
            { status: 504 }
          );
        }
        throw fetchError;
      }

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Zendesk API error on page ${pageCount}:`, errorText);
        
        // If we hit pagination limit, return what we have so far
        if (response.status === 400 && errorText.includes('InvalidPaginationDepth')) {
          console.warn(`⚠️ Hit Zendesk pagination limit at page ${pageCount}. Returning ${allTickets.length} tickets fetched so far.`);
          break; // Exit loop and return what we have
        }
        
        return NextResponse.json(
          {
            error: 'Failed to fetch tickets from Zendesk',
            details: `Zendesk API returned ${response.status}: ${errorText}`,
          },
          { status: response.status }
        );
      }

      const data: any = await response.json();
      if (data.tickets && data.tickets.length > 0) {
        allTickets.push(...data.tickets);
      }

      nextPageUrl = data.next_page || null;
      if (!data.tickets || data.tickets.length === 0) break;
    }

    const cleanedTickets = allTickets.map((rawTicket: ZendeskRawTicket) =>
      mapZendeskTicketToUI(rawTicket, config.subdomain)
    );

    if (pageCount >= maxPages) {
      console.warn(`⚠️ Reached maximum page limit (${maxPages}). There may be more tickets. Consider using cursor pagination for larger datasets.`);
    } else {
      console.log(`✅ Fetched ${pageCount} pages, found ${allTickets.length} total tickets`);
    }
    
    if (allTickets.length === 0) {
      return NextResponse.json(
        { error: 'No tickets found', details: 'No tickets were returned from Zendesk API' },
        { status: 404 }
      );
    }

    return NextResponse.json(cleanedTickets, { status: 200 });
  } catch (error) {
    console.error('Error fetching all tickets:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

