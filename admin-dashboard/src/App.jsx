import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Server, Key, FileText, Activity,
  Zap, ChevronRight, Settings, BookOpen, Terminal,
  Shield, AlertTriangle, CheckCircle, Wifi
} from 'lucide-react';
import Dashboard from './pages/Dashboard';
import Services from './pages/Services';
import ApiKeys from './pages/ApiKeys';
import Logs from './pages/Logs';
import { api } from './services/api';
import './index.css';

const NAV = [
  { to: '/', icon: LayoutDashboard, label: 'Overview', exact: true },
  { to: '/services', icon: Server, label: 'Services' },
  { to: '/keys', icon: Key, label: 'API Keys' },
  { to: '/logs', icon: FileText, label: 'Request Logs' },
];

function Sidebar({ health }) {
  const location = useLocation();

  return (
    <aside className="fixed left-0 top-0 h-screen w-56 flex flex-col z-20" style={{
      background: 'rgba(13,17,23,0.95)',
      borderRight: '1px solid #1a2332',
      backdropFilter: 'blur(20px)',
    }}>
      {/* Logo */}
      <div className="px-5 py-6 border-b" style={{ borderColor: '#1a2332' }}>
        <div className="flex items-center gap-3">
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            background: 'linear-gradient(135deg, #00d4aa 0%, #0070f3 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 0 20px rgba(0,212,170,0.3)',
          }}>
            <Zap size={18} color="#080c10" strokeWidth={2.5} />
          </div>
          <div>
            <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 15, color: '#e2e8f0' }}>
              Mini Kong
            </div>
            <div style={{ fontSize: 10, color: '#4a5568', fontFamily: "'JetBrains Mono', monospace", letterSpacing: '0.1em' }}>
              API GATEWAY
            </div>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 overflow-y-auto">
        <div style={{ fontSize: 10, color: '#4a5568', fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', padding: '0 8px', marginBottom: 8 }}>
          Management
        </div>
        {NAV.map(({ to, icon: Icon, label, exact }) => {
          const active = exact ? location.pathname === to : location.pathname.startsWith(to);
          return (
            <NavLink
              key={to}
              to={to}
              style={({ isActive }) => ({
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '9px 12px',
                borderRadius: 8,
                marginBottom: 2,
                fontSize: 13,
                fontWeight: active ? 600 : 400,
                color: active ? '#00d4aa' : '#718096',
                background: active ? 'rgba(0,212,170,0.08)' : 'transparent',
                border: `1px solid ${active ? 'rgba(0,212,170,0.15)' : 'transparent'}`,
                textDecoration: 'none',
                transition: 'all 0.15s',
              })}
              onClick={() => {}}
            >
              <Icon size={15} strokeWidth={active ? 2.5 : 2} />
              {label}
              {active && <ChevronRight size={12} style={{ marginLeft: 'auto', opacity: 0.6 }} />}
            </NavLink>
          );
        })}

        <div style={{ fontSize: 10, color: '#4a5568', fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', padding: '0 8px', marginBottom: 8, marginTop: 20 }}>
          Resources
        </div>
        <a href="http://localhost:3000/api-docs" target="_blank" rel="noreferrer" style={{
          display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px',
          borderRadius: 8, fontSize: 13, color: '#718096', textDecoration: 'none',
          transition: 'color 0.15s',
        }}
          onMouseEnter={e => e.currentTarget.style.color = '#e2e8f0'}
          onMouseLeave={e => e.currentTarget.style.color = '#718096'}
        >
          <BookOpen size={15} />
          API Docs
          <span style={{ marginLeft: 'auto', fontSize: 10, color: '#4a5568' }}>↗</span>
        </a>
        <a href="http://localhost:3000/api-docs" target="_blank" rel="noreferrer" style={{
          display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px',
          borderRadius: 8, fontSize: 13, color: '#718096', textDecoration: 'none',
          transition: 'color 0.15s',
        }}
          onMouseEnter={e => e.currentTarget.style.color = '#e2e8f0'}
          onMouseLeave={e => e.currentTarget.style.color = '#718096'}
        >
          <Terminal size={15} />
          Swagger UI
          <span style={{ marginLeft: 'auto', fontSize: 10, color: '#4a5568' }}>↗</span>
        </a>
      </nav>

      {/* Health status */}
      <div className="px-4 py-4" style={{ borderTop: '1px solid #1a2332' }}>
        <div style={{ fontSize: 10, color: '#4a5568', fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 10 }}>
          System Health
        </div>
        {health ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {[
              { label: 'Gateway', ok: health.status === 'ok' },
              { label: 'PostgreSQL', ok: health.postgres === 'connected' },
              { label: 'Redis', ok: health.redis === 'connected' },
            ].map(({ label, ok }) => (
              <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div className="live-dot" style={{
                  width: 6, height: 6, borderRadius: '50%',
                  background: ok ? '#00d4aa' : '#ff4d6d',
                  boxShadow: ok ? '0 0 6px #00d4aa' : '0 0 6px #ff4d6d',
                }} />
                <span style={{ fontSize: 11, color: ok ? '#94a3b8' : '#ff4d6d' }}>{label}</span>
                <span style={{ marginLeft: 'auto', fontSize: 10, color: ok ? '#00d4aa' : '#ff4d6d' }}>{ok ? 'OK' : 'ERR'}</span>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ fontSize: 11, color: '#4a5568' }}>Checking...</div>
        )}
      </div>
    </aside>
  );
}

export default function App() {
  const [health, setHealth] = useState(null);

  useEffect(() => {
    const fetchHealth = () => api.health.get().then(setHealth).catch(() => setHealth({ status: 'error' }));
    fetchHealth();
    const t = setInterval(fetchHealth, 10000);
    return () => clearInterval(t);
  }, []);

  return (
    <BrowserRouter>
      <div style={{ display: 'flex', minHeight: '100vh' }}>
        <Sidebar health={health} />
        <main style={{ marginLeft: 224, flex: 1, padding: '32px', minHeight: '100vh' }}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/services" element={<Services />} />
            <Route path="/keys" element={<ApiKeys />} />
            <Route path="/logs" element={<Logs />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
