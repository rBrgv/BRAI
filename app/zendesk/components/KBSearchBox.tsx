'use client';

import { useState } from 'react';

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
    };
  };
  score: number;
  relevance: number;
  snippet: string;
  matchDetails: {
    termMatches: Array<{ term: string; count: number }>;
  };
}

export default function KBSearchBox() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<KBArticle[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [expanded, setExpanded] = useState(false);

  async function handleSearch() {
    if (!query.trim()) {
      setResults([]);
      setSearched(false);
      return;
    }

    setLoading(true);
    setSearched(true);
    setExpanded(true);
    try {
      const response = await fetch(`/api/kb/search?query=${encodeURIComponent(query)}&topK=10`);
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to search KB');
      }
      
      const data = await response.json();
      setResults(data.results || []);
    } catch (error) {
      console.error('KB search error:', error);
      setResults([]);
    } finally {
      setLoading(false);
    }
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

  return (
    <div
      style={{
        marginTop: '1.5rem',
        padding: '1rem',
        backgroundColor: '#f9f9f9',
        borderRadius: '8px',
        border: '1px solid #ddd',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <span style={{ fontSize: '1.1rem', marginRight: '0.5rem' }}>🔍</span>
          <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: '600' }}>Search Knowledge Base</h4>
        </div>
        {searched && (
          <button
            onClick={() => setExpanded(!expanded)}
            style={{
              padding: '0.25rem 0.5rem',
              backgroundColor: '#e3f2fd',
              border: '1px solid #b3d9ff',
              borderRadius: '4px',
              fontSize: '0.8rem',
              cursor: 'pointer',
              color: '#0066cc',
            }}
          >
            {expanded ? '▼ Collapse' : '▶ Expand'}
          </button>
        )}
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: expanded ? '1rem' : '0' }}>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
          placeholder="Search KB articles by keywords..."
          style={{
            flex: 1,
            padding: '0.5rem',
            border: '1px solid #ddd',
            borderRadius: '4px',
            fontSize: '0.9rem',
          }}
        />
        <button
          onClick={handleSearch}
          disabled={loading || !query.trim()}
          style={{
            padding: '0.5rem 1rem',
            backgroundColor: loading || !query.trim() ? '#ccc' : '#0066cc',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: loading || !query.trim() ? 'not-allowed' : 'pointer',
            fontSize: '0.9rem',
            fontWeight: '500',
          }}
        >
          {loading ? 'Searching...' : 'Search'}
        </button>
      </div>

      {expanded && searched && (
        <>
          {loading && (
            <div style={{ padding: '1rem', textAlign: 'center', color: '#666', fontSize: '0.9rem' }}>
              Searching...
            </div>
          )}

          {!loading && results.length > 0 && (
            <div>
              <div style={{ fontSize: '0.85rem', color: '#666', marginBottom: '0.75rem' }}>
                Found {results.length} article{results.length !== 1 ? 's' : ''}:
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '500px', overflowY: 'auto' }}>
                {results.map((article) => (
                  <div
                    key={article.document.id}
                    style={{
                      padding: '0.75rem',
                      backgroundColor: 'white',
                      borderRadius: '6px',
                      border: '1px solid #ddd',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '0.5rem' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: '500', marginBottom: '0.25rem', fontSize: '0.95rem' }}>
                          {article.document.title}
                        </div>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                          <span
                            style={{
                              padding: '0.2rem 0.4rem',
                              backgroundColor: getCategoryColor(article.document.category),
                              color: 'white',
                              borderRadius: '3px',
                              fontSize: '0.7rem',
                              fontWeight: '500',
                              textTransform: 'capitalize',
                            }}
                          >
                            {article.document.category}
                          </span>
                          {article.document.metadata.version && (
                            <span
                              style={{
                                padding: '0.2rem 0.4rem',
                                backgroundColor: '#e3f2fd',
                                color: '#1976d2',
                                borderRadius: '3px',
                                fontSize: '0.7rem',
                              }}
                            >
                              v{article.document.metadata.version}
                            </span>
                          )}
                          {article.document.metadata.year && (
                            <span
                              style={{
                                padding: '0.2rem 0.4rem',
                                backgroundColor: '#fff3e0',
                                color: '#e65100',
                                borderRadius: '3px',
                                fontSize: '0.7rem',
                              }}
                            >
                              {article.document.metadata.year}
                            </span>
                          )}
                        </div>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#666', marginLeft: '0.5rem' }}>
                        Score: {article.score}
                      </div>
                    </div>

                    {article.snippet && (
                      <div
                        style={{
                          padding: '0.5rem',
                          backgroundColor: '#f9f9f9',
                          borderRadius: '4px',
                          fontSize: '0.85rem',
                          color: '#555',
                          lineHeight: '1.4',
                          marginTop: '0.5rem',
                        }}
                      >
                        {article.snippet}
                      </div>
                    )}

                    {article.matchDetails.termMatches.length > 0 && (
                      <div style={{ marginTop: '0.5rem', fontSize: '0.75rem', color: '#666' }}>
                        <strong>Matched:</strong>{' '}
                        {article.matchDetails.termMatches
                          .slice(0, 3)
                          .map(m => m.term)
                          .join(', ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {!loading && results.length === 0 && (
            <div style={{ padding: '1rem', backgroundColor: '#fff3cd', borderRadius: '4px', fontSize: '0.85rem', color: '#856404', textAlign: 'center' }}>
              No articles found. Try different keywords or check if KB is indexed.
            </div>
          )}
        </>
      )}
    </div>
  );
}

