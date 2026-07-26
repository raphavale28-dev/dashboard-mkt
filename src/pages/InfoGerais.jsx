import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export default function InfoGerais() {
  const [cotacoes, setCotacoes] = useState([]);
  const [ativos, setAtivos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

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
    if (!produtosAtivos[a.produto]) {
      produtosAtivos[a.produto] = { contas: [], dominios: new Set(), plataforma: a.plataforma };
    }
    if (a.conta) produtosAtivos[a.produto].contas.push(a.conta);
    if (a.dominio) produtosAtivos[a.produto].dominios.add(a.dominio);
  });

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
                <div style={{marginTop:6}}>
                  <strong>Contas:</strong>{' '}
                  {info.contas.map(c => <span className="tag" key={c}>{c}</span>)}
                </div>
                <div style={{marginTop:6}}>
                  <strong>Domínios:</strong>{' '}
                  {[...info.dominios].map(d => <span className="tag" key={d}>{d}</span>)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Cotações */}
      <div className="section">
        <h3 className="section-title">💱 Cotações Dólar por Mês</h3>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Mês</th>
                <th className="num">Cotação R$/US$</th>
              </tr>
            </thead>
            <tbody>
              {cotacoes.map(c => (
                <tr key={c.mes}>
                  <td className="mono">{c.mes}</td>
                  <td className="num mono fw-700 text-cyan">R$ {Number(c.valor).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
