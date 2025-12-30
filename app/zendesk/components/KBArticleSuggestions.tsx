'use client';

import { useState, useEffect } from 'react';
import { ZendeskTicketDetail } from '@/types/zendesk';

interface KBArticle {
  document: {
    id: string;
    title: string;
    category: 'compliance' | 'platform' | 'solution' | 'system' | 'help-center';
    subcategory?: string;
    fileName: string;
    metadata: {
      year?: number;
      version?: string;
      product?: string;
      pages?: number;
      extractedAt: string;
    };
  };
  score: number;
  relevance: number;
  matchDetails: {
    termMatches: Array<{ term: string; count: number }>;
    titleMatch: boolean;
    categoryMatch: boolean;
  };
  snippet: string;
}

interface KBArticleSuggestionsProps {
  ticket: ZendeskTicketDetail | null;
}

export default function KBArticleSuggestions({ ticket }: KBArticleSuggestionsProps) {
  const [articles, setArticles] = useState<KBArticle[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ticket) {
      setArticles([]);
      return;
    }

    async function fetchKBArticles() {
      try {
        setLoading(true);
        setError(null);

        // Build query from ticket content
        const queryParts = [
          ticket.subject,
          ticket.description,
          ...(ticket.tags || []).slice(0, 5), // Use top 5 tags
        ].filter(Boolean);

        const query = queryParts.join(' ');

        if (query.trim().length < 10) {
          setArticles([]);
          return;
        }

        const response = await fetch(`/api/kb/search?query=${encodeURIComponent(query)}&topK=5`);

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to fetch KB articles');
        }

        const data = await response.json();
        setArticles(data.results || []);
      } catch (err) {
        console.error('Error fetching KB articles:', err);
        setError(err instanceof Error ? err.message : 'Failed to load KB articles');
        setArticles([]);
      } finally {
        setLoading(false);
      }
    }

    // Debounce search to avoid too many requests
    const timeoutId = setTimeout(fetchKBArticles, 500);
    return () => clearTimeout(timeoutId);
  }, [ticket?.id, ticket?.subject, ticket?.description, ticket?.tags?.join(',')]);

  if (!ticket) {
    return null;
  }

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'solution':
        return '#4caf50';
      case 'platform':
        return '#2196f3';
      case 'compliance':
        return '#ff9800';
      case 'system':
        return '#9c27b0';
      case 'help-center':
        return '#00bcd4';
      default:
        return '#666';
    }
  };

  const getRelevanceBadge = (relevance: number) => {
    if (relevance >= 0.8) return { text: 'Highly Relevant', color: '#4caf50' };
    if (relevance >= 0.6) return { text: 'Relevant', color: '#ff9800' };
    return { text: 'Possibly Relevant', color: '#999' };
  };

  return (
    <div
      style={{
        marginTop: '2rem',
        padding: '1.5rem',
        backgroundColor: '#f0f7ff',
        borderRadius: '8px',
        border: '1px solid #b3d9ff',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '1rem' }}>
        <span style={{ fontSize: '1.25rem', marginRight: '0.5rem' }}>📚</span>
        <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '600', color: '#0066cc' }}>
          Relevant Knowledge Base Articles
        </h3>
      </div>

      {loading && (
        <div style={{ padding: '1rem', textAlign: 'center', color: '#666' }}>
          Searching knowledge base...
        </div>
      )}

      {error && (
        <div style={{ padding: '1rem', backgroundColor: '#ffebee', borderRadius: '4px', color: '#c62828', fontSize: '0.9rem' }}>
          {error}
        </div>
      )}

      {!loading && !error && articles.length === 0 && (
        <div style={{ padding: '1rem', textAlign: 'center', color: '#666', fontSize: '0.9rem' }}>
          No relevant KB articles found. Try the manual search below or check if KB is indexed.
        </div>
      )}

      {!loading && !error && articles.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {articles.map((article, idx) => {
            const relevanceBadge = getRelevanceBadge(article.relevance);
            return (
              <div
                key={article.document.id}
                style={{
                  padding: '1rem',
                  backgroundColor: 'white',
                  borderRadius: '6px',
                  border: '1px solid #ddd',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '0.75rem' }}>
                  <div style={{ flex: 1 }}>
                    <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '1rem', fontWeight: '600', color: '#333' }}>
                      {article.document.title}
                    </h4>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                      <span
                        style={{
                          padding: '0.25rem 0.5rem',
                          backgroundColor: getCategoryColor(article.document.category),
                          color: 'white',
                          borderRadius: '4px',
                          fontSize: '0.75rem',
                          fontWeight: '500',
                          textTransform: 'capitalize',
                        }}
                      >
                        {article.document.category}
                      </span>
                      {article.document.metadata.version && (
                        <span
                          style={{
                            padding: '0.25rem 0.5rem',
                            backgroundColor: '#e3f2fd',
                            color: '#1976d2',
                            borderRadius: '4px',
                            fontSize: '0.75rem',
                          }}
                        >
                          v{article.document.metadata.version}
                        </span>
                      )}
                      {article.document.metadata.year && (
                        <span
                          style={{
                            padding: '0.25rem 0.5rem',
                            backgroundColor: '#fff3e0',
                            color: '#e65100',
                            borderRadius: '4px',
                            fontSize: '0.75rem',
                          }}
                        >
                          {article.document.metadata.year}
                        </span>
                      )}
                      <span
                        style={{
                          padding: '0.25rem 0.5rem',
                          backgroundColor: relevanceBadge.color + '20',
                          color: relevanceBadge.color,
                          borderRadius: '4px',
                          fontSize: '0.75rem',
                          fontWeight: '500',
                        }}
                      >
                        {relevanceBadge.text}
                      </span>
                    </div>
                  </div>
                </div>

                {article.snippet && (
                  <div
                    style={{
                      padding: '0.75rem',
                      backgroundColor: '#f9f9f9',
                      borderRadius: '4px',
                      fontSize: '0.85rem',
                      color: '#555',
                      lineHeight: '1.5',
                      marginTop: '0.5rem',
                    }}
                  >
                    {article.snippet}
                  </div>
                )}

                {article.matchDetails.termMatches.length > 0 && (
                  <div style={{ marginTop: '0.75rem', fontSize: '0.8rem', color: '#666' }}>
                    <strong>Matched terms:</strong>{' '}
                    {article.matchDetails.termMatches
                      .slice(0, 5)
                      .map(m => `${m.term} (${m.count}x)`)
                      .join(', ')}
                  </div>
                )}

                <div style={{ marginTop: '0.75rem', fontSize: '0.8rem', color: '#999' }}>
                  File: {article.document.fileName}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {articles.length > 0 && (
        <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #ddd', fontSize: '0.85rem', color: '#666' }}>
          💡 <strong>Tip:</strong> These articles are automatically matched based on ticket content. 
          Use the search box below to find additional articles.
        </div>
      )}
    </div>
  );
}

