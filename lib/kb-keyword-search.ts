import { KBTextDocument } from './kb-text-loader';

export interface KeywordSearchResult {
  document: KBTextDocument;
  score: number;
  matchDetails: {
    termMatches: Array<{ term: string; count: number }>;
    titleMatch: boolean;
    categoryMatch: boolean;
  };
}

/**
 * Common stop words to filter out
 */
const STOP_WORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'her', 'was', 
  'one', 'our', 'out', 'day', 'get', 'has', 'him', 'his', 'how', 'its', 'may', 
  'new', 'now', 'old', 'see', 'two', 'way', 'who', 'boy', 'did', 'let', 'put', 
  'say', 'she', 'too', 'use', 'this', 'that', 'with', 'from', 'have', 'been',
  'will', 'what', 'when', 'where', 'which', 'there', 'their', 'they', 'them',
  'than', 'then', 'these', 'those', 'through', 'during', 'before', 'after'
]);

/**
 * Tokenizes text into meaningful terms
 */
function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/\W+/)
    .filter(t => t.length > 2)
    .filter(t => !STOP_WORDS.has(t));
}

/**
 * Calculates TF-IDF score for a term in a document
 */
function calculateTFIDF(
  term: string,
  document: KBTextDocument,
  allDocuments: KBTextDocument[]
): number {
  const docTokens = tokenize(document.content);
  const termLower = term.toLowerCase();
  const termFreq = docTokens.filter(t => t === termLower).length;
  
  if (termFreq === 0) return 0;
  
  const tf = termFreq / docTokens.length;
  
  // Document frequency (how many documents contain this term)
  const docsWithTerm = allDocuments.filter(doc => {
    const tokens = tokenize(doc.content);
    return tokens.includes(termLower);
  }).length;
  
  const idf = Math.log(allDocuments.length / (docsWithTerm + 1));
  
  return tf * idf;
}

/**
 * Keyword-based search (local, fast, free)
 */
export function searchKBByKeywords(
  documents: KBTextDocument[],
  query: string,
  topK: number = 10,
  minScore: number = 0.1
): KeywordSearchResult[] {
  const queryTerms = tokenize(query);
  
  if (queryTerms.length === 0) {
    return [];
  }
  
  const results: KeywordSearchResult[] = documents.map(doc => {
    const docTokens = tokenize(doc.content);
    const titleLower = doc.title.toLowerCase();
    
    let score = 0;
    const termMatches: Array<{ term: string; count: number }> = [];
    
    queryTerms.forEach(term => {
      const termLower = term.toLowerCase();
      const count = docTokens.filter(t => t === termLower).length;
      
      if (count > 0) {
        // Base score from TF-IDF
        const tfidf = calculateTFIDF(term, doc, documents);
        score += tfidf * 10; // Scale up
        
        // Bonus for title matches (strong signal)
        if (titleLower.includes(termLower)) {
          score += 20;
        }
        
        // Bonus for exact phrase matches
        if (doc.content.toLowerCase().includes(termLower)) {
          score += 5;
        }
        
        termMatches.push({ term, count });
      }
    });
    
    // Category relevance boost
    const queryLower = query.toLowerCase();
    const categoryMatch = 
      (queryLower.includes('compliance') && doc.category === 'compliance') ||
      (queryLower.includes('platform') && doc.category === 'platform') ||
      (queryLower.includes('solution') && doc.category === 'solution') ||
      (queryLower.includes('system') && doc.category === 'system') ||
      (queryLower.includes('help') && doc.category === 'help-center');
    
    if (categoryMatch) {
      score += 5;
    }
    
    // Boost solution documentation (most relevant for support)
    if (doc.category === 'solution') {
      score += 3;
    }
    
    return {
      document: doc,
      score,
      matchDetails: {
        termMatches,
        titleMatch: queryTerms.some(t => titleLower.includes(t.toLowerCase())),
        categoryMatch,
      },
    };
  });
  
  return results
    .filter(r => r.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

/**
 * Finds relevant KB documents for an issue pattern
 */
export function findRelevantKBDocuments(
  documents: KBTextDocument[],
  issuePattern: {
    label: string;
    symptoms: string[];
    rootCauses: string[];
    commonTags: string[];
  },
  topK: number = 5
): KeywordSearchResult[] {
  // Build comprehensive query from pattern
  const queryParts = [
    issuePattern.label,
    ...issuePattern.symptoms.slice(0, 3),
    ...issuePattern.rootCauses.slice(0, 2),
    ...issuePattern.commonTags.slice(0, 3),
  ];
  
  const query = queryParts.join(' ');
  
  return searchKBByKeywords(documents, query, topK, 0.5);
}

