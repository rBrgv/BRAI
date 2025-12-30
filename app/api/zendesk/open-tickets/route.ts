import { NextRequest, NextResponse } from 'next/server';
import { ZendeskRawTicket } from '@/types/zendesk';
import {
  ensureZendeskEnv,
  getZendeskBaseUrl,
  getZendeskAuthHeader,
  mapZendeskTicketToUI,
} from '@/lib/zendesk';

/**
 * API Route: GET /api/zendesk/open-tickets
 * 
 * Fetches all open tickets from Zendesk using the Tickets API.
 * 
 * Uses Tickets API endpoint and filters for open tickets server-side.
 * This avoids Search API response size limits.
 * 
 * This route:
 * 1. Reads Zendesk credentials from environment variables
 * 2. Constructs Basic Auth header
 * 3. Calls Zendesk Tickets API: GET /api/v2/tickets.json
 * 4. Filters results for open tickets (new, open, pending, hold)
 * 5. Fetches all pages of results (100 tickets per page)
 * 6. Maps raw Zendesk response to cleaned ticket objects
 * 7. Returns JSON array of all open tickets
 * 
 * Environment variables required:
 * - ZENDESK_SUBDOMAIN: Your Zendesk subdomain (e.g., "company")
 * - ZENDESK_EMAIL: Your Zendesk account email
 * - ZENDESK_API_TOKEN: Your Zendesk API token
 * 
 * @param request - Next.js request object
 * @returns JSON response with array of cleaned ticket objects
 */
export async function GET(request: NextRequest) {
  try {
    // Ensure all required environment variables are set
    // This throws an error if any are missing
    const config = ensureZendeskEnv();

    // Build Basic Auth header (reused for all requests)
    const authHeader = getZendeskAuthHeader(config.email, config.apiToken);

    // Collect all open tickets from all pages
    const allTickets: ZendeskRawTicket[] = [];
    const baseUrl = getZendeskBaseUrl(config.subdomain);
    const perPage = 100; // Tickets API allows up to 100 per page
    // Use sort_by=created_at&sort_order=desc to get newest tickets first
    let nextPageUrl: string | null = `${baseUrl}/api/v2/tickets.json?per_page=${perPage}&sort_by=created_at&sort_order=desc`;
    let pageCount = 0;
    const maxPages = 100; // Increased limit (10000 tickets max) to ensure we get all tickets
    
    // Open ticket statuses to filter for
    const openStatuses = ['new', 'open', 'pending', 'hold'];
    
    // Fetch tickets page by page using next_page URL (more reliable than page parameter)
    while (nextPageUrl && pageCount < maxPages) {
      pageCount++;

      // Add timeout to prevent hanging (30 seconds per request)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      let response;
      try {
        response = await fetch(nextPageUrl, {
          method: 'GET',
          headers: {
            ...authHeader,
            'Content-Type': 'application/json',
          },
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
      } catch (fetchError: any) {
        clearTimeout(timeoutId);
        if (fetchError.name === 'AbortError') {
          return NextResponse.json(
            {
              error: 'Request timeout',
              details: 'Zendesk API request timed out after 30 seconds',
            },
            { status: 504 }
          );
        }
        throw fetchError;
      }

      // Check if request was successful
      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Zendesk API error on page ${pageCount}:`, errorText);
        return NextResponse.json(
          {
            error: 'Failed to fetch tickets from Zendesk',
            details: `Zendesk API returned ${response.status}: ${errorText}`,
          },
          { status: response.status }
        );
      }

      // Parse Zendesk response
      // Tickets API returns: { tickets: [...], count: number, next_page: string | null }
      const data: any = await response.json();

      // Filter for open tickets only
      if (data.tickets && data.tickets.length > 0) {
        const openTickets = data.tickets.filter((ticket: any) => 
          openStatuses.includes(ticket.status?.toLowerCase())
        );
        allTickets.push(...openTickets);
      }

      // Update nextPageUrl for next iteration
      nextPageUrl = data.next_page || null;
      
      // If we got no tickets at all (empty page), we're done
      if (!data.tickets || data.tickets.length === 0) {
        console.log(`Empty page ${pageCount}. Stopping.`);
        break;
      }
    }

    // Map all raw Zendesk tickets to cleaned UI-friendly objects
    // This extracts only the fields we need for display
    const cleanedTickets = allTickets.map((rawTicket: ZendeskRawTicket) =>
      mapZendeskTicketToUI(rawTicket, config.subdomain)
    );

    // Safety check: if we hit max pages, log a warning
    if (pageCount >= maxPages) {
      console.warn(`⚠️ Reached maximum page limit (${maxPages}). There may be more tickets.`);
    } else {
      // Log how many pages we fetched
      console.log(`✅ Fetched ${pageCount} pages, found ${allTickets.length} open tickets`);
    }

    // Return all cleaned tickets (always return as array for UI compatibility)
    return NextResponse.json(cleanedTickets, { status: 200 });
  } catch (error) {
    // Handle environment variable errors
    if (error instanceof Error && error.message.includes('Missing Zendesk configuration')) {
      return NextResponse.json(
        {
          error: 'Missing Zendesk configuration',
          details: error.message,
        },
        { status: 500 }
      );
    }

    // Handle any unexpected errors
    console.error('Error fetching Zendesk tickets:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
