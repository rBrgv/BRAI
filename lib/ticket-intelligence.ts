import { ZendeskTicket, ZendeskTicketDetail } from '@/types/zendesk';
import { classifyTicket } from './ticket-classifier';

/**
 * Issue Pattern - Represents a cluster of similar tickets
 */
export interface IssuePattern {
  id: string;
  label: string; // Human-readable label (e.g., "Workflow Role Misconfiguration")
  symptoms: string[]; // Common symptoms observed
  rootCauses: string[]; // Likely root causes
  ticketIds: number[]; // Ticket IDs in this cluster
  count: number;
  avgResolutionTime: number; // in hours
  medianResolutionTime: number; // in hours
  commonTags: string[];
  commonProducts: string[];
  commonPriorities: string[];
  resolutionPlaybook: string[]; // Reusable resolution steps
  sampleTickets: Array<{
    id: number;
    subject: string;
    resolutionTime: number;
  }>;
}

/**
 * Resolution Insight - Analysis of how issues are resolved
 */
export interface ResolutionInsight {
  issueType: string;
  avgResolutionTime: number;
  medianResolutionTime: number;
  commonSteps: string[]; // Most common resolution steps
  reusablePlaybook: string[];
  quickResolutions: number; // Count of 1-2 reply resolutions
  quickResolutionPercentage: number;
  slowResolutions: number; // Count of >5 day resolutions
  slowResolutionPercentage: number;
}

/**
 * First Contact Resolution Opportunity
 */
export interface FirstContactOpportunity {
  issueType: string;
  count: number;
  avgReplies: number;
  avgResolutionTime: number; // in hours
  commonCharacteristics: string[];
  recommendation: string; // How to shift to Tier-1 or automate
  estimatedTimeSavings: number; // hours per ticket
}

/**
 * Escalation Pattern
 */
export interface EscalationPattern {
  pattern: string; // Description of the pattern
  count: number;
  avgTimeToEscalate: number; // hours from creation to escalation
  commonTriggers: string[];
  preventionRules: string[]; // Decision rules to detect early
  estimatedPreventableEscalations: number;
}

/**
 * Knowledge Base Gap
 */
export interface KnowledgeGap {
  issueType: string;
  frequency: number;
  avgResolutionTime: number;
  currentDocumentation: string[]; // Existing KB articles (if any)
  recommendedKB: {
    title: string;
    steps: string[];
    audience: string; // 'L1', 'L2', 'Customer-facing'
    estimatedImpact: string; // Expected reduction in resolution time
  };
}

/**
 * AI Copilot Recommendation
 */
export interface AICopilotRecommendation {
  issueType: string;
  similarIssuesQuery: string; // Query to find similar past issues
  likelyRootCause: string;
  suggestedFix: string;
  clarifyingQuestions: string[]; // Questions to ask customer
  confidence: number; // 0-100
  supportingEvidence: Array<{
    ticketId: number;
    similarity: number;
    resolution: string;
  }>;
}

/**
 * ROI Metrics
 */
export interface ROIMetrics {
  potentialResolutionTimeReduction: number; // percentage
  potentialEscalationReduction: number; // percentage
  potentialAgentTimeReduction: number; // percentage
  estimatedHoursSavedPerMonth: number;
  estimatedCostSavingsPerMonth: number; // Assuming $X per hour
  highestROIFindings: Array<{
    finding: string;
    impact: string;
    effort: string; // 'low', 'medium', 'high'
    priority: number; // 1-10
  }>;
}

/**
 * Complete Intelligence Report
 */
export interface IntelligenceReport {
  summary: {
    totalTicketsAnalyzed: number;
    analysisPeriod: { start: string; end: string };
    topIssuePatterns: number;
    totalHoursAnalyzed: number;
  };
  issuePatterns: IssuePattern[];
  resolutionInsights: ResolutionInsight[];
  firstContactOpportunities: FirstContactOpportunity[];
  escalationPatterns: EscalationPattern[];
  knowledgeGaps: KnowledgeGap[];
  aiCopilotRecommendations: AICopilotRecommendation[];
  roiMetrics: ROIMetrics;
  generatedAt: string;
}

