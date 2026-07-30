import { useState } from 'react';
import { supabase } from '../lib/supabase';

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    setErro('');
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
    setLoading(false);
    if (error) {
      setErro('Email ou senha incorretos');
    } else {
      onLogin();
    }
  }

  return (
    <div className="login-overlay">
      <div className="login-bg"></div>
      <form className="login-box" onSubmit={handleLogin}>
        <div className="login-header">
          <span style={{ fontSize: '2rem' }}>📊</span>
          <h2>Dashboard <span className="accent">MKT</span></h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: 4 }}>Acesso restrito</p>
        </div>

        <div className="form-group">
          <label>Email</label>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="seu@email.com"
            required
            autoFocus
          />
        </div>

        <div className="form-group">
          <label>Senha</label>
          <input
            type="password"
            value={senha}
            onChange={e => setSenha(e.target.value)}
            placeholder="••••••••"
            required
          />
        </div>

        {erro && <div className="login-error">{erro}</div>}

        <button type="submit" className="btn-primary login-btn" disabled={loading}>
          {loading ? 'Entrando...' : '🔓 Entrar'}
        </button>
      </form>
    </div>
  );
}
