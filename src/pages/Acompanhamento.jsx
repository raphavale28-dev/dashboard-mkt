import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';

function fmt(v) { return Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
const PAGE_SIZE = 50;

export default function Acompanhamento({ onDataChange }) {
  const [registros, setRegistros] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);

  const [filterProduto, setFilterProduto] = useState('');
  const [filterMes, setFilterMes] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPlataforma, setFilterPlataforma] = useState('');
  const [filterConta, setFilterConta] = useState('');
  const [filterDataIni, setFilterDataIni] = useState('');
  const [filterDataFim, setFilterDataFim] = useState('');

  const [produtosAtivos, setProdutosAtivos] = useState([]);
  const [allProdutos, setAllProdutos] = useState([]);
  const [meses, setMeses] = useState([]);
  const [plataformas, setPlataformas] = useState([]);
  const [contas, setContas] = useState([]);

  const [showInline, setShowInline] = useState(false);
  const [newRow, setNewRow] = useState({});
  const [savingInline, setSavingInline] = useState(false);
  const productSelectRef = useRef(null);
  const saveButtonRef = useRef(null);

  const [editingId, setEditingId] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  const [toast, setToast] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null);
  const [cotacaoMesAtual, setCotacaoMesAtual] = useState(5.08);

  // Filtered options (cascade when product selected)
  const [filteredPlataformas, setFilteredPlataformas] = useState([]);
  const [filteredContas, setFilteredContas] = useState([]);
  const [filteredStatuses, setFilteredStatuses] = useState([]);

  useEffect(() => { loadFilters(); loadCotacaoAtual(); }, []);

  async function loadCotacaoAtual() {
    const mesAtual = localToday().substring(0,7);
    const { data } = await supabase.from('cotacoes').select('valor').eq('mes', mesAtual).single();
    if (data) setCotacaoMesAtual(Number(data.valor));
  }
  useEffect(() => { loadData(); }, [page, filterProduto, filterMes, filterStatus, filterPlataforma, filterConta, filterDataIni, filterDataFim]);
  
  // Cascade: when product filter changes, update sub-filters
  useEffect(() => { loadSubFilters(); }, [filterProduto]);

  useEffect(() => {
    if (showInline && productSelectRef.current) {
      setTimeout(() => productSelectRef.current.focus(), 50);
    }
  }, [showInline]);

  function showToast(msg, type = 'success') { setToast({ msg, type }); setTimeout(() => setToast(null), 3000); }

  async function loadFilters() {
    // Usa RPC para pegar valores distintos direto do SQL (sem limite de linhas)
    const [filterData, ativosData] = await Promise.all([
      supabase.rpc('get_filter_options'),
      supabase.from('produtos_ativos').select('*'),
    ]);

    if (filterData.data) {
      const f = typeof filterData.data === 'string' ? JSON.parse(filterData.data) : filterData.data;
      setAllProdutos(f.produtos || []);
      setMeses(f.meses || []);
      setPlataformas(f.plataformas || []);
      setContas(f.contas || []);
    }
    if (ativosData.data) setProdutosAtivos(ativosData.data);
  }

  async function loadSubFilters() {
    if (!filterProduto) {
      // No product selected — show all options
      setFilteredPlataformas(plataformas);
      setFilteredContas(contas);
      setFilteredStatuses(['Ativa', 'Pausada']);
      return;
    }
    // Fetch distinct values for this product
    const { data } = await supabase.from('registros')
      .select('plataforma, conta, status')
      .eq('produto', filterProduto)
      .limit(5000);
    if (data) {
      setFilteredPlataformas([...new Set(data.map(r => r.plataforma).filter(Boolean))].sort());
      setFilteredContas([...new Set(data.map(r => r.conta).filter(Boolean))].sort());
      setFilteredStatuses([...new Set(data.map(r => r.status).filter(Boolean))].sort());
      // Reset sub-filters if current value not in new options
      const newPlats = new Set(data.map(r => r.plataforma).filter(Boolean));
      const newContas = new Set(data.map(r => r.conta).filter(Boolean));
      const newStats = new Set(data.map(r => r.status).filter(Boolean));
      if (filterPlataforma && !newPlats.has(filterPlataforma)) setFilterPlataforma('');
      if (filterConta && !newContas.has(filterConta)) setFilterConta('');
      if (filterStatus && !newStats.has(filterStatus)) setFilterStatus('');
    }
  }

  async function loadData() {
    setLoading(true);
    let query = supabase.from('registros').select('*', { count: 'exact' });
    query = applyFilters(query);
    query = query.order('dia', { ascending: false }).range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
    const { data, count } = await query;
    if (data) setRegistros(data);
    if (count !== null) setTotalCount(count);

    const rpcParams = {};
    if (filterProduto) rpcParams.p_produto = filterProduto;
    if (filterMes) rpcParams.p_mes = filterMes;
    if (filterStatus) rpcParams.p_status = filterStatus;
    if (filterPlataforma) rpcParams.p_plataforma = filterPlataforma;
    if (filterConta) rpcParams.p_conta = filterConta;
    if (filterDataIni) rpcParams.p_data_ini = filterDataIni;
    if (filterDataFim) rpcParams.p_data_fim = filterDataFim;
    const { data: rpcData } = await supabase.rpc('get_stats', rpcParams);
    if (rpcData) {
      const s = typeof rpcData === 'string' ? JSON.parse(rpcData) : rpcData;
      const custo = Number(s.custo), receita = Number(s.receita), saldo = receita - custo;
      const conv = Number(s.conversoes), cliques = Number(s.cliques);
      setStats({ custo, receita, usd: Number(s.usd), conversoes: conv, impressoes: Number(s.impressoes), cliques, saldo,
        roi: custo > 0 ? (saldo / custo) * 100 : 0, margem: receita > 0 ? (saldo / receita) * 100 : 0,
        custoConv: conv > 0 ? custo / conv : 0, cpcMedio: cliques > 0 ? custo / cliques : 0,
      });
    }
    setLoading(false);
  }

  function applyFilters(query) {
    if (filterProduto) query = query.eq('produto', filterProduto);
    if (filterMes) query = query.like('mes', `${filterMes}%`);
    if (filterStatus) query = query.ilike('status', filterStatus);
    if (filterPlataforma) query = query.eq('plataforma', filterPlataforma);
    if (filterConta) query = query.eq('conta', filterConta);
    if (filterDataIni) query = query.gte('dia', filterDataIni);
    if (filterDataFim) query = query.lte('dia', filterDataFim);
    return query;
  }

  function resetFilters() { setFilterProduto(''); setFilterMes(''); setFilterStatus(''); setFilterPlataforma(''); setFilterConta(''); setFilterDataIni(''); setFilterDataFim(''); setPage(0); }

  // Agrupar meses por ano
  const mesesByYear = {};
  meses.forEach(m => { const y = m.substring(0,4); if (!mesesByYear[y]) mesesByYear[y] = []; mesesByYear[y].push(m); });
  const yearKeys = Object.keys(mesesByYear).sort().reverse();
  const nomesAtivos = [...new Set(produtosAtivos.map(p => p.produto))].sort();

  function makeEmptyRow() {
    const today = localToday();
    return {
      cod_produto: '', status: 'Ativa', mes: today.substring(0,7)+'-01', dia: today,
      produto: '', conta: '', impressoes: 0, cliques: 0, ctr: 0, custo: 0, cpc_medio: 0,
      parc_superior: 0, parc_primeira: 0, estrategia_lance: 'CPA',
      orcamento_diario: 0, valor_cpa: 0, qtde_conversoes: 0,
      usd_conversoes: 0, brl_conversoes: 0, saldo: 0,
      dominio: '', alteracoes: '', plataforma: 'ClickBank', observacoes: '', cotacao_dolar: cotacaoMesAtual,
    };
  }

  function initNewRow() { setNewRow(makeEmptyRow()); setShowInline(true); }

  async function onInlineProductSelect(produtoNome) {
    setNewRow(prev => ({ ...prev, produto: produtoNome }));
    if (!produtoNome) return;
    // Busca dados da tabela produtos_ativos (fonte primária)
    const ativo = produtosAtivos.find(p => p.produto === produtoNome);
    // Busca último registro como fallback
    const { data } = await supabase.from('registros').select('*').eq('produto', produtoNome).order('dia', { ascending: false }).limit(1);
    const u = data?.[0];
    setNewRow(prev => ({
      ...prev, produto: produtoNome,
      cod_produto: ativo?.cod_produto || u?.cod_produto || prev.cod_produto,
      conta: ativo?.conta || u?.conta || prev.conta,
      plataforma: ativo?.plataforma || u?.plataforma || prev.plataforma,
      dominio: ativo?.dominio || u?.dominio || prev.dominio,
      estrategia_lance: ativo?.estrategia_lance || u?.estrategia_lance || prev.estrategia_lance,
      orcamento_diario: ativo?.orcamento_diario || u?.orcamento_diario || prev.orcamento_diario,
      valor_cpa: ativo?.valor_cpa || u?.valor_cpa || prev.valor_cpa,
      cotacao_dolar: cotacaoMesAtual || ativo?.cotacao_dolar || u?.cotacao_dolar || prev.cotacao_dolar,
    }));
  }

  function updateNewRow(field, value) {
    setNewRow(prev => {
      const u = { ...prev, [field]: value };
      // Auto-calc BRL = USD × cotação
      if (field==='usd_conversoes') { u.brl_conversoes = (Number(value||0) * Number(prev.cotacao_dolar||5.08)).toFixed(2); u.saldo = Number(u.brl_conversoes) - Number(prev.custo); }
      if (field==='cotacao_dolar' && Number(prev.usd_conversoes||0)>0) { u.brl_conversoes = (Number(prev.usd_conversoes) * Number(value||5.08)).toFixed(2); u.saldo = Number(u.brl_conversoes) - Number(prev.custo); }
      if (['brl_conversoes','custo'].includes(field)) u.saldo = Number(field==='brl_conversoes'?value:prev.brl_conversoes) - Number(field==='custo'?value:prev.custo);
      if (['cliques','impressoes'].includes(field)) { const cl=Number(field==='cliques'?value:prev.cliques), im=Number(field==='impressoes'?value:prev.impressoes); u.ctr=im>0?cl/im:0; }
      if (['custo','cliques'].includes(field)) { const cu=Number(field==='custo'?value:prev.custo), cl=Number(field==='cliques'?value:prev.cliques); u.cpc_medio=cl>0?cu/cl:0; }
      if (field==='dia' && value) u.mes=value.substring(0,7)+'-01';
      return u;
    });
  }

  async function saveInlineRow() {
    if (!newRow.produto) { showToast('Selecione um produto', 'error'); return; }
    if (!newRow.dia) { showToast('Data obrigatória', 'error'); return; }
    setSavingInline(true);
    const record = { ...newRow, cod_produto: newRow.cod_produto?Number(newRow.cod_produto):null,
      impressoes:Number(newRow.impressoes), cliques:Number(newRow.cliques), ctr:Number(newRow.ctr),
      custo:Number(newRow.custo), cpc_medio:Number(newRow.cpc_medio), parc_superior:Number(newRow.parc_superior),
      parc_primeira:Number(newRow.parc_primeira), orcamento_diario:Number(newRow.orcamento_diario),
      valor_cpa:Number(newRow.valor_cpa), qtde_conversoes:Number(newRow.qtde_conversoes),
      usd_conversoes:Number(newRow.usd_conversoes), brl_conversoes:Number(newRow.brl_conversoes),
      saldo:Number(newRow.saldo), cotacao_dolar:Number(newRow.cotacao_dolar),
    };
    const { error } = await supabase.from('registros').insert([record]);
    setSavingInline(false);
    if (error) { showToast('Erro: ' + error.message, 'error'); }
    else {
      // Atualizar pendente da plataforma (venda nova = pendente sobe)
      if (Number(newRow.usd_conversoes||0) > 0 && newRow.plataforma) {
        const mes = (newRow.dia||'').substring(0,7) + '-01';
        const cot = Number(newRow.cotacao_dolar||5.08);
        const vendaUsd = Number(newRow.usd_conversoes||0);
        const { data: fp } = await supabase.from('financeiro_plataforma').select('pendente_usd').eq('plataforma', newRow.plataforma).eq('periodo', mes).single();
        if (fp) {
          const novoPend = Number(fp.pendente_usd||0) + vendaUsd;
          await supabase.from('financeiro_plataforma').update({ pendente_usd: novoPend, pendente_brl: novoPend * cot }).eq('plataforma', newRow.plataforma).eq('periodo', mes);
        }
      }
      showToast('Registro criado ✓');
      loadData(); loadFilters(); if (onDataChange) onDataChange();
      setNewRow(makeEmptyRow());
      setTimeout(() => { if (productSelectRef.current) productSelectRef.current.focus(); }, 100);
    }
  }

  function openEdit(reg) {
    setForm({ cod_produto:reg.cod_produto||'', status:reg.status||'Ativa', mes:reg.mes?reg.mes.substring(0,10):'', dia:reg.dia?reg.dia.substring(0,10):'',
      produto:reg.produto||'', conta:reg.conta||'', impressoes:reg.impressoes||0, cliques:reg.cliques||0, ctr:reg.ctr||0, custo:reg.custo||0, cpc_medio:reg.cpc_medio||0,
      parc_superior:reg.parc_superior||0, parc_primeira:reg.parc_primeira||0, estrategia_lance:reg.estrategia_lance||'CPA',
      orcamento_diario:reg.orcamento_diario||0, valor_cpa:reg.valor_cpa||0, qtde_conversoes:reg.qtde_conversoes||0,
      usd_conversoes:reg.usd_conversoes||0, brl_conversoes:reg.brl_conversoes||0, saldo:reg.saldo||0, dominio:reg.dominio||'',
      alteracoes:reg.alteracoes||'', plataforma:reg.plataforma||'', observacoes:reg.observacoes||'', cotacao_dolar:reg.cotacao_dolar||5.08,
    });
    setEditingId(reg.id); setShowModal(true);
  }

  function updateForm(field, value) {
    setForm(prev => {
      const u = { ...prev, [field]: value };
      // Auto-calc BRL = USD × cotação
      if (field==='usd_conversoes') { u.brl_conversoes = (Number(value||0) * Number(prev.cotacao_dolar||5.08)).toFixed(2); u.saldo = Number(u.brl_conversoes) - Number(prev.custo); }
      if (field==='cotacao_dolar' && Number(prev.usd_conversoes||0)>0) { u.brl_conversoes = (Number(prev.usd_conversoes) * Number(value||5.08)).toFixed(2); u.saldo = Number(u.brl_conversoes) - Number(prev.custo); }
      if (['brl_conversoes','custo'].includes(field)) u.saldo = Number(field==='brl_conversoes'?value:prev.brl_conversoes) - Number(field==='custo'?value:prev.custo);
      if (['cliques','impressoes'].includes(field)) { const cl=Number(field==='cliques'?value:prev.cliques), im=Number(field==='impressoes'?value:prev.impressoes); u.ctr=im>0?cl/im:0; }
      if (['custo','cliques'].includes(field)) { const cu=Number(field==='custo'?value:prev.custo), cl=Number(field==='cliques'?value:prev.cliques); u.cpc_medio=cl>0?cu/cl:0; }
      if (field==='dia' && value) u.mes=value.substring(0,7)+'-01';
      return u;
    });
  }

  async function saveEdit() {
    setSaving(true);
    const record = { ...form, cod_produto:form.cod_produto?Number(form.cod_produto):null,
      impressoes:Number(form.impressoes), cliques:Number(form.cliques), ctr:Number(form.ctr), custo:Number(form.custo), cpc_medio:Number(form.cpc_medio),
      parc_superior:Number(form.parc_superior), parc_primeira:Number(form.parc_primeira), orcamento_diario:Number(form.orcamento_diario),
      valor_cpa:Number(form.valor_cpa), qtde_conversoes:Number(form.qtde_conversoes), usd_conversoes:Number(form.usd_conversoes),
      brl_conversoes:Number(form.brl_conversoes), saldo:Number(form.saldo), cotacao_dolar:Number(form.cotacao_dolar),
    };
    const { error } = await supabase.from('registros').update(record).eq('id', editingId);
    setSaving(false);
    if (error) showToast('Erro: '+error.message,'error');
    else { showToast('Atualizado ✓'); setShowModal(false); loadData(); loadFilters(); if(onDataChange)onDataChange(); }
  }

  async function deleteRecord(id) {
    // Buscar registro antes de deletar pra ajustar pendente
    const { data: reg } = await supabase.from('registros').select('usd_conversoes,plataforma,dia,cotacao_dolar').eq('id', id).single();
    const { error } = await supabase.from('registros').delete().eq('id', id);
    if (error) showToast('Erro: '+error.message,'error');
    else {
      // Se tinha venda, reduzir pendente da plataforma
      if (reg && Number(reg.usd_conversoes||0) > 0 && reg.plataforma) {
        const mes = (reg.dia||'').substring(0,7) + '-01';
        const cot = Number(reg.cotacao_dolar||5.08);
        const vendaUsd = Number(reg.usd_conversoes||0);
        const { data: fp } = await supabase.from('financeiro_plataforma').select('pendente_usd').eq('plataforma', reg.plataforma).eq('periodo', mes).single();
        if (fp) {
          const novoPend = Math.max(0, Number(fp.pendente_usd||0) - vendaUsd);
          await supabase.from('financeiro_plataforma').update({ pendente_usd: novoPend, pendente_brl: novoPend * cot }).eq('plataforma', reg.plataforma).eq('periodo', mes);
        }
      }
      showToast('Excluído ✓'); setShowDeleteConfirm(null); loadData(); loadFilters(); if(onDataChange)onDataChange();
    }
  }

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);
  const N = newRow;

  return (
    <div>
      <div className="stats-bar">
        <div className="stat-item"><span className="stat-label">CUSTO</span><span className="stat-value text-red">{stats?'R$ '+fmt(stats.custo):'...'}</span></div>
        <div className="stat-item"><span className="stat-label">RECEITA</span><span className="stat-value text-green">{stats?'R$ '+fmt(stats.receita):'...'}</span>{stats&&<span className="stat-sub">US$ {fmt(stats.usd)}</span>}</div>
        <div className="stat-item"><span className="stat-label">SALDO</span><span className={`stat-value ${stats&&stats.saldo>=0?'text-green':'text-red'}`}>{stats?'R$ '+fmt(stats.saldo):'...'}</span></div>
        <div className="stat-item"><span className="stat-label">ROI</span><span className={`stat-value ${stats&&stats.roi>=0?'text-green':'text-red'}`}>{stats?stats.roi.toFixed(0)+'%':'...'}</span><span className="stat-sub">Saldo÷Custo</span></div>
        <div className="stat-item"><span className="stat-label">MARGEM</span><span className={`stat-value ${stats&&stats.margem>=0?'text-green':'text-red'}`}>{stats?stats.margem.toFixed(0)+'%':'...'}</span><span className="stat-sub">Saldo÷Receita</span></div>
        <div className="stat-item"><span className="stat-label">CONVERSÕES</span><span className="stat-value text-gold">{stats?stats.conversoes:'...'}</span></div>
        <div className="stat-item"><span className="stat-label">CUSTO/CONV.</span><span className="stat-value text-purple">{stats?'R$ '+fmt(stats.custoConv):'...'}</span></div>
        <div className="stat-item"><span className="stat-label">IMPRESSÕES</span><span className="stat-value text-cyan">{stats?stats.impressoes.toLocaleString('pt-BR'):'...'}</span></div>
        <div className="stat-item"><span className="stat-label">CLIQUES</span><span className="stat-value text-cyan">{stats?stats.cliques.toLocaleString('pt-BR'):'...'}</span></div>
        <div className="stat-item"><span className="stat-label">CPC MÉDIO</span><span className="stat-value text-purple">{stats?'R$ '+fmt(stats.cpcMedio):'...'}</span></div>
      </div>

      <div className="section" style={{ marginBottom: 12 }}>
        <div className="table-controls">
          <button className="btn-primary" onClick={() => { if(showInline){setShowInline(false)}else{initNewRow()} }}>
            {showInline ? '✕ Cancelar' : '➕ Novo Registro'}
          </button>
          <button className="btn-secondary" onClick={resetFilters}>Limpar Filtros</button>
          <span className="pagination-info" style={{ marginLeft: 'auto' }}>{totalCount.toLocaleString('pt-BR')} registros</span>
        </div>
        <div className="table-controls" style={{ marginBottom: 0 }}>
          <div className="filter-group"><label className="filter-label">PRODUTO</label>
            <select className="filter-select" value={filterProduto} onChange={e=>{setFilterProduto(e.target.value);setPage(0)}}>
              <option value="">Todos os produtos</option>
              {allProdutos.map(p=><option key={p} value={p}>{p}</option>)}
            </select></div>
          <div className="filter-group"><label className="filter-label">PLATAFORMA</label>
            <select className="filter-select" value={filterPlataforma} onChange={e=>{setFilterPlataforma(e.target.value);setPage(0)}}><option value="">Todas</option>{(filterProduto ? filteredPlataformas : plataformas).map(p=><option key={p} value={p}>{p}</option>)}</select></div>
          <div className="filter-group"><label className="filter-label">CONTA</label>
            <select className="filter-select" value={filterConta} onChange={e=>{setFilterConta(e.target.value);setPage(0)}}><option value="">Todas</option>{(filterProduto ? filteredContas : contas).map(c=><option key={c} value={c}>{c}</option>)}</select></div>
          <div className="filter-group"><label className="filter-label">STATUS</label>
            <select className="filter-select" value={filterStatus} onChange={e=>{setFilterStatus(e.target.value);setPage(0)}}><option value="">Todos</option>{(filterProduto ? filteredStatuses : ['Ativa','Pausada']).map(s=><option key={s} value={s}>{s}</option>)}</select></div>
        </div>
        <div className="table-controls" style={{ marginTop: 8, marginBottom: 0 }}>
          <div className="filter-group"><label className="filter-label">MÊS/ANO</label>
            <select className="filter-select" value={filterMes} onChange={e=>{setFilterMes(e.target.value);setPage(0)}}>
              <option value="">Todos</option>
              {yearKeys.map(y => (
                <optgroup key={y} label={`── ${y} ──`}>
                  <option value={y}>{y} (ano inteiro)</option>
                  {mesesByYear[y].map(m => <option key={m} value={m}>{m}</option>)}
                </optgroup>
              ))}
            </select></div>
          <div className="filter-group"><label className="filter-label">DATA INICIAL</label>
            <input type="date" className="filter-input" value={filterDataIni} onChange={e=>{setFilterDataIni(e.target.value);setPage(0)}} /></div>
          <div className="filter-group"><label className="filter-label">DATA FINAL</label>
            <input type="date" className="filter-input" value={filterDataFim} onChange={e=>{setFilterDataFim(e.target.value);setPage(0)}} /></div>
        </div>
      </div>

      <div className="section">
        <div className="table-wrapper" style={{ maxHeight: '62vh', overflowY: 'auto' }}>
          <table>
            <thead><tr>
              <th style={{width:60}}>Ações</th><th>Cód</th><th>Status</th><th>Dia</th><th>Produto</th><th>Conta</th>
              <th className="num">Impr.</th><th className="num">Cliques</th><th className="num">CTR</th><th className="num">Custo</th><th className="num">CPC</th>
              <th className="num">P.Sup</th><th className="num">P.1ª</th>
              <th className="num">Orç.</th><th className="num">CPA</th><th className="num">Conv.</th><th className="num">US$</th><th className="num">R$</th>
              <th className="num">Saldo</th><th>Plataf.</th><th>Domínio</th><th className="num">Cot.</th>
            </tr></thead>
            <tbody>
              {showInline && (
                <tr className="inline-new-row">
                  <td><button ref={saveButtonRef} className="inline-save-btn" onClick={saveInlineRow} disabled={savingInline}>{savingInline?'...':'✓ Salvar'}</button></td>
                  <td><input type="number" value={N.cod_produto} onChange={e=>updateNewRow('cod_produto',e.target.value)} style={{width:50}} /></td>
                  <td><select value={N.status} onChange={e=>updateNewRow('status',e.target.value)}><option value="Ativa">Ativa</option><option value="Pausada">Pausada</option></select></td>
                  <td><input type="date" value={N.dia} onChange={e=>updateNewRow('dia',e.target.value)} /></td>
                  <td><select ref={productSelectRef} value={N.produto} onChange={e=>onInlineProductSelect(e.target.value)} style={{minWidth:100}}>
                    <option value="">Selecione...</option>{nomesAtivos.map(p=><option key={p} value={p}>{p}</option>)}
                  </select></td>
                  <td><input value={N.conta} onChange={e=>updateNewRow('conta',e.target.value)} style={{width:55}} /></td>
                  <td><input type="number" value={N.impressoes} onChange={e=>updateNewRow('impressoes',e.target.value)} /></td>
                  <td><input type="number" value={N.cliques} onChange={e=>updateNewRow('cliques',e.target.value)} /></td>
                  <td className="mono num" style={{fontSize:'0.65rem'}}>{N.ctr?(Number(N.ctr)*100).toFixed(1)+'%':'-'}</td>
                  <td><input type="number" step="0.01" value={N.custo} onChange={e=>updateNewRow('custo',e.target.value)} /></td>
                  <td className="mono num" style={{fontSize:'0.65rem'}}>{N.cpc_medio>0?fmt(N.cpc_medio):'-'}</td>
                  <td className="mono num" style={{fontSize:'0.65rem'}}>{Number(N.parc_superior||0)>0?Math.round(Number(N.parc_superior)*100)+'%':'-'}</td>
                  <td className="mono num" style={{fontSize:'0.65rem'}}>{Number(N.parc_primeira||0)>0?Math.round(Number(N.parc_primeira)*100)+'%':'-'}</td>
                  <td><input type="number" step="0.01" value={N.orcamento_diario} onChange={e=>updateNewRow('orcamento_diario',e.target.value)} /></td>
                  <td><input type="number" step="0.01" value={N.valor_cpa} onChange={e=>updateNewRow('valor_cpa',e.target.value)} /></td>
                  <td><input type="number" value={N.qtde_conversoes} onChange={e=>updateNewRow('qtde_conversoes',e.target.value)} style={{width:45}} /></td>
                  <td><input type="number" step="0.01" value={N.usd_conversoes} onChange={e=>updateNewRow('usd_conversoes',e.target.value)} /></td>
                  <td><input type="number" step="0.01" value={N.brl_conversoes} onChange={e=>updateNewRow('brl_conversoes',e.target.value)} /></td>
                  <td className={`mono num fw-700 ${Number(N.saldo)>=0?'text-green':'text-red'}`} style={{fontSize:'0.7rem'}}>{fmt(N.saldo)}</td>
                  <td style={{fontSize:'0.65rem'}}>{N.plataforma}</td>
                  <td><input value={N.dominio} onChange={e=>updateNewRow('dominio',e.target.value)} onKeyDown={e=>{if(e.key==='Tab'){e.preventDefault();if(saveButtonRef.current)saveButtonRef.current.focus();}if(e.key==='Enter')saveInlineRow();}} style={{width:80}} /></td>
                  <td className="mono num" style={{fontSize:'0.65rem'}}>{Number(N.cotacao_dolar).toFixed(2)}</td>
                </tr>
              )}
              {loading ? (
                <tr><td colSpan={22} className="center" style={{padding:30}}>Carregando...</td></tr>
              ) : registros.length===0 ? (
                <tr><td colSpan={22} className="center" style={{padding:30,color:'var(--text-muted)'}}>Nenhum registro</td></tr>
              ) : registros.map(r => (
                <tr key={r.id}>
                  <td><div className="row-actions">
                    <button className="row-btn" onClick={()=>openEdit(r)} title="Editar">✏️</button>
                    <button className="row-btn del" onClick={()=>setShowDeleteConfirm(r.id)} title="Excluir">🗑️</button>
                  </div></td>
                  <td className="mono">{r.cod_produto}</td>
                  <td><span className={`status-pill ${(r.status||'').toLowerCase()==='ativa'?'st-ativa':'st-pausada'}`}><span className="dot"></span>{r.status}</span></td>
                  <td className="mono">{r.dia?r.dia.substring(8,10)+'/'+r.dia.substring(5,7)+'/'+r.dia.substring(2,4):'-'}</td>
                  <td className="fw-700">{r.produto}</td>
                  <td className="mono">{r.conta}</td>
                  <td className="num mono">{(r.impressoes||0).toLocaleString('pt-BR')}</td>
                  <td className="num mono">{(r.cliques||0).toLocaleString('pt-BR')}</td>
                  <td className="num mono">{r.ctr?(Number(r.ctr)*100).toFixed(1)+'%':'-'}</td>
                  <td className="num mono text-red">{r.custo>0?fmt(r.custo):'-'}</td>
                  <td className="num mono">{r.cpc_medio>0?fmt(r.cpc_medio):'-'}</td>
                  <td className="num mono">{Number(r.parc_superior||0)>0?Math.round(Number(r.parc_superior)*100)+'%':'-'}</td>
                  <td className="num mono">{Number(r.parc_primeira||0)>0?Math.round(Number(r.parc_primeira)*100)+'%':'-'}</td>
                  <td className="num mono">{r.orcamento_diario>0?fmt(r.orcamento_diario):'-'}</td>
                  <td className="num mono">{r.valor_cpa>0?fmt(r.valor_cpa):'-'}</td>
                  <td className="num center fw-700 text-gold">{r.qtde_conversoes>0?r.qtde_conversoes:'-'}</td>
                  <td className="num mono">{r.usd_conversoes>0?fmt(r.usd_conversoes):'-'}</td>
                  <td className="num mono text-green">{r.brl_conversoes>0?fmt(r.brl_conversoes):'-'}</td>
                  <td className={`num mono fw-700 ${Number(r.saldo)>0?'text-green':Number(r.saldo)<0?'text-red':''}`}>{Number(r.saldo)!==0?fmt(r.saldo):'-'}</td>
                  <td>{r.plataforma}</td>
                  <td className="text-muted">{r.dominio||'-'}</td>
                  <td className="num mono">{r.cotacao_dolar>0?Number(r.cotacao_dolar).toFixed(2):'-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="pagination">
          <span className="pagination-info">{page*PAGE_SIZE+1}–{Math.min((page+1)*PAGE_SIZE,totalCount)} de {totalCount}</span>
          <div className="pagination-btns">
            <button className="page-btn" disabled={page===0} onClick={()=>setPage(0)}>«</button>
            <button className="page-btn" disabled={page===0} onClick={()=>setPage(p=>p-1)}>‹</button>
            <span className="pagination-info" style={{padding:'5px 10px'}}>{page+1}/{totalPages}</span>
            <button className="page-btn" disabled={page>=totalPages-1} onClick={()=>setPage(p=>p+1)}>›</button>
            <button className="page-btn" disabled={page>=totalPages-1} onClick={()=>setPage(totalPages-1)}>»</button>
          </div>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={e=>{if(e.target===e.currentTarget)setShowModal(false)}}>
          <div className="modal">
            <h2>✏️ Editar Registro</h2>
            <div className="modal-grid">
              <div className="form-group"><label>Produto</label><input value={form.produto} readOnly style={{opacity:0.7}} /></div>
              <div className="form-group"><label>Cód</label><input type="number" value={form.cod_produto} onChange={e=>updateForm('cod_produto',e.target.value)} /></div>
              <div className="form-group"><label>Dia</label><input type="date" value={form.dia} onChange={e=>updateForm('dia',e.target.value)} /></div>
              <div className="form-group"><label>Status</label><select value={form.status} onChange={e=>updateForm('status',e.target.value)}><option value="Ativa">Ativa</option><option value="Pausada">Pausada</option></select></div>
              <div className="form-group"><label>Conta</label><input value={form.conta} onChange={e=>updateForm('conta',e.target.value)} /></div>
              <div className="form-group"><label>Plataforma</label><select value={form.plataforma} onChange={e=>updateForm('plataforma',e.target.value)}><option value="ClickBank">ClickBank</option><option value="MaxWeb">MaxWeb</option><option value="Buygoods">Buygoods</option><option value="Mediascalers">Mediascalers</option><option value="Digistore">Digistore</option></select></div>
              <div className="form-group"><label>Impressões</label><input type="number" value={form.impressoes} onChange={e=>updateForm('impressoes',e.target.value)} /></div>
              <div className="form-group"><label>Cliques</label><input type="number" value={form.cliques} onChange={e=>updateForm('cliques',e.target.value)} /></div>
              <div className="form-group"><label>Custo (R$)</label><input type="number" step="0.01" value={form.custo} onChange={e=>updateForm('custo',e.target.value)} /></div>
              <div className="form-group"><label>Orçamento (R$)</label><input type="number" step="0.01" value={form.orcamento_diario} onChange={e=>updateForm('orcamento_diario',e.target.value)} /></div>
              <div className="form-group"><label>Valor CPA (R$)</label><input type="number" step="0.01" value={form.valor_cpa} onChange={e=>updateForm('valor_cpa',e.target.value)} /></div>
              <div className="form-group"><label>Qtde. Conv.</label><input type="number" value={form.qtde_conversoes} onChange={e=>updateForm('qtde_conversoes',e.target.value)} /></div>
              <div className="form-group"><label>US$ Conv.</label><input type="number" step="0.01" value={form.usd_conversoes} onChange={e=>updateForm('usd_conversoes',e.target.value)} /></div>
              <div className="form-group"><label>R$ Conv.</label><input type="number" step="0.01" value={form.brl_conversoes} onChange={e=>updateForm('brl_conversoes',e.target.value)} /></div>
              <div className="form-group"><label>Saldo (auto)</label><input value={Number(form.saldo).toFixed(2)} readOnly style={{opacity:0.6,color:Number(form.saldo)>=0?'var(--accent-green)':'var(--accent-red)'}} /></div>
              <div className="form-group"><label>Domínio</label><input value={form.dominio} onChange={e=>updateForm('dominio',e.target.value)} /></div>
              <div className="form-group"><label>Cotação</label><input type="number" step="0.01" value={form.cotacao_dolar} onChange={e=>updateForm('cotacao_dolar',e.target.value)} /></div>
              <div className="form-group full"><label>Alterações</label><input value={form.alteracoes} onChange={e=>updateForm('alteracoes',e.target.value)} /></div>
              <div className="form-group full"><label>Observações</label><textarea value={form.observacoes} onChange={e=>updateForm('observacoes',e.target.value)} /></div>
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={()=>setShowModal(false)}>Cancelar</button>
              <button className="btn-primary" onClick={saveEdit} disabled={saving}>{saving?'Salvando...':'Salvar'}</button>
            </div>
          </div>
        </div>
      )}

      {showDeleteConfirm && (
        <div className="modal-overlay" onClick={()=>setShowDeleteConfirm(null)}>
          <div className="modal" style={{maxWidth:400,textAlign:'center'}} onClick={e=>e.stopPropagation()}>
            <h2>🗑️ Confirmar Exclusão</h2>
            <p style={{color:'var(--text-secondary)',marginBottom:20}}>Ação irreversível.</p>
            <div className="modal-actions" style={{justifyContent:'center'}}>
              <button className="btn-secondary" onClick={()=>setShowDeleteConfirm(null)}>Cancelar</button>
              <button className="btn-danger" onClick={()=>deleteRecord(showDeleteConfirm)}>Excluir</button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className={`toast toast-${toast.type}`}>{toast.msg}</div>}
    </div>
  );
}
