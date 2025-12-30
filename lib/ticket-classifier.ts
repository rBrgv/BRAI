import { ZendeskTicket, ZendeskTicketDetail } from '@/types/zendesk';

/**
 * Ticket Classification System
 * 
 * Analyzes tickets and extracts classification information based on:
 * - Subject patterns
 * - Tags
 * - Priority
 * - Status
 */

export interface TicketClassification {
  // Product/Platform
  product?: string; // 'c360', 'bwise', 'ehs', 'learning', 'd360', 'grcm', 'r1', 'office_plugin', 'legacy', 'unknown'
  
  // Ticket Type
  ticketType?: string; // 'development', 'bug', 'feature', 'support', 'legacy', 'unknown'
  
  // Source/Channel
  source?: string; // 'email', 'portal', 'api', 'unknown'
  
  // Effort Level
  effort?: string; // 'low', 'medium', 'high', 'unknown'
  
  // Support Level
  supportLevel?: string; // 'level_1', 'level_2', 'level_3', 'unknown'
  
  // Customer Status
  customerStatus?: string; // 'active', 'inactive', 'unknown'
  
  // Region
  region?: string; // extracted from tags like 'customer_region_amer-org'
  
  // Change Type (for Bwise)
  changeType?: string; // 'corrective_maintenance', 'improvement', 'unknown'
  
  // Service Window (for Bwise)
  serviceWindow?: string; // '8x5', '24x7', 'unknown'
  
  // Product Category
  productCategory?: string; // extracted from tags like 'c360_prodcat_*' or 'bwise_prodcat_*'
  
  // Is Legacy Ticket
  isLegacy: boolean;
  
  // Is Development Ticket
  isDevelopment: boolean;
  
  // All extracted tags (excluding ehs_support_services_org)
  relevantTags: string[];
}

/**
 * Classifies a ticket based on its subject, tags, and other metadata
 */
