import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

function f$(v) { return Number(v||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}); }
const sep = { borderLeft: '1px solid rgba(100,100,150,0.25)' };

function FinHeader() {
  return (
    <thead>
      <tr>
        <th rowSpan={2} style={{position:'sticky',left:0,zIndex:3,background:'var(--bg-secondary)',width:95,textAlign:'left'}}>Período</th>
        <th colSpan={2} className="center fin-hdr-gastos">Gastos</th>
        <th colSpan={2} className="center fin-sep fin-hdr-vendas">Vendas</th>
        <th colSpan={3} className="center fin-sep fin-hdr-receita">Receita</th>
        <th colSpan={2} className="center fin-sep fin-hdr-saldo">Saldo R$</th>
        <th colSpan={2} className="center fin-sep fin-hdr-credito">Crédito Plataf.</th>
        <th colSpan={2} className="center fin-sep fin-hdr-saque">Saque</th>
        <th colSpan={2} className="center fin-sep fin-hdr-pendente">Pendente</th>
        <th rowSpan={2} className="fin-sep" style={{textAlign:'right'}}>Cot.</th>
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
  const sm=Number(c.saldo_mes||0),sa=Number(c.saldo_acum||0);
  const d=(v)=>Number(v||0)>0?f$(v):'-';
  return (
    <tr className={cls}>
      <td style={{position:'sticky',left:0,background:isTotal?'rgba(100,100,180,0.08)':'var(--bg-card)',zIndex:1,textAlign:'left'}}>{label||c.periodo}</td>
      <td className="v-neg">{f$(c.gastos_mes)}</td><td className="v-muted">{f$(c.gastos_acum)}</td>
      <td className="fin-sep v-gold v-bold" style={{textAlign:'center'}}>{c.vendas_qty||0}</td><td className="v-muted">{c.vendas_acum||0}</td>
      <td className="fin-sep">{f$(c.vendas_usd||0)}</td><td className="v-pos">{f$(c.vendas_brl||0)}</td><td className="v-muted">{f$(c.brl_acum||0)}</td>
      <td className={`fin-sep v-bold ${sm>=0?'v-pos':'v-neg'}`}>{f$(sm)}</td><td className={sa>=0?'v-pos':'v-neg'}>{f$(sa)}</td>
      <td className="fin-sep v-cyan">{d(c.credito_bruto_usd)}</td><td className="v-cyan">{d(c.credito_liq_usd)}</td>
      <td className="fin-sep v-blue">{d(c.saque_usd)}</td><td className="v-blue">{d(c.saque_brl)}</td>
      <td className="fin-sep v-gold">{d(c.pendente_usd)}</td><td className="v-gold">{d(c.pendente_brl)}</td>
      <td className="fin-sep v-muted">{Number(c.cotacao||0)>0?Number(c.cotacao).toFixed(2):'-'}</td>
    </tr>
  );
}

// Generate month options from 2025-03 to current+3 months
function getMonthOptions() {
  const opts = [];
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth() + 3, 1);
  let d = new Date(2025, 2, 1); // 2025-03
  while (d <= end) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    opts.push(`${y}-${m}`);
    d.setMonth(d.getMonth() + 1);
  }
  return opts.reverse(); // most recent first
}

