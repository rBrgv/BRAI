'use client';

import { useState, useEffect, useRef } from 'react';

interface SearchResult {
  type: 'ticket' | 'kb';
  id: string;
  title: string;
  snippet?: string;
  metadata?: {
    status?: string;
    priority?: string;
    category?: string;
    score?: number;
  };
  url?: string;
}

interface UnifiedSearchProps {
  onTicketSelect?: (ticketId: number) => void;
  onKBSelect?: (articleId: string) => void;
}

export default function UnifiedSearch({ onTicketSelect, onKBSelect }: UnifiedSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'tickets' | 'kb'>('all');
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowResults(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      setShowResults(false);
      return;
    }

    const timeoutId = setTimeout(async () => {
      await performSearch(query);
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [query]);

  async function performSearch(searchQuery: string) {
    setLoading(true);
    setShowResults(true);

    try {
      const [ticketsResponse, kbResponse] = await Promise.all([
        fetch('/api/zendesk/open-tickets').catch(() => null),
        fetch(`/api/kb/search?query=${encodeURIComponent(searchQuery)}&topK=5`).catch(() => null),
      ]);

      const searchResults: SearchResult[] = [];

      // Process tickets
      if (ticketsResponse?.ok) {
        const tickets = await ticketsResponse.json();
        const filtered = tickets.filter((t: any) =>
          t.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
          String(t.id).includes(searchQuery)
        ).slice(0, 5);

        filtered.forEach((ticket: any) => {
          searchResults.push({
            type: 'ticket',
            id: String(ticket.id),
            title: ticket.subject,
            snippet: `Ticket #${ticket.id} • ${ticket.status}${ticket.priority ? ` • ${ticket.priority}` : ''}`,
            metadata: {
              status: ticket.status,
              priority: ticket.priority,
            },
            url: `#ticket-${ticket.id}`,
          });
        });
      }

      // Process KB articles
      if (kbResponse?.ok) {
        const kbData = await kbResponse.json();
        kbData.results?.forEach((article: any) => {
          searchResults.push({
            type: 'kb',
            id: article.document.id,
            title: article.document.title,
            snippet: article.snippet,
            metadata: {
              category: article.document.category,
              score: article.score,
            },
            url: article.document.metadata?.url,
          });
        });
      }

      setResults(searchResults);
    } catch (error) {
      console.error('Search error:', error);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  function handleResultClick(result: SearchResult) {
    if (result.type === 'ticket' && onTicketSelect) {
      onTicketSelect(parseInt(result.id));
    } else if (result.type === 'kb' && onKBSelect) {
      onKBSelect(result.id);
    }
    setShowResults(false);
    setQuery('');
  }

  const filteredResults = activeTab === 'all' 
    ? results 
    : results.filter(r => r.type === (activeTab === 'tickets' ? 'ticket' : 'kb'));

  const ticketCount = results.filter(r => r.type === 'ticket').length;
  const kbCount = results.filter(r => r.type === 'kb').length;

  return (
    <div ref={searchRef} style={{ position: 'relative', width: '100%', maxWidth: '800px', margin: '0 auto' }}>
      {/* Main Search Bar */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          marginBottom: showResults ? '0' : '2rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            width: '100%',
            height: '56px',
            padding: '0 20px',
            backgroundColor: '#fff',
            border: showResults ? '2px solid #4285f4' : '1px solid #dfe1e5',
            borderRadius: showResults ? '24px 24px 0 0' : '24px',
            boxShadow: showResults 
              ? '0 2px 5px 1px rgba(64,60,67,.16)' 
              : '0 2px 5px 1px rgba(64,60,67,.28)',
            transition: 'all 0.2s ease',
          }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            style={{ marginRight: '16px', color: '#9aa0a6', flexShrink: 0 }}
          >
            <path
              d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"
              fill="currentColor"
            />
          </svg>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => query.length >= 2 && setShowResults(true)}
            placeholder="Search tickets, knowledge base, or ask a question..."
            style={{
              flex: 1,
              border: 'none',
              outline: 'none',
              fontSize: '16px',
              color: '#202124',
              backgroundColor: 'transparent',
            }}
          />
          {loading && (
            <div style={{ marginLeft: '16px', display: 'flex', alignItems: 'center' }}>
              <div
                style={{
                  width: '20px',
                  height: '20px',
                  border: '2px solid #f3f3f3',
                  borderTop: '2px solid #4285f4',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite',
                }}
              />
            </div>
          )}
          {query && !loading && (
            <button
              onClick={() => {
                setQuery('');
                setResults([]);
                setShowResults(false);
              }}
              style={{
                marginLeft: '16px',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: '4px',
                display: 'flex',
                alignItems: 'center',
                color: '#70757a',
              }}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
              </svg>
            </button>
          )}
        </div>

        {/* Search Results Dropdown */}
        {showResults && (query.length >= 2 || results.length > 0) && (
          <div
            style={{
              position: 'absolute',
              top: '100%',
              left: 0,
              right: 0,
              backgroundColor: '#fff',
              border: '1px solid #dfe1e5',
              borderTop: 'none',
              borderRadius: '0 0 24px 24px',
              boxShadow: '0 4px 6px rgba(32,33,36,.28)',
              maxHeight: '600px',
              overflowY: 'auto',
              zIndex: 1000,
            }}
          >
            {/* Tabs */}
            {results.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  borderBottom: '1px solid #e8eaed',
                  padding: '0 16px',
                }}
              >
                <button
                  onClick={() => setActiveTab('all')}
                  style={{
                    padding: '12px 16px',
                    border: 'none',
                    background: 'none',
                    cursor: 'pointer',
                    fontSize: '14px',
                    color: activeTab === 'all' ? '#1a73e8' : '#5f6368',
                    borderBottom: activeTab === 'all' ? '3px solid #1a73e8' : '3px solid transparent',
                    fontWeight: activeTab === 'all' ? '500' : '400',
                  }}
                >
                  All ({results.length})
                </button>
                <button
                  onClick={() => setActiveTab('tickets')}
                  style={{
                    padding: '12px 16px',
                    border: 'none',
                    background: 'none',
                    cursor: 'pointer',
                    fontSize: '14px',
                    color: activeTab === 'tickets' ? '#1a73e8' : '#5f6368',
                    borderBottom: activeTab === 'tickets' ? '3px solid #1a73e8' : '3px solid transparent',
                    fontWeight: activeTab === 'tickets' ? '500' : '400',
                  }}
                >
                  Tickets ({ticketCount})
                </button>
                <button
                  onClick={() => setActiveTab('kb')}
                  style={{
                    padding: '12px 16px',
                    border: 'none',
                    background: 'none',
                    cursor: 'pointer',
                    fontSize: '14px',
                    color: activeTab === 'kb' ? '#1a73e8' : '#5f6368',
                    borderBottom: activeTab === 'kb' ? '3px solid #1a73e8' : '3px solid transparent',
                    fontWeight: activeTab === 'kb' ? '500' : '400',
                  }}
                >
                  Knowledge Base ({kbCount})
                </button>
              </div>
            )}

            {/* Results List */}
            {loading && (
              <div style={{ padding: '40px', textAlign: 'center', color: '#5f6368' }}>
                Searching...
              </div>
            )}

            {!loading && filteredResults.length === 0 && query.length >= 2 && (
              <div style={{ padding: '40px', textAlign: 'center', color: '#5f6368' }}>
                <div style={{ fontSize: '16px', marginBottom: '8px' }}>No results found</div>
                <div style={{ fontSize: '14px' }}>Try different keywords or check your spelling</div>
              </div>
            )}

            {!loading && filteredResults.length > 0 && (
              <div>
                {filteredResults.map((result, idx) => (
                  <div
                    key={`${result.type}-${result.id}-${idx}`}
                    onClick={() => handleResultClick(result)}
                    style={{
                      padding: '12px 20px',
                      cursor: 'pointer',
                      borderBottom: idx < filteredResults.length - 1 ? '1px solid #f1f3f4' : 'none',
                      display: 'flex',
                      alignItems: 'flex-start',
                      transition: 'background-color 0.1s',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = '#f8f9fa';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'transparent';
                    }}
                  >
                    <div style={{ marginRight: '16px', flexShrink: 0, marginTop: '2px' }}>
                      {result.type === 'ticket' ? (
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="#5f6368">
                          <path d="M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z" />
                        </svg>
                      ) : (
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="#5f6368">
                          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                        </svg>
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: '16px',
                          color: '#1a73e8',
                          marginBottom: '4px',
                          fontWeight: '400',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {result.title}
                      </div>
                      {result.snippet && (
                        <div
                          style={{
                            fontSize: '14px',
                            color: '#5f6368',
                            lineHeight: '1.4',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                          }}
                        >
                          {result.snippet}
                        </div>
                      )}
                      {result.metadata?.category && (
                        <div style={{ fontSize: '12px', color: '#80868b', marginTop: '4px' }}>
                          {result.metadata.category}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <style jsx>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

