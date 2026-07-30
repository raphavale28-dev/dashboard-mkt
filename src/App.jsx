import { useState, useEffect } from 'react';
import { supabase } from './lib/supabase';
import Login from './components/Login';
import Financeiro from './pages/Financeiro';
import Acompanhamento from './pages/Acompanhamento';
import Produtos from './pages/Produtos';
import InfoGerais from './pages/InfoGerais';
import './index.css';

const TABS = [
  { id: 'financeiro', label: '💰 Financeiro' },
  { id: 'acompanhamento', label: '📋 Acompanhamento' },
  { id: 'info', label: '🌐 Info Gerais' },
  { id: 'produtos', label: '📦 Produtos' },
];

export default function App() {
  const [tab, setTab] = useState('acompanhamento');
  const [totais, setTotais] = useState(null);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'dark');
  const [session, setSession] = useState(undefined); // undefined = checking, null = not logged in

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    // Check existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) loadTotais();
      else setLoading(false);
    });
    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    return () => subscription.unsubscribe();
  }, []);

  async function loadTotais() {
    const { data } = await supabase.from('v_totais').select('*');
    if (data?.length) setTotais(data[0]);
    setLoading(false);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setSession(null);
  }

  // Still checking auth
  if (session === undefined) {
    return <div className="app"><div className="loading">Verificando sessão...</div></div>;
  }

  // Not logged in
  if (!session) {
    return <Login onLogin={() => {
      supabase.auth.getSession().then(({ data: { session } }) => {
        setSession(session);
        loadTotais();
      });
    }} />;
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header-left">
          <h1 className="logo">📊 Dashboard <span className="accent">MKT</span></h1>
          <span className="version">v22 • Supabase</span>
          <button className="theme-toggle" onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} title="Alternar tema">
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          {totais && (
            <div className="header-kpis">
              <div className="mini-kpi"><span className="mini-label">Custo</span><span className="mini-value red">R$ {Number(totais.total_custo).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</span></div>
              <div className="mini-kpi"><span className="mini-label">Receita</span><span className="mini-value green">R$ {Number(totais.total_receita_brl).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</span></div>
              <div className="mini-kpi"><span className="mini-label">Saldo</span><span className={`mini-value ${Number(totais.total_saldo) >= 0 ? 'green' : 'red'}`}>R$ {Number(totais.total_saldo).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</span></div>
              <div className="mini-kpi"><span className="mini-label">ROI</span><span className={`mini-value ${Number(totais.roi_pct) >= 0 ? 'green' : 'red'}`}>{Number(totais.roi_pct).toFixed(1)}%</span></div>
            </div>
          )}
          <button className="btn-logout" onClick={handleLogout} title="Sair">🚪 Sair</button>
        </div>
      </header>

      <nav className="tab-nav">
        {TABS.map(t => (
          <button key={t.id} className={`tab-btn ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </nav>

      <main className="content">
        {loading ? <div className="loading">Carregando dados do Supabase...</div> : (
          <>
            {tab === 'financeiro' && <Financeiro />}
            {tab === 'acompanhamento' && <Acompanhamento onDataChange={loadTotais} />}
            {tab === 'produtos' && <Produtos />}
            {tab === 'info' && <InfoGerais />}
          </>
        )}
      </main>

      <footer className="footer">Dashboard MKT • Dados em tempo real via Supabase • São Paulo</footer>
    </div>
  );
}
