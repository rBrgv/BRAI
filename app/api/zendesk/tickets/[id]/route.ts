import { NextRequest, NextResponse } from 'next/server';
import { ZendeskTicketDetail } from '@/types/zendesk';
import {
  ensureZendeskEnv,
  getZendeskBaseUrl,
  getZendeskAuthHeader,
  mapZendeskTicketDetailToUI,
} from '@/lib/zendesk';

/**
 * API Route: GET /api/zendesk/tickets/[id]
 * 
 * Fetches detailed information for a specific ticket from Zendesk.
 * 
 * This route:
 * 1. Reads Zendesk credentials from environment variables
 * 2. Validates the ticket ID parameter
 * 3. Constructs Basic Auth header
 * 4. Calls Zendesk Ticket API: GET /api/v2/tickets/{id}.json
 * 5. Maps raw Zendesk response to cleaned ticket detail object
 * 6. Returns JSON: { ticket: ZendeskTicketDetail }
 * 
 * Environment variables required:
 * - ZENDESK_SUBDOMAIN: Your Zendesk subdomain (e.g., "company")
 * - ZENDESK_EMAIL: Your Zendesk account email
 * - ZENDESK_API_TOKEN: Your Zendesk API token
 * 
 * @param request - Next.js request object
 * @param params - Route parameters containing the ticket ID
 * @returns JSON response with ticket detail object
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Validate ticket ID parameter
    const ticketId = params.id;
    const ticketIdNum = parseInt(ticketId, 10);

    if (isNaN(ticketIdNum) || ticketIdNum <= 0) {
      return NextResponse.json(
        {
          error: 'Invalid ticket ID',
          details: `Ticket ID must be a positive number, got: ${ticketId}`,
        },
        { status: 400 }
      );
    }

    // Ensure all required environment variables are set
    // This throws an error if any are missing
    const config = ensureZendeskEnv();

    // Build Zendesk Ticket API URL
    // Endpoint: GET /api/v2/tickets/{id}.json
    const baseUrl = getZendeskBaseUrl(config.subdomain);
    const zendeskUrl = `${baseUrl}/api/v2/tickets/${ticketIdNum}.json`;

    // Build Basic Auth header
    const authHeader = getZendeskAuthHeader(config.email, config.apiToken);

    // Fetch ticket from Zendesk API
    const ticketResponse = await fetch(zendeskUrl, {
      method: 'GET',
      headers: {
        ...authHeader,
        'Content-Type': 'application/json',
      },
    });

    // Check if ticket request was successful
    if (!ticketResponse.ok) {
      const errorText = await ticketResponse.text();
      console.error(`Zendesk API error for ticket ${ticketIdNum}:`, errorText);
      
      return NextResponse.json(
        {
          error: 'Failed to fetch ticket from Zendesk',
          details: `Zendesk API returned ${ticketResponse.status}`,
        },
        { status: ticketResponse.status }
      );
    }

    // Parse ticket response
    const ticketData = await ticketResponse.json();
    const rawTicket = ticketData.ticket;

    if (!rawTicket) {
      return NextResponse.json(
        {
          error: 'Invalid response from Zendesk',
          details: 'Expected ticket object in response',
        },
        { status: 500 }
      );
    }

    // Fetch ticket field definitions to map custom field IDs to names
    // This allows us to find the "Ticket Product" field by name
    let fieldDefinitions: any[] = [];
    try {
      const fieldsUrl = `${baseUrl}/api/v2/ticket_fields.json`;
      const fieldsResponse = await fetch(fieldsUrl, {
        method: 'GET',
        headers: {
          ...authHeader,
          'Content-Type': 'application/json',
        },
      });
      
      if (fieldsResponse.ok) {
        const fieldsData = await fieldsResponse.json();
        fieldDefinitions = fieldsData.ticket_fields || [];
      }
    } catch (error) {
      // If field definitions fetch fails, continue without them
      console.warn('Failed to fetch ticket field definitions:', error);
    }
    
    // Add field definitions to ticket for mapping function
    rawTicket.fieldDefinitions = fieldDefinitions;

    // Map raw Zendesk ticket to cleaned detail object
    const ticketDetail = mapZendeskTicketDetailToUI(rawTicket, config.subdomain);

    // Return ticket detail
    return NextResponse.json({ ticket: ticketDetail }, { status: 200 });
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
    console.error('Error fetching Zendesk ticket:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}


