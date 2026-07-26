import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

function fmt(v) {
  return Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const PAGE_SIZE = 50;

export default function Produtos() {
  const [produtos, setProdutos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [filterNome, setFilterNome] = useState('');
  const [filterPlat, setFilterPlat] = useState('');
  const [filterRodar, setFilterRodar] = useState('');
  const [plataformas, setPlataformas] = useState([]);
  const [rodarOpts, setRodarOpts] = useState([]);

  useEffect(() => {
    loadFilters();
  }, []);

  useEffect(() => {
    loadData();
  }, [page, filterNome, filterPlat, filterRodar]);

  async function loadFilters() {
    const { data } = await supabase.from('produtos_catalogo').select('plataforma, rodar');
    if (data) {
      setPlataformas([...new Set(data.map(p => p.plataforma).filter(Boolean))].sort());
      setRodarOpts([...new Set(data.map(p => p.rodar).filter(Boolean))].sort());
    }
  }

  async function loadData() {
    setLoading(true);
    let query = supabase.from('produtos_catalogo').select('*', { count: 'exact' });

    if (filterNome) query = query.ilike('nome', `%${filterNome}%`);
    if (filterPlat) query = query.eq('plataforma', filterPlat);
    if (filterRodar) query = query.eq('rodar', filterRodar);

    query = query.order('cod', { ascending: false })
                 .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

    const { data, count } = await query;
    if (data) setProdutos(data);
    if (count !== null) setTotalCount(count);
    setLoading(false);
  }

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  return (
    <div>
      {/* Filtros */}
      <div className="section" style={{ marginBottom: 16 }}>
        <div className="table-controls">
          <input
            className="filter-input"
            placeholder="🔍 Buscar produto..."
            value={filterNome}
            onChange={e => { setFilterNome(e.target.value); setPage(0); }}
          />

          <select className="filter-select" value={filterPlat} onChange={e => { setFilterPlat(e.target.value); setPage(0); }}>
            <option value="">Todas Plataformas</option>
            {plataformas.map(p => <option key={p} value={p}>{p}</option>)}
          </select>

          <select className="filter-select" value={filterRodar} onChange={e => { setFilterRodar(e.target.value); setPage(0); }}>
            <option value="">Todos Status</option>
            {rodarOpts.map(r => <option key={r} value={r}>{r}</option>)}
          </select>

          <span className="pagination-info" style={{ marginLeft: 'auto' }}>
            {totalCount} produtos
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
                <th>Produto</th>
                <th>Plataforma</th>
                <th>Status</th>
                <th className="num">Comissão US$</th>
                <th className="num">Comissão R$</th>
                <th className="num">Pesquisa/Mês</th>
                <th className="num">% 3M</th>
                <th className="num">% YxY</th>
                <th className="num">CPC Mín</th>
                <th className="num">CPC Máx</th>
                <th>Trends</th>
                <th>Obs</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={13} className="center" style={{padding:40}}>Carregando...</td></tr>
              ) : produtos.length === 0 ? (
                <tr><td colSpan={13} className="center" style={{padding:40, color:'var(--text-muted)'}}>Nenhum produto encontrado</td></tr>
              ) : produtos.map(p => {
                const trendColor = (p.trends || '').toLowerCase().includes('excelente') ? 'text-green'
                  : (p.trends || '').toLowerCase().includes('cresci') ? 'text-cyan'
                  : (p.trends || '').toLowerCase().includes('queda') ? 'text-red'
                  : '';
                return (
                  <tr key={p.id}>
                    <td className="mono">{p.cod}</td>
                    <td className="fw-700">{p.nome}</td>
                    <td>{p.plataforma}</td>
                    <td>
                      {p.rodar && (
                        <span className={`status-pill ${
                          p.rodar.toLowerCase().includes('testa') ? 'st-ativa' :
                          p.rodar.toLowerCase().includes('não') ? 'st-pausada' : ''
                        }`}>
                          <span className="dot"></span>
                          {p.rodar}
                        </span>
                      )}
                    </td>
                    <td className="num mono">US$ {fmt(p.comissao_usd)}</td>
                    <td className="num mono">R$ {fmt(p.comissao_brl)}</td>
                    <td className="num mono">{p.pesquisa_mes ? p.pesquisa_mes.toLocaleString('pt-BR') : '-'}</td>
                    <td className="num mono">{p.pct_3m ? (Number(p.pct_3m)*100).toFixed(0) + '%' : '-'}</td>
                    <td className="num mono">{p.pct_yxy ? (Number(p.pct_yxy)*100).toFixed(0) + '%' : '-'}</td>
                    <td className="num mono">{p.cpc_min ? 'R$ ' + fmt(p.cpc_min) : '-'}</td>
                    <td className="num mono">{p.cpc_max ? 'R$ ' + fmt(p.cpc_max) : '-'}</td>
                    <td className={trendColor}>{p.trends || '-'}</td>
                    <td className="text-muted" style={{maxWidth:200,overflow:'hidden',textOverflow:'ellipsis'}} title={p.obs}>{p.obs || '-'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="pagination">
          <span className="pagination-info">
            {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, totalCount)} de {totalCount}
          </span>
          <div className="pagination-btns">
            <button className="page-btn" disabled={page === 0} onClick={() => setPage(0)}>«</button>
            <button className="page-btn" disabled={page === 0} onClick={() => setPage(p => p - 1)}>‹</button>
            <span className="pagination-info" style={{ padding: '6px 12px' }}>{page + 1} / {totalPages}</span>
            <button className="page-btn" disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}>›</button>
            <button className="page-btn" disabled={page >= totalPages - 1} onClick={() => setPage(totalPages - 1)}>»</button>
          </div>
        </div>
      </div>
    </div>
  );
}
