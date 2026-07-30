import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

function f$(v) { return Number(v||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}); }

function FinHeader() {
  return (
    <thead>
      <tr>
        <th rowSpan={2}>Período</th>
        <th colSpan={2} className="center fin-hdr-gastos">Gastos</th>
        <th colSpan={2} className="center fin-sep fin-hdr-vendas">Vendas</th>
        <th colSpan={3} className="center fin-sep fin-hdr-receita">Receita</th>
        <th colSpan={2} className="center fin-sep fin-hdr-saldo">Saldo R$</th>
        <th colSpan={2} className="center fin-sep fin-hdr-credito">Crédito Plataf.</th>
        <th colSpan={2} className="center fin-sep fin-hdr-saque">Saque</th>
        <th colSpan={2} className="center fin-sep fin-hdr-pendente">Pendente</th>
        <th rowSpan={2} className="fin-sep">Cot.</th>
      </tr>
      <tr>
        <th>Mês</th><th>Acum.</th>
        <th className="fin-sep">Mês</th><th>Acum.</th>
        <th className="fin-sep">U$ Mês</th><th>R$ Mês</th><th>R$ Acum.</th>
        <th className="fin-sep">Mês</th><th>Acum.</th>
        <th className="fin-sep">Bruto U$</th><th>Líq. U$</th>
        <th className="fin-sep">U$</th><th>R$</th>
        <th className="fin-sep">U$</th><th>R$</th>
      </tr>
    </thead>
  );
}

function FinRow({ c, label, isTotal }) {
  const cls = isTotal ? 'fin-total' : '';
  const saldoMes = Number(c.saldo_mes||0);
  const saldoAcum = Number(c.saldo_acum||0);
  const d = (v) => Number(v||0) > 0 ? f$(v) : '-';
  return (
    <tr className={cls}>
      <td>{label || c.periodo}</td>
      <td className="v-neg">{f$(c.gastos_mes)}</td>
      <td className="v-muted">{f$(c.gastos_acum)}</td>
      <td className="fin-sep v-gold v-bold" style={{textAlign:'center'}}>{c.vendas_qty||c.vendas_mes||0}</td>
      <td className="v-muted">{c.vendas_acum||0}</td>
      <td className="fin-sep">{f$(c.vendas_usd||c.usd_mes||0)}</td>
      <td className="v-pos">{f$(c.vendas_brl||c.brl_mes||0)}</td>
      <td className="v-muted">{f$(c.brl_acum||0)}</td>
      <td className={`fin-sep v-bold ${saldoMes>=0?'v-pos':'v-neg'}`}>{f$(saldoMes)}</td>
      <td className={saldoAcum>=0?'v-pos':'v-neg'}>{f$(saldoAcum)}</td>
      <td className="fin-sep v-cyan">{d(c.credito_bruto_usd)}</td>
      <td className="v-cyan">{d(c.credito_liq_usd)}</td>
      <td className="fin-sep v-blue">{d(c.saque_usd)}</td>
      <td className="v-blue">{d(c.saque_brl)}</td>
      <td className="fin-sep v-gold">{d(c.pendente_usd)}</td>
      <td className="v-gold">{d(c.pendente_brl)}</td>
      <td className="fin-sep v-muted">{Number(c.cotacao||0)>0?Number(c.cotacao).toFixed(2):'-'}</td>
    </tr>
  );
}

