import { NextRequest, NextResponse } from 'next/server';
import { loadKBTextFiles } from '@/lib/kb-text-loader';
import { searchKBByKeywords } from '@/lib/kb-keyword-search';

export const dynamic = 'force-dynamic';

/**
 * API Route: GET /api/kb/search?query=...
 * 
 * Searches knowledge base for relevant articles based on query text.
 * Used by support agents to find relevant KB articles for tickets.
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const query = searchParams.get('query');
    const topK = parseInt(searchParams.get('topK') || '5');
    
    if (!query || query.trim().length === 0) {
      return NextResponse.json(
        { error: 'Query parameter is required' },
        { status: 400 }
      );
    }
    
    // Load KB documents
    const documents = loadKBTextFiles();
    
    if (documents.length === 0) {
      return NextResponse.json({
        results: [],
        message: 'No KB documents found. Run "npm run extract-kb" to index knowledge base.',
      });
    }
    
    // Search using keyword search (local, fast)
    const results = searchKBByKeywords(documents, query, topK, 0.3);
    
    // Format results for UI
    const formattedResults = results.map(r => ({
      document: {
        id: r.document.id,
        title: r.document.title,
        category: r.document.category as 'compliance' | 'platform' | 'solution' | 'system' | 'help-center',
        subcategory: r.document.subcategory,
        fileName: r.document.fileName,
        metadata: r.document.metadata,
      },
      score: Math.round(r.score * 10) / 10,
      relevance: Math.min(r.score / 50, 1.0), // Normalize to 0-1
      matchDetails: r.matchDetails,
      // Include a snippet of matching content
      snippet: getRelevantSnippet(r.document.content, query, 200),
    }));
    
    return NextResponse.json({
      results: formattedResults,
      totalFound: results.length,
      query,
    });
  } catch (error) {
    console.error('KB search error:', error);
    return NextResponse.json(
      { error: 'Failed to search knowledge base', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

/**
 * Extracts a relevant snippet from document content
 */
function getRelevantSnippet(content: string, query: string, maxLength: number): string {
  const queryTerms = query.toLowerCase().split(/\s+/).filter(t => t.length > 2);
  const contentLower = content.toLowerCase();
  
  // Find first occurrence of any query term
  let bestIndex = -1;
  for (const term of queryTerms) {
    const index = contentLower.indexOf(term);
    if (index !== -1 && (bestIndex === -1 || index < bestIndex)) {
      bestIndex = index;
    }
  }
  
  if (bestIndex === -1) {
    // No match found, return beginning
    return content.substring(0, maxLength) + '...';
  }
  
  // Extract snippet around the match
  const start = Math.max(0, bestIndex - 50);
  const end = Math.min(content.length, bestIndex + maxLength);
  let snippet = content.substring(start, end);
  
  if (start > 0) snippet = '...' + snippet;
  if (end < content.length) snippet = snippet + '...';
  
  return snippet;
}

