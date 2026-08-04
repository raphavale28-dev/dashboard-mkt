import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';

function f$(v) { return Number(v||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}); }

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

function FinRow({ c, label, isTotal, onEdit }) {
  const cls = isTotal ? 'fin-total' : '';
  const sm=Number(c.saldo_mes||0),sa=Number(c.saldo_acum||0);
  const d=(v)=>Number(v||0)>0?f$(v):'-';
  return (
    <tr className={cls}>
      <td style={{position:'sticky',left:0,background:isTotal?'rgba(100,100,180,0.08)':'var(--bg-card)',zIndex:1,textAlign:'left'}}>
        {onEdit ? <span onClick={onEdit} style={{cursor:'pointer',textDecoration:'underline',textDecorationStyle:'dotted',textUnderlineOffset:3}} title="Editar financeiro do mês">{label||c.periodo}</span> : (label||c.periodo)}
      </td>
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

function fDate(d) {
  if (!d) return '-';
  const dt = new Date(d + 'T00:00:00');
  return dt.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function Financeiro() {
  const [totais, setTotais] = useState(null);
  const [consolidado, setConsolidado] = useState([]);
  const [financeiro, setFinanceiro] = useState([]);
  const [porPlataforma, setPorPlataforma] = useState([]);
  const [lancMensal, setLancMensal] = useState([]);
  const [pendentes, setPendentes] = useState([]);
  const [pendMensal, setPendMensal] = useState([]);
  const [loading, setLoading] = useState(true);
  const [collapsed, setCollapsed] = useState({});

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [modalPlat, setModalPlat] = useState('');
  const [modalTab, setModalTab] = useState('lancamentos');
  const [lancamentos, setLancamentos] = useState([]);
  const [newLanc, setNewLanc] = useState(initLanc());
  const [toast, setToast] = useState(null);

  // Modal saque mensal
  const [showSaqueModal, setShowSaqueModal] = useState(false);
  const [saqueEdit, setSaqueEdit] = useState({ periodo:'', saque_usd:'', saque_brl:'', cotacao:'', pendente_usd:'', pendente_brl:'', taxa_usd:'' });

  // Cartão de crédito
  const [cartaoMensal, setCartaoMensal] = useState([]);
  const [showCartaoModal, setShowCartaoModal] = useState(false);
  const [cartaoModalTipo, setCartaoModalTipo] = useState('anuncio'); // 'anuncio' | 'outros'
  const [cartaoModalPer, setCartaoModalPer] = useState('');
  const [cartaoLancs, setCartaoLancs] = useState([]);
  const [contasAds, setContasAds] = useState([]);
  const [newCartao, setNewCartao] = useState({ data:'', conta:'', descricao:'', valor:'' });
  const [editCartaoId, setEditCartaoId] = useState(null);
  const cartaoContaRef = useRef(null);
  const cartaoDescRef = useRef(null);

  useEffect(() => { loadData(); }, []);

  function initLanc() {
    return { data_lancamento: new Date().toISOString().substring(0,10), tipo: 'credito', valor_bruto_usd: '', taxa_pct: '1', saque_usd: '', saque_brl: '', cotacao: '5.07', observacao: '' };
  }

  function showToast(msg,type='success'){setToast({msg,type});setTimeout(()=>setToast(null),3000);}

  async function loadData() {
    const [t,c,f,p,lm,pend,pm,cm,ca] = await Promise.all([
      supabase.from('v_totais').select('*'),
      supabase.from('v_consolidado_mensal').select('*'),
      supabase.from('financeiro_mensal').select('*').order('periodo'),
      supabase.from('v_consolidado_plataforma').select('*'),
      supabase.from('v_lancamentos_mensal').select('*'),
      supabase.rpc('get_pendente_plataforma'),
      supabase.from('v_pendente_mensal').select('*'),
      supabase.from('cartao_mensal').select('*').order('periodo'),
      supabase.from('contas_ads').select('*').eq('status','Ativa').order('conta'),
    ]);
    if (t.data?.length) setTotais(t.data[0]);
    if (c.data) setConsolidado(c.data);
    if (f.data) setFinanceiro(f.data);
    if (p.data) setPorPlataforma(p.data);
    if (lm.data) setLancMensal(lm.data);
    if (pend.data) setPendentes(pend.data);
    if (pm.data) setPendMensal(pm.data);
    if (cm.data) setCartaoMensal(cm.data);
    if (ca.data) setContasAds(ca.data);
    setLoading(false);
  }

  async function loadLancamentos(plat) {
    const { data } = await supabase
      .from('lancamentos_financeiros')
      .select('*')
      .eq('plataforma', plat)
      .order('data_lancamento', { ascending: false });
    setLancamentos(data || []);
  }

  // Modal saque mensal - múltiplas entradas
  const [saquesMes, setSaquesMes] = useState([]);
  const [newSaque, setNewSaque] = useState({ data:'', saque_usd:'', saque_brl:'', taxa_usd:'', cotacao:'', obs:'' });

  function openSaqueModal(periodo) {
    const f = financeiro.find(fm => fm.periodo && fm.periodo.substring(0,7) === periodo) || {};
    setSaqueEdit({ periodo, cotacao: f.cotacao || '5.08' });
    setNewSaque({ data: periodo+'-15', saque_usd:'', saque_brl:'', taxa_usd:'0', cotacao: f.cotacao || '5.08', obs:'' });
    loadSaquesMes(periodo);
    setShowSaqueModal(true);
  }

  async function loadSaquesMes(periodo) {
    const mesStart = periodo + '-01';
    const mesEnd = periodo + '-31';
    const { data } = await supabase.from('lancamentos_financeiros')
      .select('*')
      .eq('plataforma', '_GLOBAL')
      .eq('tipo', 'saque')
      .gte('data_lancamento', mesStart)
      .lte('data_lancamento', mesEnd)
      .order('data_lancamento', { ascending: false });
    setSaquesMes(data || []);
  }

  async function saveSaqueMes() {
    if (!newSaque.data || (!Number(newSaque.saque_usd) && !Number(newSaque.saque_brl))) {
      showToast('Preencha data e valor', 'error'); return;
    }
    const row = {
      plataforma: '_GLOBAL', tipo: 'saque',
      data_lancamento: newSaque.data,
      saque_usd: Number(newSaque.saque_usd||0),
      saque_brl: Number(newSaque.saque_brl||0),
      taxa_pct: 0, valor_bruto_usd: 0, valor_liq_usd: 0,
      cotacao: Number(newSaque.cotacao||5.08),
      observacao: newSaque.obs || null,
    };
    const { error } = await supabase.from('lancamentos_financeiros').insert(row);
    if (error) { showToast('Erro: ' + error.message, 'error'); return; }

    // Atualizar financeiro_mensal com soma dos saques do mês
    await recalcSaquesMes(saqueEdit.periodo);
    showToast('Saque salvo ✓');
    setNewSaque(p => ({ ...p, saque_usd:'', saque_brl:'', obs:'' }));
    loadSaquesMes(saqueEdit.periodo);
    loadData();
  }

  async function deleteSaqueMes(id) {
    await supabase.from('lancamentos_financeiros').delete().eq('id', id);
    await recalcSaquesMes(saqueEdit.periodo);
    showToast('Saque removido ✓');
    loadSaquesMes(saqueEdit.periodo);
    loadData();
  }

  async function recalcSaquesMes(periodo) {
    const mesStart = periodo + '-01';
    const mesEnd = periodo + '-31';
    const { data } = await supabase.from('lancamentos_financeiros')
      .select('saque_usd, saque_brl')
      .eq('plataforma', '_GLOBAL').eq('tipo', 'saque')
      .gte('data_lancamento', mesStart).lte('data_lancamento', mesEnd);
    const totUsd = (data||[]).reduce((s,r) => s + Number(r.saque_usd||0), 0);
    const totBrl = (data||[]).reduce((s,r) => s + Number(r.saque_brl||0), 0);
    const per = periodo + '-01';
    await supabase.from('financeiro_mensal').update({ saque_usd: totUsd, saque_brl: totBrl }).eq('periodo', per);
  }

  // === CARTÃO MODAL ===
  async function openCartaoModal(periodo, tipo) {
    setCartaoModalPer(periodo);
    setCartaoModalTipo(tipo);
    // Recarregar contas ativas
    const { data: ca } = await supabase.from('contas_ads').select('*').order('conta');
    if (ca) setContasAds(ca);
    setNewCartao({ data: periodo+'-15', conta: ca?.[0]?.conta||'', descricao:'', valor:'' });
    loadCartaoLancs(periodo, tipo);
    setShowCartaoModal(true);
  }

  async function loadCartaoLancs(periodo, tipo) {
    const per = periodo + '-01';
    const { data } = await supabase.from('lancamentos_cartao')
      .select('*').eq('periodo', per).eq('tipo', tipo)
      .order('data_lancamento', { ascending: false });
    setCartaoLancs(data || []);
  }

  async function saveCartaoLanc() {
    if (!newCartao.valor) { showToast('Informe o valor', 'error'); return; }
    const per = cartaoModalPer + '-01';
    const row = {
      periodo: per,
      data_lancamento: newCartao.data || cartaoModalPer+'-15',
      tipo: cartaoModalTipo,
      conta: cartaoModalTipo === 'anuncio' ? newCartao.conta : null,
      descricao: cartaoModalTipo === 'outros' ? newCartao.descricao : null,
      valor: Number(newCartao.valor),
    };
    let error;
    if (editCartaoId) {
      ({ error } = await supabase.from('lancamentos_cartao').update(row).eq('id', editCartaoId));
    } else {
      ({ error } = await supabase.from('lancamentos_cartao').insert(row));
    }
    if (error) { showToast('Erro: ' + error.message, 'error'); return; }
    await recalcCartaoMes(cartaoModalPer);
    showToast(editCartaoId ? 'Atualizado ✓' : 'Lançamento salvo ✓');
    setEditCartaoId(null);
    setNewCartao(p => ({ ...p, valor:'', descricao:'' }));
    loadCartaoLancs(cartaoModalPer, cartaoModalTipo);
    loadData();
    // Foco volta pro campo principal
    setTimeout(() => {
      if (cartaoModalTipo === 'anuncio' && cartaoContaRef.current) cartaoContaRef.current.focus();
      if (cartaoModalTipo === 'outros' && cartaoDescRef.current) cartaoDescRef.current.focus();
    }, 100);
  }

  function editCartaoLanc(l) {
    setEditCartaoId(l.id);
    setNewCartao({ data: l.data_lancamento, conta: l.conta||'', descricao: l.descricao||'', valor: String(l.valor) });
  }

  async function deleteCartaoLanc(id) {
    await supabase.from('lancamentos_cartao').delete().eq('id', id);
    await recalcCartaoMes(cartaoModalPer);
    showToast('Removido ✓');
    loadCartaoLancs(cartaoModalPer, cartaoModalTipo);
    loadData();
  }

  async function recalcCartaoMes(periodo) {
    const per = periodo + '-01';
    const { data: lancs } = await supabase.from('lancamentos_cartao').select('tipo,valor').eq('periodo', per);
    const lancTotal = (lancs||[]).filter(l=>l.tipo==='anuncio').reduce((s,l)=>s+Number(l.valor||0),0);
    const demaisTotal = (lancs||[]).filter(l=>l.tipo==='outros').reduce((s,l)=>s+Number(l.valor||0),0);
    // Anúncios Google = soma de custos do registros daquele mês (negativo)
    const { data: custos } = await supabase.from('registros').select('custo').eq('mes', per);
    const anunciosGoogle = -((custos||[]).reduce((s,r)=>s+Number(r.custo||0),0));
    // Saldo pendente = anterior + anúncios + lançamento
    const { data: prevRow } = await supabase.from('cartao_mensal').select('saldo_pendente').lt('periodo', per).order('periodo',{ascending:false}).limit(1);
    const prevSaldo = prevRow?.length ? Number(prevRow[0].saldo_pendente||0) : 0;
    const saldoPend = prevSaldo + anunciosGoogle + lancTotal;
    const totalCartao = -(Math.abs(lancTotal)) + demaisTotal;
    await supabase.from('cartao_mensal').upsert({
      periodo: per, anuncios_google: anunciosGoogle, lancamento_cartao: lancTotal,
      saldo_pendente: saldoPend, demais_gastos: demaisTotal, total_cartao: totalCartao
    }, { onConflict: 'periodo' });
  }

  useEffect(() => {
    if (porPlataforma.length>0) {
      const plats=[...new Set(porPlataforma.map(p=>p.plataforma))];
      const init={'m-2025':true,'m-2026':true,'cart-2025':true,'cart-2026':true}; plats.forEach(p=>{init[`p-${p}`]=true;});
      setCollapsed(prev=>({...init,...prev}));
    }
  }, [porPlataforma]);

  if (loading) return <div className="loading">Carregando financeiro...</div>;

  // === MENSAL: merge consolidado + lancamentos mensais (por plataforma somados) ===
  const lmGlobal = {};
  lancMensal.forEach(l => {
    const key = typeof l.periodo === 'string' ? l.periodo.substring(0,7) : '';
    if (!key) return;
    if (!lmGlobal[key]) lmGlobal[key] = { credito_bruto_usd:0, credito_liq_usd:0, saque_usd:0, saque_brl:0, cotacao:0 };
    lmGlobal[key].credito_bruto_usd += Number(l.credito_bruto_usd||0);
    lmGlobal[key].credito_liq_usd += Number(l.credito_liq_usd||0);
    lmGlobal[key].saque_usd += Number(l.saque_usd||0);
    lmGlobal[key].saque_brl += Number(l.saque_brl||0);
    if (Number(l.cotacao||0) > 0) lmGlobal[key].cotacao = Number(l.cotacao);
  });

  // Pendentes
  const pendMap = {};
  let pendGlobalUsd = 0;
  pendentes.forEach(p => { pendMap[p.plataforma] = p; pendGlobalUsd += Number(p.pendente_usd || 0); });

  // Pendente mensal: soma automática das plataformas (v_pendente_mensal)
  const pmMap = {};
  pendMensal.forEach(pm => {
    const key = typeof pm.periodo === 'string' ? pm.periodo.substring(0,7) : '';
    if (key) pmMap[key] = pm;
  });

  const finMap={}; financeiro.forEach(f=>{finMap[f.periodo.substring(0,7)]=f;});
  let aG=0,aS=0,aV=0,aU=0,aB=0;
  const merged=consolidado.map(c=>{
    const f=finMap[c.periodo]||{};
    const lm=lmGlobal[c.periodo]||{};
    const pm=pmMap[c.periodo]||{};
    aG+=Number(c.gastos_mes);aS+=Number(c.saldo_mes);aV+=Number(c.vendas_qty);aU+=Number(c.vendas_usd);aB+=Number(c.vendas_brl);
    // Lancamentos têm prioridade; fallback para financeiro_mensal
    const cb = Number(lm.credito_bruto_usd||0) || Number(f.credito_bruto_usd||0);
    const cl = Number(lm.credito_liq_usd||0) || Number(f.credito_liq_usd||0);
    const su = Number(lm.saque_usd||0) || Number(f.saque_usd||0);
    const sb = Number(lm.saque_brl||0) || Number(f.saque_brl||0);
    const ct = Number(lm.cotacao||0) || Number(f.cotacao||0);
    // Pendente: soma automática das plataformas (v_pendente_mensal)
    const pu = Number(pm.pendente_usd||0);
    const pb = Number(pm.pendente_brl||0);
    return{...c,...f,periodo:c.periodo,gastos_acum:aG,saldo_acum:aS,vendas_acum:aV,usd_acum:aU,brl_acum:aB,
      credito_bruto_usd:cb, credito_liq_usd:cl, saque_usd:su, saque_brl:sb, cotacao:ct,
      pendente_usd:pu, pendente_brl:pb};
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

  // === KPIs financeiros (saques vêm do financeiro_mensal = global por mês) ===
  const totFin = financeiro.reduce((a,f)=>({
    credito:a.credito+Number(f.credito_bruto_usd||0),
    creditoLiq:a.creditoLiq+Number(f.credito_liq_usd||0),
    saqueUsd:a.saqueUsd+Number(f.saque_usd||0),
    saqueBrl:a.saqueBrl+Number(f.saque_brl||0),
    taxaUsd:a.taxaUsd+Number(f.taxa_usd||0),
  }),{credito:0,creditoLiq:0,saqueUsd:0,saqueBrl:0,taxaUsd:0});

  const ultimoFin=financeiro.length>0?financeiro[financeiro.length-1]:{};
  const cotAt=Number(ultimoFin.cotacao||5.07);
  // Créditos em BRL: líquido * cotação de cada mês
  const creditoLiqBrl = financeiro.reduce((s,f)=>s+Number(f.credito_liq_usd||0)*Number(f.cotacao||cotAt),0);
  // Saldo na conta: líquido - saques - taxa
  const saldoContaUsd=totFin.creditoLiq-totFin.saqueUsd-totFin.taxaUsd;
  const saldoContaBrl=saldoContaUsd*cotAt;
  const custoConv=totais?.total_vendas>0?Number(totais.total_custo)/Number(totais.total_vendas):0;
  const margem=Number(totais?.total_receita_brl)>0?((Number(totais.total_saldo)/Number(totais.total_receita_brl))*100):0;
  // Pendente global: soma dos pendentes por plataforma
  const pendGlobalUsdFin = pendentes.reduce((s,p) => s + Number(p.pendente_usd||0), 0);
  const pendGlobalBrlFin = pendentes.reduce((s,p) => s + Number(p.pendente_brl||0), 0);

  // === PLATAFORMAS: merge operacional + lancamentos mensais ===
  const lmMap={}; lancMensal.forEach(l=>{
    const per = typeof l.periodo === 'string' ? l.periodo.substring(0,7) : '';
    if (per) lmMap[`${l.plataforma}-${per}`]=l;
  });
  const platData={};
  porPlataforma.forEach(p=>{if(!platData[p.plataforma])platData[p.plataforma]={};const a=p.periodo.substring(0,4);if(!platData[p.plataforma][a])platData[p.plataforma][a]=[];platData[p.plataforma][a].push(p);});

  // Incluir meses só com lançamento (sem atividade operacional)
  lancMensal.forEach(lm => {
    const plat = lm.plataforma;
    const periodo = typeof lm.periodo === 'string' ? lm.periodo.substring(0,7) : '';
    if (!periodo) return;
    const ano = periodo.substring(0,4);
    if (!platData[plat]) platData[plat] = {};
    if (!platData[plat][ano]) platData[plat][ano] = [];
    const exists = platData[plat][ano].some(p => p.periodo === periodo);
    if (!exists) {
      platData[plat][ano].push({ periodo, gastos_mes: 0, vendas_qty: 0, vendas_usd: 0, vendas_brl: 0, saldo_mes: 0 });
    }
  });

  function buildPlatRows(arr,plat){
    const sorted=[...arr].sort((a,b)=>a.periodo.localeCompare(b.periodo));
    let ag=0,as2=0,av=0,au=0,ab=0;
    const platPend = pendMap[plat] || {};
    return sorted.map((m,i)=>{
      ag+=Number(m.gastos_mes);av+=Number(m.vendas_qty);au+=Number(m.vendas_usd);ab+=Number(m.vendas_brl);
      const sld=Number(m.vendas_brl)-Number(m.gastos_mes);as2+=sld;
      const lm=lmMap[`${plat}-${m.periodo}`]||{};
      const cot = Number(lm.cotacao||0);
      const isLast = i === sorted.length - 1;
      const pUsd = isLast ? Number(platPend.pendente_usd||0) : 0;
      const pBrl = isLast ? pUsd * (cot || cotAt) : 0;
      return{periodo:m.periodo,gastos_mes:Number(m.gastos_mes),gastos_acum:ag,vendas_qty:Number(m.vendas_qty),vendas_acum:av,
        vendas_usd:Number(m.vendas_usd),vendas_brl:Number(m.vendas_brl),brl_acum:ab,saldo_mes:sld,saldo_acum:as2,
        credito_bruto_usd:Number(lm.credito_bruto_usd||0),credito_liq_usd:Number(lm.credito_liq_usd||0),
        saque_usd:Number(lm.saque_usd||0),saque_brl:Number(lm.saque_brl||0),
        pendente_usd:pUsd,pendente_brl:pBrl,cotacao:cot};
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

  // === MODAL ===
  function openModal(plat) {
    setModalPlat(plat);
    setModalTab('lancamentos');
    setNewLanc(initLanc());
    loadLancamentos(plat);
    setShowModal(true);
  }

  const credLiq = Number(newLanc.valor_bruto_usd||0) * (1 - Number(newLanc.taxa_pct||0) / 100);

  async function saveLanc() {
    if (!newLanc.data_lancamento) { showToast('Informe a data','error'); return; }
    const row = {
      plataforma: modalPlat,
      data_lancamento: newLanc.data_lancamento,
      tipo: newLanc.tipo,
      valor_bruto_usd: newLanc.tipo === 'credito' ? Number(newLanc.valor_bruto_usd||0) : 0,
      taxa_pct: newLanc.tipo === 'credito' ? Number(newLanc.taxa_pct||0) : 0,
      valor_liq_usd: newLanc.tipo === 'credito' ? Math.round(credLiq * 100) / 100 : 0,
      saque_usd: newLanc.tipo === 'saque' ? Number(newLanc.saque_usd||0) : 0,
      saque_brl: newLanc.tipo === 'saque' ? Number(newLanc.saque_brl||0) : 0,
      cotacao: Number(newLanc.cotacao||5.07),
      observacao: newLanc.observacao || null,
    };
    const { error } = await supabase.from('lancamentos_financeiros').insert(row);
    if (error) { showToast('Erro: ' + error.message, 'error'); return; }

    // Se crédito: abater do pendente da plataforma no mês
    if (newLanc.tipo === 'credito' && Number(newLanc.valor_bruto_usd||0) > 0) {
      const mes = newLanc.data_lancamento.substring(0,7) + '-01';
      const cot = Number(newLanc.cotacao||5.07);
      const bruto = Number(newLanc.valor_bruto_usd||0);
      // Buscar pendente atual do mês
      const { data: fp } = await supabase.from('financeiro_plataforma').select('pendente_usd,pendente_brl').eq('plataforma', modalPlat).eq('periodo', mes).single();
      if (fp) {
        const novoPendUsd = Math.max(0, Number(fp.pendente_usd||0) - bruto);
        const novoPendBrl = Math.max(0, novoPendUsd * cot);
        await supabase.from('financeiro_plataforma').update({ pendente_usd: novoPendUsd, pendente_brl: novoPendBrl }).eq('plataforma', modalPlat).eq('periodo', mes);
      }
    }

    showToast('Lançamento salvo ✓');
    setNewLanc(initLanc());
    loadLancamentos(modalPlat);
    loadData();
  }

  async function deleteLanc(id) {
    // Buscar o lançamento antes de deletar pra restaurar pendente
    const { data: lanc } = await supabase.from('lancamentos_financeiros').select('*').eq('id', id).single();
    const { error } = await supabase.from('lancamentos_financeiros').delete().eq('id', id);
    if (error) { showToast('Erro: ' + error.message, 'error'); return; }

    // Se era crédito: restaurar pendente
    if (lanc && lanc.tipo === 'credito' && Number(lanc.valor_bruto_usd||0) > 0) {
      const mes = lanc.data_lancamento.substring(0,7) + '-01';
      const cot = Number(lanc.cotacao||5.07);
      const bruto = Number(lanc.valor_bruto_usd||0);
      const { data: fp } = await supabase.from('financeiro_plataforma').select('pendente_usd,pendente_brl').eq('plataforma', modalPlat).eq('periodo', mes).single();
      if (fp) {
        const novoPendUsd = Number(fp.pendente_usd||0) + bruto;
        const novoPendBrl = novoPendUsd * cot;
        await supabase.from('financeiro_plataforma').update({ pendente_usd: novoPendUsd, pendente_brl: novoPendBrl }).eq('plataforma', modalPlat).eq('periodo', mes);
      }
    }

    showToast('Removido ✓');
    loadLancamentos(modalPlat);
    loadData();
  }

  // Resumo mensal dos lançamentos da plataforma no modal
  const resumoMensal = {};
  lancamentos.forEach(l => {
    const mes = l.data_lancamento.substring(0,7);
    if (!resumoMensal[mes]) resumoMensal[mes] = { credBruto:0, credLiq:0, sqUsd:0, sqBrl:0, count:0 };
    if (l.tipo === 'credito') {
      resumoMensal[mes].credBruto += Number(l.valor_bruto_usd||0);
      resumoMensal[mes].credLiq += Number(l.valor_liq_usd||0);
    } else {
      resumoMensal[mes].sqUsd += Number(l.saque_usd||0);
      resumoMensal[mes].sqBrl += Number(l.saque_brl||0);
    }
    resumoMensal[mes].count++;
  });
  const resumoArr = Object.entries(resumoMensal).sort((a,b)=>b[0].localeCompare(a[0]));

  const inSt={background:'var(--input-bg)',border:'1px solid var(--border)',color:'var(--text-primary)',padding:'5px 6px',borderRadius:4,fontSize:'0.72rem',fontFamily:'inherit',width:80,textAlign:'right'};

  return (
    <div>
      {/* KPIs operacionais */}
      <div className="kpi-grid">
        <div className="kpi-card red"><div className="label">Custo Google Ads</div><div className="value text-red">R$ {f$(totais?.total_custo)}</div></div>
        <div className="kpi-card green"><div className="label">Receita Comissões</div><div className="value text-green">R$ {f$(totais?.total_receita_brl)}</div><div className="sub">US$ {f$(totais?.total_receita_usd)}</div></div>
        <div className="kpi-card purple"><div className="label">Saldo Operacional</div><div className={`value ${Number(totais?.total_saldo)>=0?'text-green':'text-red'}`}>R$ {f$(totais?.total_saldo)}</div></div>
        <div className="kpi-card cyan"><div className="label">ROI / Margem</div><div className={`value ${Number(totais?.roi_pct)>=0?'text-green':'text-red'}`}>{Number(totais?.roi_pct||0).toFixed(1)}%</div><div className="sub">Margem: {margem.toFixed(1)}%</div></div>
        <div className="kpi-card gold"><div className="label">Conversões</div><div className="value text-gold">{totais?.total_vendas||0}</div><div className="sub">R$ {f$(custoConv)} / conv.</div></div>
      </div>

      {/* Controle financeiro */}
      <div className="section" style={{marginBottom:16}}>
        <h3 className="section-title">💰 Controle Financeiro</h3>
        <div className="kpi-grid" style={{marginBottom:0}}>
          <div className="kpi-card green"><div className="label">Total Créditos Recebidos</div><div className="value text-green">R$ {f$(creditoLiqBrl)}</div><div className="sub" style={{fontSize:'0.82rem'}}>US$ {f$(totFin.creditoLiq)}</div></div>
          <div className="kpi-card cyan"><div className="label">Total Sacado</div><div className="value text-cyan">R$ {f$(totFin.saqueBrl)}</div><div className="sub" style={{fontSize:'0.82rem'}}>US$ {f$(totFin.saqueUsd)}</div></div>
          <div className="kpi-card gold"><div className="label">Pendente nas Plataformas</div><div className="value text-gold">R$ {f$(pendGlobalBrlFin)}</div><div className="sub" style={{fontSize:'0.82rem'}}>US$ {f$(pendGlobalUsdFin)}</div></div>
          <div className="kpi-card purple"><div className="label">Saldo na Conta</div><div className="value text-purple">R$ {f$(saldoContaBrl)}</div><div className="sub" style={{fontSize:'0.82rem'}}>US$ {f$(saldoContaUsd)}</div></div>
        </div>
      </div>

      {/* Mensal */}
      <div className="section">
        <h3 className="section-title">📈 Acompanhamento Mensal Completo</h3>
        {anos.map(ano=>{const meses=porAno[ano];const isOpen=!collapsed[`m-${ano}`];const yt=yearTot(meses,`TOTAL ${ano}`);
          return(<div key={ano} style={{marginBottom:14}}>
            <div onClick={()=>toggle(`m-${ano}`)} style={{display:'flex',alignItems:'center',padding:'7px 12px',background:'var(--bg-secondary)',borderRadius:isOpen?'8px 8px 0 0':'8px',cursor:'pointer',border:'1px solid var(--border)',borderBottom:isOpen?'none':'1px solid var(--border)'}}>
              <span style={{fontWeight:700,fontSize:'0.85rem'}}>{isOpen?'▼':'▶'} {ano} <span style={{fontWeight:400,color:'var(--text-muted)',fontSize:'0.75rem',marginLeft:8}}>{meses.length} meses</span></span></div>
            <div className="table-wrapper" style={{borderRadius:'0 0 8px 8px'}}><table className="fin-table"><FinHeader /><tbody>
              <FinRow c={yt} label={`TOTAL ${ano}`} isTotal={true} />
              {isOpen && meses.map(c=><FinRow key={c.periodo} c={c} onEdit={()=>openSaqueModal(c.periodo)} />)}
            </tbody></table></div></div>);})}
      </div>

      {/* Plataformas */}
      <div className="section">
        <h3 className="section-title">🏢 Resultado por Plataforma</h3>
        {Object.entries(platData).sort((a,b)=>{const tA=Object.values(a[1]).flat().reduce((s,p)=>s+Number(p.vendas_brl||0),0);const tB=Object.values(b[1]).flat().reduce((s,p)=>s+Number(p.vendas_brl||0),0);return tB-tA;}).map(([plat,anosP])=>{
          const isOpen=!collapsed[`p-${plat}`];const allRows=buildPlatRows(Object.values(anosP).flat(),plat);const pt=platYearTot(allRows,`TOTAL ${plat}`);const anosKeys=Object.keys(anosP).sort().reverse();
          const platPend = pendMap[plat] || {};
          return(<div key={plat} style={{marginBottom:14}}>
            <div onClick={()=>toggle(`p-${plat}`)} style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'7px 12px',background:'var(--bg-secondary)',borderRadius:isOpen?'8px 8px 0 0':'8px',cursor:'pointer',border:'1px solid var(--border)',borderBottom:isOpen?'none':'1px solid var(--border)'}}>
              <span style={{fontWeight:700,fontSize:'0.85rem'}}>{isOpen?'▼':'▶'} {plat}
                <span style={{fontWeight:400,color:'var(--text-muted)',fontSize:'0.7rem',marginLeft:10}}>
                  Pend: US$ {f$(platPend.pendente_usd||0)}
                </span>
              </span>
              <button onClick={e=>{e.stopPropagation();openModal(plat);}} className="btn-secondary" style={{padding:'3px 8px',fontSize:'0.65rem'}}>📝 Lançamentos</button>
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

      {/* CARTÃO DE CRÉDITO */}
      <div className="section">
        <h3 className="section-title">💳 Cartão de Crédito</h3>
        {(() => {
          // Map gastos por mês do consolidado (dinâmico)
          const gastosMap = {};
          consolidado.forEach(c => { gastosMap[c.periodo] = Number(c.gastos_mes||0); });

          const cmPorAno = {};
          cartaoMensal.forEach(c => { const ano = c.periodo.substring(0,4); if (!cmPorAno[ano]) cmPorAno[ano] = []; cmPorAno[ano].push(c); });
          const anosC = Object.keys(cmPorAno).sort().reverse();
          return anosC.map(ano => {
            const meses = [...cmPorAno[ano]].sort((a,b) => b.periodo.localeCompare(a.periodo));
            const isOpen = !collapsed[`cart-${ano}`];
            const totLanc = meses.reduce((s,m) => s+Number(m.lancamento_cartao||0),0);
            const totDemais = meses.reduce((s,m) => s+Number(m.demais_gastos||0),0);
            const totAnun = meses.reduce((s,m) => s+(gastosMap[m.periodo.substring(0,7)]||Number(m.anuncios_google||0)),0);
            const totCart = meses.reduce((s,m) => s+Number(m.total_cartao||0),0);
            return (
              <div key={ano} style={{marginBottom:14}}>
                <div onClick={()=>toggle(`cart-${ano}`)} style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'7px 12px',background:'var(--bg-secondary)',borderRadius:isOpen?'8px 8px 0 0':'8px',cursor:'pointer',border:'1px solid var(--border)',borderBottom:isOpen?'none':'1px solid var(--border)'}}>
                  <span style={{fontWeight:700,fontSize:'0.85rem'}}>{isOpen?'▼':'▶'} {ano} <span style={{fontWeight:400,color:'var(--text-muted)',fontSize:'0.75rem',marginLeft:8}}>{meses.length} meses</span></span>
                </div>
                <div className="table-wrapper" style={{borderRadius:'0 0 8px 8px'}}>
                  <table className="fin-table">
                    <thead><tr>
                      <th style={{textAlign:'left'}}>Período</th>
                      <th>Anúncios Google</th>
                      <th>Lanç. Cartão</th>
                      <th>Saldo Pendente</th>
                      <th>Demais Gastos</th>
                      <th>Total Cartão</th>
                    </tr></thead>
                    <tbody>
                      <tr className="fin-total">
                        <td style={{textAlign:'left'}}>TOTAL {ano}</td>
                        <td className="v-neg">{f$(totAnun)}</td>
                        <td className="v-neg">{f$(-Math.abs(totLanc))}</td>
                        <td className={Number(meses[0]?.saldo_pendente||0)<0?'v-neg':'v-pos'}>{f$(meses[0]?.saldo_pendente||0)}</td>
                        <td className="v-neg">{f$(totDemais)}</td>
                        <td className="v-neg">{f$(totCart)}</td>
                      </tr>
                      {isOpen && meses.map(m => {
                        const per = m.periodo.substring(0,7);
                        return (
                          <tr key={per}>
                            <td style={{textAlign:'left',cursor:'pointer',textDecoration:'underline',textDecorationStyle:'dotted',textUnderlineOffset:3}} onClick={()=>openCartaoModal(per,'anuncio')}>{per}</td>
                            <td className="v-neg">{(() => { const g = gastosMap[per] || Number(m.anuncios_google||0); return g!==0 ? f$(-Math.abs(g)) : '-'; })()}</td>
                            <td className="v-neg" style={{cursor:'pointer'}} onClick={()=>openCartaoModal(per,'anuncio')}>{Number(m.lancamento_cartao||0)!==0?f$(-Math.abs(Number(m.lancamento_cartao))):'-'}</td>
                            <td className={Number(m.saldo_pendente||0)<0?'v-neg':'v-pos'}>{f$(m.saldo_pendente)}</td>
                            <td className="v-neg" style={{cursor:'pointer'}} onClick={()=>openCartaoModal(per,'outros')}>{Number(m.demais_gastos||0)!==0?f$(m.demais_gastos):'-'}</td>
                            <td className="v-neg">{Number(m.total_cartao||0)!==0?f$(m.total_cartao):'-'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          });
        })()}
      </div>

      {/* MODAL LANÇAMENTOS */}
      {showModal && (
        <div className="modal-overlay" onClick={e=>{if(e.target===e.currentTarget)setShowModal(false)}}>
          <div className="modal" style={{maxWidth:900}}>
            <h2>📝 Lançamentos — {modalPlat}</h2>

            <div style={{display:'flex',gap:8,marginBottom:16}}>
              <button className={modalTab==='lancamentos'?'btn-primary':'btn-secondary'} style={{padding:'5px 14px',fontSize:'0.72rem'}} onClick={()=>setModalTab('lancamentos')}>
                Lançamentos ({lancamentos.length})
              </button>
              <button className={modalTab==='resumo'?'btn-primary':'btn-secondary'} style={{padding:'5px 14px',fontSize:'0.72rem'}} onClick={()=>setModalTab('resumo')}>
                Resumo Mensal ({resumoArr.length})
              </button>
            </div>

            {modalTab === 'lancamentos' && (<>
              {/* Form novo lançamento */}
              <div style={{padding:14,background:'var(--bg-secondary)',borderRadius:8,border:'1px solid var(--accent-purple)',marginBottom:16}}>
                <div style={{fontSize:'0.7rem',fontWeight:600,color:'var(--text-muted)',marginBottom:10}}>NOVO LANÇAMENTO</div>
                <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'flex-end'}}>
                  <div className="form-group" style={{minWidth:90}}>
                    <label>Tipo *</label>
                    <select value={newLanc.tipo} onChange={e=>setNewLanc(p=>({...p,tipo:e.target.value}))} style={{...inSt,width:100,textAlign:'left'}}>
                      <option value="credito">💰 Crédito</option>
                      <option value="saque">🏦 Saque</option>
                    </select>
                  </div>
                  <div className="form-group" style={{minWidth:110}}>
                    <label>Data *</label>
                    <input type="date" value={newLanc.data_lancamento} onChange={e=>setNewLanc(p=>({...p,data_lancamento:e.target.value}))} style={{...inSt,width:120,textAlign:'left'}} />
                  </div>

                  {newLanc.tipo === 'credito' ? (<>
                    <div className="form-group"><label>Valor Bruto U$</label>
                      <input type="number" step="0.01" value={newLanc.valor_bruto_usd} onChange={e=>setNewLanc(p=>({...p,valor_bruto_usd:e.target.value}))} style={inSt} placeholder="0.00" />
                    </div>
                    <div className="form-group"><label>Taxa %</label>
                      <input type="number" step="0.1" value={newLanc.taxa_pct} onChange={e=>setNewLanc(p=>({...p,taxa_pct:e.target.value}))} style={{...inSt,width:55,color:'var(--accent-gold)'}} />
                    </div>
                    <div className="form-group"><label>Líquido U$ <span style={{fontSize:'0.5rem',color:'var(--text-muted)'}}>auto</span></label>
                      <input type="number" value={credLiq.toFixed(2)} readOnly style={{...inSt,opacity:0.6,color:'var(--accent-cyan)'}} />
                    </div>
                  </>) : (<>
                    <div className="form-group"><label>Saque U$</label>
                      <input type="number" step="0.01" value={newLanc.saque_usd} onChange={e=>setNewLanc(p=>({...p,saque_usd:e.target.value}))} style={inSt} placeholder="0.00" />
                    </div>
                    <div className="form-group"><label>Saque R$</label>
                      <input type="number" step="0.01" value={newLanc.saque_brl} onChange={e=>setNewLanc(p=>({...p,saque_brl:e.target.value}))} style={inSt} placeholder="0.00" />
                    </div>
                  </>)}

                  <div className="form-group"><label>Cotação</label>
                    <input type="number" step="0.01" value={newLanc.cotacao} onChange={e=>setNewLanc(p=>({...p,cotacao:e.target.value}))} style={{...inSt,width:55}} />
                  </div>
                  <div className="form-group"><label>Obs</label>
                    <input type="text" value={newLanc.observacao} onChange={e=>setNewLanc(p=>({...p,observacao:e.target.value}))} style={{...inSt,width:120,textAlign:'left'}} placeholder="opcional" />
                  </div>
                  <button className="btn-primary" style={{padding:'5px 12px',fontSize:'0.72rem',marginBottom:3}} onClick={saveLanc}>✓ Salvar</button>
                </div>
              </div>

              {/* Tabela lançamentos individuais */}
              <div className="table-wrapper" style={{maxHeight:'50vh',overflowY:'auto'}}>
                <table className="fin-table">
                  <thead><tr>
                    <th style={{textAlign:'left'}}>Data</th>
                    <th style={{textAlign:'center'}}>Tipo</th>
                    <th>Bruto U$</th><th>Taxa %</th><th>Líq. U$</th>
                    <th>Saque U$</th><th>Saque R$</th>
                    <th>Cot.</th>
                    <th style={{textAlign:'left'}}>Obs</th>
                    <th style={{width:40}}>Ação</th>
                  </tr></thead>
                  <tbody>
                    {lancamentos.length===0?(
                      <tr><td colSpan={10} style={{textAlign:'center',padding:20,color:'var(--text-muted)'}}>Nenhum lançamento registrado</td></tr>
                    ):lancamentos.map(l=>(
                      <tr key={l.id}>
                        <td style={{textAlign:'left'}}>{fDate(l.data_lancamento)}</td>
                        <td style={{textAlign:'center'}}>{l.tipo==='credito'?<span style={{color:'var(--accent-green)'}}>💰 Créd</span>:<span style={{color:'var(--accent-cyan)'}}>🏦 Saq</span>}</td>
                        <td className="v-cyan">{l.tipo==='credito'?f$(l.valor_bruto_usd):'-'}</td>
                        <td className="v-gold">{l.tipo==='credito'?Number(l.taxa_pct).toFixed(1)+'%':'-'}</td>
                        <td className="v-cyan">{l.tipo==='credito'?f$(l.valor_liq_usd):'-'}</td>
                        <td className="v-blue">{l.tipo==='saque'?f$(l.saque_usd):'-'}</td>
                        <td className="v-blue">{l.tipo==='saque'?f$(l.saque_brl):'-'}</td>
                        <td>{Number(l.cotacao).toFixed(2)}</td>
                        <td style={{textAlign:'left',maxWidth:120,overflow:'hidden',textOverflow:'ellipsis'}}>{l.observacao||'-'}</td>
                        <td><button className="row-btn del" onClick={()=>deleteLanc(l.id)} title="Excluir">🗑️</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totais */}
              {lancamentos.length > 0 && (
                <div style={{display:'flex',gap:16,marginTop:12,padding:10,background:'var(--bg-secondary)',borderRadius:8,fontSize:'0.72rem',flexWrap:'wrap'}}>
                  <span style={{color:'var(--accent-green)'}}>
                    Créditos: {lancamentos.filter(l=>l.tipo==='credito').length}x = US$ {f$(lancamentos.filter(l=>l.tipo==='credito').reduce((s,l)=>s+Number(l.valor_liq_usd||0),0))} líq.
                  </span>
                  <span style={{color:'var(--accent-cyan)'}}>
                    Saques: {lancamentos.filter(l=>l.tipo==='saque').length}x = US$ {f$(lancamentos.filter(l=>l.tipo==='saque').reduce((s,l)=>s+Number(l.saque_usd||0),0))}
                  </span>
                  <span style={{color:'var(--accent-gold)'}}>
                    Pendente: US$ {f$(pendMap[modalPlat]?.pendente_usd||0)}
                  </span>
                </div>
              )}
            </>)}

            {modalTab === 'resumo' && (
              <div className="table-wrapper" style={{maxHeight:'50vh',overflowY:'auto'}}>
                <table className="fin-table">
                  <thead><tr>
                    <th style={{textAlign:'left'}}>Mês</th>
                    <th>Créd. Bruto U$</th><th>Créd. Líq. U$</th>
                    <th>Saque U$</th><th>Saque R$</th>
                    <th style={{textAlign:'center'}}>Lançam.</th>
                  </tr></thead>
                  <tbody>
                    {resumoArr.length===0?(
                      <tr><td colSpan={6} style={{textAlign:'center',padding:20,color:'var(--text-muted)'}}>Nenhum dado</td></tr>
                    ):resumoArr.map(([mes,r])=>(
                      <tr key={mes}>
                        <td style={{textAlign:'left'}}>{mes}</td>
                        <td className="v-cyan">{f$(r.credBruto)}</td>
                        <td className="v-cyan">{f$(r.credLiq)}</td>
                        <td className="v-blue">{f$(r.sqUsd)}</td>
                        <td className="v-blue">{f$(r.sqBrl)}</td>
                        <td style={{textAlign:'center'}}>{r.count}</td>
                      </tr>
                    ))}
                    {resumoArr.length > 0 && (
                      <tr className="fin-total">
                        <td style={{textAlign:'left'}}>TOTAL</td>
                        <td className="v-cyan">{f$(resumoArr.reduce((s,[,r])=>s+r.credBruto,0))}</td>
                        <td className="v-cyan">{f$(resumoArr.reduce((s,[,r])=>s+r.credLiq,0))}</td>
                        <td className="v-blue">{f$(resumoArr.reduce((s,[,r])=>s+r.sqUsd,0))}</td>
                        <td className="v-blue">{f$(resumoArr.reduce((s,[,r])=>s+r.sqBrl,0))}</td>
                        <td style={{textAlign:'center'}}>{resumoArr.reduce((s,[,r])=>s+r.count,0)}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            <div className="modal-actions" style={{marginTop:16}}>
              <button className="btn-secondary" onClick={()=>setShowModal(false)}>Fechar</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL SAQUE MENSAL - MÚLTIPLAS ENTRADAS */}
      {showSaqueModal && (
        <div className="modal-overlay" onClick={e=>{if(e.target===e.currentTarget)setShowSaqueModal(false)}}>
          <div className="modal" style={{maxWidth:700}}>
            <h2>🏦 Saques — {saqueEdit.periodo}</h2>

            {/* Form novo saque */}
            <div style={{padding:14,background:'var(--bg-secondary)',borderRadius:8,border:'1px solid var(--accent-cyan)',marginBottom:16,marginTop:12}}>
              <div style={{fontSize:'0.7rem',fontWeight:600,color:'var(--text-muted)',marginBottom:10}}>NOVO SAQUE</div>
              <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'flex-end'}}>
                <div className="form-group" style={{minWidth:110}}>
                  <label>Data</label>
                  <input type="date" value={newSaque.data} onChange={e=>setNewSaque(p=>({...p,data:e.target.value}))} style={{...inSt,width:120,textAlign:'left'}} />
                </div>
                <div className="form-group"><label>Valor U$</label>
                  <input type="number" step="0.01" value={newSaque.saque_usd} onChange={e=>{const v=e.target.value;setNewSaque(p=>({...p,saque_usd:v,saque_brl:(Number(v||0)*Number(p.cotacao||5.08)).toFixed(2)}));}} style={{...inSt,color:'var(--accent-cyan)'}} placeholder="0.00" />
                </div>
                <div className="form-group"><label>Valor R$ <span style={{fontSize:'0.5rem',color:'var(--text-muted)'}}>auto</span></label>
                  <input type="number" step="0.01" value={newSaque.saque_brl} onChange={e=>setNewSaque(p=>({...p,saque_brl:e.target.value}))} style={{...inSt,color:'var(--accent-cyan)'}} placeholder="0.00" />
                </div>
                <div className="form-group"><label>Taxa U$</label>
                  <input type="number" step="0.01" value={newSaque.taxa_usd} onChange={e=>setNewSaque(p=>({...p,taxa_usd:e.target.value}))} style={{...inSt,width:55}} placeholder="0" />
                </div>
                <div className="form-group"><label>Cot.</label>
                  <input type="number" step="0.01" value={newSaque.cotacao} onChange={e=>{const v=e.target.value;setNewSaque(p=>({...p,cotacao:v,saque_brl:Number(p.saque_usd||0)>0?(Number(p.saque_usd)*Number(v||5.08)).toFixed(2):p.saque_brl}));}} style={{...inSt,width:55}} />
                </div>
                <div className="form-group"><label>Obs</label>
                  <input type="text" value={newSaque.obs} onChange={e=>setNewSaque(p=>({...p,obs:e.target.value}))} style={{...inSt,width:100,textAlign:'left'}} placeholder="opcional" />
                </div>
                <button className="btn-primary" style={{padding:'5px 12px',fontSize:'0.72rem',marginBottom:3}} onClick={saveSaqueMes}>✓ Salvar</button>
              </div>
            </div>

            {/* Lista de saques do mês */}
            <div className="table-wrapper" style={{maxHeight:'40vh',overflowY:'auto'}}>
              <table className="fin-table">
                <thead><tr>
                  <th style={{textAlign:'left'}}>Data</th>
                  <th>Saque U$</th><th>Saque R$</th>
                  <th>Cot.</th><th style={{textAlign:'left'}}>Obs</th>
                  <th style={{width:40}}>Ação</th>
                </tr></thead>
                <tbody>
                  {saquesMes.length===0?(
                    <tr><td colSpan={6} style={{textAlign:'center',padding:20,color:'var(--text-muted)'}}>Nenhum saque neste mês</td></tr>
                  ):saquesMes.map(s=>(
                    <tr key={s.id}>
                      <td style={{textAlign:'left'}}>{fDate(s.data_lancamento)}</td>
                      <td className="v-cyan">{f$(s.saque_usd)}</td>
                      <td className="v-cyan">{f$(s.saque_brl)}</td>
                      <td>{Number(s.cotacao).toFixed(2)}</td>
                      <td style={{textAlign:'left',maxWidth:100,overflow:'hidden',textOverflow:'ellipsis'}}>{s.observacao||'-'}</td>
                      <td><button className="row-btn del" onClick={()=>deleteSaqueMes(s.id)} title="Excluir">🗑️</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totais */}
            {saquesMes.length > 0 && (
              <div style={{display:'flex',gap:16,marginTop:12,padding:10,background:'var(--bg-secondary)',borderRadius:8,fontSize:'0.72rem'}}>
                <span style={{color:'var(--accent-cyan)'}}>
                  Total: {saquesMes.length}x = US$ {f$(saquesMes.reduce((s,r)=>s+Number(r.saque_usd||0),0))} / R$ {f$(saquesMes.reduce((s,r)=>s+Number(r.saque_brl||0),0))}
                </span>
              </div>
            )}

            <div className="modal-actions" style={{marginTop:16}}>
              <button className="btn-secondary" onClick={()=>setShowSaqueModal(false)}>Fechar</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CARTÃO */}
      {showCartaoModal && (
        <div className="modal-overlay" onClick={e=>{if(e.target===e.currentTarget)setShowCartaoModal(false)}}>
          <div className="modal" style={{maxWidth:650}}>
            <h2>{cartaoModalTipo==='anuncio'?'💳 Lançamentos Cartão':'📋 Demais Gastos'} — {cartaoModalPer}</h2>

            <div style={{padding:14,background:'var(--bg-secondary)',borderRadius:8,border:'1px solid var(--accent-purple)',marginBottom:16,marginTop:12}}>
              <div style={{fontSize:'0.7rem',fontWeight:600,color:'var(--text-muted)',marginBottom:10}}>NOVO LANÇAMENTO</div>
              <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'flex-end'}}>
                <div className="form-group" style={{minWidth:110}}>
                  <label>Data</label>
                  <input type="date" value={newCartao.data} onChange={e=>setNewCartao(p=>({...p,data:e.target.value}))} style={{...inSt,width:120,textAlign:'left'}} />
                </div>
                {cartaoModalTipo==='anuncio' ? (
                  <div className="form-group" style={{minWidth:100}}>
                    <label>Conta</label>
                    <select ref={cartaoContaRef} value={newCartao.conta} onChange={e=>setNewCartao(p=>({...p,conta:e.target.value}))} style={{...inSt,width:110,textAlign:'left'}}>
                      {contasAds.map(c=><option key={c.id} value={c.conta}>{c.conta}</option>)}
                    </select>
                  </div>
                ) : (
                  <div className="form-group" style={{minWidth:120}}>
                    <label>Descrição</label>
                    <input ref={cartaoDescRef} type="text" value={newCartao.descricao} onChange={e=>setNewCartao(p=>({...p,descricao:e.target.value}))} style={{...inSt,width:150,textAlign:'left'}} placeholder="Ex: Hosting" />
                  </div>
                )}
                <div className="form-group">
                  <label>Valor R$</label>
                  <input type="number" step="0.01" value={newCartao.valor} onChange={e=>setNewCartao(p=>({...p,valor:e.target.value}))} onKeyDown={e=>{if(e.key==='Tab'||e.key==='Enter'){e.preventDefault();saveCartaoLanc();}}} style={{...inSt,color:Number(newCartao.valor||0)>=0?'var(--accent-green)':'var(--accent-red)'}} placeholder="-100.00" />
                </div>
                <button className="btn-primary" style={{padding:'5px 12px',fontSize:'0.72rem',marginBottom:3}} onClick={saveCartaoLanc}>✓ {editCartaoId?'Atualizar':'Salvar'}</button>
                {editCartaoId && <button className="btn-secondary" style={{padding:'5px 10px',fontSize:'0.72rem',marginBottom:3}} onClick={()=>{setEditCartaoId(null);setNewCartao(p=>({...p,valor:'',descricao:''}));}}>Cancelar</button>}
              </div>
            </div>

            <div className="table-wrapper" style={{maxHeight:'40vh',overflowY:'auto'}}>
              <table className="fin-table">
                <thead><tr>
                  <th style={{textAlign:'left'}}>Data</th>
                  {cartaoModalTipo==='anuncio'?<th>Conta</th>:<th style={{textAlign:'left'}}>Descrição</th>}
                  <th>Valor R$</th>
                  <th style={{width:40}}>Ação</th>
                </tr></thead>
                <tbody>
                  {cartaoLancs.length===0?(
                    <tr><td colSpan={4} style={{textAlign:'center',padding:20,color:'var(--text-muted)'}}>Nenhum lançamento</td></tr>
                  ):cartaoLancs.map(l=>(
                    <tr key={l.id}>
                      <td style={{textAlign:'left'}}>{fDate(l.data_lancamento)}</td>
                      {cartaoModalTipo==='anuncio'?<td>{l.conta}</td>:<td style={{textAlign:'left'}}>{l.descricao||'-'}</td>}
                      <td className={Number(l.valor)>=0?'v-pos':'v-neg'}>{f$(l.valor)}</td>
                      <td><div style={{display:'flex',gap:4}}><button className="row-btn" onClick={()=>editCartaoLanc(l)} title="Editar">✏️</button><button className="row-btn del" onClick={()=>deleteCartaoLanc(l.id)} title="Excluir">🗑️</button></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {cartaoLancs.length > 0 && (
              <div style={{display:'flex',gap:16,marginTop:12,padding:10,background:'var(--bg-secondary)',borderRadius:8,fontSize:'0.72rem'}}>
                <span style={{color:'var(--accent-cyan)'}}>Total: {cartaoLancs.length}x = R$ {f$(cartaoLancs.reduce((s,l)=>s+Number(l.valor||0),0))}</span>
              </div>
            )}

            <div className="modal-actions" style={{marginTop:16}}>
              <button className="btn-secondary" onClick={()=>setShowCartaoModal(false)}>Fechar</button>
            </div>
          </div>
        </div>
      )}

      {toast&&<div className={`toast toast-${toast.type}`}>{toast.msg}</div>}
    </div>
  );
}
