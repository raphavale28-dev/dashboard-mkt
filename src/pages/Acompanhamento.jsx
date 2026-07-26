import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../lib/supabase';

function fmt(v) {
  return Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const PAGE_SIZE = 50;

export default function Acompanhamento() {
  const [registros, setRegistros] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);

  // Filtros
  const [filterProduto, setFilterProduto] = useState('');
  const [filterMes, setFilterMes] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPlataforma, setFilterPlataforma] = useState('');

  // Listas para filtros
  const [produtos, setProdutos] = useState([]);
  const [meses, setMeses] = useState([]);
  const [plataformas, setPlataformas] = useState([]);

  useEffect(() => {
    loadFilters();
  }, []);

  useEffect(() => {
    loadData();
  }, [page, filterProduto, filterMes, filterStatus, filterPlataforma]);

  async function loadFilters() {
    const { data: regs } = await supabase.from('registros').select('produto, mes, plataforma');
    if (regs) {
      const prods = [...new Set(regs.map(r => r.produto).filter(Boolean))].sort();
      const ms = [...new Set(regs.map(r => r.mes ? r.mes.substring(0,7) : null).filter(Boolean))].sort();
      const plats = [...new Set(regs.map(r => r.plataforma).filter(Boolean))].sort();
      setProdutos(prods);
      setMeses(ms);
      setPlataformas(plats);
    }
  }

  async function loadData() {
    setLoading(true);
    let query = supabase.from('registros').select('*', { count: 'exact' });

    if (filterProduto) query = query.eq('produto', filterProduto);
    if (filterMes) query = query.like('mes', `${filterMes}%`);
    if (filterStatus) query = query.ilike('status', filterStatus);
    if (filterPlataforma) query = query.eq('plataforma', filterPlataforma);

    query = query.order('dia', { ascending: false })
                 .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

    const { data, count } = await query;
    if (data) setRegistros(data);
    if (count !== null) setTotalCount(count);
    setLoading(false);
  }

  function resetFilters() {
    setFilterProduto('');
    setFilterMes('');
    setFilterStatus('');
    setFilterPlataforma('');
    setPage(0);
  }

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  // Stats dos registros filtrados
  const stats = useMemo(() => {
    // Para stats gerais, fazemos query separada
    return null; // será implementado com view
  }, []);

  return (
    <div>
      {/* Filtros */}
      <div className="section" style={{ marginBottom: 16 }}>
        <div className="table-controls">
          <select className="filter-select" value={filterProduto} onChange={e => { setFilterProduto(e.target.value); setPage(0); }}>
            <option value="">Todos os Produtos</option>
            {produtos.map(p => <option key={p} value={p}>{p}</option>)}
          </select>

          <select className="filter-select" value={filterMes} onChange={e => { setFilterMes(e.target.value); setPage(0); }}>
            <option value="">Todos os Meses</option>
            {meses.map(m => <option key={m} value={m}>{m}</option>)}
          </select>

          <select className="filter-select" value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setPage(0); }}>
            <option value="">Todos os Status</option>
            <option value="Ativa">Ativa</option>
            <option value="Pausada">Pausada</option>
          </select>

          <select className="filter-select" value={filterPlataforma} onChange={e => { setFilterPlataforma(e.target.value); setPage(0); }}>
            <option value="">Todas Plataformas</option>
            {plataformas.map(p => <option key={p} value={p}>{p}</option>)}
          </select>

          <button className="page-btn" onClick={resetFilters}>Limpar</button>

          <span className="pagination-info" style={{ marginLeft: 'auto' }}>
            {totalCount.toLocaleString('pt-BR')} registros
          </span>
        </div>
      </div>

      {/* Tabela */}
      <div className="section">
        <div className="table-wrapper" style={{ maxHeight: '65vh', overflowY: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th>Cód</th>
                <th>Status</th>
                <th>Dia</th>
                <th>Produto</th>
                <th>Conta</th>
                <th className="num">Impr.</th>
                <th className="num">Cliques</th>
                <th className="num">CTR</th>
                <th className="num">Custo</th>
                <th className="num">CPC</th>
                <th>Estratégia</th>
                <th className="num">Orçam.</th>
                <th className="num">CPA</th>
                <th className="num">Vendas</th>
                <th className="num">R$ Conv.</th>
                <th className="num">Saldo</th>
                <th>Plataforma</th>
                <th>Domínio</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={18} className="center" style={{padding:40}}>Carregando...</td></tr>
              ) : registros.length === 0 ? (
                <tr><td colSpan={18} className="center" style={{padding:40, color:'var(--text-muted)'}}>Nenhum registro encontrado</td></tr>
              ) : registros.map(r => {
                const statusClass = (r.status || '').toLowerCase().includes('ativa') && !(r.status || '').toLowerCase().includes('pausada')
                  ? 'st-ativa' : 'st-pausada';
                return (
                  <tr key={r.id}>
                    <td className="mono">{r.cod_produto}</td>
                    <td className="center">
                      <span className={`status-pill ${statusClass}`}>
                        <span className="dot"></span>
                        {r.status}
                      </span>
                    </td>
                    <td className="mono">{r.dia ? r.dia.substring(5, 10).replace('-', '/') : '-'}</td>
                    <td className="fw-700">{r.produto}</td>
                    <td className="mono">{r.conta}</td>
                    <td className="num mono">{r.impressoes || 0}</td>
                    <td className="num mono">{r.cliques || 0}</td>
                    <td className="num mono">{r.ctr ? (Number(r.ctr)*100).toFixed(1) + '%' : '-'}</td>
                    <td className="num mono">{r.custo > 0 ? fmt(r.custo) : '-'}</td>
                    <td className="num mono">{r.cpc_medio > 0 ? fmt(r.cpc_medio) : '-'}</td>
                    <td>{r.estrategia_lance || '-'}</td>
                    <td className="num mono">{r.orcamento_diario > 0 ? fmt(r.orcamento_diario) : '-'}</td>
                    <td className="num mono">{r.valor_cpa > 0 ? fmt(r.valor_cpa) : '-'}</td>
                    <td className="num center fw-700 text-gold">{r.qtde_conversoes > 0 ? r.qtde_conversoes : '-'}</td>
                    <td className="num mono text-green">{r.brl_conversoes > 0 ? fmt(r.brl_conversoes) : '-'}</td>
                    <td className={`num mono fw-700 ${Number(r.saldo) >= 0 ? (Number(r.saldo) > 0 ? 'text-green' : '') : 'text-red'}`}>
                      {r.saldo !== 0 ? fmt(r.saldo) : '-'}
                    </td>
                    <td>{r.plataforma}</td>
                    <td className="text-muted">{r.dominio}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Paginação */}
        <div className="pagination">
          <span className="pagination-info">
            Mostrando {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, totalCount)} de {totalCount}
          </span>
          <div className="pagination-btns">
            <button className="page-btn" disabled={page === 0} onClick={() => setPage(0)}>«</button>
            <button className="page-btn" disabled={page === 0} onClick={() => setPage(p => p - 1)}>‹</button>
            <span className="pagination-info" style={{ padding: '6px 12px' }}>
              {page + 1} / {totalPages}
            </span>
            <button className="page-btn" disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}>›</button>
            <button className="page-btn" disabled={page >= totalPages - 1} onClick={() => setPage(totalPages - 1)}>»</button>
          </div>
        </div>
      </div>
    </div>
  );
}
