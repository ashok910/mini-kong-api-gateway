import { useState, useEffect, useCallback } from 'react';
import { FileText, RefreshCw, Filter, ChevronLeft, ChevronRight, Zap, Clock, AlertCircle } from 'lucide-react';
import { api } from '../services/api';
import { format, parseISO } from 'date-fns';

const METHOD_COLORS = { GET: '#00d4aa', POST: '#3d9df3', PUT: '#ffd60a', DELETE: '#ff4d6d', PATCH: '#a78bfa' };

function StatusBadge({ code }) {
  const color = code < 300 ? '#00d4aa' : code < 400 ? '#ffd60a' : code < 500 ? '#ffa500' : '#ff4d6d';
  const bg = code < 300 ? 'rgba(0,212,170,0.1)' : code < 400 ? 'rgba(255,214,10,0.1)' : code < 500 ? 'rgba(255,165,0,0.1)' : 'rgba(255,77,109,0.1)';
  return (
    <span style={{
      fontFamily: "'JetBrains Mono', monospace", fontSize: 11, fontWeight: 600,
      padding: '2px 7px', borderRadius: 4, color, background: bg,
      border: `1px solid ${color}25`,
    }}>
      {code}
    </span>
  );
}

export default function Logs() {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [filters, setFilters] = useState({ status_code: '', service_id: '' });
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [expanded, setExpanded] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit };
      if (filters.status_code) params.status_code = filters.status_code;
      if (filters.service_id) params.service_id = filters.service_id;
      const data = await api.logs.list(params);
      setLogs(data.logs);
      setTotal(data.total);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [page, limit, filters]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!autoRefresh) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [autoRefresh, load]);

  const totalPages = Math.ceil(total / limit);

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 26, color: '#e2e8f0' }}>
            Request Logs
          </h1>
          <p style={{ color: '#718096', fontSize: 13, marginTop: 4 }}>
            {total.toLocaleString()} total entries
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, color: autoRefresh ? '#00d4aa' : '#718096' }}>
            <div style={{
              width: 32, height: 18, borderRadius: 9, background: autoRefresh ? 'rgba(0,212,170,0.3)' : '#1a2332',
              position: 'relative', transition: 'background 0.2s', cursor: 'pointer',
              border: `1px solid ${autoRefresh ? '#00d4aa' : '#1a2332'}`,
            }} onClick={() => setAutoRefresh(a => !a)}>
              <div style={{
                position: 'absolute', top: 2, left: autoRefresh ? 14 : 2,
                width: 12, height: 12, borderRadius: '50%',
                background: autoRefresh ? '#00d4aa' : '#4a5568',
                transition: 'left 0.2s, background 0.2s',
              }} />
            </div>
            Live
          </label>
          <button className="btn btn-secondary btn-sm" onClick={load}>
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ padding: '14px 20px', marginBottom: 16, display: 'flex', gap: 12, alignItems: 'center' }}>
        <Filter size={14} color="#4a5568" />
        <select
          className="input"
          style={{ width: 160 }}
          value={filters.status_code}
          onChange={e => { setFilters(f => ({ ...f, status_code: e.target.value })); setPage(1); }}
        >
          <option value="">All Status Codes</option>
          <option value="200">200 OK</option>
          <option value="201">201 Created</option>
          <option value="400">400 Bad Request</option>
          <option value="401">401 Unauthorized</option>
          <option value="403">403 Forbidden</option>
          <option value="404">404 Not Found</option>
          <option value="429">429 Rate Limited</option>
          <option value="500">500 Server Error</option>
          <option value="502">502 Bad Gateway</option>
        </select>
        <button className="btn btn-secondary btn-sm" onClick={() => { setFilters({ status_code: '', service_id: '' }); setPage(1); }}>
          Clear
        </button>
      </div>

      {/* Table */}
      <div className="card" style={{ overflow: 'hidden' }}>
        {/* Table header */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '90px 60px 1fr 100px 80px 80px 90px 80px',
          gap: 12,
          padding: '10px 20px',
          background: '#111827',
          borderBottom: '1px solid #1a2332',
          fontSize: 10,
          fontWeight: 600,
          color: '#4a5568',
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
          fontFamily: "'JetBrains Mono', monospace",
        }}>
          <span>Time</span>
          <span>Method</span>
          <span>Path</span>
          <span>Service</span>
          <span>Status</span>
          <span>Latency</span>
          <span>Cache</span>
          <span>API Key</span>
        </div>

        {loading && logs.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#4a5568', fontSize: 13 }}>Loading logs...</div>
        ) : logs.length === 0 ? (
          <div style={{ padding: 60, textAlign: 'center' }}>
            <FileText size={40} color="#4a5568" style={{ margin: '0 auto 16px' }} />
            <p style={{ color: '#718096', fontSize: 13 }}>No logs yet — send some requests through the gateway</p>
          </div>
        ) : (
          logs.map((log, i) => (
            <div key={log.id}>
              <div
                className="table-row"
                onClick={() => setExpanded(expanded === log.id ? null : log.id)}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '90px 60px 1fr 100px 80px 80px 90px 80px',
                  gap: 12,
                  padding: '11px 20px',
                  borderBottom: '1px solid #0d1117',
                  cursor: 'pointer',
                  background: expanded === log.id ? 'rgba(0,212,170,0.03)' : 'transparent',
                }}
              >
                <span style={{ fontSize: 11, color: '#4a5568', fontFamily: "'JetBrains Mono', monospace" }}>
                  {format(parseISO(log.created_at), 'HH:mm:ss')}
                </span>
                <span style={{ fontSize: 11, fontWeight: 700, fontFamily: "'JetBrains Mono', monospace", color: METHOD_COLORS[log.method] || '#718096' }}>
                  {log.method}
                </span>
                <span style={{ fontSize: 11, fontFamily: "'JetBrains Mono', monospace", color: '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {log.path}
                </span>
                <span style={{ fontSize: 11, color: '#718096', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {log.service_name || '—'}
                </span>
                <span><StatusBadge code={log.status_code} /></span>
                <span style={{ fontSize: 11, fontFamily: "'JetBrains Mono', monospace", color: log.response_time_ms > 1000 ? '#ff4d6d' : log.response_time_ms > 200 ? '#ffd60a' : '#00d4aa' }}>
                  {log.response_time_ms}ms
                </span>
                <span>
                  {log.cache_hit
                    ? <span style={{ fontSize: 10, color: '#ffd60a', fontFamily: "'JetBrains Mono', monospace", background: 'rgba(255,214,10,0.1)', padding: '2px 6px', borderRadius: 4 }}>HIT ⚡</span>
                    : <span style={{ fontSize: 10, color: '#4a5568' }}>MISS</span>
                  }
                </span>
                <span style={{ fontSize: 11, color: '#4a5568', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {log.key_name || '—'}
                </span>
              </div>

              {/* Expanded row */}
              {expanded === log.id && (
                <div style={{ padding: '12px 20px 16px', background: '#0a0e13', borderBottom: '1px solid #1a2332' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
                    {[
                      { label: 'IP Address', value: log.ip_address },
                      { label: 'Request Size', value: log.request_size ? `${log.request_size} bytes` : '0 bytes' },
                      { label: 'Response Size', value: log.response_size ? `${log.response_size} bytes` : '—' },
                      { label: 'Timestamp', value: format(parseISO(log.created_at), 'MMM d, HH:mm:ss.SSS') },
                    ].map(({ label, value }) => (
                      <div key={label}>
                        <div style={{ fontSize: 10, color: '#4a5568', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 4, fontWeight: 600 }}>{label}</div>
                        <div style={{ fontSize: 12, fontFamily: "'JetBrains Mono', monospace", color: '#94a3b8' }}>{value || '—'}</div>
                      </div>
                    ))}
                  </div>
                  {log.user_agent && (
                    <div style={{ marginTop: 12 }}>
                      <div style={{ fontSize: 10, color: '#4a5568', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 4, fontWeight: 600 }}>User Agent</div>
                      <div style={{ fontSize: 11, fontFamily: "'JetBrains Mono', monospace", color: '#718096', wordBreak: 'break-all' }}>{log.user_agent}</div>
                    </div>
                  )}
                  {log.error_message && (
                    <div style={{ marginTop: 12, padding: '8px 12px', background: 'rgba(255,77,109,0.05)', border: '1px solid rgba(255,77,109,0.15)', borderRadius: 6 }}>
                      <div style={{ fontSize: 10, color: '#ff4d6d', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 4, fontWeight: 600 }}>Error</div>
                      <div style={{ fontSize: 12, fontFamily: "'JetBrains Mono', monospace", color: '#ff4d6d' }}>{log.error_message}</div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 20px', borderTop: '1px solid #1a2332', background: '#111827' }}>
            <span style={{ fontSize: 12, color: '#4a5568', fontFamily: "'JetBrains Mono', monospace" }}>
              Page {page} of {totalPages} ({total.toLocaleString()} total)
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-secondary btn-sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                <ChevronLeft size={12} />
              </button>
              <button className="btn btn-secondary btn-sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>
                <ChevronRight size={12} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
