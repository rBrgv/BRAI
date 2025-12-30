'use client';

import { useState, useEffect, useMemo } from 'react';
import { ZendeskTicket } from '@/types/zendesk';
import { ZendeskTicketDetail } from '@/types/zendesk';
import { classifyTicket, getClassificationSummary } from '@/lib/ticket-classifier';
import KBArticleSuggestions from './components/KBArticleSuggestions';
import KBSearchBox from './components/KBSearchBox';
import UnifiedSearch from './components/UnifiedSearch';

/**
 * SAI360 Support Intelligence Platform
 * 
 * Enterprise-grade support ticket management with integrated knowledge base search
 */
export default function ZendeskPage() {
  // List state
  const [tickets, setTickets] = useState<ZendeskTicket[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Selection and search state
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'search' | 'tickets'>('search');

  // Filter state
  const [filterProduct, setFilterProduct] = useState<string>('all');
  const [filterTicketType, setFilterTicketType] = useState<string>('all');
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterTicketProduct, setFilterTicketProduct] = useState<string>('all');
  const [filterYear, setFilterYear] = useState<string>('all');
  const [filterMonth, setFilterMonth] = useState<string>('all');

  // Detail state
  const [detailTicket, setDetailTicket] = useState<ZendeskTicketDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const subdomain = 'sai360';

  // Fetch tickets on component mount
  useEffect(() => {
    async function fetchTickets() {
      try {
        setLoading(true);
        setError(null);

        const response = await fetch('/api/zendesk/open-tickets');

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.details || errorData.error || 'Failed to fetch tickets');
        }

        const data: ZendeskTicket[] = await response.json();
        setTickets(data);

        if (data.length > 0 && selectedTicketId === null) {
          setSelectedTicketId(data[0].id);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An unknown error occurred');
      } finally {
        setLoading(false);
      }
    }

    fetchTickets();
  }, []);

  // Fetch ticket detail when selection changes
  useEffect(() => {
    if (selectedTicketId === null) {
      setDetailTicket(null);
      return;
    }

    async function fetchTicketDetail() {
      try {
        setDetailLoading(true);
        setDetailError(null);

        const response = await fetch(`/api/zendesk/tickets/${selectedTicketId}`);

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.details || errorData.error || 'Failed to fetch ticket details');
        }

        const data = await response.json();
        setDetailTicket(data.ticket);
      } catch (err) {
        setDetailError(err instanceof Error ? err.message : 'An unknown error occurred');
        setDetailTicket(null);
      } finally {
        setDetailLoading(false);
      }
    }

    fetchTicketDetail();
  }, [selectedTicketId]);

  // Get unique Ticket Product values for filter dropdown
  const ticketProductValues = useMemo(() => {
    const values = new Set<string>();
    values.add('learning_tix');
    values.add('bcm_tix');
    values.add('bwise_tix');
    values.add('c360_tix');
    values.add('ehs_tix');
    
    tickets.forEach((ticket) => {
      if (ticket.ticket_product) {
        values.add(ticket.ticket_product);
      }
    });
    return Array.from(values).sort();
  }, [tickets]);

  // Get available years and months from tickets
  const availableYears = useMemo(() => {
    const years = new Set<number>();
    tickets.forEach((ticket) => {
      if (ticket.created_at) {
        const date = new Date(ticket.created_at);
        if (!isNaN(date.getTime())) {
          years.add(date.getFullYear());
        }
      }
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [tickets]);

  const availableMonths = useMemo(() => {
    if (filterYear === 'all') return [];
    const months = new Set<number>();
    tickets.forEach((ticket) => {
      if (ticket.created_at) {
        const date = new Date(ticket.created_at);
        if (!isNaN(date.getTime()) && date.getFullYear() === parseInt(filterYear)) {
          months.add(date.getMonth() + 1);
        }
      }
    });
    return Array.from(months).sort((a, b) => b - a);
  }, [tickets, filterYear]);

  // Filter tickets
  const filteredTickets = useMemo(() => {
    let filtered = tickets;

    if (filterProduct !== 'all' || filterTicketType !== 'all') {
      filtered = filtered.filter((ticket) => {
        const classification = classifyTicket(ticket);
        
        if (filterProduct !== 'all' && classification.product !== filterProduct) {
          return false;
        }
        if (filterTicketType !== 'all' && classification.ticketType !== filterTicketType) {
          return false;
        }
        return true;
      });
    }

    if (filterTicketProduct !== 'all') {
      filtered = filtered.filter((ticket) => {
        if (filterTicketProduct === 'none') {
          return !ticket.ticket_product;
        }
        return ticket.ticket_product?.toLowerCase() === filterTicketProduct.toLowerCase();
      });
    }

    if (filterPriority !== 'all') {
      filtered = filtered.filter((ticket) => {
        if (filterPriority === 'none') {
          return !ticket.priority;
        }
        return ticket.priority?.toLowerCase() === filterPriority.toLowerCase();
      });
    }

    if (filterStatus !== 'all') {
      filtered = filtered.filter((ticket) => 
        ticket.status.toLowerCase() === filterStatus.toLowerCase()
      );
    }

    if (filterYear !== 'all') {
      const selectedYear = parseInt(filterYear);
      filtered = filtered.filter((ticket) => {
        if (!ticket.created_at) return false;
        const date = new Date(ticket.created_at);
        if (isNaN(date.getTime())) return false;
        const ticketYear = date.getFullYear();
        
        if (ticketYear !== selectedYear) {
          return false;
        }
        
        if (filterMonth !== 'all') {
          const ticketMonth = date.getMonth() + 1;
          const selectedMonth = parseInt(filterMonth);
          if (isNaN(selectedMonth) || ticketMonth !== selectedMonth) {
            return false;
          }
        }
        
        return true;
      });
    } else if (filterMonth !== 'all') {
      const selectedMonth = parseInt(filterMonth);
      if (!isNaN(selectedMonth)) {
        filtered = filtered.filter((ticket) => {
          if (!ticket.created_at) return false;
          const date = new Date(ticket.created_at);
          if (isNaN(date.getTime())) return false;
          const ticketMonth = date.getMonth() + 1;
          return ticketMonth === selectedMonth;
        });
      }
    }

    return filtered;
  }, [tickets, filterProduct, filterTicketType, filterPriority, filterStatus, filterTicketProduct, filterYear, filterMonth]);

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center', 
        height: '100vh',
        backgroundColor: '#f8f9fa'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            width: '48px',
            height: '48px',
            border: '4px solid #e8eaed',
            borderTop: '4px solid #1a73e8',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            margin: '0 auto 16px'
          }} />
          <div style={{ color: '#5f6368', fontSize: '14px' }}>Loading support data...</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ 
        padding: '2rem', 
        maxWidth: '600px', 
        margin: '0 auto',
        backgroundColor: '#fff'
      }}>
        <div style={{
          padding: '16px',
          backgroundColor: '#fce8e6',
          border: '1px solid #d93025',
          borderRadius: '8px',
          color: '#c5221f'
        }}>
          <h2 style={{ margin: '0 0 8px 0', fontSize: '18px', fontWeight: '500' }}>Error</h2>
          <p style={{ margin: 0, fontSize: '14px' }}>{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#f8f9fa',
    }}>
      {/* Header */}
      <header style={{
        backgroundColor: '#fff',
        borderBottom: '1px solid #e8eaed',
        padding: '16px 24px',
        boxShadow: '0 1px 2px rgba(60,64,67,.3), 0 1px 3px 1px rgba(60,64,67,.15)',
      }}>
        <div style={{
          maxWidth: '1400px',
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
            <h1 style={{
              margin: 0,
              fontSize: '22px',
              fontWeight: '400',
              color: '#202124',
              letterSpacing: '-0.5px',
            }}>
              SAI360 Support Intelligence
            </h1>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={() => setViewMode('search')}
                style={{
                  padding: '8px 16px',
                  border: 'none',
                  background: viewMode === 'search' ? '#1a73e8' : 'transparent',
                  color: viewMode === 'search' ? '#fff' : '#5f6368',
                  borderRadius: '20px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: viewMode === 'search' ? '500' : '400',
                  transition: 'all 0.2s',
                }}
              >
                Search
              </button>
              <button
                onClick={() => setViewMode('tickets')}
                style={{
                  padding: '8px 16px',
                  border: 'none',
                  background: viewMode === 'tickets' ? '#1a73e8' : 'transparent',
                  color: viewMode === 'tickets' ? '#fff' : '#5f6368',
                  borderRadius: '20px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: viewMode === 'tickets' ? '500' : '400',
                  transition: 'all 0.2s',
                }}
              >
                Tickets ({tickets.length})
              </button>
            </div>
          </div>
          <div style={{ fontSize: '14px', color: '#5f6368' }}>
            {filteredTickets.length} open tickets
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main style={{
        maxWidth: '1400px',
        margin: '0 auto',
        padding: viewMode === 'search' ? '80px 24px' : '24px',
      }}>
        {viewMode === 'search' ? (
          /* Search-First View */
          <div>
            <div style={{ marginBottom: '48px', textAlign: 'center' }}>
              <UnifiedSearch
                onTicketSelect={(ticketId) => {
                  setSelectedTicketId(ticketId);
                  setViewMode('tickets');
                }}
              />
            </div>

            {/* Quick Stats */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '16px',
              marginBottom: '32px',
            }}>
              <div style={{
                backgroundColor: '#fff',
                padding: '20px',
                borderRadius: '8px',
                boxShadow: '0 1px 2px rgba(60,64,67,.3), 0 1px 3px 1px rgba(60,64,67,.15)',
              }}>
                <div style={{ fontSize: '32px', fontWeight: '400', color: '#202124', marginBottom: '8px' }}>
                  {tickets.length}
                </div>
                <div style={{ fontSize: '14px', color: '#5f6368' }}>Open Tickets</div>
              </div>
              <div style={{
                backgroundColor: '#fff',
                padding: '20px',
                borderRadius: '8px',
                boxShadow: '0 1px 2px rgba(60,64,67,.3), 0 1px 3px 1px rgba(60,64,67,.15)',
              }}>
                <div style={{ fontSize: '32px', fontWeight: '400', color: '#202124', marginBottom: '8px' }}>
                  194
                </div>
                <div style={{ fontSize: '14px', color: '#5f6368' }}>KB Articles</div>
              </div>
              <div style={{
                backgroundColor: '#fff',
                padding: '20px',
                borderRadius: '8px',
                boxShadow: '0 1px 2px rgba(60,64,67,.3), 0 1px 3px 1px rgba(60,64,67,.15)',
              }}>
                <div style={{ fontSize: '32px', fontWeight: '400', color: '#202124', marginBottom: '8px' }}>
                  {tickets.filter(t => t.priority === 'urgent' || t.priority === 'high').length}
                </div>
                <div style={{ fontSize: '14px', color: '#5f6368' }}>High Priority</div>
              </div>
            </div>

            {/* Help Text */}
            <div style={{
              textAlign: 'center',
              color: '#5f6368',
              fontSize: '14px',
              maxWidth: '600px',
              margin: '0 auto',
            }}>
              <p style={{ margin: '0 0 8px 0' }}>
                Search across tickets and knowledge base articles to find answers quickly.
              </p>
              <p style={{ margin: 0 }}>
                Switch to <strong>Tickets</strong> view for detailed ticket management.
              </p>
            </div>
          </div>
        ) : (
          /* Tickets View */
          <div style={{
            display: 'grid',
            gridTemplateColumns: '400px 1fr',
            gap: '24px',
            height: 'calc(100vh - 120px)',
          }}>
            {/* Left Panel: Ticket List */}
            <div style={{
              backgroundColor: '#fff',
              borderRadius: '8px',
              boxShadow: '0 1px 2px rgba(60,64,67,.3), 0 1px 3px 1px rgba(60,64,67,.15)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}>
              {/* Filters */}
              <div style={{
                padding: '16px',
                borderBottom: '1px solid #e8eaed',
                maxHeight: '400px',
                overflowY: 'auto',
              }}>
                <div style={{ fontSize: '14px', fontWeight: '500', color: '#202124', marginBottom: '12px' }}>
                  Filters
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <select
                    value={filterProduct}
                    onChange={(e) => setFilterProduct(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      border: '1px solid #dadce0',
                      borderRadius: '4px',
                      fontSize: '14px',
                      backgroundColor: '#fff',
                    }}
                  >
                    <option value="all">All Products</option>
                    <option value="c360">C360</option>
                    <option value="bwise">Bwise</option>
                    <option value="ehs">EHS</option>
                    <option value="learning">Learning</option>
                    <option value="d360">D360</option>
                    <option value="grcm">GRCM</option>
                    <option value="r1">R1</option>
                  </select>
                  <select
                    value={filterPriority}
                    onChange={(e) => setFilterPriority(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      border: '1px solid #dadce0',
                      borderRadius: '4px',
                      fontSize: '14px',
                      backgroundColor: '#fff',
                    }}
                  >
                    <option value="all">All Priorities</option>
                    <option value="urgent">Urgent</option>
                    <option value="high">High</option>
                    <option value="normal">Normal</option>
                    <option value="low">Low</option>
                  </select>
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      border: '1px solid #dadce0',
                      borderRadius: '4px',
                      fontSize: '14px',
                      backgroundColor: '#fff',
                    }}
                  >
                    <option value="all">All Statuses</option>
                    <option value="new">New</option>
                    <option value="open">Open</option>
                    <option value="pending">Pending</option>
                    <option value="hold">Hold</option>
                  </select>
                </div>
              </div>

              {/* Ticket List */}
              <div style={{ flex: 1, overflowY: 'auto' }}>
                {filteredTickets.length === 0 ? (
                  <div style={{ padding: '40px 16px', textAlign: 'center', color: '#5f6368', fontSize: '14px' }}>
                    No tickets match your filters
                  </div>
                ) : (
                  filteredTickets.map((ticket) => (
                    <div
                      key={ticket.id}
                      onClick={() => setSelectedTicketId(ticket.id)}
                      style={{
                        padding: '16px',
                        borderBottom: '1px solid #f1f3f4',
                        cursor: 'pointer',
                        backgroundColor: selectedTicketId === ticket.id ? '#e8f0fe' : 'transparent',
                        transition: 'background-color 0.1s',
                      }}
                      onMouseEnter={(e) => {
                        if (selectedTicketId !== ticket.id) {
                          e.currentTarget.style.backgroundColor = '#f8f9fa';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (selectedTicketId !== ticket.id) {
                          e.currentTarget.style.backgroundColor = 'transparent';
                        }
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '8px' }}>
                        <div style={{ fontWeight: '500', fontSize: '14px', color: '#1a73e8' }}>
                          #{ticket.id}
                        </div>
                        {ticket.priority && (
                          <span style={{
                            padding: '2px 8px',
                            borderRadius: '12px',
                            fontSize: '11px',
                            fontWeight: '500',
                            backgroundColor: ticket.priority === 'urgent' ? '#ea4335' : ticket.priority === 'high' ? '#fbbc04' : '#34a853',
                            color: '#fff',
                          }}>
                            {ticket.priority}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '14px', color: '#202124', marginBottom: '4px', lineHeight: '1.4' }}>
                        {ticket.subject}
                      </div>
                      <div style={{ fontSize: '12px', color: '#5f6368' }}>
                        {ticket.status} • {new Date(ticket.created_at).toLocaleDateString()}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Right Panel: Ticket Detail */}
            <div style={{
              backgroundColor: '#fff',
              borderRadius: '8px',
              boxShadow: '0 1px 2px rgba(60,64,67,.3), 0 1px 3px 1px rgba(60,64,67,.15)',
              overflowY: 'auto',
              padding: '24px',
            }}>
              {selectedTicketId === null ? (
                <div style={{ textAlign: 'center', padding: '80px 24px', color: '#5f6368' }}>
                  <div style={{ fontSize: '48px', marginBottom: '16px' }}>📋</div>
                  <div style={{ fontSize: '16px', marginBottom: '8px' }}>Select a ticket to view details</div>
                  <div style={{ fontSize: '14px' }}>Choose a ticket from the list to see full information and KB suggestions</div>
                </div>
              ) : detailLoading ? (
                <div style={{ textAlign: 'center', padding: '80px 24px' }}>
                  <div style={{
                    width: '40px',
                    height: '40px',
                    border: '3px solid #e8eaed',
                    borderTop: '3px solid #1a73e8',
                    borderRadius: '50%',
                    animation: 'spin 1s linear infinite',
                    margin: '0 auto 16px'
                  }} />
                  <div style={{ color: '#5f6368', fontSize: '14px' }}>Loading ticket details...</div>
                </div>
              ) : detailError ? (
                <div style={{
                  padding: '16px',
                  backgroundColor: '#fce8e6',
                  border: '1px solid #d93025',
                  borderRadius: '8px',
                  color: '#c5221f'
                }}>
                  <div style={{ fontWeight: '500', marginBottom: '4px' }}>Error</div>
                  <div style={{ fontSize: '14px' }}>{detailError}</div>
                </div>
              ) : detailTicket ? (
                <div>
                  {/* Ticket Header */}
                  <div style={{ marginBottom: '24px', paddingBottom: '24px', borderBottom: '1px solid #e8eaed' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '16px' }}>
                      <h1 style={{ margin: 0, fontSize: '24px', fontWeight: '400', color: '#202124', lineHeight: '1.3' }}>
                        {detailTicket.subject}
                      </h1>
                      <a
                        href={detailTicket.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          padding: '8px 16px',
                          backgroundColor: '#1a73e8',
                          color: '#fff',
                          textDecoration: 'none',
                          borderRadius: '4px',
                          fontSize: '14px',
                          fontWeight: '500',
                        }}
                      >
                        Open in Zendesk
                      </a>
                    </div>
                    <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '14px', color: '#5f6368' }}>
                      <span>Status: <strong style={{ color: '#202124' }}>{detailTicket.status}</strong></span>
                      {detailTicket.priority && (
                        <span>Priority: <strong style={{ color: '#202124' }}>{detailTicket.priority}</strong></span>
                      )}
                      <span>ID: <strong style={{ color: '#202124' }}>#{detailTicket.id}</strong></span>
                    </div>
                  </div>

                  {/* Description */}
                  <div style={{ marginBottom: '24px' }}>
                    <h2 style={{ fontSize: '16px', fontWeight: '500', color: '#202124', marginBottom: '12px' }}>
                      Description
                    </h2>
                    <div style={{
                      padding: '16px',
                      backgroundColor: '#f8f9fa',
                      borderRadius: '8px',
                      fontSize: '14px',
                      lineHeight: '1.6',
                      color: '#202124',
                      whiteSpace: 'pre-wrap',
                    }}>
                      {detailTicket.description || <em style={{ color: '#80868b' }}>No description</em>}
                    </div>
                  </div>

                  {/* KB Suggestions */}
                  <KBArticleSuggestions ticket={detailTicket} />
                  
                  {/* Manual KB Search */}
                  <KBSearchBox />
                </div>
              ) : null}
            </div>
          </div>
        )}
      </main>

      <style jsx>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
