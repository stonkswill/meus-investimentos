/* Meus Investimentos, versão de navegador.
 *
 * A página (index.html) foi feita para rodar como artefato do Claude, que entrega a ela três serviços:
 * banco de dados, conectores (Google Sheets) e usuário. Este arquivo entrega os mesmos três aqui:
 *
 * - db:   seus dados ficam só neste navegador (localStorage), um registro por documento.
 *         Nada é enviado para servidor nenhum. Use Ajustes > Exportar backup para guardar uma cópia.
 * - mcp:  as cotações vêm da sua planilha Google (aba "cotacoes", com GOOGLEFINANCE), lida pela
 *         consulta pública do Google Sheets. A planilha precisa estar como "Qualquer pessoa com o link: Leitor".
 * - user: quem abre a página pode editar tudo.
 */
(function () {
  'use strict';
  const PREFIXO = 'meus-investimentos/v1/';
  const COLUNAS = ['chave', 'simbolo', 'preco', 'fech_ant', 'var_pct', 'max52', 'min52', 'hora', 'atraso', 'abertura', 'maxima', 'minima'];
  const M = { versao: 1, prefixo: PREFIXO };
  window.__CARTEIRA_MODELO = M;

  /* ---------- armazenamento local ---------- */
  const dados = {}; // dados[colecao][id] = documento
  let ls = null;
  try {
    ls = window.localStorage;
    const teste = PREFIXO + '__teste';
    ls.setItem(teste, '1'); ls.removeItem(teste);
    for (let k = 0; k < ls.length; k++) {
      const chave = ls.key(k);
      const p = partes(chave);
      if (!p) continue;
      try { (dados[p.col] = dados[p.col] || {})[p.id] = JSON.parse(ls.getItem(chave)); } catch (e) { /* registro corrompido: ignora */ }
    }
  } catch (e) { ls = null; }

  function partes(chave) {
    if (!chave || !chave.startsWith(PREFIXO)) return null;
    const resto = chave.slice(PREFIXO.length), i = resto.indexOf('/');
    if (i < 1 || i === resto.length - 1) return null;
    return { col: resto.slice(0, i), id: resto.slice(i + 1) };
  }
  const copia = (o) => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
  const ouvintes = {};
  const foto = (col) => ({
    docs: Object.entries(dados[col] || {}).map(([id, d]) => ({ id, exists: true, data: () => copia(d) })),
    metadata: { fromCache: false, hasPendingWrites: false },
  });
  const avisando = new Set();
  function avisar(col) {
    if (avisando.has(col)) return;
    avisando.add(col);
    setTimeout(() => {
      avisando.delete(col);
      for (const cb of ouvintes[col] || []) { try { cb(foto(col)); } catch (e) { console.error('Carteira, leitura:', e); } }
    }, 0);
  }
  function erro(code, msg) { const e = new Error(msg || code); e.code = code; return e; }
  function gravarLocal(col, id, doc) {
    const chave = PREFIXO + col + '/' + id;
    try {
      if (doc === undefined) ls.removeItem(chave); else ls.setItem(chave, JSON.stringify(doc));
    } catch (e) { throw erro('quota_exceeded', 'O armazenamento do navegador está cheio.'); }
    if (doc === undefined) { if (dados[col]) delete dados[col][id]; } else (dados[col] = dados[col] || {})[id] = doc;
    avisar(col);
  }
  // outra aba do navegador mudou os dados: atualiza esta também
  window.addEventListener('storage', (ev) => {
    if (ev.storageArea !== ls) return;
    if (ev.key === null) { location.reload(); return; }
    const p = partes(ev.key); if (!p) return;
    if (ev.newValue == null) { if (dados[p.col]) delete dados[p.col][p.id]; }
    else { try { (dados[p.col] = dados[p.col] || {})[p.id] = JSON.parse(ev.newValue); } catch (e) { return; } }
    avisar(p.col);
  });

  let seq = 0;
  const novoId = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);
  const db = {
    collection(col) {
      return {
        onSnapshot(cb) {
          (ouvintes[col] = ouvintes[col] || []).push(cb);
          setTimeout(() => cb(foto(col)), 0);
          return () => { ouvintes[col] = (ouvintes[col] || []).filter((x) => x !== cb); };
        },
        where(campo, op, valor) {
          const passa = (v) => (op === '==' ? v === valor : op === '!=' ? v !== valor : false);
          return { async get() { return { docs: foto(col).docs.filter((d) => passa((d.data() || {})[campo])) }; } };
        },
        doc(id) {
          const did = id || novoId();
          return {
            id: did,
            async get() { const d = (dados[col] || {})[did]; return { id: did, exists: d !== undefined, data: () => copia(d) }; },
            async set(obj) { gravarLocal(col, did, copia(obj)); },
            async update(obj) { gravarLocal(col, did, { ...((dados[col] || {})[did] || {}), ...copia(obj) }); },
            async delete() { gravarLocal(col, did, undefined); },
          };
        },
      };
    },
  };

  /* ---------- backup ---------- */
  M.disponivel = () => !!ls;
  M.exportar = () => ({ app: 'meus-investimentos', versao: M.versao, exportado_em: new Date().toISOString(), colecoes: copia(dados) });
  M.contar = () => Object.fromEntries(Object.entries(dados).map(([c, docs]) => [c, Object.keys(docs).length]));
  M.uso = () => {
    let n = 0;
    try { for (let k = 0; k < ls.length; k++) { const c = ls.key(k); if (c && c.startsWith(PREFIXO)) n += c.length + (ls.getItem(c) || '').length; } } catch (e) {}
    return n * 2; // o navegador guarda texto em UTF-16
  };
  function chavesDoApp() { const out = []; for (let k = 0; k < ls.length; k++) { const c = ls.key(k); if (c && c.startsWith(PREFIXO)) out.push(c); } return out; }
  M.apagarTudo = () => { for (const c of chavesDoApp()) ls.removeItem(c); };
  // troca tudo pelo conteúdo do backup; se faltar espaço no meio, volta ao que era
  M.importar = (colecoes) => {
    if (!colecoes || typeof colecoes !== 'object') throw erro('invalid_argument', 'Backup sem coleções.');
    const antes = copia(dados);
    const escrever = (cols) => { for (const [c, docs] of Object.entries(cols || {})) for (const [id, d] of Object.entries(docs || {})) if (d && typeof d === 'object') ls.setItem(PREFIXO + c + '/' + id, JSON.stringify(d)); };
    M.apagarTudo();
    try { escrever(colecoes); }
    catch (e) { M.apagarTudo(); try { escrever(antes); } catch (e2) {} throw erro('quota_exceeded', 'O backup não coube no armazenamento do navegador.'); }
  };

  /* ---------- cotações: planilha Google pública ---------- */
  function idPlanilha(texto) {
    const s = String(texto || '').trim();
    const m = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/);
    if (m) return m[1];
    return /^[a-zA-Z0-9_-]{20,}$/.test(s) ? s : '';
  }
  const gidDe = (texto) => { const m = String(texto || '').match(/[#&?]gid=(\d+)/); return m ? m[1] : ''; };
  const p2 = (n) => String(n).padStart(2, '0');
  // número de série do Sheets (dias desde 30/12/1899, no fuso da planilha) para AAAA-MM-DD HH:MM
  function serialParaTexto(n) {
    const d = new Date(Math.round((n - 25569) * 86400000));
    return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`;
  }
  function texto(c, k) {
    if (!c || c.v == null || c.v === '') return '';
    const v = c.v;
    if (k === 7) { // hora do último negócio
      if (typeof v === 'number') return serialParaTexto(v);
      const m = /^Date\((\d+),(\d+),(\d+)(?:,(\d+),(\d+)(?:,(\d+))?)?\)$/.exec(String(v));
      if (m) return `${m[1]}-${p2(Number(m[2]) + 1)}-${p2(m[3])} ${p2(m[4] || 0)}:${p2(m[5] || 0)}`;
      return String(v);
    }
    return typeof v === 'number' ? String(v) : String(v).trim();
  }
  // a chave sai da coluna B (BVMF:PETR4 vira PETR4), então as linhas não precisam casar com a coluna A
  function chaveDe(simbolo, coluna) {
    const s = String(simbolo || '').trim().toUpperCase();
    if (!s) return String(coluna || '').trim().toUpperCase();
    return s.startsWith('BVMF:') ? s.slice(5) : s;
  }
  async function consultar(id, alvo) {
    const url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:json&headers=1${alvo}`;
    let r;
    try { r = await fetch(url, { cache: 'no-store', credentials: 'omit' }); }
    catch (e) { throw erro('sem_acesso'); } // planilha privada: o Google manda para o login e o navegador bloqueia
    if (!r.ok) throw erro(r.status >= 500 ? 'server_unavailable' : 'sem_acesso');
    const t = await r.text(), i = t.indexOf('{'), j = t.lastIndexOf('}');
    if (i < 0 || j < i) throw erro('sem_acesso');
    try { return JSON.parse(t.slice(i, j + 1)); } catch (e) { throw erro('planilha_invalida'); }
  }
  M.idPlanilha = idPlanilha;
  M.lerCotacoes = async (link) => {
    const g = (dados.config || {}).geral || {};
    const fonte = link != null ? link : g.planilha;
    const id = idPlanilha(fonte);
    if (!id) throw erro('sem_planilha');
    const gid = gidDe(fonte);
    const resp = await consultar(id, gid ? `&gid=${gid}` : '&sheet=cotacoes');
    if (resp.status === 'error' || !resp.table || (resp.table.cols || []).length < 3) throw erro('planilha_invalida');
    const linhas = (resp.table.rows || []).map((row) => {
      const cs = row.c || [];
      const l = COLUNAS.map((_, k) => texto(cs[k], k));
      l[0] = chaveDe(l[1], l[0]);
      return l;
    }).filter((l) => l[0]);
    return { content: [], payload: { values: [COLUNAS, ...linhas] } };
  };

  const mcp = {
    async callTool(servidor, ferramenta) {
      if (ferramenta === 'get_values') return M.lerCotacoes();
      throw erro('nao_suportado', 'A versão de navegador só lê a planilha.');
    },
    watchTool(servidor, ferramenta, entrada, handler, opcoes) {
      let ativo = true, ultimo = Date.now();
      const ms = Math.max(60000, (opcoes && opcoes.refetchInterval) || 60000);
      const passo = () => {
        ultimo = Date.now();
        M.lerCotacoes()
          .then((res) => { if (ativo) handler({ type: 'data', result: res }); })
          .catch((e) => { if (ativo) handler({ type: 'error', error: { code: e.code || 'server_unavailable', message: String(e.message || e), retryable: true } }); });
      };
      const id = setInterval(passo, ms);
      // voltou para a aba depois de um tempo: atualiza na hora
      const vis = () => { if (document.visibilityState === 'visible' && Date.now() - ultimo > ms) passo(); };
      document.addEventListener('visibilitychange', vis);
      return () => { ativo = false; clearInterval(id); document.removeEventListener('visibilitychange', vis); };
    },
    async invalidate() {},
  };

  const user = { canEdit: async () => true, isOwner: () => true, can: async () => true };

  window.claude = {
    use: async (nome) => (nome === 'db' ? (ls ? db : null) : nome === 'user' ? user : nome === 'mcp' ? mcp : null),
  };
})();
