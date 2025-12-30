import { NextRequest, NextResponse } from 'next/server';
import { ensureZendeskEnv, getZendeskBaseUrl, getZendeskAuthHeader } from '@/lib/zendesk';

export const dynamic = 'force-dynamic';

/**
 * API Route: GET /api/zendesk/tickets/[id]/comments
 * 
 * Fetches all comments for a specific ticket from Zendesk.
 * Comments are used to analyze resolution patterns and first-contact resolution opportunities.
 * 
 * Environment variables required:
 * - ZENDESK_SUBDOMAIN: Your Zendesk subdomain
 * - ZENDESK_EMAIL: Your Zendesk account email
 * - ZENDESK_API_TOKEN: Your Zendesk API token
 * 
 * @param request - Next.js request object
 * @param params - Route parameters containing the ticket ID
 * @returns JSON response with ticket comments
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const ticketId = parseInt(params.id, 10);
    if (isNaN(ticketId) || ticketId <= 0) {
      return NextResponse.json(
        { error: 'Invalid ticket ID', details: `Ticket ID must be a positive number, got: ${params.id}` },
        { status: 400 }
      );
    }

    const config = ensureZendeskEnv();
    const authHeader = getZendeskAuthHeader(config.email, config.apiToken);
    const baseUrl = getZendeskBaseUrl(config.subdomain);
    
    const commentsUrl = `${baseUrl}/api/v2/tickets/${ticketId}/comments.json`;
    const response = await fetch(commentsUrl, {
      method: 'GET',
      headers: { ...authHeader, 'Content-Type': 'application/json' },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Zendesk API error for ticket ${ticketId} comments:`, errorText);
      return NextResponse.json(
        { error: 'Failed to fetch comments', details: `Zendesk API returned ${response.status}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json({ comments: data.comments || [] }, { status: 200 });
  } catch (error) {
    console.error('Error fetching ticket comments:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

