import { useState, useEffect } from 'react';
import { Plus, Key, Edit2, Trash2, Copy, Check, RefreshCw, Shield, AlertTriangle } from 'lucide-react';
import { api } from '../services/api';
import { format, parseISO } from 'date-fns';

function KeyModal({ keyData, onClose, onSave }) {
  const [form, setForm] = useState(keyData || {
    name: '', description: '',
    rate_limit_per_minute: 60,
    rate_limit_per_hour: 1000,
    rate_limit_per_day: 10000,
    expires_at: '',
    allowed_services: '',
    is_active: true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const submit = async () => {
    setSaving(true); setError('');
    try {
      const payload = {
        ...form,
        allowed_services: form.allowed_services
          ? form.allowed_services.split(',').map(s => s.trim()).filter(Boolean)
          : null,
        expires_at: form.expires_at || null,
      };
      if (keyData) {
        const r = await api.keys.update(keyData.id, payload);
        onSave(r.apiKey, 'update');
      } else {
        const r = await api.keys.create(payload);
        onSave(r.apiKey, 'create');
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
          <div style={{ width: 36, height: 36, borderRadius: 8, background: 'rgba(61,157,243,0.1)', border: '1px solid rgba(61,157,243,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Key size={16} color="#3d9df3" />
          </div>
          <div>
            <h2 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 17, color: '#e2e8f0' }}>
              {keyData ? 'Edit API Key' : 'Create API Key'}
            </h2>
            <p style={{ fontSize: 12, color: '#718096' }}>Configure rate limits and permissions</p>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
          <div>
            <label className="label">Key Name *</label>
            <input className="input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="My Service Key" />
          </div>
          <div>
            <label className="label">Expires At</label>
            <input className="input" type="datetime-local" value={form.expires_at || ''} onChange={e => set('expires_at', e.target.value)} />
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <label className="label">Description</label>
          <input className="input" value={form.description || ''} onChange={e => set('description', e.target.value)} placeholder="Optional description" />
        </div>

        <div style={{ marginBottom: 8 }}>
          <label className="label" style={{ color: '#00d4aa' }}>Rate Limits</label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            <div>
              <label className="label">Per Minute</label>
              <input className="input" type="number" min="1" value={form.rate_limit_per_minute} onChange={e => set('rate_limit_per_minute', parseInt(e.target.value))} />
            </div>
            <div>
              <label className="label">Per Hour</label>
              <input className="input" type="number" min="1" value={form.rate_limit_per_hour} onChange={e => set('rate_limit_per_hour', parseInt(e.target.value))} />
            </div>
            <div>
              <label className="label">Per Day</label>
              <input className="input" type="number" min="1" value={form.rate_limit_per_day} onChange={e => set('rate_limit_per_day', parseInt(e.target.value))} />
            </div>
          </div>
        </div>

        <div style={{ marginBottom: 16, marginTop: 16 }}>
          <label className="label">Allowed Services (comma-separated, blank = all)</label>
          <input className="input"
            value={Array.isArray(form.allowed_services) ? form.allowed_services.join(', ') : (form.allowed_services || '')}
            onChange={e => set('allowed_services', e.target.value)}
            placeholder="mock-api, payment-api (leave blank for all)"
          />
        </div>

        {keyData && (
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input type="checkbox" checked={form.is_active} onChange={e => set('is_active', e.target.checked)} style={{ accentColor: '#00d4aa' }} />
              <span style={{ fontSize: 13, color: '#94a3b8' }}>Key active</span>
            </label>
          </div>
        )}

        {error && (
          <div style={{ padding: '10px 14px', background: 'rgba(255,77,109,0.1)', border: '1px solid rgba(255,77,109,0.2)', borderRadius: 8, marginBottom: 16, fontSize: 13, color: '#ff4d6d' }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={saving}>
            {saving ? 'Saving...' : keyData ? 'Update Key' : 'Create Key'}
          </button>
        </div>
      </div>
    </div>
  );
}

function NewKeyDisplay({ keyData, onClose }) {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    navigator.clipboard.writeText(keyData.key);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ textAlign: 'center' }}>
        <div style={{ width: 56, height: 56, borderRadius: 16, background: 'rgba(0,212,170,0.1)', border: '1px solid rgba(0,212,170,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
          <Key size={24} color="#00d4aa" />
        </div>
        <h2 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 20, color: '#e2e8f0', marginBottom: 8 }}>
          API Key Created!
        </h2>
        <p style={{ fontSize: 13, color: '#718096', marginBottom: 24 }}>
          Copy this key now — it will never be shown again.
        </p>
        <div style={{ background: '#080c10', border: '1px solid rgba(0,212,170,0.2)', borderRadius: 10, padding: '14px 16px', marginBottom: 16, position: 'relative' }}>
          <code style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 13, color: '#00d4aa', wordBreak: 'break-all', display: 'block', marginBottom: 10 }}>
            {keyData.key}
          </code>
          <button className="btn btn-secondary btn-sm" onClick={copy} style={{ width: '100%', justifyContent: 'center' }}>
            {copied ? <><Check size={12} /> Copied!</> : <><Copy size={12} /> Copy Key</>}
          </button>
        </div>
        <div style={{ background: 'rgba(255,214,10,0.05)', border: '1px solid rgba(255,214,10,0.15)', borderRadius: 8, padding: '10px 14px', marginBottom: 20, display: 'flex', gap: 8 }}>
          <AlertTriangle size={14} color="#ffd60a" style={{ flexShrink: 0, marginTop: 1 }} />
          <p style={{ fontSize: 12, color: '#ffd60a', textAlign: 'left' }}>
            Store this key securely. It cannot be retrieved from the system.
          </p>
        </div>
        <button className="btn btn-primary" onClick={onClose} style={{ width: '100%', justifyContent: 'center' }}>
          Done
        </button>
      </div>
    </div>
  );
}

export default function ApiKeys() {
  const [keys, setKeys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [newKey, setNewKey] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.keys.list();
      setKeys(data.keys);
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleSave = (keyData, mode) => {
    if (mode === 'create') {
      setKeys(k => [{ ...keyData, key: keyData.key.substring(0, 8) + '...' }, ...k]);
      setNewKey(keyData);
    } else {
      setKeys(k => k.map(x => x.id === keyData.id ? keyData : x));
      showToast('API key updated');
    }
  };

  const handleDelete = async (k) => {
    if (!confirm(`Delete key "${k.name}"?`)) return;
    try {
      await api.keys.delete(k.id);
      setKeys(ks => ks.filter(x => x.id !== k.id));
      showToast(`Key "${k.name}" deleted`);
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  return (
    <div>
      {toast && (
        <div style={{
          position: 'fixed', top: 20, right: 20, zIndex: 100,
          padding: '12px 20px', borderRadius: 10, fontSize: 13,
          background: toast.type === 'error' ? 'rgba(255,77,109,0.15)' : 'rgba(0,212,170,0.15)',
          border: `1px solid ${toast.type === 'error' ? 'rgba(255,77,109,0.3)' : 'rgba(0,212,170,0.3)'}`,
          color: toast.type === 'error' ? '#ff4d6d' : '#00d4aa',
          animation: 'slideIn 0.3s ease-out', backdropFilter: 'blur(10px)',
        }}>
          {toast.msg}
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 28 }}>
        <div>
          <h1 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 26, color: '#e2e8f0' }}>
            API Keys
          </h1>
          <p style={{ color: '#718096', fontSize: 13, marginTop: 4 }}>
            {keys.length} {keys.length === 1 ? 'key' : 'keys'} — {keys.filter(k => k.is_active).length} active
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-secondary btn-sm" onClick={load}><RefreshCw size={12} /></button>
          <button className="btn btn-primary" onClick={() => setModal('create')}>
            <Plus size={14} /> Create Key
          </button>
        </div>
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60, color: '#4a5568' }}>Loading...</div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {keys.map(k => (
            <div key={k.id} className="card card-hover" style={{ padding: '20px 24px' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
                <div style={{
                  width: 36, height: 36, borderRadius: 8,
                  background: k.is_active ? 'rgba(61,157,243,0.1)' : 'rgba(100,116,139,0.1)',
                  border: `1px solid ${k.is_active ? 'rgba(61,157,243,0.2)' : '#1a2332'}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}>
                  <Key size={15} color={k.is_active ? '#3d9df3' : '#4a5568'} />
                </div>

                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                    <span style={{ fontWeight: 600, fontSize: 15, color: '#e2e8f0' }}>{k.name}</span>
                    <span className={`badge ${k.is_active ? 'badge-blue' : 'badge-gray'}`}>
                      {k.is_active ? 'ACTIVE' : 'DISABLED'}
                    </span>
                    {k.expires_at && new Date(k.expires_at) < new Date() && (
                      <span className="badge badge-red">EXPIRED</span>
                    )}
                  </div>

                  <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: '#4a5568', marginBottom: 10 }}>
                    {k.key}
                  </div>

                  {k.description && (
                    <p style={{ fontSize: 12, color: '#718096', marginBottom: 10 }}>{k.description}</p>
                  )}

                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                    {[
                      { label: '/min', value: k.rate_limit_per_minute, color: '#00d4aa' },
                      { label: '/hr', value: k.rate_limit_per_hour, color: '#3d9df3' },
                      { label: '/day', value: k.rate_limit_per_day, color: '#a78bfa' },
                    ].map(({ label, value, color }) => (
                      <div key={label} style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                        <span style={{ fontSize: 14, fontWeight: 700, color, fontFamily: "'JetBrains Mono', monospace" }}>
                          {value?.toLocaleString()}
                        </span>
                        <span style={{ fontSize: 11, color: '#4a5568' }}>req{label}</span>
                      </div>
                    ))}
                    {k.expires_at && (
                      <span style={{ fontSize: 11, color: '#4a5568' }}>
                        expires {format(parseISO(k.expires_at), 'MMM d, yyyy')}
                      </span>
                    )}
                    {k.allowed_services?.length > 0 && (
                      <span style={{ fontSize: 11, color: '#ffd60a' }}>
                        <Shield size={10} style={{ display: 'inline', marginRight: 4 }} />
                        {k.allowed_services.join(', ')}
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => setModal(k)}>
                    <Edit2 size={12} /> Edit
                  </button>
                  <button className="btn btn-danger btn-sm" onClick={() => handleDelete(k)}>
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <KeyModal
          keyData={modal === 'create' ? null : modal}
          onClose={() => setModal(null)}
          onSave={handleSave}
        />
      )}
      {newKey && <NewKeyDisplay keyData={newKey} onClose={() => { setNewKey(null); showToast('API key created successfully'); }} />}
    </div>
  );
}
