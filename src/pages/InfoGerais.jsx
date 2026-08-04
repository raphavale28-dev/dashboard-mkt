import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

function fmt(v) { return Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

export default function InfoGerais() {
  const [cotacoes, setCotacoes] = useState([]);
  const [contasAds, setContasAds] = useState([]);
  const [newConta, setNewConta] = useState({ mcc:'', conta:'', cod_conta:'', email:'', status:'Ativa' });
  const [editContaId, setEditContaId] = useState(null);
  const [ativos, setAtivos] = useState([]);
  const [catalogo, setCatalogo] = useState([]);
  const [loading, setLoading] = useState(true);
  const [collapsedYears, setCollapsedYears] = useState({});
  const [toast, setToast] = useState(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newProd, setNewProd] = useState({ produto: '', cod_produto: '', conta: '', plataforma: 'ClickBank', dominio: '', orcamento_diario: 0, valor_cpa: 0, estrategia_lance: 'CPA', cotacao_dolar: 5.08, comissao_usd: 0, comissao_brl: 0, pct_cpa: 60 });
  const [codsDisponiveis, setCodsDisponiveis] = useState([]);

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Cotação form
  const [newCotMes, setNewCotMes] = useState('');
  const [newCotValor, setNewCotValor] = useState('');
  const [editCotMes, setEditCotMes] = useState(null);

  useEffect(() => { loadData(); }, []);

  function showToast(msg, type = 'success') { setToast({ msg, type }); setTimeout(() => setToast(null), 3000); }

  async function loadData() {
    const [c, a, cat, ca] = await Promise.all([
      supabase.from('cotacoes').select('*').order('mes', { ascending: false }),
      supabase.from('produtos_ativos').select('*').order('produto'),
      supabase.from('produtos_catalogo').select('cod, nome, plataforma, comissao_usd, comissao_brl').order('nome'),
      supabase.from('contas_ads').select('*').order('status,conta'),
    ]);
    if (c.data) setCotacoes(c.data);
    if (a.data) setAtivos(a.data);
    if (cat.data) setCatalogo(cat.data);
    if (ca.data) setContasAds(ca.data);
    setLoading(false);
  }

  const nomesUnicos = [...new Set(catalogo.map(p => p.nome).filter(Boolean))].sort();

  function onProductSelect(nome) {
    const matches = catalogo.filter(p => p.nome === nome);
    setCodsDisponiveis(matches);

    if (matches.length === 1) {
      const m = matches[0];
      const comBrl = Number(m.comissao_brl || 0);
      const pct = 60;
      setNewProd(prev => ({
        ...prev, produto: nome, cod_produto: m.cod || '',
        plataforma: m.plataforma || prev.plataforma,
        comissao_usd: Number(m.comissao_usd || 0), comissao_brl: comBrl,
        pct_cpa: pct, valor_cpa: Math.round(comBrl * pct / 100 * 100) / 100,
      }));
    } else if (matches.length > 0) {
      setNewProd(prev => ({
        ...prev, produto: nome, cod_produto: '',
        comissao_usd: 0, comissao_brl: 0, valor_cpa: 0, pct_cpa: 60,
      }));
    } else {
      setNewProd(prev => ({ ...prev, produto: nome, cod_produto: '' }));
      setCodsDisponiveis([]);
    }
  }

  function onCodSelect(codStr) {
    const cod = Number(codStr);
    const match = codsDisponiveis.find(p => p.cod === cod);
    if (match) {
      const comBrl = Number(match.comissao_brl || 0);
      const pct = newProd.pct_cpa || 60;
      setNewProd(prev => ({
        ...prev, cod_produto: cod,
        plataforma: match.plataforma || prev.plataforma,
        comissao_usd: Number(match.comissao_usd || 0), comissao_brl: comBrl,
        valor_cpa: Math.round(comBrl * pct / 100 * 100) / 100,
      }));
    }
  }

  function onPctCpaChange(pctStr) {
    const pct = Number(pctStr);
    setNewProd(prev => ({ ...prev, pct_cpa: pct, valor_cpa: Math.round(Number(prev.comissao_brl) * pct / 100 * 100) / 100 }));
  }

  async function addProdutoAtivo() {
    if (!newProd.produto.trim()) { showToast('Selecione um produto', 'error'); return; }
    const { error } = await supabase.from('produtos_ativos').insert([{
      produto: newProd.produto, cod_produto: newProd.cod_produto ? Number(newProd.cod_produto) : null,
      conta: newProd.conta, plataforma: newProd.plataforma, dominio: newProd.dominio,
      orcamento_diario: Number(newProd.orcamento_diario), valor_cpa: Number(newProd.valor_cpa),
      estrategia_lance: newProd.estrategia_lance, cotacao_dolar: Number(newProd.cotacao_dolar),
      comissao_usd: Number(newProd.comissao_usd), comissao_brl: Number(newProd.comissao_brl),
      pct_cpa: Number(newProd.pct_cpa),
    }]);
    if (error) showToast('Erro: ' + error.message, 'error');
    else {
      showToast('Produto ativo adicionado ✓');
      setNewProd({ produto: '', cod_produto: '', conta: '', plataforma: 'ClickBank', dominio: '', orcamento_diario: 0, valor_cpa: 0, estrategia_lance: 'CPA', cotacao_dolar: 5.08, comissao_usd: 0, comissao_brl: 0, pct_cpa: 60 });
      setCodsDisponiveis([]);
      setShowAddForm(false);
      loadData();
    }
  }

  function startEdit(prod) { setEditForm({ ...prod }); setEditingId(prod.id); }

  function onEditPctCpa(pctStr) {
    const pct = Number(pctStr);
    setEditForm(f => ({ ...f, pct_cpa: pct, valor_cpa: Math.round(Number(f.comissao_brl) * pct / 100 * 100) / 100 }));
  }

  async function saveEdit() {
    const { error } = await supabase.from('produtos_ativos').update({
      produto: editForm.produto, cod_produto: editForm.cod_produto ? Number(editForm.cod_produto) : null,
      conta: editForm.conta, plataforma: editForm.plataforma, dominio: editForm.dominio,
      orcamento_diario: Number(editForm.orcamento_diario), valor_cpa: Number(editForm.valor_cpa),
      estrategia_lance: editForm.estrategia_lance, cotacao_dolar: Number(editForm.cotacao_dolar),
      comissao_usd: Number(editForm.comissao_usd), comissao_brl: Number(editForm.comissao_brl),
      pct_cpa: Number(editForm.pct_cpa), status: editForm.status,
    }).eq('id', editingId);
    if (error) showToast('Erro: ' + error.message, 'error');
    else { showToast('Atualizado ✓'); setEditingId(null); loadData(); }
  }

  // Remove produto ativo E pausa todos os registros daquele produto+conta
  async function removeProduto() {
    const { id, produto, conta } = deleteTarget;

    // 1. Pausar todos os registros desse produto+conta no acompanhamento
    let updateQuery = supabase.from('registros').update({ status: 'Pausada' }).eq('produto', produto);
    if (conta) updateQuery = updateQuery.eq('conta', conta);
    const { error: errUpdate } = await updateQuery;

    // 2. Remover da tabela produtos_ativos
    const { error: errDelete } = await supabase.from('produtos_ativos').delete().eq('id', id);

    if (errUpdate || errDelete) {
      showToast('Erro: ' + (errUpdate?.message || errDelete?.message), 'error');
    } else {
      showToast(`${produto} removido e registros pausados ✓`);
      setDeleteTarget(null);
      loadData();
    }
  }

  async function saveCotacao() {
    if (!newCotMes || !newCotValor) { showToast('Preencha mês e valor', 'error'); return; }
    const mes = newCotMes;
    const valor = Number(newCotValor);
    // Upsert: insert or update
    const { data: existing } = await supabase.from('cotacoes').select('id').eq('mes', mes);
    let error;
    if (existing && existing.length > 0) {
      ({ error } = await supabase.from('cotacoes').update({ valor }).eq('mes', mes));
    } else {
      ({ error } = await supabase.from('cotacoes').insert({ mes, valor }));
    }
    if (error) { showToast('Erro: ' + error.message, 'error'); return; }
    // Atualizar também financeiro_mensal e financeiro_plataforma com a nova cotação
    await supabase.from('financeiro_mensal').update({ cotacao: valor }).eq('periodo', mes + '-01');
    showToast('Cotação salva ✓');
    setNewCotMes(''); setNewCotValor(''); setEditCotMes(null);
    loadData();
  }

  function startEditCot(c) {
    setEditCotMes(c.mes);
    setNewCotMes(c.mes);
    setNewCotValor(c.valor);
  }

  if (loading) return <div className="loading">Carregando...</div>;

  const cotPorAno = {};
  cotacoes.forEach(c => { const ano = c.mes.substring(0, 4); if (!cotPorAno[ano]) cotPorAno[ano] = []; cotPorAno[ano].push(c); });
  const anosC = Object.keys(cotPorAno).sort().reverse();
  function toggleYear(ano) { setCollapsedYears(prev => ({ ...prev, [ano]: !prev[ano] })); }

  const inputStyle = { width: '100%', background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)', padding: '4px 6px', borderRadius: 4, fontSize: '0.75rem', fontFamily: 'inherit' };
  const numStyle = { ...inputStyle, width: 65, textAlign: 'right' };

  return (
    <div>
      <div className="section">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 className="section-title" style={{ marginBottom: 0 }}>🟢 Produtos Ativos ({ativos.length})</h3>
          <button className="btn-primary" onClick={() => setShowAddForm(!showAddForm)}>
            {showAddForm ? '✕ Cancelar' : '➕ Adicionar Produto'}
          </button>
        </div>

        {showAddForm && (
          <div style={{ padding: 16, background: 'var(--bg-secondary)', borderRadius: 10, border: '1px solid var(--accent-purple)', marginBottom: 16 }}>
            <div className="modal-grid">
              <div className="form-group">
                <label>Produto *</label>
                <select value={newProd.produto} onChange={e => onProductSelect(e.target.value)}>
                  <option value="">Selecione do catálogo...</option>
                  {nomesUnicos.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Cód. Produto {codsDisponiveis.length > 0 && <span style={{color:'var(--accent-gold)', fontSize:'0.6rem'}}>({codsDisponiveis.length} disponível{codsDisponiveis.length > 1 ? 'is' : ''})</span>}</label>
                {codsDisponiveis.length > 0 ? (
                  <select value={newProd.cod_produto} onChange={e => onCodSelect(e.target.value)}>
                    {codsDisponiveis.length > 1 && <option value="">Selecione o código...</option>}
                    {codsDisponiveis.map(c => (
                      <option key={c.cod} value={c.cod}>{c.cod}</option>
                    ))}
                  </select>
                ) : (
                  <input type="number" value={newProd.cod_produto} onChange={e => setNewProd(p => ({ ...p, cod_produto: e.target.value }))} placeholder="Selecione o produto primeiro" />
                )}
              </div>
              <div className="form-group">
                <label>Comissão US$</label>
                <input type="number" step="0.01" value={newProd.comissao_usd} readOnly style={{ opacity: 0.7 }} />
              </div>
              <div className="form-group">
                <label>Comissão R$</label>
                <input type="number" step="0.01" value={newProd.comissao_brl} readOnly style={{ opacity: 0.7 }} />
              </div>
              <div className="form-group">
                <label>% do CPA</label>
                <input type="number" step="1" min="1" max="100" value={newProd.pct_cpa} onChange={e => onPctCpaChange(e.target.value)} style={{ color: 'var(--accent-gold)', fontWeight: 700 }} />
              </div>
              <div className="form-group">
                <label>Valor CPA (R$) <span style={{fontSize:'0.55rem',color:'var(--text-muted)'}}>= Com.R$ × %CPA</span></label>
                <input type="number" step="0.01" value={newProd.valor_cpa} readOnly style={{ opacity: 0.7, color: 'var(--accent-green)', fontWeight: 700 }} />
              </div>
              <div className="form-group">
                <label>Conta</label>
                <input value={newProd.conta} onChange={e => setNewProd(p => ({ ...p, conta: e.target.value }))} placeholder="ex: 28-1" />
              </div>
              <div className="form-group">
                <label>Plataforma</label>
                <select value={newProd.plataforma} onChange={e => setNewProd(p => ({ ...p, plataforma: e.target.value }))}>
                  {codsDisponiveis.length > 0
                    ? [...new Set(codsDisponiveis.map(c => c.plataforma).filter(Boolean))].map(pl => (
                        <option key={pl} value={pl}>{pl}</option>
                      ))
                    : <>
                        <option value="ClickBank">ClickBank</option><option value="MaxWeb">MaxWeb</option>
                        <option value="Buygoods">Buygoods</option><option value="Mediascalers">Mediascalers</option>
                        <option value="Digistore">Digistore</option>
                      </>
                  }
                </select>
              </div>
              <div className="form-group">
                <label>Domínio</label>
                <input value={newProd.dominio} onChange={e => setNewProd(p => ({ ...p, dominio: e.target.value }))} placeholder="ex: buypromonow" />
              </div>
              <div className="form-group">
                <label>Orçamento Diário (R$)</label>
                <input type="number" step="0.01" value={newProd.orcamento_diario} onChange={e => setNewProd(p => ({ ...p, orcamento_diario: e.target.value }))} />
              </div>
              <div className="form-group">
                <label>Estratégia</label>
                <select value={newProd.estrategia_lance} onChange={e => setNewProd(p => ({ ...p, estrategia_lance: e.target.value }))}>
                  <option value="CPA">CPA</option><option value="CPC">CPC</option><option value="Review CPA">Review CPA</option>
                </select>
              </div>
              <div className="form-group">
                <label>Cotação Dólar</label>
                <input type="number" step="0.01" value={newProd.cotacao_dolar} onChange={e => setNewProd(p => ({ ...p, cotacao_dolar: e.target.value }))} />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 12 }}>
              <button className="btn-secondary" onClick={() => setShowAddForm(false)}>Cancelar</button>
              <button className="btn-primary" onClick={addProdutoAtivo}>✓ Adicionar</button>
            </div>
          </div>
        )}

        <div className="table-wrapper">
          <table>
            <thead><tr>
              <th>Ações</th><th>Produto</th><th>Cód</th><th>Conta</th><th>Plataforma</th>
              <th>Domínio</th><th className="num">Com. US$</th><th className="num">Com. R$</th>
              <th className="num">%CPA</th><th className="num">Valor CPA</th><th className="num">Orçamento</th>
              <th>Estratégia</th><th className="num">Cotação</th><th>Status</th>
            </tr></thead>
            <tbody>
              {ativos.length === 0 ? (
                <tr><td colSpan={14} className="center" style={{ padding: 30, color: 'var(--text-muted)' }}>Nenhum produto ativo</td></tr>
              ) : ativos.map(p => (
                editingId === p.id ? (
                  <tr key={p.id} style={{ background: 'rgba(139,92,246,0.08)' }}>
                    <td><div className="row-actions">
                      <button className="inline-save-btn" onClick={saveEdit}>✓</button>
                      <button className="btn-secondary" style={{ padding: '4px 8px', fontSize: '0.7rem' }} onClick={() => setEditingId(null)}>✕</button>
                    </div></td>
                    <td><input value={editForm.produto} onChange={e => setEditForm(f => ({ ...f, produto: e.target.value }))} style={inputStyle} /></td>
                    <td><input type="number" value={editForm.cod_produto || ''} onChange={e => setEditForm(f => ({ ...f, cod_produto: e.target.value }))} style={numStyle} /></td>
                    <td><input value={editForm.conta || ''} onChange={e => setEditForm(f => ({ ...f, conta: e.target.value }))} style={{ ...inputStyle, width: 55 }} /></td>
                    <td><select value={editForm.plataforma} onChange={e => setEditForm(f => ({ ...f, plataforma: e.target.value }))} style={inputStyle}>
                      <option value="ClickBank">ClickBank</option><option value="MaxWeb">MaxWeb</option><option value="Buygoods">Buygoods</option><option value="Mediascalers">Mediascalers</option><option value="Digistore">Digistore</option>
                    </select></td>
                    <td><input value={editForm.dominio || ''} onChange={e => setEditForm(f => ({ ...f, dominio: e.target.value }))} style={{ ...inputStyle, width: 90 }} /></td>
                    <td><input type="number" step="0.01" value={editForm.comissao_usd} onChange={e => setEditForm(f => ({ ...f, comissao_usd: e.target.value }))} style={numStyle} /></td>
                    <td><input type="number" step="0.01" value={editForm.comissao_brl} onChange={e => setEditForm(f => ({ ...f, comissao_brl: e.target.value }))} style={numStyle} /></td>
                    <td><input type="number" step="1" value={editForm.pct_cpa} onChange={e => onEditPctCpa(e.target.value)} style={{ ...numStyle, color: 'var(--accent-gold)' }} /></td>
                    <td className="num mono fw-700 text-green" style={{ fontSize: '0.75rem' }}>R$ {fmt(editForm.valor_cpa)}</td>
                    <td><input type="number" step="0.01" value={editForm.orcamento_diario} onChange={e => setEditForm(f => ({ ...f, orcamento_diario: e.target.value }))} style={numStyle} /></td>
                    <td><select value={editForm.estrategia_lance} onChange={e => setEditForm(f => ({ ...f, estrategia_lance: e.target.value }))} style={inputStyle}>
                      <option value="CPA">CPA</option><option value="CPC">CPC</option><option value="Review CPA">Review CPA</option>
                    </select></td>
                    <td><input type="number" step="0.01" value={editForm.cotacao_dolar} onChange={e => setEditForm(f => ({ ...f, cotacao_dolar: e.target.value }))} style={{ ...numStyle, width: 55 }} /></td>
                    <td><select value={editForm.status} onChange={e => setEditForm(f => ({ ...f, status: e.target.value }))} style={inputStyle}>
                      <option value="Ativa">Ativa</option><option value="Pausada">Pausada</option>
                    </select></td>
                  </tr>
                ) : (
                  <tr key={p.id}>
                    <td><div className="row-actions">
                      <button className="row-btn" onClick={() => startEdit(p)} title="Editar">✏️</button>
                      <button className="row-btn del" onClick={() => setDeleteTarget({ id: p.id, produto: p.produto, conta: p.conta })} title="Remover e pausar">🗑️</button>
                    </div></td>
                    <td className="fw-700" style={{ color: 'var(--accent-cyan)' }}>{p.produto}</td>
                    <td className="mono">{p.cod_produto || '-'}</td>
                    <td className="mono">{p.conta || '-'}</td>
                    <td>{p.plataforma}</td>
                    <td className="text-muted">{p.dominio || '-'}</td>
                    <td className="num mono">{Number(p.comissao_usd) > 0 ? 'US$ ' + fmt(p.comissao_usd) : '-'}</td>
                    <td className="num mono">{Number(p.comissao_brl) > 0 ? 'R$ ' + fmt(p.comissao_brl) : '-'}</td>
                    <td className="num mono text-gold">{Number(p.pct_cpa) > 0 ? Number(p.pct_cpa).toFixed(0) + '%' : '-'}</td>
                    <td className="num mono fw-700 text-green">{Number(p.valor_cpa) > 0 ? 'R$ ' + fmt(p.valor_cpa) : '-'}</td>
                    <td className="num mono">{Number(p.orcamento_diario) > 0 ? 'R$ ' + fmt(p.orcamento_diario) : '-'}</td>
                    <td>{p.estrategia_lance || '-'}</td>
                    <td className="num mono">{Number(p.cotacao_dolar).toFixed(2)}</td>
                    <td><span className={`status-pill ${(p.status || 'Ativa').toLowerCase() === 'ativa' ? 'st-ativa' : 'st-pausada'}`}><span className="dot"></span>{p.status || 'Ativa'}</span></td>
                  </tr>
                )
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* CONTAS ADS */}
      <div className="section">
        <h3 className="section-title">🏦 Contas Google Ads</h3>
        <div style={{padding:12,background:'var(--bg-secondary)',borderRadius:8,border:'1px solid var(--accent-cyan)',marginBottom:16}}>
          <div style={{fontSize:'0.7rem',fontWeight:600,color:'var(--text-muted)',marginBottom:10}}>{editContaId?'EDITAR CONTA':'NOVA CONTA'}</div>
          <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'flex-end'}}>
            <div className="form-group"><label>MCC</label><input value={newConta.mcc} onChange={e=>setNewConta(p=>({...p,mcc:e.target.value}))} style={{background:'var(--input-bg)',border:'1px solid var(--border)',color:'var(--text-primary)',padding:'5px 6px',borderRadius:4,fontSize:'0.72rem',width:70}} placeholder="MCC 01" /></div>
            <div className="form-group"><label>Conta *</label><input value={newConta.conta} onChange={e=>setNewConta(p=>({...p,conta:e.target.value}))} style={{background:'var(--input-bg)',border:'1px solid var(--border)',color:'var(--text-primary)',padding:'5px 6px',borderRadius:4,fontSize:'0.72rem',width:70}} placeholder="02-3" /></div>
            <div className="form-group"><label>Cód. Conta</label><input value={newConta.cod_conta} onChange={e=>setNewConta(p=>({...p,cod_conta:e.target.value}))} style={{background:'var(--input-bg)',border:'1px solid var(--border)',color:'var(--text-primary)',padding:'5px 6px',borderRadius:4,fontSize:'0.72rem',width:110}} placeholder="xxx-xxx-xxxx" /></div>
            <div className="form-group"><label>E-mail</label><input value={newConta.email} onChange={e=>setNewConta(p=>({...p,email:e.target.value}))} style={{background:'var(--input-bg)',border:'1px solid var(--border)',color:'var(--text-primary)',padding:'5px 6px',borderRadius:4,fontSize:'0.72rem',width:120}} placeholder="email" /></div>
            <div className="form-group"><label>Status</label><select value={newConta.status} onChange={e=>setNewConta(p=>({...p,status:e.target.value}))} style={{background:'var(--input-bg)',border:'1px solid var(--border)',color:'var(--text-primary)',padding:'5px 6px',borderRadius:4,fontSize:'0.72rem'}}><option value="Ativa">Ativa</option><option value="Pausada">Pausada</option><option value="Pendente">Pendente</option></select></div>
            <button className="btn-primary" style={{padding:'5px 12px',fontSize:'0.72rem',marginBottom:3}} onClick={async()=>{
              if(!newConta.conta){showToast('Conta obrigatória','error');return;}
              let error;
              if(editContaId){({error}=await supabase.from('contas_ads').update(newConta).eq('id',editContaId));}
              else{({error}=await supabase.from('contas_ads').insert(newConta));}
              if(error){showToast('Erro: '+error.message,'error');return;}
              showToast(editContaId?'Conta atualizada ✓':'Conta adicionada ✓');
              setNewConta({mcc:'',conta:'',cod_conta:'',email:'',status:'Ativa'});setEditContaId(null);loadData();
            }}>✓ {editContaId?'Atualizar':'Salvar'}</button>
            {editContaId && <button className="btn-secondary" style={{padding:'5px 10px',fontSize:'0.72rem',marginBottom:3}} onClick={()=>{setEditContaId(null);setNewConta({mcc:'',conta:'',cod_conta:'',email:'',status:'Ativa'});}}>Cancelar</button>}
          </div>
        </div>
        <div className="table-wrapper"><table>
          <thead><tr><th style={{textAlign:'left'}}>MCC</th><th>Conta</th><th>Cód. Conta</th><th>E-mail</th><th>Status</th><th style={{width:50}}>Ação</th></tr></thead>
          <tbody>
            {contasAds.map(c=>(
              <tr key={c.id}>
                <td style={{textAlign:'left'}}>{c.mcc||'-'}</td>
                <td className="fw-700">{c.conta}</td>
                <td className="mono">{c.cod_conta||'-'}</td>
                <td>{c.email||'-'}</td>
                <td><span className={`status-pill ${c.status==='Ativa'?'st-ativa':c.status==='Pendente'?'st-pendente':'st-pausada'}`}><span className="dot"></span>{c.status}</span></td>
                <td><button className="row-btn" onClick={()=>{setEditContaId(c.id);setNewConta({mcc:c.mcc||'',conta:c.conta,cod_conta:c.cod_conta||'',email:c.email||'',status:c.status});}} title="Editar">✏️</button></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </div>

      {/* COTAÇÕES */}
      <div className="section">
        <h3 className="section-title">💱 Cotações Dólar por Mês</h3>

        {/* Form adicionar/editar cotação */}
        <div style={{padding:12,background:'var(--bg-secondary)',borderRadius:8,border:'1px solid var(--accent-cyan)',marginBottom:16}}>
          <div style={{display:'flex',gap:10,alignItems:'flex-end',flexWrap:'wrap'}}>
            <div className="form-group" style={{minWidth:110}}>
              <label>{editCotMes ? 'Editando' : 'Novo Mês'}</label>
              <select value={newCotMes} onChange={e=>setNewCotMes(e.target.value)} style={{background:'var(--input-bg)',border:'1px solid var(--border)',color:'var(--text-primary)',padding:'5px 8px',borderRadius:4,fontSize:'0.75rem',fontFamily:'inherit'}}>
                <option value="">Selecione...</option>
                {(() => { const opts=[]; const now=new Date(); for(let i=0;i<24;i++){const d=new Date(now.getFullYear(),now.getMonth()+3-i,1);const v=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;opts.push(v);} return opts.map(v=><option key={v} value={v}>{v}</option>); })()}
              </select>
            </div>
            <div className="form-group" style={{minWidth:80}}>
              <label>Cotação R$</label>
              <input type="number" step="0.01" value={newCotValor} onChange={e=>setNewCotValor(e.target.value)} placeholder="5.08" style={{background:'var(--input-bg)',border:'1px solid var(--border)',color:'var(--accent-cyan)',padding:'5px 8px',borderRadius:4,fontSize:'0.75rem',fontFamily:'inherit',width:70,textAlign:'right'}} />
            </div>
            <button className="btn-primary" style={{padding:'5px 12px',fontSize:'0.72rem',marginBottom:3}} onClick={saveCotacao}>✓ {editCotMes ? 'Atualizar' : 'Salvar'}</button>
            {editCotMes && <button className="btn-secondary" style={{padding:'5px 10px',fontSize:'0.72rem',marginBottom:3}} onClick={()=>{setEditCotMes(null);setNewCotMes('');setNewCotValor('');}}>Cancelar</button>}
          </div>
        </div>

        {anosC.map(ano => {
          const meses = cotPorAno[ano]; const collapsed = collapsedYears[ano];
          const media = meses.reduce((s, c) => s + Number(c.valor), 0) / meses.length;
          return (
            <div key={ano} style={{ marginBottom: 12 }}>
              <div onClick={() => toggleYear(ano)} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'10px 14px', background:'var(--bg-secondary)', borderRadius:8, cursor:'pointer', border:'1px solid var(--border)', marginBottom: collapsed?0:8 }}>
                <span style={{ fontWeight:700 }}>{collapsed?'▶':'▼'} {ano} <span style={{ fontWeight:400, color:'var(--text-muted)', marginLeft:12, fontSize:'0.8rem' }}>{meses.length} meses</span></span>
                <span className="text-cyan" style={{ fontSize:'0.85rem', fontWeight:600 }}>Média: R$ {media.toFixed(2)}</span>
              </div>
              {!collapsed && (
                <div className="table-wrapper"><table><thead><tr><th style={{textAlign:'left'}}>Mês</th><th className="num">Cotação R$/US$</th><th style={{width:50}}>Ação</th></tr></thead><tbody>
                  {meses.map(c => (<tr key={c.mes}>
                    <td className="mono" style={{textAlign:'left'}}>{c.mes}</td>
                    <td className="num mono fw-700 text-cyan">R$ {Number(c.valor).toFixed(2)}</td>
                    <td><button className="row-btn" onClick={()=>startEditCot(c)} title="Editar" style={{fontSize:'0.65rem'}}>✏️</button></td>
                  </tr>))}
                </tbody></table></div>
              )}
            </div>
          );
        })}
      </div>

      {/* DELETE + PAUSE CONFIRM */}
      {deleteTarget && (
        <div className="modal-overlay" onClick={() => setDeleteTarget(null)}>
          <div className="modal" style={{ maxWidth: 450, textAlign: 'center' }} onClick={e => e.stopPropagation()}>
            <h2>🗑️ Remover Produto Ativo</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 8 }}>
              Produto: <strong style={{ color: 'var(--accent-cyan)' }}>{deleteTarget.produto}</strong>
              {deleteTarget.conta && <> • Conta: <strong>{deleteTarget.conta}</strong></>}
            </p>
            <p style={{ color: 'var(--accent-gold)', fontSize: '0.82rem', marginBottom: 20 }}>
              ⚠️ Todos os registros desse produto{deleteTarget.conta ? ' nessa conta' : ''} serão marcados como <strong>Pausada</strong>.
            </p>
            <div className="modal-actions" style={{ justifyContent: 'center' }}>
              <button className="btn-secondary" onClick={() => setDeleteTarget(null)}>Cancelar</button>
              <button className="btn-danger" onClick={removeProduto}>Remover e Pausar</button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className={`toast toast-${toast.type}`}>{toast.msg}</div>}
    </div>
  );
}