export default function Financeiro() {
  const [totais, setTotais] = useState(null);
  const [consolidado, setConsolidado] = useState([]);
  const [financeiro, setFinanceiro] = useState([]);
  const [porPlataforma, setPorPlataforma] = useState([]);
  const [finPlataforma, setFinPlataforma] = useState([]);
  const [loading, setLoading] = useState(true);
  const [collapsed, setCollapsed] = useState({});

  // Modal state
  const [showFinEdit, setShowFinEdit] = useState(false);
  const [finEditPlat, setFinEditPlat] = useState('');
  const [finEditData, setFinEditData] = useState([]);
  const [finNewRow, setFinNewRow] = useState({ periodo:'', credito_bruto_usd:0, taxa_pct:1, saque_usd:0, saque_brl:0, pendente_usd:0, pendente_brl:0, cotacao:5.07 });
  const [toast, setToast] = useState(null);

  const monthOptions = getMonthOptions();

  useEffect(() => { loadData(); }, []);

  function showToast(msg,type='success'){setToast({msg,type});setTimeout(()=>setToast(null),3000);}

  async function loadData() {
    const [t,c,f,p,fp] = await Promise.all([
      supabase.from('v_totais').select('*'),
      supabase.from('v_consolidado_mensal').select('*'),
      supabase.from('financeiro_mensal').select('*').order('periodo'),
      supabase.from('v_consolidado_plataforma').select('*'),
      supabase.from('financeiro_plataforma').select('*').order('periodo'),
    ]);
    if (t.data?.length) setTotais(t.data[0]);
    if (c.data) setConsolidado(c.data);
    if (f.data) setFinanceiro(f.data);
    if (p.data) setPorPlataforma(p.data);
    if (fp.data) setFinPlataforma(fp.data);
    setLoading(false);
  }

  useEffect(() => {
    if (porPlataforma.length>0) {
      const plats=[...new Set(porPlataforma.map(p=>p.plataforma))];
      const init={}; plats.forEach(p=>{init[`p-${p}`]=true;});
      setCollapsed(prev=>({...init,...prev}));
    }
  }, [porPlataforma]);

  if (loading) return <div className="loading">Carregando financeiro...</div>;

  // === MENSAL MERGE ===
  const finMap={}; financeiro.forEach(f=>{finMap[f.periodo.substring(0,7)]=f;});
  let aG=0,aS=0,aV=0,aU=0,aB=0;
  const merged=consolidado.map(c=>{
    const f=finMap[c.periodo]||{};
    aG+=Number(c.gastos_mes);aS+=Number(c.saldo_mes);aV+=Number(c.vendas_qty);aU+=Number(c.vendas_usd);aB+=Number(c.vendas_brl);
    return{...c,...f,periodo:c.periodo,gastos_acum:aG,saldo_acum:aS,vendas_acum:aV,usd_acum:aU,brl_acum:aB};
  });
  const mergedRev=[...merged].reverse();
  const porAno={}; mergedRev.forEach(c=>{const a=c.periodo.substring(0,4);if(!porAno[a])porAno[a]=[];porAno[a].push(c);});
  const anos=Object.keys(porAno).sort().reverse();

  function yearTot(meses,lbl){const last=meses[0];return{periodo:lbl,gastos_mes:meses.reduce((s,c)=>s+Number(c.gastos_mes),0),gastos_acum:last.gastos_acum,
    vendas_qty:meses.reduce((s,c)=>s+Number(c.vendas_qty),0),vendas_acum:last.vendas_acum,
    vendas_usd:meses.reduce((s,c)=>s+Number(c.vendas_usd),0),vendas_brl:meses.reduce((s,c)=>s+Number(c.vendas_brl),0),brl_acum:last.brl_acum,
    saldo_mes:meses.reduce((s,c)=>s+Number(c.saldo_mes),0),saldo_acum:last.saldo_acum,
    credito_bruto_usd:meses.reduce((s,c)=>s+Number(c.credito_bruto_usd||0),0),credito_liq_usd:meses.reduce((s,c)=>s+Number(c.credito_liq_usd||0),0),
    saque_usd:meses.reduce((s,c)=>s+Number(c.saque_usd||0),0),saque_brl:meses.reduce((s,c)=>s+Number(c.saque_brl||0),0),
    pendente_usd:last.pendente_usd||0,pendente_brl:last.pendente_brl||0,cotacao:last.cotacao||0};}

  // KPIs financeiros
  const totFin=financeiro.reduce((a,f)=>({credito:a.credito+Number(f.credito_bruto_usd||0),creditoLiq:a.creditoLiq+Number(f.credito_liq_usd||0),
    taxas:a.taxas+Number(f.taxa_conta_usd||0),saqueUsd:a.saqueUsd+Number(f.saque_usd||0),saqueBrl:a.saqueBrl+Number(f.saque_brl||0),
  }),{credito:0,creditoLiq:0,taxas:0,saqueUsd:0,saqueBrl:0});
  const ultimoFin=financeiro.length>0?financeiro[financeiro.length-1]:{};
  const cotAt=Number(ultimoFin.cotacao||5.08);
  const creditoBrl=financeiro.reduce((s,f)=>s+Number(f.credito_bruto_usd||0)*Number(f.cotacao||5),0);
  const saldoContaUsd=totFin.creditoLiq-totFin.taxas-totFin.saqueUsd;
  const saldoContaBrl=saldoContaUsd*cotAt;
  const custoConv=totais?.total_vendas>0?Number(totais.total_custo)/Number(totais.total_vendas):0;
  const margem=Number(totais?.total_receita_brl)>0?((Number(totais.total_saldo)/Number(totais.total_receita_brl))*100):0;

  // === PLATAFORMAS: merge operacional + financeiro, incluindo meses só financeiros ===
  const fpMap={}; finPlataforma.forEach(fp=>{fpMap[`${fp.plataforma}-${fp.periodo.substring(0,7)}`]=fp;});
  const platData={};
  porPlataforma.forEach(p=>{if(!platData[p.plataforma])platData[p.plataforma]={};const a=p.periodo.substring(0,4);if(!platData[p.plataforma][a])platData[p.plataforma][a]=[];platData[p.plataforma][a].push(p);});

  // Add financial-only months to platData
  finPlataforma.forEach(fp => {
    const plat = fp.plataforma;
    const periodo = fp.periodo.substring(0,7);
    const ano = periodo.substring(0,4);
    if (!platData[plat]) platData[plat] = {};
    if (!platData[plat][ano]) platData[plat][ano] = [];
    // Check if this month already exists in operational data
    const exists = platData[plat][ano].some(p => p.periodo === periodo);
    if (!exists) {
      platData[plat][ano].push({ periodo, gastos_mes: 0, vendas_qty: 0, vendas_usd: 0, vendas_brl: 0, saldo_mes: 0 });
    }
  });

  function buildPlatRows(arr,plat){
    const sorted=[...arr].sort((a,b)=>a.periodo.localeCompare(b.periodo));
    let ag=0,as2=0,av=0,au=0,ab=0;
    return sorted.map(m=>{
      ag+=Number(m.gastos_mes);av+=Number(m.vendas_qty);au+=Number(m.vendas_usd);ab+=Number(m.vendas_brl);
      const sld=Number(m.vendas_brl)-Number(m.gastos_mes);as2+=sld;
      const fp=fpMap[`${plat}-${m.periodo}`]||{};
      return{periodo:m.periodo,gastos_mes:Number(m.gastos_mes),gastos_acum:ag,vendas_qty:Number(m.vendas_qty),vendas_acum:av,
        vendas_usd:Number(m.vendas_usd),vendas_brl:Number(m.vendas_brl),brl_acum:ab,saldo_mes:sld,saldo_acum:as2,
        credito_bruto_usd:Number(fp.credito_bruto_usd||0),credito_liq_usd:Number(fp.credito_liq_usd||0),
        saque_usd:Number(fp.saque_usd||0),saque_brl:Number(fp.saque_brl||0),
        pendente_usd:Number(fp.pendente_usd||0),pendente_brl:Number(fp.pendente_brl||0),cotacao:Number(fp.cotacao||0)};
    }).reverse();
  }

  function platYearTot(rows,lbl){const last=rows[0]||{};return{periodo:lbl,gastos_mes:rows.reduce((s,r)=>s+r.gastos_mes,0),gastos_acum:last.gastos_acum||0,
    vendas_qty:rows.reduce((s,r)=>s+r.vendas_qty,0),vendas_acum:last.vendas_acum||0,
    vendas_usd:rows.reduce((s,r)=>s+r.vendas_usd,0),vendas_brl:rows.reduce((s,r)=>s+r.vendas_brl,0),brl_acum:last.brl_acum||0,
    saldo_mes:rows.reduce((s,r)=>s+r.saldo_mes,0),saldo_acum:last.saldo_acum||0,
    credito_bruto_usd:rows.reduce((s,r)=>s+(r.credito_bruto_usd||0),0),credito_liq_usd:rows.reduce((s,r)=>s+(r.credito_liq_usd||0),0),
    saque_usd:rows.reduce((s,r)=>s+(r.saque_usd||0),0),saque_brl:rows.reduce((s,r)=>s+(r.saque_brl||0),0),
    pendente_usd:last.pendente_usd||0,pendente_brl:last.pendente_brl||0,cotacao:last.cotacao||0};}

  function toggle(k){setCollapsed(p=>({...p,[k]:!p[k]}));}

  // === MODAL CRUD ===
  function openFinEdit(plat) {
    const data = finPlataforma.filter(f => f.plataforma === plat).sort((a,b) => b.periodo.localeCompare(a.periodo));
    setFinEditData(data);
    setFinEditPlat(plat);
    setFinNewRow({ periodo:'', credito_bruto_usd:0, taxa_pct:1, saque_usd:0, saque_brl:0, pendente_usd:0, pendente_brl:0, cotacao:5.07 });
    setShowFinEdit(true);
  }

  // Auto-calc crédito líquido
  const credLiq = Number(finNewRow.credito_bruto_usd) * (1 - Number(finNewRow.taxa_pct) / 100);

  async function saveFinRow() {
    if (!finNewRow.periodo) { showToast('Selecione o mês','error'); return; }
    const { error } = await supabase.from('financeiro_plataforma').upsert({
      periodo: finNewRow.periodo + '-01', plataforma: finEditPlat,
      credito_bruto_usd: Number(finNewRow.credito_bruto_usd),
      credito_liq_usd: Math.round(credLiq * 100) / 100,
      saque_usd: Number(finNewRow.saque_usd), saque_brl: Number(finNewRow.saque_brl),
      pendente_usd: Number(finNewRow.pendente_usd), pendente_brl: Number(finNewRow.pendente_brl),
      cotacao: Number(finNewRow.cotacao),
    }, { onConflict: 'periodo,plataforma' });
    if (error) showToast('Erro: '+error.message,'error');
    else { showToast('Salvo ✓'); loadData().then(() => openFinEdit(finEditPlat)); }
  }

  async function deleteFinRow(id) {
    const { error } = await supabase.from('financeiro_plataforma').delete().eq('id', id);
    if (error) showToast('Erro: '+error.message,'error');
    else { showToast('Removido ✓'); loadData().then(() => openFinEdit(finEditPlat)); }
  }

  const inSt={background:'var(--input-bg)',border:'1px solid var(--border)',color:'var(--text-primary)',padding:'5px 6px',borderRadius:4,fontSize:'0.72rem',fontFamily:'inherit',width:80,textAlign:'right'};

  return (
    <div>
      {/* KPIs */}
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

      {/* MENSAL */}
      <div className="section">
        <h3 className="section-title">📈 Acompanhamento Mensal Completo</h3>
        {anos.map(ano=>{const meses=porAno[ano];const isOpen=!collapsed[`m-${ano}`];const yt=yearTot(meses,`TOTAL ${ano}`);
          return(<div key={ano} style={{marginBottom:14}}>
            <div onClick={()=>toggle(`m-${ano}`)} style={{display:'flex',alignItems:'center',padding:'7px 12px',background:'var(--bg-secondary)',borderRadius:isOpen?'8px 8px 0 0':'8px',cursor:'pointer',border:'1px solid var(--border)',borderBottom:isOpen?'none':'1px solid var(--border)'}}>
              <span style={{fontWeight:700,fontSize:'0.85rem'}}>{isOpen?'▼':'▶'} {ano} <span style={{fontWeight:400,color:'var(--text-muted)',fontSize:'0.75rem',marginLeft:8}}>{meses.length} meses</span></span></div>
            <div className="table-wrapper" style={{borderRadius:'0 0 8px 8px'}}><table className="fin-table"><FinHeader /><tbody>
              <FinRow c={yt} label={`TOTAL ${ano}`} isTotal={true} />
              {isOpen && meses.map(c=><FinRow key={c.periodo} c={c} />)}
            </tbody></table></div></div>);})}
      </div>

      {/* PLATAFORMAS */}
      <div className="section">
        <h3 className="section-title">🏢 Resultado por Plataforma</h3>
        {Object.entries(platData).sort((a,b)=>{const tA=Object.values(a[1]).flat().reduce((s,p)=>s+Number(p.vendas_brl||0),0);const tB=Object.values(b[1]).flat().reduce((s,p)=>s+Number(p.vendas_brl||0),0);return tB-tA;}).map(([plat,anosP])=>{
          const isOpen=!collapsed[`p-${plat}`];const allRows=buildPlatRows(Object.values(anosP).flat(),plat);const pt=platYearTot(allRows,`TOTAL ${plat}`);const anosKeys=Object.keys(anosP).sort().reverse();
          return(<div key={plat} style={{marginBottom:14}}>
            <div onClick={()=>toggle(`p-${plat}`)} style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'7px 12px',background:'var(--bg-secondary)',borderRadius:isOpen?'8px 8px 0 0':'8px',cursor:'pointer',border:'1px solid var(--border)',borderBottom:isOpen?'none':'1px solid var(--border)'}}>
              <span style={{fontWeight:700,fontSize:'0.85rem'}}>{isOpen?'▼':'▶'} {plat}</span>
              <button onClick={e=>{e.stopPropagation();openFinEdit(plat);}} className="btn-secondary" style={{padding:'3px 8px',fontSize:'0.65rem'}}>✏️ Editar Financeiro</button>
            </div>
            <div className="table-wrapper" style={{borderRadius:'0 0 8px 8px'}}><table className="fin-table"><FinHeader /><tbody>
              <FinRow c={pt} label={`TOTAL ${plat}`} isTotal={true} />
              {isOpen && anosKeys.map(anoP=>{const mesesP=buildPlatRows(anosP[anoP],plat);const ak=`p-${plat}-${anoP}`;const aoOpen=!collapsed[ak];const at=platYearTot(mesesP,`Total ${anoP}`);
                return[
                  <tr key={`${ak}-h`} onClick={()=>toggle(ak)} style={{cursor:'pointer',background:'rgba(100,100,160,0.04)'}}><td colSpan={17} style={{padding:'5px 12px',fontWeight:600,fontSize:'0.75rem',textAlign:'left'}}>{aoOpen?'▼':'▶'} {anoP} <span style={{color:'var(--text-muted)'}}>({mesesP.length} meses)</span></td></tr>,
                  <FinRow key={`${ak}-t`} c={at} label={`Total ${anoP}`} isTotal={true} />,
                  ...(aoOpen?mesesP.map(m=><FinRow key={`${ak}-${m.periodo}`} c={m} />):[]),
                ];})}
            </tbody></table></div></div>);})}
      </div>

      {/* MODAL EDITAR FINANCEIRO */}
      {showFinEdit && (
        <div className="modal-overlay" onClick={e=>{if(e.target===e.currentTarget)setShowFinEdit(false)}}>
          <div className="modal" style={{maxWidth:850}}>
            <h2>💰 Financeiro — {finEditPlat}</h2>

            <div style={{padding:14,background:'var(--bg-secondary)',borderRadius:8,border:'1px solid var(--accent-purple)',marginBottom:16}}>
              <div style={{fontSize:'0.7rem',fontWeight:600,color:'var(--text-muted)',marginBottom:10}}>ADICIONAR / ATUALIZAR MÊS</div>
              <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'flex-end'}}>
                <div className="form-group" style={{minWidth:110}}>
                  <label>Mês *</label>
                  <select value={finNewRow.periodo} onChange={e=>setFinNewRow(p=>({...p,periodo:e.target.value}))} style={{...inSt,width:120,textAlign:'left'}}>
                    <option value="">Selecione...</option>
                    {monthOptions.map(m=><option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <div className="form-group"><label>Crédito Bruto U$</label>
                  <input type="number" step="0.01" value={finNewRow.credito_bruto_usd} onChange={e=>setFinNewRow(p=>({...p,credito_bruto_usd:e.target.value}))} style={inSt} />
                </div>
                <div className="form-group"><label>Taxa Plataf. %</label>
                  <input type="number" step="0.1" value={finNewRow.taxa_pct} onChange={e=>setFinNewRow(p=>({...p,taxa_pct:e.target.value}))} style={{...inSt,width:55,color:'var(--accent-gold)'}} />
                </div>
                <div className="form-group"><label>Créd. Líquido U$ <span style={{fontSize:'0.5rem',color:'var(--text-muted)'}}>auto</span></label>
                  <input type="number" value={credLiq.toFixed(2)} readOnly style={{...inSt,opacity:0.6,color:'var(--accent-cyan)'}} />
                </div>
                <div className="form-group"><label>Saque U$</label>
                  <input type="number" step="0.01" value={finNewRow.saque_usd} onChange={e=>setFinNewRow(p=>({...p,saque_usd:e.target.value}))} style={inSt} />
                </div>
                <div className="form-group"><label>Saque R$</label>
                  <input type="number" step="0.01" value={finNewRow.saque_brl} onChange={e=>setFinNewRow(p=>({...p,saque_brl:e.target.value}))} style={inSt} />
                </div>
                <div className="form-group"><label>Pendente U$</label>
                  <input type="number" step="0.01" value={finNewRow.pendente_usd} onChange={e=>setFinNewRow(p=>({...p,pendente_usd:e.target.value}))} style={inSt} />
                </div>
                <div className="form-group"><label>Pendente R$</label>
                  <input type="number" step="0.01" value={finNewRow.pendente_brl} onChange={e=>setFinNewRow(p=>({...p,pendente_brl:e.target.value}))} style={inSt} />
                </div>
                <div className="form-group"><label>Cotação</label>
                  <input type="number" step="0.01" value={finNewRow.cotacao} onChange={e=>setFinNewRow(p=>({...p,cotacao:e.target.value}))} style={{...inSt,width:55}} />
                </div>
                <button className="btn-primary" style={{padding:'5px 12px',fontSize:'0.72rem',marginBottom:3}} onClick={saveFinRow}>✓ Salvar</button>
              </div>
            </div>

            <div className="table-wrapper" style={{maxHeight:'50vh',overflowY:'auto'}}>
              <table className="fin-table">
                <thead><tr>
                  <th style={{textAlign:'left'}}>Mês</th>
                  <th>Créd. Bruto U$</th><th>Créd. Líq. U$</th>
                  <th>Saque U$</th><th>Saque R$</th>
                  <th>Pend. U$</th><th>Pend. R$</th>
                  <th>Cot.</th><th style={{width:40}}>Ações</th>
                </tr></thead>
                <tbody>
                  {finEditData.length===0?(
                    <tr><td colSpan={9} style={{textAlign:'center',padding:20,color:'var(--text-muted)'}}>Nenhum registro</td></tr>
                  ):finEditData.map(r=>(
                    <tr key={r.id}>
                      <td style={{textAlign:'left'}}>{r.periodo.substring(0,7)}</td>
                      <td className="v-cyan">{f$(r.credito_bruto_usd)}</td>
                      <td className="v-cyan">{f$(r.credito_liq_usd)}</td>
                      <td className="v-blue">{f$(r.saque_usd)}</td>
                      <td className="v-blue">{f$(r.saque_brl)}</td>
                      <td className="v-gold">{f$(r.pendente_usd)}</td>
                      <td className="v-gold">{f$(r.pendente_brl)}</td>
                      <td>{Number(r.cotacao).toFixed(2)}</td>
                      <td><button className="row-btn del" onClick={()=>deleteFinRow(r.id)} title="Excluir">🗑️</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="modal-actions" style={{marginTop:16}}>
              <button className="btn-secondary" onClick={()=>setShowFinEdit(false)}>Fechar</button>
            </div>
          </div>
        </div>
      )}

      {toast&&<div className={`toast toast-${toast.type}`}>{toast.msg}</div>}
    </div>
  );
}
