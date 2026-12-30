import React, { useState } from 'react';
import { subscribeToNewsletter } from '../../lib/kit';

/** The newsletter form from the previous homepage, with the same fields and behaviour. */
export default function Newsletter() {
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '' });
  const [agreed, setAgreed] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const field = (key: keyof typeof form, label: string, type = 'text') => (
    <label className="nh-field">{label}
      <input type={type} value={form[key]} required={key === 'email'} disabled={status === 'loading'} autoComplete={{ firstName: 'given-name', lastName: 'family-name', email: 'email' }[key]}
        onChange={e => setForm({ ...form, [key]: e.target.value })} />
    </label>
  );
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.email || status === 'loading') return;
    setStatus('loading');
    const result = await subscribeToNewsletter(form);
    setStatus(result.success ? 'success' : 'error'); setMessage(result.message);
    if (result.success) { setForm({ firstName: '', lastName: '', email: '' }); setAgreed(false); }
  };
  return (
    <form className="nh-letter" onSubmit={submit}>
      <h3>Letters with the moon</h3>
      <p>Our monthly newsletter, with lunar updates.</p>
      <div className="nh-pair">{field('firstName', 'First name')}{field('lastName', 'Last name')}</div>
      {field('email', 'Email', 'email')}
      <label className="nh-check"><input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} required /> Yes, subscribe me to your newsletter.</label>
      <button className="nh-btn nh-gold" disabled={status === 'loading'}><span>{status === 'loading' ? 'Subscribing…' : 'Subscribe'}</span></button>
      <p role="status" className={`nh-status nh-${status}`}>{status === 'success' || status === 'error' ? message : ''}</p>
    </form>
  );
}
