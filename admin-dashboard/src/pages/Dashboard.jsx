import { useState, useEffect } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  BarChart, Bar, PieChart, Pie, Cell,
} from 'recharts';
import { Activity, Zap, Shield, Clock, TrendingUp, Database, AlertCircle, CheckCircle } from 'lucide-react';
import { api } from '../services/api';
import { format, parseISO } from 'date-fns';

const COLORS = ['#00d4aa', '#3d9df3', '#ffd60a', '#ff4d6d', '#a78bfa'];

function StatCard({ icon: Icon, label, value, sub, color = '#00d4aa', trend }) {
  return (
    <div className="card card-hover p-5" style={{ animation: 'slideIn 0.3s ease-out' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 }}>
        <div style={{
          width: 40, height: 40, borderRadius: 10,
          background: `${color}15`,
          border: `1px solid ${color}25`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <Icon size={18} color={color} />
        </div>
        {trend != null && (
          <span style={{ fontSize: 11, color: trend >= 0 ? '#00d4aa' : '#ff4d6d', fontFamily: "'JetBrains Mono', monospace" }}>
            {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}%
          </span>
        )}
      </div>
      <div className="stat-value" style={{ fontSize: 28, fontWeight: 700, fontFamily: "'Space Grotesk', sans-serif", color: '#e2e8f0', marginBottom: 4 }}>
        {value}
      </div>
      <div style={{ fontSize: 13, color: '#718096' }}>{label}</div>
      {sub && <div style={{ fontSize: 11, color: '#4a5568', marginTop: 4, fontFamily: "'JetBrains Mono', monospace" }}>{sub}</div>}
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload?.length) {
    return (
      <div style={{ background: '#0d1117', border: '1px solid #1a2332', borderRadius: 8, padding: '10px 14px' }}>
        <p style={{ fontSize: 11, color: '#718096', marginBottom: 6 }}>{label}</p>
        {payload.map((p, i) => (
          <p key={i} style={{ fontSize: 13, color: p.color, fontFamily: "'JetBrains Mono', monospace" }}>
            {p.name}: <strong>{p.value}</strong>
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState(new Date());

  const fetchStats = async () => {
    try {
      const data = await api.stats.get();
      setStats(data);
      setLastRefresh(new Date());
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    const t = setInterval(fetchStats, 15000);
    return () => clearInterval(t);
  }, []);

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', flexDirection: 'column', gap: 16 }}>
      <div style={{ width: 40, height: 40, border: '2px solid #1a2332', borderTopColor: '#00d4aa', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
      <p style={{ color: '#718096', fontSize: 13 }}>Loading gateway metrics...</p>
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  );

  const ov = stats?.overview || {};
  const timeSeries = (stats?.timeSeries || []).map(d => ({
    ...d,
    hour: format(parseISO(d.hour), 'HH:mm'),
  }));

  const cacheRate = ov.total_requests > 0
    ? ((ov.cache_hits / ov.total_requests) * 100).toFixed(1)
    : 0;
  const errorRate = ov.total_requests > 0
    ? ((ov.errors / ov.total_requests) * 100).toFixed(1)
    : 0;

  const statusData = (stats?.byStatus || []).map(s => ({
    name: `${s.status_code}`,
    value: parseInt(s.count),
    color: s.status_code < 300 ? '#00d4aa' : s.status_code < 400 ? '#ffd60a' : s.status_code < 500 ? '#ffa500' : '#ff4d6d',
  }));

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 28 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <div className="live-dot" style={{ width: 8, height: 8, borderRadius: '50%', background: '#00d4aa', boxShadow: '0 0 8px #00d4aa' }} />
            <span style={{ fontSize: 11, color: '#00d4aa', fontFamily: "'JetBrains Mono', monospace", letterSpacing: '0.1em' }}>LIVE</span>
          </div>
          <h1 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 26, color: '#e2e8f0' }}>
            Gateway Overview
          </h1>
          <p style={{ color: '#718096', fontSize: 13, marginTop: 4 }}>Last 24 hours — refreshes every 15s</p>
        </div>
        <button onClick={fetchStats} className="btn btn-secondary btn-sm">
          <Activity size={12} /> Refresh
        </button>
      </div>

      {/* Stat Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 24 }}>
        <StatCard
          icon={Activity}
          label="Total Requests"
          value={parseInt(ov.total_requests || 0).toLocaleString()}
          sub="last 24 hours"
          color="#00d4aa"
        />
        <StatCard
          icon={Clock}
          label="Avg Response"
          value={`${ov.avg_response_ms || 0}ms`}
          sub={`p95: ${ov.p95_response_ms || 0}ms`}
          color="#3d9df3"
        />
        <StatCard
          icon={Zap}
          label="Cache Hit Rate"
          value={`${cacheRate}%`}
          sub={`${parseInt(ov.cache_hits || 0).toLocaleString()} cached`}
          color="#ffd60a"
        />
        <StatCard
          icon={AlertCircle}
          label="Error Rate"
          value={`${errorRate}%`}
          sub={`${parseInt(ov.errors || 0).toLocaleString()} errors`}
          color={errorRate > 5 ? '#ff4d6d' : '#00d4aa'}
        />
      </div>

      {/* Charts Row 1 */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16, marginBottom: 24 }}>
        {/* Traffic over time */}
        <div className="card p-5">
          <h3 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 600, fontSize: 14, color: '#e2e8f0', marginBottom: 4 }}>
            Traffic Volume
          </h3>
          <p style={{ fontSize: 11, color: '#4a5568', marginBottom: 20, fontFamily: "'JetBrains Mono', monospace" }}>Requests per hour (last 24h)</p>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={timeSeries}>
              <defs>
                <linearGradient id="reqGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#00d4aa" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#00d4aa" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="cacheGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3d9df3" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#3d9df3" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#4a5568' }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#4a5568' }} tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="requests" stroke="#00d4aa" fill="url(#reqGrad)" strokeWidth={2} name="Requests" dot={false} />
              <Area type="monotone" dataKey="cache_hits" stroke="#3d9df3" fill="url(#cacheGrad)" strokeWidth={2} name="Cache Hits" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Status code distribution */}
        <div className="card p-5">
          <h3 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 600, fontSize: 14, color: '#e2e8f0', marginBottom: 4 }}>
            Status Codes
          </h3>
          <p style={{ fontSize: 11, color: '#4a5568', marginBottom: 16, fontFamily: "'JetBrains Mono', monospace" }}>Response distribution</p>
          {statusData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={140}>
                <PieChart>
                  <Pie data={statusData} cx="50%" cy="50%" innerRadius={40} outerRadius={65} dataKey="value" paddingAngle={3}>
                    {statusData.map((d, i) => <Cell key={i} fill={d.color} />)}
                  </Pie>
                  <Tooltip formatter={(v, n) => [v, `HTTP ${n}`]} />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                {statusData.map((s, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ width: 8, height: 8, borderRadius: 2, background: s.color, flexShrink: 0 }} />
                    <span style={{ fontSize: 12, color: '#718096', fontFamily: "'JetBrains Mono', monospace" }}>HTTP {s.name}</span>
                    <span style={{ marginLeft: 'auto', fontSize: 12, color: s.color, fontWeight: 600 }}>{s.value.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div style={{ textAlign: 'center', color: '#4a5568', fontSize: 13, paddingTop: 40 }}>No data yet</div>
          )}
        </div>
      </div>

      {/* Charts Row 2 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
        {/* Avg response time over time */}
        <div className="card p-5">
          <h3 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 600, fontSize: 14, color: '#e2e8f0', marginBottom: 4 }}>
            Response Time
          </h3>
          <p style={{ fontSize: 11, color: '#4a5568', marginBottom: 20, fontFamily: "'JetBrains Mono', monospace" }}>Avg ms per hour</p>
          <ResponsiveContainer width="100%" height={160}>
            <AreaChart data={timeSeries}>
              <defs>
                <linearGradient id="msGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#a78bfa" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#a78bfa" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="hour" tick={{ fontSize: 9, fill: '#4a5568' }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 9, fill: '#4a5568' }} tickLine={false} axisLine={false} unit="ms" />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="avg_ms" stroke="#a78bfa" fill="url(#msGrad)" strokeWidth={2} name="Avg ms" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Top services */}
        <div className="card p-5">
          <h3 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 600, fontSize: 14, color: '#e2e8f0', marginBottom: 4 }}>
            Top Services
          </h3>
          <p style={{ fontSize: 11, color: '#4a5568', marginBottom: 16, fontFamily: "'JetBrains Mono', monospace" }}>By request volume</p>
          {(stats?.byService || []).length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {(stats?.byService || []).slice(0, 5).map((s, i) => {
                const maxReqs = Math.max(...(stats?.byService || []).map(x => parseInt(x.requests)));
                const pct = (parseInt(s.requests) / maxReqs) * 100;
                return (
                  <div key={i}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span style={{ fontSize: 12, color: '#e2e8f0', fontFamily: "'JetBrains Mono', monospace" }}>
                        {s.name || 'Unknown'}
                      </span>
                      <div style={{ display: 'flex', gap: 12 }}>
                        <span style={{ fontSize: 12, color: '#718096' }}>{parseInt(s.requests).toLocaleString()} reqs</span>
                        <span style={{ fontSize: 12, color: '#4a5568' }}>{s.avg_ms}ms</span>
                      </div>
                    </div>
                    <div style={{ height: 4, background: '#1a2332', borderRadius: 2 }}>
                      <div style={{ height: '100%', width: `${pct}%`, background: COLORS[i % COLORS.length], borderRadius: 2, transition: 'width 0.5s ease' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div style={{ textAlign: 'center', color: '#4a5568', fontSize: 13, paddingTop: 20 }}>No traffic yet</div>
          )}
        </div>
      </div>

      {/* Top API Keys */}
      <div className="card p-5">
        <h3 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 600, fontSize: 14, color: '#e2e8f0', marginBottom: 16 }}>
          Top API Keys
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12 }}>
          {(stats?.topKeys || []).slice(0, 5).map((k, i) => (
            <div key={i} style={{ padding: '12px 16px', background: '#111827', borderRadius: 8, border: '1px solid #1a2332' }}>
              <div style={{ fontSize: 18, fontWeight: 700, fontFamily: "'Space Grotesk', sans-serif", color: COLORS[i % COLORS.length] }}>
                {parseInt(k.requests).toLocaleString()}
              </div>
              <div style={{ fontSize: 11, color: '#718096', marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {k.name || 'Unknown Key'}
              </div>
            </div>
          ))}
          {(stats?.topKeys || []).length === 0 && (
            <div style={{ gridColumn: '1/-1', textAlign: 'center', color: '#4a5568', fontSize: 13 }}>No data yet</div>
          )}
        </div>
      </div>
    </div>
  );
}
