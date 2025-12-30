/**
 * Cleaned ticket type for UI display (list view)
 * This is the simplified version of Zendesk ticket data
 * that we expose to the frontend for the ticket list.
 */
export interface ZendeskTicket {
  id: number;
  subject: string;
  status: string;
  priority: string | null;
  created_at: string;
  updated_at: string;
  requester_id: number | null;
  assignee_id: number | null;
  url: string;
  tags: string[];
  ticket_product?: string | null; // Ticket Product from custom field ID 360042801852
}

/**
 * Detailed ticket type for the detail panel
 * Contains richer information including description and tags
 */
export interface ZendeskTicketDetail {
  id: number;
  subject: string;
  description: string;
  status: string;
  priority: string | null;
  tags: string[];
  requester_id: number;
  assignee_id: number | null;
  created_at: string;
  updated_at: string;
  url: string;
  custom_fields?: Array<{
    id: number;
    value: string | null;
    name?: string; // Field name from field definitions
    title?: string; // Field title from field definitions
  }>;
  ticket_product?: string | null; // Extracted from custom fields
}

/**
 * Raw Zendesk API response structure
 * This matches what Zendesk Search API returns
 */
export interface ZendeskSearchResponse {
  results: ZendeskRawTicket[];
  count: number;
  next_page: string | null;
  previous_page: string | null;
}

/**
 * Zendesk Tickets API response structure
 * Used for fetching tickets via /api/v2/tickets.json endpoint
 */
export interface ZendeskTicketsResponse {
  tickets: ZendeskRawTicket[];
  count: number;
  next_page: string | null;
  previous_page: string | null;
  per_page: number;
}

/**
 * Raw ticket object from Zendesk API
 * Contains all fields that Zendesk returns
 */
export interface ZendeskRawTicket {
  id: number;
  url: string;
  external_id: string | null;
  created_at: string;
  updated_at: string;
  type: string | null;
  subject: string;
  raw_subject: string;
  description: string;
  priority: string | null;
  status: string;
  recipient: string | null;
  requester_id: number | null;
  submitter_id: number | null;
  assignee_id: number | null;
  organization_id: number | null;
  group_id: number | null;
  collaborator_ids: number[];
  follower_ids: number[];
  email_cc_ids: number[];
  forum_topic_id: number | null;
  problem_id: number | null;
  has_incidents: boolean;
  is_public: boolean;
  due_at: string | null;
  tags: string[];
  custom_fields: Array<{
    id: number;
    value: string | null;
  }>;
  satisfaction_rating: {
    id: number;
    score: string;
    comment: string | null;
  } | null;
  sharing_agreement_ids: number[];
  fields: Array<{
    id: number;
    value: string | null;
  }>;
  followup_ids: number[];
  ticket_form_id: number | null;
  brand_id: number | null;
  allow_channelback: boolean;
  allow_attachments: boolean;
}

