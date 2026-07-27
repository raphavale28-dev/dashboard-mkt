import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export default function InfoGerais() {
  const [cotacoes, setCotacoes] = useState([]);
  const [ativos, setAtivos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [collapsedYears, setCollapsedYears] = useState({});

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    const [c, a] = await Promise.all([
      supabase.from('cotacoes').select('*').order('mes', { ascending: false }),
      supabase.from('v_produtos_ativos').select('*'),
    ]);
    if (c.data) setCotacoes(c.data);
    if (a.data) setAtivos(a.data);
    setLoading(false);
  }

  if (loading) return <div className="loading">Carregando...</div>;

  // Agrupar ativos por produto
  const produtosAtivos = {};
  ativos.forEach(a => {
    if (!produtosAtivos[a.produto]) produtosAtivos[a.produto] = { contas: [], dominios: new Set(), plataforma: a.plataforma };
    if (a.conta) produtosAtivos[a.produto].contas.push(a.conta);
    if (a.dominio) produtosAtivos[a.produto].dominios.add(a.dominio);
  });

  // Agrupar cotações por ano
  const cotPorAno = {};
  cotacoes.forEach(c => {
    const ano = c.mes.substring(0, 4);
    if (!cotPorAno[ano]) cotPorAno[ano] = [];
    cotPorAno[ano].push(c);
  });
  const anosC = Object.keys(cotPorAno).sort().reverse();

  function toggleYear(ano) {
    setCollapsedYears(prev => ({ ...prev, [ano]: !prev[ano] }));
  }

  return (
    <div>
      {/* Produtos Ativos */}
      <div className="section">
        <h3 className="section-title">🟢 Produtos Ativos ({Object.keys(produtosAtivos).length})</h3>
        <div className="info-grid">
          {Object.entries(produtosAtivos).sort().map(([nome, info]) => (
            <div className="info-card" key={nome}>
              <h4>{nome}</h4>
              <div className="detail">
                <div><strong>Plataforma:</strong> {info.plataforma || '-'}</div>
                <div style={{ marginTop: 6 }}>
                  <strong>Contas:</strong>{' '}
                  {info.contas.map(c => <span className="tag" key={c}>{c}</span>)}
                </div>
                <div style={{ marginTop: 6 }}>
                  <strong>Domínios:</strong>{' '}
                  {[...info.dominios].map(d => <span className="tag" key={d}>{d}</span>)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Cotações agrupadas por ano */}
      <div className="section">
        <h3 className="section-title">💱 Cotações Dólar por Mês</h3>
        {anosC.map(ano => {
          const meses = cotPorAno[ano];
          const collapsed = collapsedYears[ano];
          const media = meses.reduce((s, c) => s + Number(c.valor), 0) / meses.length;

          return (
            <div key={ano} style={{ marginBottom: 12 }}>
              <div onClick={() => toggleYear(ano)} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '10px 14px', background: 'var(--bg-secondary)', borderRadius: 8,
                cursor: 'pointer', border: '1px solid var(--border)', marginBottom: collapsed ? 0 : 8,
              }}>
                <span style={{ fontWeight: 700 }}>
                  {collapsed ? '▶' : '▼'} {ano}
                  <span style={{ fontWeight: 400, color: 'var(--text-muted)', marginLeft: 12, fontSize: '0.8rem' }}>
                    {meses.length} meses
                  </span>
                </span>
                <span className="text-cyan" style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                  Média: R$ {media.toFixed(2)}
                </span>
              </div>

              {!collapsed && (
                <div className="table-wrapper">
                  <table>
                    <thead><tr><th>Mês</th><th className="num">Cotação R$/US$</th></tr></thead>
                    <tbody>
                      {meses.map(c => (
                        <tr key={c.mes}>
                          <td className="mono">{c.mes}</td>
                          <td className="num mono fw-700 text-cyan">R$ {Number(c.valor).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