export default function Financeiro() {
  const [totais, setTotais] = useState(null);
  const [consolidado, setConsolidado] = useState([]);
  const [financeiro, setFinanceiro] = useState([]);
  const [porPlataforma, setPorPlataforma] = useState([]);
  const [loading, setLoading] = useState(true);
  const [collapsed, setCollapsed] = useState({});

  useEffect(() => { loadData(); }, []);

  // Inicializar plataformas minimizadas quando dados carregam
  useEffect(() => {
    if (porPlataforma.length > 0) {
      const plats = [...new Set(porPlataforma.map(p => p.plataforma))];
      const initial = {};
      plats.forEach(p => { initial[`p-${p}`] = true; });
      setCollapsed(prev => ({ ...initial, ...prev }));
    }
  }, [porPlataforma]);

  async function loadData() {
    const [t,c,f,p] = await Promise.all([
      supabase.from('v_totais').select('*'),
      supabase.from('v_consolidado_mensal').select('*'),
      supabase.from('financeiro_mensal').select('*').order('periodo'),
      supabase.from('v_consolidado_plataforma').select('*'),
    ]);
    if (t.data?.length) setTotais(t.data[0]);
    if (c.data) setConsolidado(c.data);
    if (f.data) setFinanceiro(f.data);
    if (p.data) setPorPlataforma(p.data);
    setLoading(false);
  }

  if (loading) return <div className="loading">Carregando financeiro...</div>;

  const finMap = {};
  financeiro.forEach(f => { finMap[f.periodo.substring(0,7)] = f; });

  let aG=0,aS=0,aV=0,aU=0,aB=0;
  const merged = consolidado.map(c => {
    const f = finMap[c.periodo]||{};
    aG+=Number(c.gastos_mes); aS+=Number(c.saldo_mes); aV+=Number(c.vendas_qty); aU+=Number(c.vendas_usd); aB+=Number(c.vendas_brl);
    return {...c,...f, periodo:c.periodo, gastos_acum:aG, saldo_acum:aS, vendas_acum:aV, usd_acum:aU, brl_acum:aB};
  });
  const mergedRev = [...merged].reverse();

  const porAno = {};
  mergedRev.forEach(c => { const a=c.periodo.substring(0,4); if(!porAno[a])porAno[a]=[]; porAno[a].push(c); });
  const anos = Object.keys(porAno).sort().reverse();

  function yearTot(meses, lbl) {
    const last = meses[0];
    return { periodo:lbl, gastos_mes:meses.reduce((s,c)=>s+Number(c.gastos_mes),0), gastos_acum:last.gastos_acum,
      vendas_qty:meses.reduce((s,c)=>s+Number(c.vendas_qty),0), vendas_acum:last.vendas_acum,
      vendas_usd:meses.reduce((s,c)=>s+Number(c.vendas_usd),0), vendas_brl:meses.reduce((s,c)=>s+Number(c.vendas_brl),0), brl_acum:last.brl_acum,
      saldo_mes:meses.reduce((s,c)=>s+Number(c.saldo_mes),0), saldo_acum:last.saldo_acum,
      credito_bruto_usd:meses.reduce((s,c)=>s+Number(c.credito_bruto_usd||0),0), credito_liq_usd:meses.reduce((s,c)=>s+Number(c.credito_liq_usd||0),0),
      saque_usd:meses.reduce((s,c)=>s+Number(c.saque_usd||0),0), saque_brl:meses.reduce((s,c)=>s+Number(c.saque_brl||0),0),
      pendente_usd:last.pendente_usd||0, pendente_brl:last.pendente_brl||0, cotacao:last.cotacao||0 };
  }

  const totFin = financeiro.reduce((a,f)=>({
    credito:a.credito+Number(f.credito_bruto_usd||0), creditoLiq:a.creditoLiq+Number(f.credito_liq_usd||0),
    taxas:a.taxas+Number(f.taxa_conta_usd||0), saqueUsd:a.saqueUsd+Number(f.saque_usd||0), saqueBrl:a.saqueBrl+Number(f.saque_brl||0),
  }),{credito:0,creditoLiq:0,taxas:0,saqueUsd:0,saqueBrl:0});

  const ultimoFin = financeiro.length>0?financeiro[financeiro.length-1]:{};
  const cotAt = Number(ultimoFin.cotacao||5.08);
  const creditoBrl = financeiro.reduce((s,f)=>s+Number(f.credito_bruto_usd||0)*Number(f.cotacao||5),0);
  const saldoContaUsd = totFin.creditoLiq-totFin.taxas-totFin.saqueUsd;
  const saldoContaBrl = saldoContaUsd*cotAt;
  const custoConv = totais?.total_vendas>0?Number(totais.total_custo)/Number(totais.total_vendas):0;
  const margem = Number(totais?.total_receita_brl)>0?((Number(totais.total_saldo)/Number(totais.total_receita_brl))*100):0;

  // Plataformas
  const platData = {};
  porPlataforma.forEach(p => {
    if(!platData[p.plataforma])platData[p.plataforma]={};
    const a=p.periodo.substring(0,4);
    if(!platData[p.plataforma][a])platData[p.plataforma][a]=[];
    platData[p.plataforma][a].push(p);
  });

  function buildPlatRows(arr) {
    const sorted=[...arr].sort((a,b)=>a.periodo.localeCompare(b.periodo));
    let ag=0,as2=0,av=0,au=0,ab=0;
    return sorted.map(m=>{
      ag+=Number(m.gastos_mes);av+=Number(m.vendas_qty);au+=Number(m.vendas_usd);ab+=Number(m.vendas_brl);
      const sld=Number(m.vendas_brl)-Number(m.gastos_mes); as2+=sld;
      return{periodo:m.periodo,gastos_mes:Number(m.gastos_mes),gastos_acum:ag,vendas_qty:Number(m.vendas_qty),vendas_acum:av,
        vendas_usd:Number(m.vendas_usd),vendas_brl:Number(m.vendas_brl),brl_acum:ab,saldo_mes:sld,saldo_acum:as2};
    }).reverse();
  }

  function toggle(k){ setCollapsed(p=>({...p,[k]:!p[k]})); }

  return (
    <div>
      <div className="kpi-grid">
        <div className="kpi-card red"><div className="label">Custo Google Ads</div><div className="value text-red">R$ {f$(totais?.total_custo)}</div></div>
        <div className="kpi-card green"><div className="label">Receita Comissões</div><div className="value text-green">R$ {f$(totais?.total_receita_brl)}</div><div className="sub">US$ {f$(totais?.total_receita_usd)}</div></div>
        <div className="kpi-card purple"><div className="label">Saldo Operacional</div><div className={`value ${Number(totais?.total_saldo)>=0?'text-green':'text-red'}`}>R$ {f$(totais?.total_saldo)}</div></div>
        <div className="kpi-card cyan"><div className="label">ROI / Margem</div><div className={`value ${Number(totais?.roi_pct)>=0?'text-green':'text-red'}`}>{Number(totais?.roi_pct||0).toFixed(1)}%</div><div className="sub">Margem: {margem.toFixed(1)}%</div></div>
        <div className="kpi-card gold"><div className="label">Conversões</div><div className="value text-gold">{totais?.total_vendas||0}</div><div className="sub">R$ {f$(custoConv)} / conv.</div></div>
      </div>

      <div className="section" style={{marginBottom:16}}>
        <h3 className="section-title">💰 Controle Financeiro</h3>
        <div className="kpi-grid" style={{marginBottom:0}}>
          <div className="kpi-card green"><div className="label">Total Créditos Recebidos</div><div className="value text-green">R$ {f$(creditoBrl)}</div><div className="sub" style={{fontSize:'0.82rem'}}>US$ {f$(totFin.credito)}</div></div>
          <div className="kpi-card cyan"><div className="label">Total Sacado</div><div className="value text-cyan">R$ {f$(totFin.saqueBrl)}</div><div className="sub" style={{fontSize:'0.82rem'}}>US$ {f$(totFin.saqueUsd)}</div></div>
          <div className="kpi-card gold"><div className="label">Pendente nas Plataformas</div><div className="value text-gold">R$ {f$(Number(ultimoFin.pendente_brl||0))}</div><div className="sub" style={{fontSize:'0.82rem'}}>US$ {f$(Number(ultimoFin.pendente_usd||0))}</div></div>
          <div className="kpi-card purple"><div className="label">Saldo na Conta</div><div className="value text-purple">R$ {f$(saldoContaBrl)}</div><div className="sub" style={{fontSize:'0.82rem'}}>US$ {f$(saldoContaUsd)}</div></div>
        </div>
      </div>

      {/* ACOMPANHAMENTO MENSAL */}
      <div className="section">
        <h3 className="section-title">📈 Acompanhamento Mensal Completo</h3>
        {anos.map(ano => {
          const meses = porAno[ano];
          const isOpen = !collapsed[`m-${ano}`];
          const yt = yearTot(meses, `TOTAL ${ano}`);
          return (
            <div key={ano} style={{marginBottom:14}}>
              <div onClick={()=>toggle(`m-${ano}`)} style={{display:'flex',alignItems:'center',padding:'7px 12px',background:'var(--bg-secondary)',borderRadius:isOpen?'8px 8px 0 0':'8px',cursor:'pointer',border:'1px solid var(--border)',borderBottom:isOpen?'none':'1px solid var(--border)'}}>
                <span style={{fontWeight:700,fontSize:'0.85rem'}}>{isOpen?'▼':'▶'} {ano} <span style={{fontWeight:400,color:'var(--text-muted)',fontSize:'0.75rem',marginLeft:8}}>{meses.length} meses</span></span>
              </div>
              <div className="table-wrapper" style={{borderRadius:isOpen?'0 0 8px 8px':'0 0 8px 8px'}}>
                <table className="fin-table">
                  <FinHeader />
                  <tbody>
                    <FinRow c={yt} label={`TOTAL ${ano}`} isTotal={true} />
                    {isOpen && meses.map(c => <FinRow key={c.periodo} c={c} />)}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>

      {/* POR PLATAFORMA */}
      <div className="section">
        <h3 className="section-title">🏢 Resultado por Plataforma</h3>
        {Object.entries(platData).sort((a,b)=>{
          const tA=Object.values(a[1]).flat().reduce((s,p)=>s+Number(p.vendas_brl),0);
          const tB=Object.values(b[1]).flat().reduce((s,p)=>s+Number(p.vendas_brl),0);
          return tB-tA;
        }).map(([plat, anosP]) => {
          const isOpen = !collapsed[`p-${plat}`];
          const allRows = buildPlatRows(Object.values(anosP).flat());
          const platTot = {periodo:`TOTAL ${plat}`,gastos_mes:allRows.reduce((s,r)=>s+r.gastos_mes,0),gastos_acum:allRows[0]?.gastos_acum||0,
            vendas_qty:allRows.reduce((s,r)=>s+r.vendas_qty,0),vendas_acum:allRows[0]?.vendas_acum||0,
            vendas_usd:allRows.reduce((s,r)=>s+r.vendas_usd,0),vendas_brl:allRows.reduce((s,r)=>s+r.vendas_brl,0),brl_acum:allRows[0]?.brl_acum||0,
            saldo_mes:allRows.reduce((s,r)=>s+r.saldo_mes,0),saldo_acum:allRows[0]?.saldo_acum||0};
          const anosKeys = Object.keys(anosP).sort().reverse();

          return (
            <div key={plat} style={{marginBottom:14}}>
              <div onClick={()=>toggle(`p-${plat}`)} style={{display:'flex',alignItems:'center',padding:'7px 12px',background:'var(--bg-secondary)',borderRadius:isOpen?'8px 8px 0 0':'8px',cursor:'pointer',border:'1px solid var(--border)',borderBottom:isOpen?'none':'1px solid var(--border)'}}>
                <span style={{fontWeight:700,fontSize:'0.85rem'}}>{isOpen?'▼':'▶'} {plat}</span>
              </div>
              <div className="table-wrapper" style={{borderRadius:'0 0 8px 8px'}}>
                <table className="fin-table">
                  <FinHeader />
                  <tbody>
                    <FinRow c={platTot} label={`TOTAL ${plat}`} isTotal={true} />
                    {isOpen && anosKeys.map(anoP => {
                      const mesesP = buildPlatRows(anosP[anoP]);
                      const ak = `p-${plat}-${anoP}`;
                      const anoOpen = !collapsed[ak];
                      const anoTot = {periodo:`${anoP}`,gastos_mes:mesesP.reduce((s,r)=>s+r.gastos_mes,0),gastos_acum:mesesP[0]?.gastos_acum||0,
                        vendas_qty:mesesP.reduce((s,r)=>s+r.vendas_qty,0),vendas_acum:mesesP[0]?.vendas_acum||0,
                        vendas_usd:mesesP.reduce((s,r)=>s+r.vendas_usd,0),vendas_brl:mesesP.reduce((s,r)=>s+r.vendas_brl,0),brl_acum:mesesP[0]?.brl_acum||0,
                        saldo_mes:mesesP.reduce((s,r)=>s+r.saldo_mes,0),saldo_acum:mesesP[0]?.saldo_acum||0};
                      return [
                        <tr key={`${ak}-h`} onClick={()=>toggle(ak)} style={{cursor:'pointer',background:'rgba(100,100,160,0.04)'}}>
                          <td colSpan={17} style={{padding:'5px 12px',fontWeight:600,fontSize:'0.75rem'}}>{anoOpen?'▼':'▶'} {anoP} <span style={{color:'var(--text-muted)'}}>({mesesP.length} meses)</span></td>
                        </tr>,
                        <FinRow key={`${ak}-t`} c={anoTot} label={`Total ${anoP}`} isTotal={true} />,
                        ...(anoOpen ? mesesP.map(m => <FinRow key={`${ak}-${m.periodo}`} c={m} />) : []),
                      ];
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
