import { useState, useEffect } from 'react';
import { Plus, Server, Edit2, Trash2, Zap, Link, Clock, ToggleLeft, ToggleRight, RefreshCw, ChevronRight } from 'lucide-react';
import { api } from '../services/api';

function ServiceModal({ service, onClose, onSave }) {
  const [form, setForm] = useState(service || {
    name: '', description: '', target_url: '', path_prefix: '',
    cache_ttl: 0, timeout_ms: 30000, retry_count: 3, strip_prefix: true, is_active: true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const submit = async () => {
    setSaving(true);
    setError('');
    try {
      let result;
      if (service) {
        result = await api.services.update(service.id, form);
        onSave(result.service, 'update');
      } else {
        result = await api.services.create(form);
        onSave(result.service, 'create');
      }
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-content">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: 'rgba(0,212,170,0.1)', border: '1px solid rgba(0,212,170,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Server size={16} color="#00d4aa" />
          </div>
          <div>
            <h2 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 17, color: '#e2e8f0' }}>
              {service ? 'Edit Service' : 'Register Service'}
            </h2>
            <p style={{ fontSize: 12, color: '#718096' }}>Configure upstream proxy target</p>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
          <div>
            <label className="label">Service Name *</label>
            <input className="input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="my-api" />
          </div>
          <div>
            <label className="label">Path Prefix *</label>
            <input className="input" value={form.path_prefix} onChange={e => set('path_prefix', e.target.value)} placeholder="/api/my-service" />
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <label className="label">Target URL *</label>
          <input className="input" value={form.target_url} onChange={e => set('target_url', e.target.value)} placeholder="http://my-backend:8080" />
        </div>

        <div style={{ marginBottom: 16 }}>
          <label className="label">Description</label>
          <input className="input" value={form.description || ''} onChange={e => set('description', e.target.value)} placeholder="Optional description" />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16, marginBottom: 16 }}>
          <div>
            <label className="label">Cache TTL (sec)</label>
            <input className="input" type="number" min="0" value={form.cache_ttl} onChange={e => set('cache_ttl', parseInt(e.target.value))} />
            <p style={{ fontSize: 10, color: '#4a5568', marginTop: 4 }}>0 = disabled</p>
          </div>
          <div>
            <label className="label">Timeout (ms)</label>
            <input className="input" type="number" min="1000" value={form.timeout_ms} onChange={e => set('timeout_ms', parseInt(e.target.value))} />
          </div>
          <div>
            <label className="label">Retry Count</label>
            <input className="input" type="number" min="0" max="10" value={form.retry_count} onChange={e => set('retry_count', parseInt(e.target.value))} />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 20, marginBottom: 24 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input type="checkbox" checked={form.strip_prefix} onChange={e => set('strip_prefix', e.target.checked)} style={{ accentColor: '#00d4aa' }} />
            <span style={{ fontSize: 13, color: '#94a3b8' }}>Strip path prefix</span>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input type="checkbox" checked={form.is_active} onChange={e => set('is_active', e.target.checked)} style={{ accentColor: '#00d4aa' }} />
            <span style={{ fontSize: 13, color: '#94a3b8' }}>Active</span>
          </label>
        </div>

        {error && (
          <div style={{ padding: '10px 14px', background: 'rgba(255,77,109,0.1)', border: '1px solid rgba(255,77,109,0.2)', borderRadius: 8, marginBottom: 16, fontSize: 13, color: '#ff4d6d' }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={saving}>
            {saving ? 'Saving...' : service ? 'Update Service' : 'Register Service'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Services() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null); // null | 'create' | service object
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.services.list();
      setServices(data.services);
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (svc) => {
    if (!confirm(`Delete service "${svc.name}"? This cannot be undone.`)) return;
    try {
      await api.services.delete(svc.id);
      setServices(s => s.filter(x => x.id !== svc.id));
      showToast(`Service "${svc.name}" deleted`);
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleFlushCache = async (svc) => {
    try {
      const r = await api.services.flushCache(svc.id);
      showToast(r.message);
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleSave = (svc, mode) => {
    if (mode === 'create') setServices(s => [svc, ...s]);
    else setServices(s => s.map(x => x.id === svc.id ? svc : x));
    showToast(`Service ${mode === 'create' ? 'registered' : 'updated'} successfully`);
  };

  return (
    <div>
      {/* Toast */}
      {toast && (
        <div style={{
          position: 'fixed', top: 20, right: 20, zIndex: 100,
          padding: '12px 20px', borderRadius: 10, fontSize: 13,
          background: toast.type === 'error' ? 'rgba(255,77,109,0.15)' : 'rgba(0,212,170,0.15)',
          border: `1px solid ${toast.type === 'error' ? 'rgba(255,77,109,0.3)' : 'rgba(0,212,170,0.3)'}`,
          color: toast.type === 'error' ? '#ff4d6d' : '#00d4aa',
          animation: 'slideIn 0.3s ease-out',
          backdropFilter: 'blur(10px)',
        }}>
          {toast.msg}
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 28 }}>
        <div>
          <h1 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 26, color: '#e2e8f0' }}>
            Services
          </h1>
          <p style={{ color: '#718096', fontSize: 13, marginTop: 4 }}>
            {services.length} upstream {services.length === 1 ? 'service' : 'services'} registered
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-secondary btn-sm" onClick={load}><RefreshCw size={12} /> Refresh</button>
          <button className="btn btn-primary" onClick={() => setModal('create')}>
            <Plus size={14} /> Register Service
          </button>
        </div>
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60, color: '#4a5568' }}>Loading...</div>
      ) : services.length === 0 ? (
        <div className="card" style={{ padding: 60, textAlign: 'center' }}>
          <Server size={40} color="#4a5568" style={{ margin: '0 auto 16px' }} />
          <h3 style={{ fontFamily: "'Space Grotesk', sans-serif", color: '#718096', marginBottom: 8 }}>No services registered</h3>
          <p style={{ fontSize: 13, color: '#4a5568', marginBottom: 20 }}>Register your first upstream service to start proxying</p>
          <button className="btn btn-primary" onClick={() => setModal('create')}><Plus size={14} /> Register Service</button>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {services.map(svc => (
            <div key={svc.id} className="card card-hover" style={{ padding: '20px 24px' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
                {/* Status indicator */}
                <div style={{ marginTop: 2 }}>
                  <div style={{
                    width: 10, height: 10, borderRadius: '50%',
                    background: svc.is_active ? '#00d4aa' : '#4a5568',
                    boxShadow: svc.is_active ? '0 0 8px #00d4aa' : 'none',
                  }} />
                </div>

                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                    <span style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: 600, fontSize: 15, color: '#e2e8f0' }}>
                      {svc.name}
                    </span>
                    <span className={`badge ${svc.is_active ? 'badge-green' : 'badge-gray'}`}>
                      {svc.is_active ? 'ACTIVE' : 'DISABLED'}
                    </span>
                    {svc.cache_ttl > 0 && <span className="badge badge-yellow">CACHED {svc.cache_ttl}s</span>}
                  </div>

                  {svc.description && (
                    <p style={{ fontSize: 13, color: '#718096', marginBottom: 10 }}>{svc.description}</p>
                  )}

                  <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Link size={11} color="#4a5568" />
                      <span style={{ fontSize: 12, fontFamily: "'JetBrains Mono', monospace", color: '#718096' }}>
                        {svc.path_prefix}
                      </span>
                      <span style={{ fontSize: 12, color: '#4a5568' }}>→</span>
                      <span style={{ fontSize: 12, fontFamily: "'JetBrains Mono', monospace", color: '#3d9df3' }}>
                        {svc.target_url}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Clock size={11} color="#4a5568" />
                      <span style={{ fontSize: 12, color: '#4a5568' }}>{svc.timeout_ms}ms timeout</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <RefreshCw size={11} color="#4a5568" />
                      <span style={{ fontSize: 12, color: '#4a5568' }}>{svc.retry_count} retries</span>
                    </div>
                    {svc.strip_prefix && (
                      <span style={{ fontSize: 12, color: '#4a5568' }}>strip-prefix</span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                  {svc.cache_ttl > 0 && (
                    <button className="btn btn-secondary btn-sm tooltip" data-tip="Flush cache" onClick={() => handleFlushCache(svc)}>
                      <Zap size={12} />
                    </button>
                  )}
                  <button className="btn btn-secondary btn-sm" onClick={() => setModal(svc)}>
                    <Edit2 size={12} /> Edit
                  </button>
                  <button className="btn btn-danger btn-sm" onClick={() => handleDelete(svc)}>
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <ServiceModal
          service={modal === 'create' ? null : modal}
          onClose={() => setModal(null)}
          onSave={handleSave}
        />
      )}
    </div>
  );
}
