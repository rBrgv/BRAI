import { NextRequest, NextResponse } from 'next/server';
import { analyzeTicketIntelligence } from '@/lib/ticket-intelligence';
import { ZendeskTicket } from '@/types/zendesk';
import {
  ensureZendeskEnv,
  getZendeskBaseUrl,
  getZendeskAuthHeader,
} from '@/lib/zendesk';

export const dynamic = 'force-dynamic';

/**
 * API Route: GET /api/zendesk/intelligence
 * 
 * Generates a comprehensive intelligence report analyzing all tickets
 * to extract actionable patterns, resolution insights, and recommendations.
 * 
 * This endpoint:
 * 1. Fetches all tickets (open + resolved)
 * 2. Optionally fetches ticket details and comments (if requested)
 * 3. Runs intelligence analysis to discover patterns
 * 4. Returns structured intelligence report
 * 
 * Query Parameters:
 * - includeComments: boolean (default: false) - Whether to fetch comments for analysis
 * - limit: number (default: all) - Limit number of tickets analyzed (for testing)
 * 
 * @param request - Next.js request object
 * @returns JSON response with IntelligenceReport
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const includeComments = searchParams.get('includeComments') === 'true';
    const limitParam = searchParams.get('limit');
    const limit = limitParam ? parseInt(limitParam, 10) : undefined;

    console.log('Starting intelligence analysis...');
    
    // Fetch all tickets
    console.log('Fetching all tickets...');
    const ticketsResponse = await fetch(`${request.nextUrl.origin}/api/zendesk/all-tickets`, {
      cache: 'no-store',
    });
    
    if (!ticketsResponse.ok) {
      const errorData = await ticketsResponse.json();
      throw new Error(errorData.details || errorData.error || 'Failed to fetch tickets');
    }
    
    let tickets: ZendeskTicket[] = await ticketsResponse.json();
    console.log(`Fetched ${tickets.length} tickets`);
    
    // Apply limit if specified, otherwise use a reasonable default for initial analysis
    if (limit && limit > 0) {
      tickets = tickets.slice(0, limit);
      console.log(`Limited to ${tickets.length} tickets for analysis`);
    } else if (tickets.length > 2000) {
      // For very large datasets, analyze a sample for faster results
      tickets = tickets.slice(0, 2000);
      console.log(`Large dataset detected. Analyzing sample of ${tickets.length} tickets for faster results`);
    }

    // Optionally fetch ticket details and comments
    const ticketDetails = new Map<number, { description: string; comments?: any[] }>();
    
    if (includeComments) {
      // For initial implementation, we'll fetch details for a sample of tickets
      const sampleSize = Math.min(50, tickets.length); // Reduced to 50 for faster processing
      const sampleTickets = tickets.slice(0, sampleSize);
      
      console.log(`Fetching details and comments for ${sampleSize} tickets...`);
      const config = ensureZendeskEnv();
      const authHeader = getZendeskAuthHeader(config.email, config.apiToken);
      const baseUrl = getZendeskBaseUrl(config.subdomain);
      
      // Fetch details and comments for sample tickets (with parallel processing)
      const fetchPromises = sampleTickets.map(async (ticket) => {
        try {
          // Fetch ticket detail and comments in parallel
          const [ticketResponse, commentsResponse] = await Promise.all([
            fetch(`${baseUrl}/api/v2/tickets/${ticket.id}.json`, {
              headers: { ...authHeader, 'Content-Type': 'application/json' },
            }),
            fetch(`${baseUrl}/api/v2/tickets/${ticket.id}/comments.json`, {
              headers: { ...authHeader, 'Content-Type': 'application/json' },
            }),
          ]);
          
          if (ticketResponse.ok) {
            const ticketData = await ticketResponse.json();
            const rawTicket = ticketData.ticket;
            
            const comments = commentsResponse.ok ? (await commentsResponse.json()).comments || [] : [];
            
            return {
              id: ticket.id,
              description: rawTicket.description || '',
              comments: comments,
            };
          }
        } catch (error) {
          console.warn(`Failed to fetch details for ticket ${ticket.id}:`, error);
        }
        return null;
      });
      
      const results = await Promise.all(fetchPromises);
      results.forEach((result) => {
        if (result) {
          ticketDetails.set(result.id, {
            description: result.description,
            comments: result.comments,
          });
        }
      });
      
      console.log(`Fetched details for ${ticketDetails.size} tickets`);
    } else {
      // Just fetch descriptions without comments (faster)
      const config = ensureZendeskEnv();
      const authHeader = getZendeskAuthHeader(config.email, config.apiToken);
      const baseUrl = getZendeskBaseUrl(config.subdomain);
      
      // Fetch descriptions for a sample of tickets (reduced for speed)
      const sampleSize = Math.min(200, tickets.length); // Reduced to 200 for faster processing
      const sampleTickets = tickets.slice(0, sampleSize);
      
      console.log(`Fetching descriptions for ${sampleSize} tickets...`);
      
      // Process in batches of 10 to avoid overwhelming the API
      const batchSize = 10;
      for (let i = 0; i < sampleTickets.length; i += batchSize) {
        const batch = sampleTickets.slice(i, i + batchSize);
        const batchPromises = batch.map(async (ticket) => {
          try {
            const ticketResponse = await fetch(`${baseUrl}/api/v2/tickets/${ticket.id}.json`, {
              headers: { ...authHeader, 'Content-Type': 'application/json' },
            });
            
            if (ticketResponse.ok) {
              const ticketData = await ticketResponse.json();
              const rawTicket = ticketData.ticket;
              
              return {
                id: ticket.id,
                description: rawTicket.description || '',
              };
            }
          } catch (error) {
            // Continue if individual ticket fetch fails
          }
          return null;
        });
        
        const batchResults = await Promise.all(batchPromises);
        batchResults.forEach((result) => {
          if (result) {
            ticketDetails.set(result.id, {
              description: result.description,
            });
          }
        });
      }
      
      console.log(`Fetched descriptions for ${ticketDetails.size} tickets`);
    }

    // Run intelligence analysis
    console.log('Running intelligence analysis...');
    const report = await analyzeTicketIntelligence(tickets, ticketDetails);
    console.log('Intelligence analysis complete');
    
    return NextResponse.json(report, { status: 200 });
  } catch (error) {
    console.error('Error generating intelligence report:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

