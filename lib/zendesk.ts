import { ZendeskTicket, ZendeskRawTicket, ZendeskTicketDetail } from '@/types/zendesk';

/**
 * Zendesk configuration object
 */
export interface ZendeskConfig {
  subdomain: string;
  email: string;
  apiToken: string;
}

/**
 * Ensures all required Zendesk environment variables are set
 * Throws an error with helpful message if any are missing
 * 
 * @returns ZendeskConfig object with validated values
 * @throws Error if any required env vars are missing
 */
export function ensureZendeskEnv(): ZendeskConfig {
  const subdomain = process.env.ZENDESK_SUBDOMAIN;
  const email = process.env.ZENDESK_EMAIL;
  const apiToken = process.env.ZENDESK_API_TOKEN;

  if (!subdomain || !email || !apiToken) {
    throw new Error(
      'Missing Zendesk configuration. Please ensure ZENDESK_SUBDOMAIN, ZENDESK_EMAIL, and ZENDESK_API_TOKEN are set in .env.local'
    );
  }

  return { subdomain, email, apiToken };
}

/**
 * Gets the base URL for Zendesk API
 * 
 * @param subdomain - Zendesk subdomain
 * @returns Base URL (e.g., "https://subdomain.zendesk.com")
 */
export function getZendeskBaseUrl(subdomain: string): string {
  return `https://${subdomain}.zendesk.com`;
}

/**
 * Constructs Basic Auth header object for Zendesk API
 * 
 * Zendesk uses email + "/token" as username and API token as password
 * Format: Basic base64(email/token:api_token)
 * 
 * @param email - Zendesk account email
 * @param apiToken - Zendesk API token
 * @returns Authorization header object: { Authorization: "Basic ..." }
 */
export function getZendeskAuthHeader(email: string, apiToken: string): { Authorization: string } {
  // Zendesk auth format: username = email + "/token", password = token
  const credentials = `${email}/token:${apiToken}`;
  // Base64 encode the credentials
  const encoded = Buffer.from(credentials).toString('base64');
  return { Authorization: `Basic ${encoded}` };
}

/**
 * Legacy function for backward compatibility
 * @deprecated Use getZendeskAuthHeader() instead
 */
export function buildZendeskAuthHeader(email: string, apiToken: string): string {
  return getZendeskAuthHeader(email, apiToken).Authorization;
}

/**
 * Maps raw Zendesk ticket to cleaned UI-friendly ticket object (list view)
 * 
 * This function extracts only the fields we need for display,
 * making it easier to work with in the frontend and keeping
 * the API response clean.
 * 
 * @param rawTicket - Raw ticket object from Zendesk API
 * @param subdomain - Zendesk subdomain for constructing ticket URL
 * @returns Cleaned ticket object for UI list
 */
export function mapZendeskTicketToUI(
  rawTicket: ZendeskRawTicket,
  subdomain: string
): ZendeskTicket {
  const baseUrl = getZendeskBaseUrl(subdomain);
  
  // Extract Ticket Product from custom field ID 360042801852
  let ticketProduct: string | null = null;
  if (rawTicket.custom_fields && Array.isArray(rawTicket.custom_fields)) {
    const ticketProductField = rawTicket.custom_fields.find((cf: any) => cf.id === 360042801852);
    if (ticketProductField) {
      const value = ticketProductField.value;
      // Only use string values (skip null, false, booleans, and empty strings)
      if (value !== null && typeof value !== 'boolean') {
        if (typeof value === 'string' && value.trim() !== '') {
          ticketProduct = value;
        } else if (typeof value !== 'object') {
          const strValue = String(value);
          if (strValue.trim() !== '') {
            ticketProduct = strValue;
          }
        }
      }
    }
  }
  
  return {
    id: rawTicket.id,
    subject: rawTicket.subject || 'No subject',
    status: rawTicket.status,
    priority: rawTicket.priority,
    created_at: rawTicket.created_at,
    updated_at: rawTicket.updated_at,
    requester_id: rawTicket.requester_id,
    assignee_id: rawTicket.assignee_id,
    tags: rawTicket.tags || [],
    ticket_product: ticketProduct,
    // Construct the Zendesk agent UI URL for this ticket
    url: `${baseUrl}/agent/tickets/${rawTicket.id}`,
  };
}