/**
 * Simple text similarity using word overlap (Jaccard similarity)
 * For production, consider using embeddings (OpenAI, etc.)
 */
function calculateTextSimilarity(text1: string, text2: string): number {
  const words1 = new Set(
    text1.toLowerCase()
      .split(/\W+/)
      .filter(w => w.length > 2)
      .filter(w => !['the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'her', 'was', 'one', 'our', 'out', 'day', 'get', 'has', 'him', 'his', 'how', 'its', 'may', 'new', 'now', 'old', 'see', 'two', 'way', 'who', 'boy', 'did', 'its', 'let', 'put', 'say', 'she', 'too', 'use'].includes(w))
  );
  const words2 = new Set(
    text2.toLowerCase()
      .split(/\W+/)
      .filter(w => w.length > 2)
      .filter(w => !['the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'her', 'was', 'one', 'our', 'out', 'day', 'get', 'has', 'him', 'his', 'how', 'its', 'may', 'new', 'now', 'old', 'see', 'two', 'way', 'who', 'boy', 'did', 'its', 'let', 'put', 'say', 'she', 'too', 'use'].includes(w))
  );
  
  if (words1.size === 0 && words2.size === 0) return 0;
  if (words1.size === 0 || words2.size === 0) return 0;
  
  const intersection = new Set([...words1].filter(x => words2.has(x)));
  const union = new Set([...words1, ...words2]);
  
  return intersection.size / union.size;
}

/**
 * Clusters tickets by semantic similarity
 */
function clusterTicketsBySemanticSimilarity(
  tickets: Array<{ id: number; subject: string; description?: string }>,
  similarityThreshold: number = 0.25
): Map<string, number[]> {
  const clusters = new Map<string, number[]>();
  const processed = new Set<number>();
  
  tickets.forEach((ticket, index) => {
    if (processed.has(ticket.id)) return;
    
    const cluster: number[] = [ticket.id];
    const text = `${ticket.subject} ${ticket.description || ''}`.trim();
    
    if (text.length < 10) return; // Skip tickets with too little text
    
    // Find similar tickets
    tickets.slice(index + 1).forEach(otherTicket => {
      if (processed.has(otherTicket.id)) return;
      
      const otherText = `${otherTicket.subject} ${otherTicket.description || ''}`.trim();
      if (otherText.length < 10) return;
      
      const similarity = calculateTextSimilarity(text, otherText);
      
      if (similarity >= similarityThreshold) {
        cluster.push(otherTicket.id);
        processed.add(otherTicket.id);
      }
    });
    
    if (cluster.length >= 3) { // Only clusters with 3+ tickets
      clusters.set(`cluster_${ticket.id}`, cluster);
      cluster.forEach(id => processed.add(id));
    }
  });
  
  return clusters;
}

/**
 * Extracts common words/phrases from text
 */
function extractKeyPhrases(text: string, minLength: number = 3): string[] {
  const words = text.toLowerCase()
    .split(/\W+/)
    .filter(w => w.length >= minLength)
    .filter(w => !['the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'her', 'was', 'one', 'our', 'out', 'day', 'get', 'has', 'him', 'his', 'how', 'its', 'may', 'new', 'now', 'old', 'see', 'two', 'way', 'who'].includes(w));
  
  // Extract 2-word phrases
  const phrases: string[] = [];
  for (let i = 0; i < words.length - 1; i++) {
    phrases.push(`${words[i]} ${words[i + 1]}`);
  }
  
  return [...words, ...phrases];
}

/**
 * Calculates resolution time in hours
 */
function calculateResolutionTime(ticket: ZendeskTicket): number | null {
  if (ticket.status === 'open' || ticket.status === 'new' || ticket.status === 'pending' || ticket.status === 'hold') {
    return null; // Not resolved yet
  }
  
  const created = new Date(ticket.created_at);
  const updated = new Date(ticket.updated_at);
  const hours = (updated.getTime() - created.getTime()) / (1000 * 60 * 60);
  
  return hours;
}

/**
 * Extracts issue patterns from clusters
 */
async function extractIssuePatterns(
  clusters: Map<string, number[]>,
  tickets: ZendeskTicket[],
  ticketDetails?: Map<number, { description: string; comments?: any[] }>
): Promise<IssuePattern[]> {
  const patterns: IssuePattern[] = [];
  const ticketMap = new Map(tickets.map(t => [t.id, t]));
  
  clusters.forEach((ticketIds, clusterId) => {
    const clusterTickets = ticketIds
      .map(id => ticketMap.get(id))
      .filter((t): t is ZendeskTicket => t !== undefined);
    
    if (clusterTickets.length < 3) return;
    
    // Extract common elements
    const allSubjects = clusterTickets.map(t => t.subject);
    const allDescriptions = clusterTickets
      .map(t => ticketDetails?.get(t.id)?.description || '')
      .filter(d => d.length > 0);
    
    // Find common words/phrases
    const allText = [...allSubjects, ...allDescriptions].join(' ');
    const keyPhrases = extractKeyPhrases(allText);
    const phraseCounts = new Map<string, number>();
    keyPhrases.forEach(phrase => {
      phraseCounts.set(phrase, (phraseCounts.get(phrase) || 0) + 1);
    });
    
    const commonPhrases = Array.from(phraseCounts.entries())
      .filter(([_, count]) => count >= clusterTickets.length * 0.3) // Appears in 30%+ of tickets
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([phrase]) => phrase);
    
    // Calculate resolution times
    const resolutionTimes = clusterTickets
      .map(t => calculateResolutionTime(t))
      .filter((t): t is number => t !== null);
    
    const avgResolutionTime = resolutionTimes.length > 0
      ? resolutionTimes.reduce((a, b) => a + b, 0) / resolutionTimes.length
      : 0;
    
    const sortedTimes = [...resolutionTimes].sort((a, b) => a - b);
    const medianResolutionTime = sortedTimes.length > 0
      ? sortedTimes[Math.floor(sortedTimes.length / 2)]
      : 0;
    
    // Extract common tags
    const tagCounts = new Map<string, number>();
    clusterTickets.forEach(t => {
      t.tags.forEach(tag => {
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      });
    });
    
    const commonTags = Array.from(tagCounts.entries())
      .filter(([_, count]) => count >= clusterTickets.length * 0.5)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([tag]) => tag);
    
    // Extract products
    const productCounts = new Map<string, number>();
    clusterTickets.forEach(t => {
      const classification = classifyTicket(t);
      if (classification.product && classification.product !== 'unknown') {
        productCounts.set(classification.product, (productCounts.get(classification.product) || 0) + 1);
      }
    });
    
    const commonProducts = Array.from(productCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([product]) => product);
    
    // Extract priorities
    const priorityCounts = new Map<string, number>();
    clusterTickets.forEach(t => {
      if (t.priority) {
        priorityCounts.set(t.priority, (priorityCounts.get(t.priority) || 0) + 1);
      }
    });
    
    const commonPriorities = Array.from(priorityCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([priority]) => priority);
    
    // Generate label from most common phrases
    const label = commonPhrases.length > 0
      ? commonPhrases[0].split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
      : `Issue Pattern ${clusterId}`;
    
    // Generate symptoms and root causes from common phrases
    const symptoms = commonPhrases.slice(0, 5);
    const rootCauses = commonPhrases.slice(5, 8);
    
    // Sample tickets
    const sampleTickets = clusterTickets
      .slice(0, 5)
      .map(t => ({
        id: t.id,
        subject: t.subject,
        resolutionTime: calculateResolutionTime(t) || 0,
      }));
    
    patterns.push({
      id: clusterId,
      label,
      symptoms,
      rootCauses,
      ticketIds,
      count: clusterTickets.length,
      avgResolutionTime,
      medianResolutionTime,
      commonTags,
      commonProducts,
      commonPriorities,
      resolutionPlaybook: [], // Will be populated from resolution analysis
      sampleTickets,
    });
  });
  
  // Sort by count (most frequent first)
  return patterns.sort((a, b) => b.count - a.count).slice(0, 20); // Top 20 patterns
}

/**
 * Analyzes resolution patterns
 */
function analyzeResolutions(
  tickets: ZendeskTicket[],
  ticketDetails?: Map<number, { description: string; comments?: any[] }>
): ResolutionInsight[] {
  const insights: ResolutionInsight[] = [];
  const classificationGroups = new Map<string, ZendeskTicket[]>();
  
  // Group tickets by classification
  tickets.forEach(ticket => {
    const classification = classifyTicket(ticket);
    const key = `${classification.product || 'unknown'}_${classification.ticketType || 'unknown'}`;
    
    if (!classificationGroups.has(key)) {
      classificationGroups.set(key, []);
    }
    classificationGroups.get(key)!.push(ticket);
  });
  
  classificationGroups.forEach((groupTickets, issueType) => {
    const resolutionTimes = groupTickets
      .map(t => calculateResolutionTime(t))
      .filter((t): t is number => t !== null);
    
    if (resolutionTimes.length === 0) return;
    
    const avgResolutionTime = resolutionTimes.reduce((a, b) => a + b, 0) / resolutionTimes.length;
    const sortedTimes = [...resolutionTimes].sort((a, b) => a - b);
    const medianResolutionTime = sortedTimes[Math.floor(sortedTimes.length / 2)];
    
    const quickResolutions = resolutionTimes.filter(t => t <= 48).length; // 1-2 days
    const slowResolutions = resolutionTimes.filter(t => t >= 120).length; // >5 days
    
    insights.push({
      issueType,
      avgResolutionTime,
      medianResolutionTime,
      commonSteps: [], // Would be extracted from comments in full implementation
      reusablePlaybook: [],
      quickResolutions,
      quickResolutionPercentage: (quickResolutions / resolutionTimes.length) * 100,
      slowResolutions,
      slowResolutionPercentage: (slowResolutions / resolutionTimes.length) * 100,
    });
  });
  
  return insights.sort((a, b) => b.avgResolutionTime - a.avgResolutionTime);
}

/**
 * Identifies first-contact resolution opportunities
 */
function identifyFirstContactOpportunities(
  tickets: ZendeskTicket[],
  ticketDetails?: Map<number, { description: string; comments?: any[] }>
): FirstContactOpportunity[] {
  const opportunities: FirstContactOpportunity[] = [];
  const classificationGroups = new Map<string, ZendeskTicket[]>();
  
  tickets.forEach(ticket => {
    const classification = classifyTicket(ticket);
    const key = `${classification.product || 'unknown'}_${classification.ticketType || 'unknown'}`;
    
    if (!classificationGroups.has(key)) {
      classificationGroups.set(key, []);
    }
    classificationGroups.get(key)!.push(ticket);
  });
  
  classificationGroups.forEach((groupTickets, issueType) => {
    // Estimate replies from comments (if available)
    const ticketsWithComments = groupTickets.filter(t => {
      const details = ticketDetails?.get(t.id);
      return details && details.comments && details.comments.length > 0;
    });
    
    const avgReplies = ticketsWithComments.length > 0
      ? ticketsWithComments.reduce((sum, t) => {
          const comments = ticketDetails?.get(t.id)?.comments || [];
          return sum + comments.length;
        }, 0) / ticketsWithComments.length
      : 0;
    
    const resolutionTimes = groupTickets
      .map(t => calculateResolutionTime(t))
      .filter((t): t is number => t !== null);
    
    const avgResolutionTime = resolutionTimes.length > 0
      ? resolutionTimes.reduce((a, b) => a + b, 0) / resolutionTimes.length
      : 0;
    
    // Identify quick resolutions (likely first-contact)
    const quickResolutions = resolutionTimes.filter(t => t <= 24).length;
    
    if (quickResolutions >= 3 && avgResolutionTime < 48) {
      opportunities.push({
        issueType,
        count: groupTickets.length,
        avgReplies: Math.round(avgReplies * 10) / 10,
        avgResolutionTime,
        commonCharacteristics: [
          `Average resolution time: ${Math.round(avgResolutionTime)} hours`,
          `Quick resolutions: ${quickResolutions} tickets`,
        ],
        recommendation: `Consider moving to Tier-1 support or creating automated response. ${quickResolutions} tickets resolved in <24 hours suggest this is a common, well-understood issue.`,
        estimatedTimeSavings: avgResolutionTime * 0.5, // 50% reduction if automated
      });
    }
  });
  
  return opportunities.sort((a, b) => b.count - a.count);
}

/**
 * Detects escalation patterns
 */
function detectEscalationPatterns(
  tickets: ZendeskTicket[],
  ticketDetails?: Map<number, { description: string; comments?: any[] }>
): EscalationPattern[] {
  const patterns: EscalationPattern[] = [];
  
  // Group by support level changes (would need comment analysis for full implementation)
  // For now, identify tickets that took long to resolve (likely escalations)
  const longResolutionTickets = tickets.filter(t => {
    const resolutionTime = calculateResolutionTime(t);
    return resolutionTime !== null && resolutionTime > 120; // >5 days
  });
  
  if (longResolutionTickets.length > 10) {
    const avgTime = longResolutionTickets.reduce((sum, t) => {
      const time = calculateResolutionTime(t);
      return sum + (time || 0);
    }, 0) / longResolutionTickets.length;
    
    patterns.push({
      pattern: 'Long Resolution Time (>5 days)',
      count: longResolutionTickets.length,
      avgTimeToEscalate: avgTime,
      commonTriggers: [
        'Complex technical issues',
        'Missing information from customer',
        'Requires multiple team coordination',
      ],
      preventionRules: [
        'If ticket age > 3 days and status = open, flag for review',
        'If priority = urgent and age > 24 hours, escalate immediately',
        'If ticket has >5 comments, likely needs escalation',
      ],
      estimatedPreventableEscalations: Math.floor(longResolutionTickets.length * 0.3),
    });
  }
  
  // High priority backlog
  const highPriorityOpen = tickets.filter(t => 
    (t.priority === 'high' || t.priority === 'urgent') && 
    (t.status === 'open' || t.status === 'new' || t.status === 'pending')
  );
  
  if (highPriorityOpen.length > 5) {
    patterns.push({
      pattern: 'High Priority Backlog',
      count: highPriorityOpen.length,
      avgTimeToEscalate: 0,
      commonTriggers: [
        'Insufficient staffing during peak times',
        'Complex issues requiring specialized knowledge',
      ],
      preventionRules: [
        'Auto-assign urgent tickets to senior agents',
        'Set SLA alerts for high priority tickets',
      ],
      estimatedPreventableEscalations: Math.floor(highPriorityOpen.length * 0.2),
    });
  }
  
  return patterns;
}

/**
 * Identifies knowledge gaps
 */
function identifyKnowledgeGaps(
  issuePatterns: IssuePattern[],
  tickets: ZendeskTicket[]
): KnowledgeGap[] {
  const gaps: KnowledgeGap[] = [];
  
  // Focus on high-frequency patterns with long resolution times
  const highFrequencyPatterns = issuePatterns
    .filter(p => p.count >= 10 && p.avgResolutionTime > 24)
    .slice(0, 10);
  
  highFrequencyPatterns.forEach(pattern => {
    gaps.push({
      issueType: pattern.label,
      frequency: pattern.count,
      avgResolutionTime: pattern.avgResolutionTime,
      currentDocumentation: [], // Would check against KB in full implementation
      recommendedKB: {
        title: `How to Resolve: ${pattern.label}`,
        steps: [
          'Identify the issue using common symptoms',
          ...pattern.symptoms.slice(0, 3).map(s => `Check for: ${s}`),
          'Apply standard resolution steps',
          'Verify resolution',
        ],
        audience: pattern.avgResolutionTime < 48 ? 'L1' : 'L2',
        estimatedImpact: `Expected to reduce resolution time by ${Math.round(pattern.avgResolutionTime * 0.3)} hours`,
      },
    });
  });
  
  return gaps;
}

/**
 * Generates AI copilot recommendations
 */
function generateAICopilotRecommendations(
  issuePatterns: IssuePattern[],
  tickets: ZendeskTicket[],
  ticketDetails?: Map<number, { description: string; comments?: any[] }>
): AICopilotRecommendation[] {
  const recommendations: AICopilotRecommendation[] = [];
  const ticketMap = new Map(tickets.map(t => [t.id, t]));
  
  // Generate recommendations for top patterns
  issuePatterns.slice(0, 15).forEach(pattern => {
    const sampleTicket = ticketMap.get(pattern.ticketIds[0]);
    if (!sampleTicket) return;
    
    const classification = classifyTicket(sampleTicket);
    
    recommendations.push({
      issueType: pattern.label,
      similarIssuesQuery: `${pattern.commonProducts.join(' OR ')} ${pattern.commonTags.slice(0, 3).join(' ')}`,
      likelyRootCause: pattern.rootCauses[0] || 'Configuration or setup issue',
      suggestedFix: `Review similar tickets: ${pattern.ticketIds.slice(0, 3).join(', ')}. Common resolution involves ${pattern.symptoms[0] || 'standard troubleshooting'}.`,
      clarifyingQuestions: [
        `Can you confirm if ${pattern.symptoms[0] || 'the issue'} is occurring?`,
        `What is your current ${classification.product || 'product'} version?`,
        `When did you first notice this issue?`,
      ],
      confidence: Math.min(70 + pattern.count, 95), // Higher confidence for more frequent patterns
      supportingEvidence: pattern.sampleTickets.slice(0, 3).map(t => ({
        ticketId: t.id,
        similarity: 0.8,
        resolution: `Resolved in ${Math.round(t.resolutionTime)} hours`,
      })),
    });
  });
  
  return recommendations;
}

/**
 * Calculates ROI metrics
 */
function calculateROIMetrics(report: IntelligenceReport): ROIMetrics {
  const totalTickets = report.summary.totalTicketsAnalyzed;
  
  // Estimate potential improvements
  const avgResolutionTimeReduction = 15; // 15% reduction from KB articles and automation
  const escalationReduction = 20; // 20% reduction from early detection
  const agentTimeReduction = 25; // 25% reduction from copilot assistance
  
  // Estimate monthly ticket volume (assuming analysis period represents typical month)
  const monthlyTickets = totalTickets;
  const avgHoursPerTicket = 4; // Estimated average
  const agentCostPerHour = 50; // Adjust based on actual cost
  
  const hoursSavedPerTicket = avgHoursPerTicket * (agentTimeReduction / 100);
  const estimatedHoursSavedPerMonth = monthlyTickets * hoursSavedPerTicket;
  const estimatedCostSavingsPerMonth = estimatedHoursSavedPerMonth * agentCostPerHour;
  
  // Identify highest ROI findings
  const highestROIFindings: Array<{
    finding: string;
    impact: string;
    effort: string;
    priority: number;
  }> = [];
  
  // First contact opportunities
  report.firstContactOpportunities.slice(0, 3).forEach(opp => {
    highestROIFindings.push({
      finding: `Automate ${opp.issueType} responses`,
      impact: `Save ${opp.estimatedTimeSavings.toFixed(1)} hours per ticket × ${opp.count} tickets = ${(opp.estimatedTimeSavings * opp.count).toFixed(1)} hours`,
      effort: 'medium',
      priority: 9,
    });
  });
  
  // Knowledge gaps
  report.knowledgeGaps.slice(0, 3).forEach(gap => {
    highestROIFindings.push({
      finding: `Create KB article for ${gap.issueType}`,
      impact: `Reduce resolution time by ${Math.round(gap.avgResolutionTime * 0.3)} hours × ${gap.frequency} tickets`,
      effort: 'low',
      priority: 8,
    });
  });
  
  // Escalation prevention
  report.escalationPatterns.forEach(pattern => {
    if (pattern.estimatedPreventableEscalations > 0) {
      highestROIFindings.push({
        finding: `Implement early detection for ${pattern.pattern}`,
        impact: `Prevent ${pattern.estimatedPreventableEscalations} escalations`,
        effort: 'medium',
        priority: 7,
      });
    }
  });
  
  return {
    potentialResolutionTimeReduction: avgResolutionTimeReduction,
    potentialEscalationReduction: escalationReduction,
    potentialAgentTimeReduction: agentTimeReduction,
    estimatedHoursSavedPerMonth: Math.round(estimatedHoursSavedPerMonth),
    estimatedCostSavingsPerMonth: Math.round(estimatedCostSavingsPerMonth),
    highestROIFindings: highestROIFindings.sort((a, b) => b.priority - a.priority).slice(0, 10),
  };
}

/**
 * Main intelligence analysis function
 * Analyzes tickets to extract actionable patterns
 */
export async function analyzeTicketIntelligence(
  tickets: ZendeskTicket[],
  ticketDetails?: Map<number, { description: string; comments?: any[] }>
): Promise<IntelligenceReport> {
  
  const now = new Date();
  
  // Prepare tickets with text for clustering
  const ticketsWithText = tickets.map(t => ({
    id: t.id,
    subject: t.subject,
    description: ticketDetails?.get(t.id)?.description || '',
  }));
  
  // Step 1: Semantic Clustering for Issue Pattern Discovery
  const clusters = clusterTicketsBySemanticSimilarity(ticketsWithText);
  
  // Step 2: Extract Issue Patterns from Clusters
  const issuePatterns = await extractIssuePatterns(clusters, tickets, ticketDetails);
  
  // Step 3: Resolution Analysis
  const resolutionInsights = analyzeResolutions(tickets, ticketDetails);
  
  // Step 4: First Contact Resolution Opportunities
  const firstContactOpportunities = identifyFirstContactOpportunities(tickets, ticketDetails);
  
  // Step 5: Escalation Pattern Detection
  const escalationPatterns = detectEscalationPatterns(tickets, ticketDetails);
  
  // Step 6: Knowledge Gap Identification
  const knowledgeGaps = identifyKnowledgeGaps(issuePatterns, tickets);
  
  // Step 7: AI Copilot Recommendations
  const aiCopilotRecommendations = generateAICopilotRecommendations(issuePatterns, tickets, ticketDetails);
  
  // Step 8: ROI Metrics Calculation
  const roiMetrics = calculateROIMetrics({
    summary: {
      totalTicketsAnalyzed: tickets.length,
      analysisPeriod: {
        start: tickets.length > 0 ? tickets[tickets.length - 1].created_at : '',
        end: tickets.length > 0 ? tickets[0].created_at : '',
      },
      topIssuePatterns: issuePatterns.length,
      totalHoursAnalyzed: 0,
    },
    issuePatterns,
    resolutionInsights,
    firstContactOpportunities,
    escalationPatterns,
    knowledgeGaps,
    aiCopilotRecommendations,
    roiMetrics: {
      potentialResolutionTimeReduction: 0,
      potentialEscalationReduction: 0,
      potentialAgentTimeReduction: 0,
      estimatedHoursSavedPerMonth: 0,
      estimatedCostSavingsPerMonth: 0,
      highestROIFindings: [],
    },
    generatedAt: now.toISOString(),
  });
  
  // Calculate total hours analyzed
  const totalHours = tickets.reduce((sum, t) => {
    const time = calculateResolutionTime(t);
    return sum + (time || 0);
  }, 0);
  
  const report: IntelligenceReport = {
    summary: {
      totalTicketsAnalyzed: tickets.length,
      analysisPeriod: {
        start: tickets.length > 0 ? tickets[tickets.length - 1].created_at : '',
        end: tickets.length > 0 ? tickets[0].created_at : '',
      },
      topIssuePatterns: issuePatterns.length,
      totalHoursAnalyzed: Math.round(totalHours),
    },
    issuePatterns,
    resolutionInsights,
    firstContactOpportunities,
    escalationPatterns,
    knowledgeGaps,
    aiCopilotRecommendations,
    roiMetrics,
    generatedAt: now.toISOString(),
  };
  
  return report;
}