export function classifyTicket(
  ticket: ZendeskTicket | ZendeskTicketDetail
): TicketClassification {
  const tags = ticket.tags || [];
  const subject = ticket.subject?.toLowerCase() || '';
  const filteredTags = tags.filter(
    (tag) => !tag.toLowerCase().includes('ehs_support_services_org')
  );

  const classification: TicketClassification = {
    isLegacy: false,
    isDevelopment: false,
    relevantTags: filteredTags,
  };

  // 1. Product Classification
  // Check for legacy first (can overlap with other products)
  if (subject.includes('legacy') || tags.some((t) => t.includes('legacy'))) {
    classification.product = 'legacy';
    classification.isLegacy = true;
  } else if (tags.some((t) => t.includes('learning_product_org'))) {
    classification.product = 'learning';
  } else if (tags.some((t) => t.includes('c360_product_org'))) {
    classification.product = 'c360';
  } else if (tags.some((t) => t.includes('bwise_product_org'))) {
    classification.product = 'bwise';
  } else if (tags.some((t) => t.includes('ehs_product_org'))) {
    classification.product = 'ehs';
  } else if (tags.some((t) => t.includes('d360_product_org'))) {
    classification.product = 'd360';
  } else if (tags.some((t) => t.includes('grcm_product_org'))) {
    classification.product = 'grcm';
  } else if (tags.some((t) => t.includes('r1_product_org'))) {
    classification.product = 'r1';
  } else if (subject.includes('office plugin') || subject.includes('[dev]')) {
    classification.product = 'office_plugin';
  } else {
    classification.product = 'unknown';
  }

  // 2. Ticket Type
  if (subject.includes('[dev]') || tags.some((t) => t.includes('development_tix'))) {
    classification.ticketType = 'development';
    classification.isDevelopment = true;
  } else if (tags.some((t) => t.includes('type_bug_defect_issue'))) {
    classification.ticketType = 'bug';
  } else if (tags.some((t) => t.includes('type_feature'))) {
    classification.ticketType = 'feature';
  } else if (tags.some((t) => t.includes('support'))) {
    classification.ticketType = 'support';
  } else if (classification.isLegacy) {
    classification.ticketType = 'legacy';
  } else {
    classification.ticketType = 'unknown';
  }

  // 3. Source/Channel
  if (tags.some((t) => t.includes('email_tix'))) {
    classification.source = 'email';
  } else if (tags.some((t) => t.includes('portal_tix'))) {
    classification.source = 'portal';
  } else if (tags.some((t) => t.includes('api_tix'))) {
    classification.source = 'api';
  } else {
    classification.source = 'unknown';
  }

  // 4. Effort Level
  const effortTag = tags.find((t) => t.includes('effort_tix'));
  if (effortTag) {
    if (effortTag.includes('low')) classification.effort = 'low';
    else if (effortTag.includes('medium')) classification.effort = 'medium';
    else if (effortTag.includes('high')) classification.effort = 'high';
  } else {
    classification.effort = 'unknown';
  }

  // 5. Support Level
  if (tags.some((t) => t.includes('level_1'))) {
    classification.supportLevel = 'level_1';
  } else if (tags.some((t) => t.includes('level_2'))) {
    classification.supportLevel = 'level_2';
  } else if (tags.some((t) => t.includes('level_3'))) {
    classification.supportLevel = 'level_3';
  } else {
    classification.supportLevel = 'unknown';
  }

  // 6. Customer Status
  if (tags.some((t) => t.includes('active_user') || t.includes('active_customer'))) {
    classification.customerStatus = 'active';
  } else if (tags.some((t) => t.includes('inactive'))) {
    classification.customerStatus = 'inactive';
  } else {
    classification.customerStatus = 'unknown';
  }

  // 7. Region
  const regionTag = tags.find((t) => t.includes('customer_region_'));
  if (regionTag) {
    classification.region = regionTag.replace('customer_region_', '').replace('-org', '');
  }

  // 8. Change Type (Bwise)
  const changeTypeTag = tags.find((t) => t.includes('bwise_changetype_'));
  if (changeTypeTag) {
    classification.changeType = changeTypeTag.replace('bwise_changetype_', '');
  }

  // 9. Service Window (Bwise)
  const serviceWindowTag = tags.find((t) => t.includes('servicewindow_org'));
  if (serviceWindowTag) {
    if (serviceWindowTag.includes('8x5')) classification.serviceWindow = '8x5';
    else if (serviceWindowTag.includes('24x7')) classification.serviceWindow = '24x7';
  }

  // 10. Product Category
  const productCatTag = tags.find(
    (t) => t.includes('prodcat_') || t.includes('product_category')
  );
  if (productCatTag) {
    classification.productCategory = productCatTag
      .replace('c360_prodcat_', '')
      .replace('bwise_prodcat_', '')
      .replace('product_category_', '');
  }

  return classification;
}

/**
 * Gets a human-readable summary of the classification
 */
export function getClassificationSummary(classification: TicketClassification): string {
  const parts: string[] = [];

  if (classification.product && classification.product !== 'unknown') {
    parts.push(`Product: ${classification.product.toUpperCase()}`);
  }
  if (classification.ticketType && classification.ticketType !== 'unknown') {
    parts.push(`Type: ${classification.ticketType}`);
  }
  if (classification.source && classification.source !== 'unknown') {
    parts.push(`Source: ${classification.source}`);
  }
  if (classification.effort && classification.effort !== 'unknown') {
    parts.push(`Effort: ${classification.effort}`);
  }
  if (classification.supportLevel && classification.supportLevel !== 'unknown') {
    parts.push(`Support: ${classification.supportLevel}`);
  }
  if (classification.region) {
    parts.push(`Region: ${classification.region}`);
  }

  return parts.join(' • ') || 'Unclassified';
}

/**
 * Groups tickets by classification
 */
export function groupTicketsByClassification(
  tickets: ZendeskTicket[]
): Record<string, ZendeskTicket[]> {
  const groups: Record<string, ZendeskTicket[]> = {};

  tickets.forEach((ticket) => {
    const classification = classifyTicket(ticket);
    const key = `${classification.product || 'unknown'}_${classification.ticketType || 'unknown'}`;

    if (!groups[key]) {
      groups[key] = [];
    }
    groups[key].push(ticket);
  });

  return groups;
}


