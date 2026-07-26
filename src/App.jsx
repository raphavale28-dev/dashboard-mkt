import { useState, useEffect } from 'react';
import { supabase } from './lib/supabase';
import Financeiro from './pages/Financeiro';
import Acompanhamento from './pages/Acompanhamento';
import Produtos from './pages/Produtos';
import InfoGerais from './pages/InfoGerais';
import './index.css';

const TABS = [
  { id: 'financeiro', label: '💰 Financeiro', icon: '💰' },
  { id: 'acompanhamento', label: '📋 Acompanhamento', icon: '📋' },
  { id: 'produtos', label: '📦 Produtos', icon: '📦' },
  { id: 'info', label: '🌐 Info Gerais', icon: '🌐' },
];

export default function App() {
  const [tab, setTab] = useState('financeiro');
  const [totais, setTotais] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTotais();
  }, []);

  async function loadTotais() {
    const { data } = await supabase.from('v_totais').select('*');
    if (data && data.length > 0) setTotais(data[0]);
    setLoading(false);
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header-left">
          <h1 className="logo">📊 Dashboard <span className="accent">MKT</span></h1>
          <span className="version">v20 • Supabase</span>
        </div>
        {totais && (
          <div className="header-kpis">
            <div className="mini-kpi">
              <span className="mini-label">Custo</span>
              <span className="mini-value red">R$ {Number(totais.total_custo).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</span>
            </div>
            <div className="mini-kpi">
              <span className="mini-label">Receita</span>
              <span className="mini-value green">R$ {Number(totais.total_receita_brl).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</span>
            </div>
            <div className="mini-kpi">
              <span className="mini-label">Saldo</span>
              <span className={`mini-value ${Number(totais.total_saldo) >= 0 ? 'green' : 'red'}`}>
                R$ {Number(totais.total_saldo).toLocaleString('pt-BR', {minimumFractionDigits: 2})}
              </span>
            </div>
            <div className="mini-kpi">
              <span className="mini-label">ROI</span>
              <span className={`mini-value ${Number(totais.roi_pct) >= 0 ? 'green' : 'red'}`}>
                {Number(totais.roi_pct).toFixed(1)}%
              </span>
            </div>
          </div>
        )}
      </header>

      <nav className="tab-nav">
        {TABS.map(t => (
          <button
            key={t.id}
            className={`tab-btn ${tab === t.id ? 'active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <main className="content">
        {loading ? (
          <div className="loading">Carregando dados do Supabase...</div>
        ) : (
          <>
            {tab === 'financeiro' && <Financeiro />}
            {tab === 'acompanhamento' && <Acompanhamento />}
            {tab === 'produtos' && <Produtos />}
            {tab === 'info' && <InfoGerais />}
          </>
        )}
      </main>

      <footer className="footer">
        Dashboard MKT • Dados em tempo real via Supabase • São Paulo
      </footer>
    </div>
  );
}
