'use client';

import { useState, useEffect } from 'react';
import { IntelligenceReport } from '@/lib/ticket-intelligence';

export default function IntelligencePage() {
  const [report, setReport] = useState<IntelligenceReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [includeComments, setIncludeComments] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  const fetchIntelligence = async (withComments: boolean = false) => {
    try {
      setAnalyzing(true);
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (withComments) {
        params.append('includeComments', 'true');
      }
      // Add a reasonable limit for initial analysis to avoid timeout
      // User can remove this later for full analysis
      if (!params.has('limit')) {
        params.append('limit', '2000'); // Analyze up to 2000 tickets initially
      }

      console.log('Fetching intelligence report...');
      
      // Create timeout controller
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 300000); // 5 minute timeout
      
      const response = await fetch(`/api/zendesk/intelligence?${params.toString()}`, {
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.details || errorData.error || 'Failed to generate intelligence report');
      }

      const data = await response.json();
      console.log('Intelligence report received');
      setReport(data);
    } catch (err) {
      console.error('Error fetching intelligence:', err);
      if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
        setError('Request timed out. The analysis is taking longer than expected. Try analyzing fewer tickets or check server logs.');
      } else {
        setError(err instanceof Error ? err.message : 'An unknown error occurred');
      }
    } finally {
      setLoading(false);
      setAnalyzing(false);
    }
  };

  useEffect(() => {
    fetchIntelligence(false);
  }, []);

  if (loading && !report) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <h1>Ticket Intelligence Analysis</h1>
        <p>Loading intelligence report...</p>
        {analyzing && <p style={{ color: '#666', fontSize: '0.9rem' }}>Analyzing tickets... This may take a few minutes.</p>}
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <h1 style={{ color: 'red' }}>Error</h1>
        <p>{error}</p>
        <button
          onClick={() => fetchIntelligence(includeComments)}
          style={{
            marginTop: '1rem',
            padding: '0.75rem 1.5rem',
            backgroundColor: '#4CAF50',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '1rem',
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  if (!report) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <p>No intelligence report available.</p>
        <button
          onClick={() => fetchIntelligence(includeComments)}
          style={{
            marginTop: '1rem',
            padding: '0.75rem 1.5rem',
            backgroundColor: '#4CAF50',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '1rem',
          }}
        >
          Generate Report
        </button>
      </div>
    );
  }

  return (
    <div style={{ padding: '2rem', maxWidth: '1600px', margin: '0 auto', fontFamily: 'Arial, sans-serif' }}>
      {/* Header */}
      <div style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '2rem', margin: 0, color: '#333' }}>Ticket Intelligence Analysis</h1>
          <p style={{ color: '#666', marginTop: '0.5rem' }}>
            Generated: {new Date(report.generatedAt).toLocaleString()}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
            <input
              type="checkbox"
              checked={includeComments}
              onChange={(e) => setIncludeComments(e.target.checked)}
            />
            Include Comments (slower)
          </label>
          <button
            onClick={() => fetchIntelligence(includeComments)}
            disabled={analyzing}
            style={{
              padding: '0.75rem 1.5rem',
              backgroundColor: analyzing ? '#ccc' : '#4CAF50',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: analyzing ? 'not-allowed' : 'pointer',
              fontSize: '1rem',
              fontWeight: 'bold',
            }}
          >
            {analyzing ? 'Analyzing...' : 'Refresh Analysis'}
          </button>
        </div>
      </div>

      {/* Summary */}
      <div style={{ marginBottom: '2rem', padding: '1.5rem', backgroundColor: '#e3f2fd', borderRadius: '8px', border: '1px solid #90caf9' }}>
        <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', color: '#1976d2' }}>Summary</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
          <div>
            <div style={{ fontSize: '2rem', fontWeight: 'bold', color: '#1976d2' }}>{report.summary.totalTicketsAnalyzed}</div>
            <div style={{ fontSize: '0.9rem', color: '#666' }}>Total Tickets Analyzed</div>
          </div>
          <div>
            <div style={{ fontSize: '2rem', fontWeight: 'bold', color: '#1976d2' }}>{report.summary.topIssuePatterns}</div>
            <div style={{ fontSize: '0.9rem', color: '#666' }}>Issue Patterns Identified</div>
          </div>
          <div>
            <div style={{ fontSize: '2rem', fontWeight: 'bold', color: '#1976d2' }}>{report.summary.totalHoursAnalyzed}</div>
            <div style={{ fontSize: '0.9rem', color: '#666' }}>Total Hours Analyzed</div>
          </div>
          <div>
            <div style={{ fontSize: '2rem', fontWeight: 'bold', color: '#1976d2' }}>
              {new Date(report.summary.analysisPeriod.start).toLocaleDateString()} - {new Date(report.summary.analysisPeriod.end).toLocaleDateString()}
            </div>
            <div style={{ fontSize: '0.9rem', color: '#666' }}>Analysis Period</div>
          </div>
        </div>
      </div>

      {/* ROI Metrics */}
      <div style={{ marginBottom: '2rem', padding: '1.5rem', backgroundColor: '#e8f5e9', borderRadius: '8px', border: '1px solid #c8e6c9' }}>
        <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', color: '#2e7d32' }}>ROI Metrics & Impact</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#2e7d32' }}>{report.roiMetrics.potentialResolutionTimeReduction}%</div>
            <div style={{ fontSize: '0.9rem', color: '#666' }}>Potential Resolution Time Reduction</div>
          </div>
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#2e7d32' }}>{report.roiMetrics.potentialEscalationReduction}%</div>
            <div style={{ fontSize: '0.9rem', color: '#666' }}>Potential Escalation Reduction</div>
          </div>
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#2e7d32' }}>{report.roiMetrics.potentialAgentTimeReduction}%</div>
            <div style={{ fontSize: '0.9rem', color: '#666' }}>Potential Agent Time Reduction</div>
          </div>
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#2e7d32' }}>{report.roiMetrics.estimatedHoursSavedPerMonth}</div>
            <div style={{ fontSize: '0.9rem', color: '#666' }}>Estimated Hours Saved/Month</div>
          </div>
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#2e7d32' }}>${report.roiMetrics.estimatedCostSavingsPerMonth.toLocaleString()}</div>
            <div style={{ fontSize: '0.9rem', color: '#666' }}>Estimated Cost Savings/Month</div>
          </div>
        </div>
        
        <h3 style={{ fontSize: '1.2rem', marginTop: '1.5rem', marginBottom: '1rem', color: '#333' }}>Highest ROI Findings</h3>
        <div style={{ display: 'grid', gap: '0.75rem' }}>
          {report.roiMetrics.highestROIFindings.map((finding, idx) => (
            <div key={idx} style={{ padding: '1rem', backgroundColor: 'white', borderRadius: '4px', border: '1px solid #e0e0e0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '0.5rem' }}>
                <div style={{ fontWeight: 'bold', fontSize: '1rem', color: '#333' }}>{finding.finding}</div>
                <div style={{ fontSize: '0.85rem', color: '#666', padding: '0.25rem 0.5rem', backgroundColor: '#f5f5f5', borderRadius: '4px' }}>
                  Priority: {finding.priority}/10
                </div>
              </div>
              <div style={{ fontSize: '0.9rem', color: '#666', marginBottom: '0.25rem' }}>{finding.impact}</div>
              <div style={{ fontSize: '0.85rem', color: '#999' }}>Effort: {finding.effort}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Issue Patterns */}
      <div style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', color: '#333' }}>1. Issue Pattern Discovery</h2>
        <div style={{ display: 'grid', gap: '1rem' }}>
          {report.issuePatterns.slice(0, 10).map((pattern) => (
            <div key={pattern.id} style={{ padding: '1.5rem', backgroundColor: 'white', borderRadius: '8px', border: '1px solid #e0e0e0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.2rem', margin: 0, color: '#333' }}>{pattern.label}</h3>
                <div style={{ fontSize: '0.9rem', color: '#666' }}>{pattern.count} tickets</div>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
                <div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#666', marginBottom: '0.25rem' }}>Common Symptoms:</div>
                  <ul style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.9rem', color: '#555' }}>
                    {pattern.symptoms.slice(0, 3).map((symptom, idx) => (
                      <li key={idx}>{symptom}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#666', marginBottom: '0.25rem' }}>Likely Root Causes:</div>
                  <ul style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.9rem', color: '#555' }}>
                    {pattern.rootCauses.slice(0, 3).map((cause, idx) => (
                      <li key={idx}>{cause}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#666', marginBottom: '0.25rem' }}>Resolution Time:</div>
                  <div style={{ fontSize: '0.9rem', color: '#555' }}>
                    Avg: {Math.round(pattern.avgResolutionTime)} hours<br />
                    Median: {Math.round(pattern.medianResolutionTime)} hours
                  </div>
                </div>
              </div>
              
              <div style={{ fontSize: '0.85rem', color: '#666' }}>
                <strong>Products:</strong> {pattern.commonProducts.join(', ') || 'N/A'} | 
                <strong> Priorities:</strong> {pattern.commonPriorities.join(', ') || 'N/A'}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Resolution Insights */}
      <div style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', color: '#333' }}>2. Resolution Acceleration Insights</h2>
        <div style={{ display: 'grid', gap: '1rem' }}>
          {report.resolutionInsights.slice(0, 10).map((insight, idx) => (
            <div key={idx} style={{ padding: '1.5rem', backgroundColor: 'white', borderRadius: '8px', border: '1px solid #e0e0e0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.1rem', margin: 0, color: '#333' }}>{insight.issueType}</h3>
                <div style={{ fontSize: '0.9rem', color: '#666' }}>
                  Avg: {Math.round(insight.avgResolutionTime)} hours
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                <div>
                  <div style={{ fontSize: '0.85rem', color: '#666' }}>
                    Quick Resolutions (&lt;48h): {insight.quickResolutions} ({insight.quickResolutionPercentage.toFixed(1)}%)
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.85rem', color: '#666' }}>
                    Slow Resolutions (&gt;5 days): {insight.slowResolutions} ({insight.slowResolutionPercentage.toFixed(1)}%)
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* First Contact Opportunities */}
      <div style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', color: '#333' }}>3. First-Contact Resolution Opportunities</h2>
        <div style={{ display: 'grid', gap: '1rem' }}>
          {report.firstContactOpportunities.map((opp, idx) => (
            <div key={idx} style={{ padding: '1.5rem', backgroundColor: '#fff3e0', borderRadius: '8px', border: '1px solid #ffcc80' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.1rem', margin: 0, color: '#333' }}>{opp.issueType}</h3>
                <div style={{ fontSize: '0.9rem', color: '#666' }}>{opp.count} tickets</div>
              </div>
              <div style={{ fontSize: '0.9rem', color: '#555', marginBottom: '0.5rem' }}>
                <strong>Avg Replies:</strong> {opp.avgReplies} | 
                <strong> Avg Resolution Time:</strong> {Math.round(opp.avgResolutionTime)} hours
              </div>
              <div style={{ fontSize: '0.9rem', color: '#555', marginBottom: '0.5rem' }}>
                <strong>Recommendation:</strong> {opp.recommendation}
              </div>
              <div style={{ fontSize: '0.9rem', color: '#2e7d32', fontWeight: 'bold' }}>
                Estimated Time Savings: {opp.estimatedTimeSavings.toFixed(1)} hours per ticket
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Escalation Patterns */}
      <div style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', color: '#333' }}>4. Escalation Reduction Analysis</h2>
        <div style={{ display: 'grid', gap: '1rem' }}>
          {report.escalationPatterns.map((pattern, idx) => (
            <div key={idx} style={{ padding: '1.5rem', backgroundColor: '#ffebee', borderRadius: '8px', border: '1px solid #ffcdd2' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.1rem', margin: 0, color: '#333' }}>{pattern.pattern}</h3>
                <div style={{ fontSize: '0.9rem', color: '#666' }}>{pattern.count} occurrences</div>
              </div>
              <div style={{ fontSize: '0.9rem', color: '#555', marginBottom: '0.5rem' }}>
                <strong>Avg Time to Escalate:</strong> {Math.round(pattern.avgTimeToEscalate)} hours
              </div>
              <div style={{ marginBottom: '0.5rem' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#666', marginBottom: '0.25rem' }}>Common Triggers:</div>
                <ul style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.9rem', color: '#555' }}>
                  {pattern.commonTriggers.map((trigger, tIdx) => (
                    <li key={tIdx}>{trigger}</li>
                  ))}
                </ul>
              </div>
              <div style={{ marginBottom: '0.5rem' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#666', marginBottom: '0.25rem' }}>Prevention Rules:</div>
                <ul style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.9rem', color: '#555' }}>
                  {pattern.preventionRules.map((rule, rIdx) => (
                    <li key={rIdx}>{rule}</li>
                  ))}
                </ul>
              </div>
              <div style={{ fontSize: '0.9rem', color: '#2e7d32', fontWeight: 'bold' }}>
                Estimated Preventable Escalations: {pattern.estimatedPreventableEscalations}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Knowledge Gaps */}
      <div style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', color: '#333' }}>5. Knowledge Base & Documentation Gaps</h2>
        <div style={{ display: 'grid', gap: '1rem' }}>
          {report.knowledgeGaps.map((gap, idx) => (
            <div key={idx} style={{ padding: '1.5rem', backgroundColor: '#e1f5fe', borderRadius: '8px', border: '1px solid #b3e5fc' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.1rem', margin: 0, color: '#333' }}>{gap.issueType}</h3>
                <div style={{ fontSize: '0.9rem', color: '#666' }}>{gap.frequency} occurrences</div>
              </div>
              <div style={{ fontSize: '0.9rem', color: '#555', marginBottom: '1rem' }}>
                <strong>Avg Resolution Time:</strong> {Math.round(gap.avgResolutionTime)} hours
              </div>
              <div style={{ padding: '1rem', backgroundColor: 'white', borderRadius: '4px', border: '1px solid #e0e0e0' }}>
                <div style={{ fontSize: '0.9rem', fontWeight: 'bold', color: '#333', marginBottom: '0.5rem' }}>
                  Recommended KB Article: {gap.recommendedKB.title}
                </div>
                <div style={{ fontSize: '0.85rem', color: '#666', marginBottom: '0.5rem' }}>
                  <strong>Target Audience:</strong> {gap.recommendedKB.audience}
                </div>
                <div style={{ fontSize: '0.85rem', color: '#666', marginBottom: '0.5rem' }}>
                  <strong>Steps to Include:</strong>
                </div>
                <ol style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.85rem', color: '#555' }}>
                  {gap.recommendedKB.steps.map((step, sIdx) => (
                    <li key={sIdx}>{step}</li>
                  ))}
                </ol>
                <div style={{ fontSize: '0.85rem', color: '#2e7d32', fontWeight: 'bold', marginTop: '0.5rem' }}>
                  {gap.recommendedKB.estimatedImpact}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* AI Copilot Recommendations */}
      <div style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', color: '#333' }}>6. AI Copilot Recommendations</h2>
        <div style={{ display: 'grid', gap: '1rem' }}>
          {report.aiCopilotRecommendations.slice(0, 15).map((rec, idx) => (
            <div key={idx} style={{ padding: '1.5rem', backgroundColor: '#f3e5f5', borderRadius: '8px', border: '1px solid #e1bee7' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.1rem', margin: 0, color: '#333' }}>{rec.issueType}</h3>
                <div style={{ fontSize: '0.9rem', color: '#666', padding: '0.25rem 0.5rem', backgroundColor: '#e1bee7', borderRadius: '4px' }}>
                  Confidence: {rec.confidence}%
                </div>
              </div>
              <div style={{ marginBottom: '0.75rem' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#666', marginBottom: '0.25rem' }}>Likely Root Cause:</div>
                <div style={{ fontSize: '0.9rem', color: '#555' }}>{rec.likelyRootCause}</div>
              </div>
              <div style={{ marginBottom: '0.75rem' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#666', marginBottom: '0.25rem' }}>Suggested Fix:</div>
                <div style={{ fontSize: '0.9rem', color: '#555' }}>{rec.suggestedFix}</div>
              </div>
              <div style={{ marginBottom: '0.75rem' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#666', marginBottom: '0.25rem' }}>Clarifying Questions:</div>
                <ul style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.9rem', color: '#555' }}>
                  {rec.clarifyingQuestions.map((q, qIdx) => (
                    <li key={qIdx}>{q}</li>
                  ))}
                </ul>
              </div>
              <div style={{ fontSize: '0.85rem', color: '#666' }}>
                <strong>Similar Issues Query:</strong> {rec.similarIssuesQuery}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

