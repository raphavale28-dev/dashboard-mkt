import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

function fmt(v) {
  return Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function Financeiro() {
  const [totais, setTotais] = useState(null);
  const [consolidado, setConsolidado] = useState([]);
  const [porPlataforma, setPorPlataforma] = useState([]);
  const [loading, setLoading] = useState(true);
  const [collapsedYears, setCollapsedYears] = useState({});

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    const [t, c, p] = await Promise.all([
      supabase.from('v_totais').select('*'),
      supabase.from('v_consolidado_mensal').select('*'),
      supabase.from('v_consolidado_plataforma').select('*'),
    ]);
    if (t.data?.length) setTotais(t.data[0]);
    if (c.data) setConsolidado(c.data);
    if (p.data) setPorPlataforma(p.data);
    setLoading(false);
  }

  if (loading) return <div className="loading">Carregando financeiro...</div>;

  // Acumulados cronológicos
  let acumGasto = 0, acumSaldo = 0;
  const consolComAcum = consolidado.map(c => {
    acumGasto += Number(c.gastos_mes);
    acumSaldo += Number(c.saldo_mes);
    return { ...c, gastos_acum: acumGasto, saldo_acum: acumSaldo };
  });

  // Reverter para mais recente primeiro
  const consolReversed = [...consolComAcum].reverse();

  // Agrupar por ano
  const porAno = {};
  consolReversed.forEach(c => {
    const ano = c.periodo.substring(0, 4);
    if (!porAno[ano]) porAno[ano] = [];
    porAno[ano].push(c);
  });
  const anos = Object.keys(porAno).sort().reverse();

  function toggleYear(ano) {
    setCollapsedYears(prev => ({ ...prev, [ano]: !prev[ano] }));
  }

  function getAnoTotals(meses) {
    return {
      gastos: meses.reduce((s, c) => s + Number(c.gastos_mes), 0),
      receita: meses.reduce((s, c) => s + Number(c.vendas_brl), 0),
      vendas: meses.reduce((s, c) => s + Number(c.vendas_qty), 0),
      saldo: meses.reduce((s, c) => s + Number(c.saldo_mes), 0),
    };
  }

  // Plataformas
  const plats = {};
  porPlataforma.forEach(p => {
    if (!plats[p.plataforma]) plats[p.plataforma] = { custo: 0, receita: 0, vendas: 0 };
    plats[p.plataforma].custo += Number(p.gastos_mes);
    plats[p.plataforma].receita += Number(p.vendas_brl);
    plats[p.plataforma].vendas += Number(p.vendas_qty);
  });

  const custoConv = totais?.total_vendas > 0 ? Number(totais.total_custo) / Number(totais.total_vendas) : 0;
  const margem = Number(totais?.total_receita_brl) > 0
    ? ((Number(totais.total_saldo) / Number(totais.total_receita_brl)) * 100) : 0;

  return (
    <div>
      <div className="kpi-grid">
        <div className="kpi-card purple">
          <div className="label">Custo Total Google</div>
          <div className="value text-red">R$ {fmt(totais?.total_custo)}</div>
        </div>
        <div className="kpi-card green">
          <div className="label">Receita BRL</div>
          <div className="value text-green">R$ {fmt(totais?.total_receita_brl)}</div>
          <div className="sub">US$ {fmt(totais?.total_receita_usd)}</div>
        </div>
        <div className="kpi-card red">
          <div className="label">Saldo Geral</div>
          <div className={`value ${Number(totais?.total_saldo) >= 0 ? 'text-green' : 'text-red'}`}>
            R$ {fmt(totais?.total_saldo)}
          </div>
        </div>
        <div className="kpi-card cyan">
          <div className="label">ROI</div>
          <div className={`value ${Number(totais?.roi_pct) >= 0 ? 'text-green' : 'text-red'}`}>
            {Number(totais?.roi_pct || 0).toFixed(1)}%
          </div>
          <div className="sub">Saldo ÷ Custo</div>
        </div>
        <div className="kpi-card pink">
          <div className="label">Margem</div>
          <div className={`value ${margem >= 0 ? 'text-green' : 'text-red'}`}>
            {margem.toFixed(1)}%
          </div>
          <div className="sub">Saldo ÷ Receita</div>
        </div>
        <div className="kpi-card gold">
          <div className="label">Conversões</div>
          <div className="value text-gold">{totais?.total_vendas || 0}</div>
          <div className="sub">R$ {fmt(custoConv)} / conv.</div>
        </div>
      </div>

      <div className="section">
        <h3 className="section-title">📈 Evolução Mensal</h3>
        {anos.map(ano => {
          const meses = porAno[ano];
          const at = getAnoTotals(meses);
          const collapsed = collapsedYears[ano];
          return (
            <div key={ano} style={{ marginBottom: 16 }}>
              <div onClick={() => toggleYear(ano)} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '10px 14px', background: 'var(--bg-secondary)', borderRadius: 8,
                cursor: 'pointer', border: '1px solid var(--border)', marginBottom: collapsed ? 0 : 8,
              }}>
                <span style={{ fontWeight: 700 }}>
                  {collapsed ? '▶' : '▼'} {ano}
                  <span style={{ fontWeight: 400, color: 'var(--text-muted)', marginLeft: 12, fontSize: '0.8rem' }}>{meses.length} meses</span>
                </span>
                <div style={{ display: 'flex', gap: 20, fontSize: '0.8rem' }}>
                  <span className="text-red">Custo: R$ {fmt(at.gastos)}</span>
                  <span className="text-green">Receita: R$ {fmt(at.receita)}</span>
                  <span className={at.saldo >= 0 ? 'text-green' : 'text-red'}>Saldo: R$ {fmt(at.saldo)}</span>
                  <span className="text-gold">{at.vendas} vendas</span>
                </div>
              </div>
              {!collapsed && (
                <div className="table-wrapper">
                  <table>
                    <thead><tr>
                      <th>Período</th><th className="num">Gastos Mês</th><th className="num">Gastos Acum.</th>
                      <th className="num">Vendas</th><th className="num">Receita BRL</th>
                      <th className="num">Saldo Mês</th><th className="num">Saldo Acum.</th>
                    </tr></thead>
                    <tbody>
                      {meses.map(c => (
                        <tr key={c.periodo}>
                          <td className="mono">{c.periodo}</td>
                          <td className="num mono text-red">R$ {fmt(c.gastos_mes)}</td>
                          <td className="num mono text-muted">R$ {fmt(c.gastos_acum)}</td>
                          <td className="num center fw-700 text-gold">{c.vendas_qty}</td>
                          <td className="num mono text-green">R$ {fmt(c.vendas_brl)}</td>
                          <td className={`num mono fw-700 ${Number(c.saldo_mes) >= 0 ? 'text-green' : 'text-red'}`}>R$ {fmt(c.saldo_mes)}</td>
                          <td className={`num mono ${Number(c.saldo_acum) >= 0 ? 'text-green' : 'text-red'}`}>R$ {fmt(c.saldo_acum)}</td>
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

      <div className="section">
        <h3 className="section-title">🏢 Resultado por Plataforma</h3>
        <div className="table-wrapper">
          <table>
            <thead><tr>
              <th>Plataforma</th><th className="num">Custo Total</th><th className="num">Receita BRL</th>
              <th className="num">Vendas</th><th className="num">Saldo</th><th className="num">ROI</th>
            </tr></thead>
            <tbody>
              {Object.entries(plats).sort((a, b) => b[1].receita - a[1].receita).map(([nome, d]) => {
                const saldo = d.receita - d.custo;
                const roi = d.custo > 0 ? ((saldo / d.custo) * 100).toFixed(1) : '0.0';
                return (
                  <tr key={nome}>
                    <td className="fw-700">{nome}</td>
                    <td className="num mono text-red">R$ {fmt(d.custo)}</td>
                    <td className="num mono text-green">R$ {fmt(d.receita)}</td>
                    <td className="num center fw-700 text-gold">{d.vendas}</td>
                    <td className={`num mono fw-700 ${saldo >= 0 ? 'text-green' : 'text-red'}`}>R$ {fmt(saldo)}</td>
                    <td className={`num mono ${Number(roi) >= 0 ? 'text-green' : 'text-red'}`}>{roi}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