/**
 * Maps raw Zendesk ticket detail to cleaned detail object
 * 
 * Used for the ticket detail panel with richer information
 * 
 * @param rawTicket - Raw ticket object from Zendesk Ticket API
 * @param subdomain - Zendesk subdomain for constructing ticket URL
 * @returns Cleaned ticket detail object for UI
 */
export function mapZendeskTicketDetailToUI(
  rawTicket: any,
  subdomain: string
): ZendeskTicketDetail {
  const baseUrl = getZendeskBaseUrl(subdomain);
  
  // Extract "Ticket product" from custom fields
  // Field ID 360042801852 is "Ticket Product" - this is the correct field
  let ticketProduct: string | null = null;
  
  // Get field definitions (passed from API route)
  const fieldDefinitions = (rawTicket as any).fieldDefinitions || [];
  
  if (rawTicket.custom_fields && Array.isArray(rawTicket.custom_fields)) {
    // Primary: Use field ID 360042801852 ("Ticket Product")
    const ticketProductField = rawTicket.custom_fields.find((cf: any) => cf.id === 360042801852);
    if (ticketProductField && ticketProductField.value !== null && ticketProductField.value !== false && ticketProductField.value !== '') {
      ticketProduct = String(ticketProductField.value);
    } else {
      // Fallback: Find by field name "Ticket Product"
      const ticketProductFieldDef = fieldDefinitions.find(
        (field: any) => {
          const title = (field.title || '').toLowerCase().trim();
          const key = (field.key || '').toLowerCase().trim();
          return (
            title === 'ticket product' ||
            key === 'ticket_product'
          );
        }
      );
      
      if (ticketProductFieldDef) {
        const customField = rawTicket.custom_fields.find(
          (cf: any) => cf.id === ticketProductFieldDef.id
        );
        if (customField && customField.value !== null && customField.value !== false && customField.value !== '') {
          ticketProduct = String(customField.value);
        }
      }
    }
  }
  
  // Enrich custom fields with field definitions (names/titles)
  const enrichedCustomFields = (rawTicket.custom_fields || []).map((cf: any) => {
    const fieldDef = fieldDefinitions.find((fd: any) => fd.id === cf.id);
    return {
      id: cf.id,
      value: cf.value,
      name: fieldDef?.key || fieldDef?.name || undefined,
      title: fieldDef?.title || undefined,
    };
  });

  return {
    id: rawTicket.id,
    subject: rawTicket.subject || 'No subject',
    description: rawTicket.description || '',
    status: rawTicket.status,
    priority: rawTicket.priority,
    tags: rawTicket.tags || [],
    requester_id: rawTicket.requester_id,
    assignee_id: rawTicket.assignee_id,
    created_at: rawTicket.created_at,
    updated_at: rawTicket.updated_at,
    url: `${baseUrl}/agent/tickets/${rawTicket.id}`,
    custom_fields: enrichedCustomFields,
    ticket_product: ticketProduct,
  };
}

/**
 * Helper to construct Zendesk Search API URL
 * 
 * @param subdomain - Zendesk subdomain
 * @param query - Search query (default: open tickets)
 * @returns Full Zendesk Search API URL
 */
export function buildZendeskSearchUrl(
  subdomain: string,
  query: string = 'type:ticket status<solved'
): string {
  return `https://${subdomain}.zendesk.com/api/v2/search?query=${encodeURIComponent(query)}`;
}

/**
 * Helper to construct Zendesk Tickets API URL
 * 
 * The Tickets API is better for fetching multiple tickets as it handles
 * pagination more efficiently than the Search API.
 * 
 * @param subdomain - Zendesk subdomain
 * @param status - Ticket status filter (default: "open")
 * @param page - Page number (default: 1)
 * @param perPage - Results per page (default: 100, max: 100)
 * @returns Full Zendesk Tickets API URL
 */
export function buildZendeskTicketsUrl(
  subdomain: string,
  status: string = 'open',
  page: number = 1,
  perPage: number = 100
): string {
  const baseUrl = getZendeskBaseUrl(subdomain);
  return `${baseUrl}/api/v2/tickets.json?status=${status}&page=${page}&per_page=${perPage}`;
}

