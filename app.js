// EV Textil — tela, login e gravação no Supabase.
(function () {
  const C = window.EVCalc;
  const sb = window.supabase.createClient(window.EV_CONFIG.supabaseUrl, window.EV_CONFIG.supabaseKey);
  const $ = id => document.getElementById(id);
  const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const NUM = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
  const brl = v => BRL.format(Number(v) || 0);
  const r2 = C.r2;
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const mesLabel = m => { const p = String(m).split('-'); return p.length < 2 ? '—' : MESES[+p[1] - 1] + '/' + p[0].slice(2); };
  const dataBR = s => { const p = String(s || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(s || ''); };
  const hoje = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const num = id => { const v = parseFloat($(id).value); return isFinite(v) ? v : 0; };
  const ord = (a, b) => String(b.data).localeCompare(String(a.data)) || String(b.criado_em || '').localeCompare(String(a.criado_em || ''));
  const SITE = location.origin + location.pathname;

  const S = { user: null, compras: [], vendas: [], pagamentos: [], investimentos: [], meta: 20, mes: '', filtro: '' };

  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 5000);
  }
  function falhou(err) { console.error(err); toast('Não foi possível salvar: ' + (err && err.message ? err.message : 'erro de conexão') + '.'); }

  // ---------- Telas ----------
  function mostrar(tela) {
    ['tela-login', 'tela-senha', 'tela-app'].forEach(id => { $(id).hidden = id !== tela; });
  }

  // ---------- Login ----------
  let modoCriar = false;
  function atualizarModo() {
    $('login-titulo').textContent = modoCriar ? 'Criar conta' : 'Entrar';
    $('l-btn').textContent = modoCriar ? 'Criar conta' : 'Entrar';
    $('l-trocar').textContent = modoCriar ? 'Já tenho conta. Entrar' : 'Primeiro acesso? Criar conta';
    $('l-senha').autocomplete = modoCriar ? 'new-password' : 'current-password';
    $('l-erro').hidden = true; $('l-ok').hidden = true;
  }
  $('l-trocar').addEventListener('click', () => { modoCriar = !modoCriar; atualizarModo(); });
  function msgErro(e) {
    const m = String(e && e.message || '');
    if (/Invalid login/i.test(m)) return 'E-mail ou senha incorretos.';
    if (/Email not confirmed/i.test(m)) return 'Confirme seu e-mail antes de entrar (veja a caixa de entrada e o spam).';
    if (/already registered/i.test(m)) return 'Este e-mail já tem conta. Use Entrar.';
    if (/Signups not allowed/i.test(m)) return 'Não é possível criar contas novas aqui. Use Entrar com o seu e-mail já cadastrado.';
    if (/rate limit/i.test(m)) return 'Muitas tentativas. Espere alguns minutos e tente de novo.';
    if (/at least 6/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
    return m || 'Erro de conexão. Tente de novo.';
  }
  $('f-login').addEventListener('submit', async e => {
    e.preventDefault();
    const email = $('l-email').value.trim(), senha = $('l-senha').value;
    $('l-erro').hidden = true; $('l-ok').hidden = true; $('l-btn').disabled = true;
    try {
      if (modoCriar) {
        const { data, error } = await sb.auth.signUp({ email, password: senha, options: { emailRedirectTo: SITE } });
        if (error) throw error;
        if (!data.session) { $('l-ok').textContent = 'Conta criada. Enviamos um e-mail de confirmação: abra o link e depois entre aqui.'; $('l-ok').hidden = false; modoCriar = false; $('login-titulo').textContent = 'Entrar'; $('l-btn').textContent = 'Entrar'; $('l-trocar').textContent = 'Primeiro acesso? Criar conta'; }
      } else {
        const { error } = await sb.auth.signInWithPassword({ email, password: senha });
        if (error) throw error;
      }
    } catch (err) { $('l-erro').textContent = msgErro(err); $('l-erro').hidden = false; }
    $('l-btn').disabled = false;
  });
  $('l-esqueci').addEventListener('click', async () => {
    const email = $('l-email').value.trim();
    $('l-erro').hidden = true; $('l-ok').hidden = true;
    if (!email) { $('l-erro').textContent = 'Digite seu e-mail acima e toque de novo em Esqueci a senha.'; $('l-erro').hidden = false; return; }
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: SITE });
    if (error) { $('l-erro').textContent = msgErro(error); $('l-erro').hidden = false; return; }
    $('l-ok').textContent = 'Se o e-mail tiver conta, enviamos um link para criar uma nova senha.'; $('l-ok').hidden = false;
  });
  $('f-senha').addEventListener('submit', async e => {
    e.preventDefault();
    const { error } = await sb.auth.updateUser({ password: $('ns-senha').value });
    if (error) { $('ns-erro').textContent = msgErro(error); $('ns-erro').hidden = false; return; }
    history.replaceState(null, '', SITE);
    entrar();
  });
  $('sair').addEventListener('click', async () => { await sb.auth.signOut(); });
  $('trocar-senha').addEventListener('click', () => { $('f-trocar').hidden = !$('f-trocar').hidden; $('t-erro').hidden = true; $('t-ok').hidden = true; });
  $('t-cancelar').addEventListener('click', () => { $('f-trocar').hidden = true; $('t-senha').value = ''; $('t-senha2').value = ''; });
  $('f-trocar').addEventListener('submit', async e => {
    e.preventDefault();
    const a = $('t-senha').value, b = $('t-senha2').value;
    $('t-erro').hidden = true; $('t-ok').hidden = true;
    if (a.length < 6) { $('t-erro').textContent = 'A senha precisa ter pelo menos 6 caracteres.'; $('t-erro').hidden = false; return; }
    if (a !== b) { $('t-erro').textContent = 'As duas senhas não são iguais.'; $('t-erro').hidden = false; return; }
    const { error } = await sb.auth.updateUser({ password: a });
    if (error) { $('t-erro').textContent = msgErro(error); $('t-erro').hidden = false; return; }
    $('t-senha').value = ''; $('t-senha2').value = ''; $('t-ok').hidden = false;
  });

  let recuperando = false;
  sb.auth.onAuthStateChange((evento, sessao) => {
    if (evento === 'PASSWORD_RECOVERY') { recuperando = true; mostrar('tela-senha'); return; }
    if (recuperando && sessao) return;
    if (sessao && sessao.user) { if (!S.user || S.user.id !== sessao.user.id) { S.user = sessao.user; entrar(); } }
    else { S.user = null; S.compras = []; S.vendas = []; S.pagamentos = []; mostrar('tela-login'); atualizarModo(); }
  });

  // ---------- Dados ----------
  async function carregar() {
    const [c, v, p, cfg, inv] = await Promise.all([
      sb.from('ev_compras').select('*'),
      sb.from('ev_vendas').select('*'),
      sb.from('ev_pagamentos').select('*'),
      sb.from('ev_config').select('*').maybeSingle(),
      sb.from('ev_investimentos').select('*')
    ]);
    const erro = c.error || v.error || p.error || cfg.error || inv.error;
    if (erro) { toast('Não foi possível carregar os dados: ' + erro.message); return; }
    S.compras = c.data.map(numeros); S.vendas = v.data.map(numeros); S.pagamentos = p.data.map(numeros);
    S.meta = cfg.data ? Number(cfg.data.meta_margem) : 20;
    S.investimentos = inv.data.map(numeros);
    render();
  }
  // O Supabase devolve números "numeric" como texto: converte.
  function numeros(r) {
    const o = { ...r };
    ['preco_kg', 'qtd_kg', 'frete', 'nota_fiscal', 'valor_produto', 'custo_total', 'total', 'valor'].forEach(k => { if (o[k] != null) o[k] = Number(o[k]); });
    return o;
  }
  async function entrar() {
    recuperando = false;
    mostrar('tela-app');
    $('quem').textContent = S.user.email || '';
    atualizarDatas(true);
    await carregar();
  }
  async function inserir(tabela, row) {
    const { data, error } = await sb.from(tabela).insert(row).select().single();
    if (error) { falhou(error); return null; }
    return numeros(data);
  }
  async function apagar(tabela, id) {
    const { error } = await sb.from(tabela).delete().eq('id', id);
    if (error) { falhou(error); return false; }
    return true;
  }

  // ---------- Formulários ----------
  function totCompra() { const v = r2(num('c-preco') * num('c-qtd')); $('c-valor').value = brl(v); $('c-custo').value = brl(v + r2(num('c-frete')) + r2(num('c-nf'))); }
  function totVenda() { $('v-total').value = brl(r2(num('v-qtd') * num('v-preco'))); }
  ['c-preco', 'c-qtd', 'c-frete', 'c-nf'].forEach(i => $(i).addEventListener('input', totCompra));
  ['v-qtd', 'v-preco'].forEach(i => $(i).addEventListener('input', totVenda));
  totCompra(); totVenda();

  // Datas sempre no dia de hoje: atualiza ao abrir, ao voltar para o app, a cada minuto e depois de cada lançamento.
  // Uma data que a pessoa trocou de propósito não é sobrescrita.
  const CAMPOS_DATA = ['c-data', 'v-data', 'p-data', 'i-data'];
  let dataAuto = '';
  function atualizarDatas(forcar) {
    const h = hoje();
    CAMPOS_DATA.forEach(id => {
      const el = $(id);
      if (id === 'i-data' && S.editInv) return;
      if (forcar || !el.value || el.value === dataAuto) el.value = h;
    });
    dataAuto = h;
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) atualizarDatas(false); });
  window.addEventListener('focus', () => atualizarDatas(false));
  window.addEventListener('pageshow', () => atualizarDatas(false));
  setInterval(() => atualizarDatas(false), 60000);

  $('f-compra').addEventListener('submit', async e => {
    e.preventDefault();
    const produto = $('c-produto').value.trim(), preco = num('c-preco'), qtd = num('c-qtd');
    const ok = !!produto && preco > 0 && qtd > 0; $('e-compra').hidden = ok; if (!ok) return;
    const novo = await inserir('ev_compras', { data: $('c-data').value || hoje(), produto, descricao: $('c-desc').value.trim(), preco_kg: r2(preco), qtd_kg: r2(qtd), frete: r2(num('c-frete')), nota_fiscal: r2(num('c-nf')) });
    if (!novo) return;
    S.compras.push(novo);
    ['c-produto', 'c-desc', 'c-preco', 'c-qtd'].forEach(i => { $(i).value = ''; }); $('c-frete').value = '0'; $('c-nf').value = '0'; $('c-data').value = hoje(); totCompra();
    render();
  });

  $('f-venda').addEventListener('submit', async e => {
    e.preventDefault();
    const produto = $('v-produto').value, cliente = $('v-cliente').value.trim(), preco = num('v-preco'), qtd = num('v-qtd'), pag = $('v-pag').value, data = $('v-data').value || hoje();
    $('e-venda').textContent = 'Escolha o produto e preencha cliente, quantidade e preço por kg (maiores que zero).';
    const ok = !!produto && !!cliente && preco > 0 && qtd > 0; $('e-venda').hidden = ok; if (!ok) return;
    const prazo = prazoDias();
    if (temPrazoPag(pag) && !prazo) { $('e-venda').textContent = 'Escolha o prazo ou informe quantos dias (1 a 365).'; $('e-venda').hidden = false; return; }
    const venda = await inserir('ev_vendas', { data, produto, cliente, pagamento: pag, prazo_dias: temPrazoPag(pag) ? prazo : null, qtd_kg: r2(qtd), preco_kg: r2(preco) });
    if (!venda) return;
    S.vendas.push(venda);
    if (pagoNaHora(pag)) {
      const p = await inserir('ev_pagamentos', { data, cliente, forma: pag, valor: venda.total, obs: 'Pago na venda', venda_id: venda.id });
      if (p) S.pagamentos.push(p);
    }
    ['v-cliente', 'v-qtd', 'v-preco'].forEach(i => { $(i).value = ''; }); $('v-data').value = hoje(); totVenda();
    render();
  });

  // Prazo da venda: aparece quando o pagamento é A prazo ou Cheque; o vencimento é calculado sozinho.
  // Dinheiro e Pix já entram como pagos; Cheque e A prazo têm prazo e vencimento. ("À vista" é das vendas antigas.)
  function pagoNaHora(pag) { return pag === 'Dinheiro' || pag === 'Pix' || pag === 'À vista'; }
  function temPrazoPag(pag) { return pag === 'Cheque' || pag === 'A prazo'; }
  function prazoDias() {
    if ($('v-prazo').value !== 'outro') return Number($('v-prazo').value);
    const d = Math.round(num('v-prazo-dias'));
    return d >= 1 && d <= 365 ? d : 0;
  }
  function updPrazo() {
    const temPrazo = temPrazoPag($('v-pag').value);
    $('v-prazo-box').hidden = !temPrazo;
    $('v-prazo-outro-box').hidden = !temPrazo || $('v-prazo').value !== 'outro';
    $('v-venc-box').hidden = !temPrazo;
    const dias = prazoDias();
    $('v-venc').value = temPrazo && dias ? dataBR(C.vencimento({ data: $('v-data').value || hoje(), prazo_dias: dias })) : '';
  }
  ['v-pag', 'v-prazo', 'v-data'].forEach(i => $(i).addEventListener('change', updPrazo));
  $('v-prazo-dias').addEventListener('input', updPrazo);
  updPrazo();

  function updPag() {
    const c = $('p-cliente').value;
    if (!c) { $('p-saldo').value = ''; $('p-apos').value = ''; return; }
    const x = C.saldos(S.vendas, S.pagamentos, hoje()).find(y => y.cliente === c);
    const s = x ? x.saldo : 0;
    $('p-saldo').value = brl(s); $('p-apos').value = brl(r2(s - num('p-valor')));
  }
  $('p-valor').addEventListener('input', updPag);
  $('p-cliente').addEventListener('change', updPag);
  $('f-pag').addEventListener('submit', async e => {
    e.preventDefault();
    const cliente = $('p-cliente').value, valor = num('p-valor');
    const ok = !!cliente && valor > 0; $('e-pag').hidden = ok; if (!ok) return;
    const p = await inserir('ev_pagamentos', { data: $('p-data').value || hoje(), cliente, forma: $('p-forma').value, valor: r2(valor), obs: $('p-obs').value.trim() });
    if (!p) return;
    S.pagamentos.push(p);
    $('p-valor').value = ''; $('p-obs').value = ''; $('p-data').value = hoje();
    render();
  });
  $('h-cliente').addEventListener('change', () => { S.filtro = $('h-cliente').value; render(); });
  $('sel-mes').addEventListener('change', () => { S.mes = $('sel-mes').value; render(); });
  $('meta').addEventListener('change', async () => {
    const v = parseFloat($('meta').value); if (!isFinite(v) || v < 0 || v > 100) return;
    const { error } = await sb.from('ev_config').upsert({ user_id: S.user.id, meta_margem: v });
    if (error) { falhou(error); return; }
    S.meta = v; render();
  });

  const TIPOS_BASE = ['Malha', 'Produtos', 'Outros'];
  const NOVO_TIPO = '__novo__';
  function tiposInv() {
    const extras = [...new Set(S.investimentos.map(x => String(x.tipo || '').trim()).filter(t => t && !TIPOS_BASE.includes(t)))].sort((a, b) => a.localeCompare(b));
    return [...TIPOS_BASE.slice(0, 2), ...extras, 'Outros'];
  }
  function updTipo() {
    const v = $('i-tipo').value;
    $('i-novo-box').hidden = v !== NOVO_TIPO;
    $('i-aviso-malha').hidden = v !== 'Malha';
  }
  $('i-tipo').addEventListener('change', () => { updTipo(); if ($('i-tipo').value === NOVO_TIPO) $('i-novo').focus(); });
  $('f-inv').addEventListener('submit', async e => {
    e.preventDefault();
    const valor = num('i-valor');
    const tipo = $('i-tipo').value === NOVO_TIPO ? $('i-novo').value.trim() : $('i-tipo').value;
    const ok = valor > 0 && !!tipo; $('e-inv').hidden = ok; if (!ok) return;
    const row = { data: $('i-data').value || hoje(), tipo, valor: r2(valor), descricao: $('i-desc').value.trim() };
    if (S.editInv) {
      const { data, error } = await sb.from('ev_investimentos').update(row).eq('id', S.editInv).select().single();
      if (error) { falhou(error); return; }
      const alt = numeros(data);
      S.investimentos = S.investimentos.map(x => (x.id === alt.id ? alt : x));
      sairEdicaoInv();
    } else {
      const novo = await inserir('ev_investimentos', row);
      if (!novo) return;
      S.investimentos.push(novo);
      $('i-valor').value = ''; $('i-desc').value = ''; $('i-novo').value = ''; $('i-data').value = hoje();
    }
    render();
    $('i-tipo').value = tipo; updTipo();
  });
  function editarInv(r) {
    S.editInv = r.id; S.apagarInv = null;
    $('i-data').value = r.data; $('i-valor').value = r.valor; $('i-desc').value = r.descricao || ''; $('i-novo').value = '';
    render();
    $('i-tipo').value = r.tipo || 'Outros'; updTipo();
    $('i-btn').textContent = 'Salvar alteração'; $('i-cancelar').hidden = false; $('i-editando').hidden = false;
    $('f-inv').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function sairEdicaoInv() {
    S.editInv = null;
    $('i-btn').textContent = 'Adicionar investimento'; $('i-cancelar').hidden = true; $('i-editando').hidden = true;
    $('i-valor').value = ''; $('i-desc').value = ''; $('i-novo').value = ''; $('i-data').value = hoje(); $('e-inv').hidden = true;
  }
  $('i-cancelar').addEventListener('click', () => { sairEdicaoInv(); render(); });

  // ---------- Desenho ----------
  function linha(tb, cells, onDel, extra) {
    const tr = document.createElement('tr');
    cells.forEach(c => { const td = document.createElement('td'); td.textContent = c.t; if (c.n) td.className = 'n'; if (c.cls) td.className = c.cls; tr.appendChild(td); });
    if (onDel !== undefined) {
      const td = document.createElement('td');
      if (onDel) { const b = document.createElement('button'); b.type = 'button'; b.className = 'del'; b.textContent = '×'; b.setAttribute('aria-label', 'Excluir linha'); b.addEventListener('click', onDel); td.appendChild(b); }
      tr.appendChild(td);
    }
    if (extra) extra(tr);
    tb.appendChild(tr);
  }
  function preencherSelect(sel, valores, vazio, primeiro) {
    const atual = sel.value;
    sel.replaceChildren();
    if (primeiro) sel.appendChild(new Option(primeiro[0], primeiro[1]));
    if (!valores.length && vazio) sel.appendChild(new Option(vazio, ''));
    valores.forEach(v => sel.appendChild(new Option(v.label || v, v.value != null ? v.value : v)));
    const vals = valores.map(v => (v.value != null ? v.value : v));
    if (vals.includes(atual) || (primeiro && atual === primeiro[1])) sel.value = atual;
    sel.disabled = !valores.length && !primeiro;
  }

  function render() {
    updPrazo();
    // Compras
    const tbc = $('tb-compras'); tbc.replaceChildren();
    $('vazio-compras').hidden = S.compras.length > 0;
    [...S.compras].sort(ord).forEach(r => linha(tbc, [
      { t: dataBR(r.data) }, { t: r.produto }, { t: r.descricao || '—' }, { t: brl(r.preco_kg), n: 1 }, { t: NUM.format(r.qtd_kg), n: 1 },
      { t: brl(r.valor_produto), n: 1 }, { t: brl(r.frete), n: 1 }, { t: brl(r.nota_fiscal), n: 1 }, { t: brl(r.custo_total), n: 1 }
    ], async () => { if (await apagar('ev_compras', r.id)) { S.compras = S.compras.filter(x => x.id !== r.id); render(); } }));
    preencherSelect($('v-produto'), [...new Set(S.compras.map(r => r.produto))].sort(), 'Cadastre uma compra primeiro');

    // Vendas
    const tbv = $('tb-vendas'); tbv.replaceChildren();
    $('vazio-vendas').hidden = S.vendas.length > 0;
    [...S.vendas].sort(ord).forEach(r => linha(tbv, [
      { t: dataBR(r.data) }, { t: r.cliente }, { t: r.produto }, { t: r.pagamento + (r.prazo_dias ? ' · ' + r.prazo_dias + ' dias' : '') }, { t: r.prazo_dias ? dataBR(C.vencimento(r)) : '—' }, { t: NUM.format(r.qtd_kg), n: 1 }, { t: brl(r.preco_kg), n: 1 }, { t: brl(r.total), n: 1 }
    ], async () => { if (await apagar('ev_vendas', r.id)) { S.vendas = S.vendas.filter(x => x.id !== r.id); S.pagamentos = S.pagamentos.filter(p => p.venda_id !== r.id); render(); } }));

    // Estoque
    const E = C.estoque(S.compras, S.vendas);
    const kgTxt = v => NUM.format(v) + ' kg';
    $('k-est-kg').textContent = kgTxt(E.kg); $('k-est-valor').textContent = brl(E.valor);
    $('tf-estoque').hidden = !E.produtos.length;
    const tbe = $('tb-estoque'); tbe.replaceChildren();
    $('vazio-estoque').hidden = E.produtos.length > 0;
    E.produtos.forEach(r => linha(tbe, [
      { t: r.produto }, { t: NUM.format(r.estoque_kg), n: 1, cls: r.estoque_kg < 0 ? 'n neg' : '' }, { t: brl(r.valor_estoque), n: 1 },
      { t: r.situacao, cls: r.situacao === 'Conferir' ? 'st-aberto' : (r.situacao === 'Esgotado' ? 'st-esgotado' : 'st-quitado') },
      { t: NUM.format(r.comprado_kg), n: 1 }, { t: NUM.format(r.vendido_kg), n: 1 }, { t: brl(r.custo_kg), n: 1 }
    ]));
    const av = $('est-aviso');
    av.hidden = !E.conferir;
    const confNomes = E.produtos.filter(x => x.situacao === 'Conferir').map(x => x.produto);
    av.textContent = E.conferir ? 'Conferir: ' + confNomes.join(', ') + (confNomes.length > 1 ? ' saíram' : ' saiu') + ' mais do que entrou. Veja se falta cadastrar alguma compra ou se alguma venda foi lançada com kg ou produto errado.' : '';

    // Saldos
    const sal = C.saldos(S.vendas, S.pagamentos, hoje());
    const clientes = sal.map(x => x.cliente).sort((a, b) => a.localeCompare(b));
    const dl = $('lista-clientes'); dl.replaceChildren(...clientes.map(c => new Option(c)));
    preencherSelect($('p-cliente'), clientes, 'Registre uma venda primeiro');
    if (!clientes.includes(S.filtro)) S.filtro = '';
    preencherSelect($('h-cliente'), clientes, null, ['Todos os clientes', '']);
    $('h-cliente').value = S.filtro;
    const ab = C.aberto(sal);
    $('k-receber').textContent = brl(ab.total); $('k-nclientes').textContent = String(ab.clientes);
    $('k-pago').textContent = brl(r2(S.pagamentos.reduce((s, p) => s + (Number(p.valor) || 0), 0)));
    const tbs = $('tb-saldos'); tbs.replaceChildren();
    $('vazio-saldos').hidden = sal.length > 0;
    sal.forEach(r => linha(tbs, [
      { t: r.cliente }, { t: brl(r.comprado), n: 1 }, { t: brl(r.pago), n: 1 }, { t: brl(r.saldo), n: 1 },
      { t: r.situacao, cls: r.situacao === 'Em aberto' ? 'st-aberto' : (r.situacao === 'Crédito' ? 'st-credito' : 'st-quitado') },
      { t: r.proximo_vencimento ? dataBR(r.proximo_vencimento) + (r.vencido ? ' · vencido' : '') : '—', cls: r.vencido ? 'st-aberto' : '' },
      { t: r.ultimo_pagamento ? dataBR(r.ultimo_pagamento) : '—' }
    ], undefined, tr => {
      tr.className = 'click' + (S.filtro === r.cliente ? ' sel' : '');
      tr.addEventListener('click', () => { S.filtro = S.filtro === r.cliente ? '' : r.cliente; if (S.filtro) $('p-cliente').value = S.filtro; render(); });
    }));
    updPag();

    // Histórico
    const tbp = $('tb-pag'); tbp.replaceChildren();
    const pags = S.pagamentos.filter(p => !S.filtro || String(p.cliente).trim() === S.filtro);
    $('vazio-pag').hidden = pags.length > 0;
    [...pags].sort(ord).forEach(r => linha(tbp, [
      { t: dataBR(r.data) }, { t: r.cliente }, { t: r.forma }, { t: brl(r.valor), n: 1 }, { t: r.obs || '—' }
    ], async () => { if (await apagar('ev_pagamentos', r.id)) { S.pagamentos = S.pagamentos.filter(x => x.id !== r.id); render(); } }));

    // Investimentos
    const tbi = $('tb-inv'); tbi.replaceChildren();
    $('vazio-inv').hidden = S.investimentos.length > 0;
    $('n-inv').textContent = String(S.investimentos.length);
    const selT = $('i-tipo'); const atualT = selT.value;
    selT.replaceChildren(...tiposInv().map(t => new Option(t, t)), new Option('+ Adicionar novo tipo...', NOVO_TIPO));
    selT.value = atualT && [...selT.options].some(o => o.value === atualT) ? atualT : 'Malha';
    updTipo();
    [...S.investimentos].sort(ord).forEach(r => linha(tbi, [
      { t: dataBR(r.data) }, { t: r.tipo || 'Outros' }, { t: brl(r.valor), n: 1 }, { t: r.descricao || '—' }
    ], undefined, tr => {
      if (S.editInv === r.id) tr.className = 'sel';
      const td = document.createElement('td'); td.className = 'acoes';
      const bE = document.createElement('button'); bE.type = 'button'; bE.className = 'mini'; bE.textContent = 'Editar';
      bE.addEventListener('click', () => editarInv(r));
      const confirmando = S.apagarInv === r.id;
      const bA = document.createElement('button'); bA.type = 'button'; bA.className = 'mini' + (confirmando ? ' perigo' : '');
      bA.textContent = confirmando ? 'Confirmar exclusão' : 'Apagar';
      bA.addEventListener('click', async () => {
        if (!confirmando) { S.apagarInv = r.id; render(); clearTimeout(S.tApagar); S.tApagar = setTimeout(() => { if (S.apagarInv === r.id) { S.apagarInv = null; render(); } }, 5000); return; }
        S.apagarInv = null;
        if (await apagar('ev_investimentos', r.id)) { S.investimentos = S.investimentos.filter(x => x.id !== r.id); if (S.editInv === r.id) sairEdicaoInv(); }
        render();
      });
      td.append(bE, bA); tr.appendChild(td);
    }));
    const invCompras = r2(S.compras.reduce((s, x) => s + (Number(x.custo_total) || 0), 0));
    const invOutros = r2(S.investimentos.reduce((s, x) => s + (Number(x.valor) || 0), 0));
    $('k-inv-compras').textContent = brl(invCompras);
    $('k-inv-outros').textContent = brl(invOutros);
    $('k-investido').textContent = brl(r2(invCompras + invOutros));

    // Visão geral e comparativo
    const G = C.geral(S.compras, S.vendas, S.investimentos);
    const putG = (id, txt, neg) => { const el = $(id); el.textContent = txt; el.classList.toggle('neg', !!neg); };
    putG('g-fat', brl(G.fat));
    putG('g-lucro', brl(G.lucro), G.lucro < 0); putG('g-margem', NUM.format(G.margem) + '%', G.margem < 0);
    const frase = $('v-frase'); frase.replaceChildren();
    const fb = t => { const b = document.createElement('b'); b.textContent = t; return b; };
    if (G.inv > 0 || G.fat > 0) {
      frase.append('A loja já faturou ', fb(brl(G.fat)), ' e teve ', fb(brl(G.lucro)), ' de lucro. ');
      if (G.inv > 0) frase.append('O faturado equivale a ', fb(Math.round(G.cobertura) + '%'), ' de tudo o que foi investido (', fb(brl(G.inv)), ').');
    } else frase.textContent = 'Cadastre a primeira compra e a primeira venda para ver o resumo da loja.';
    const mx = Math.max(G.inv, G.fat, 1);
    $('c-bar-inv').style.width = (G.inv / mx * 100) + '%'; $('c-bar-fat').style.width = (G.fat / mx * 100) + '%';
    $('c-inv').textContent = brl(G.inv); $('c-fat').textContent = brl(G.fat);
    const sd = C.saude(G); const cs = $('c-saude'); cs.className = 'saude' + (sd.nivel ? ' ' + sd.nivel : ''); cs.textContent = sd.titulo;
    const ct = $('c-texto'); ct.replaceChildren();
    if (G.inv > 0) {
      const falta = r2(G.inv - G.fat);
      ct.append('O faturado cobre ', fb(Math.round(G.cobertura) + '%'), ' do investido. ');
      if (falta > 0) ct.append('Faltam ', fb(brl(falta)), ' em vendas para alcançar o valor investido. ');
      else ct.append('As vendas já superaram o investido em ', fb(brl(-falta)), '. ');
      ct.append('Retorno sobre o investimento até agora: ', fb(Math.round(G.roi) + '%'), ' (lucro ÷ investido).');
    }
    // Só mostra a conta compras = vendido + estoque quando ela fecha (sem produto em "Conferir").
    const ce = $('c-estoque'); ce.replaceChildren(); ce.hidden = !(E.compras > 0) || E.conferir > 0;
    if (!ce.hidden) {
      ce.append('Das compras de malha (', fb(brl(E.compras)), '), ', fb(brl(E.custoVendido)), ' já viraram vendas (custo da malha vendida) e ', fb(brl(E.valor)), ' ainda estão parados em estoque.');
      if (G.fat < G.inv) ce.append(' Por isso o faturado ainda está abaixo do investido.');
    }
    $('n-compras').textContent = String(S.compras.length); $('n-vendas').textContent = String(S.vendas.length); $('n-pag').textContent = String(S.pagamentos.length);

    // Resultado
    const men = C.mensal(S.compras, S.vendas);
    const lista = [...men].reverse().map(x => ({ value: x.mes, label: mesLabel(x.mes) }));
    preencherSelect($('sel-mes'), lista, 'Sem vendas');
    const res = C.resumo(men, S.mes, S.meta);
    if (res.mes) $('sel-mes').value = res.mes;
    if (document.activeElement !== $('meta')) $('meta').value = S.meta;
    const put = (id, txt, neg) => { const el = $(id); el.textContent = txt; el.classList.toggle('neg', !!neg); };
    put('k-fat', brl(res.faturamento)); put('k-custo', brl(res.custo));
    put('k-lucro', brl(res.lucro), res.lucro < 0); put('k-margem', NUM.format(res.margem) + '%', res.margem < 0);
    put('k-disp', brl(res.disponivel), res.disponivel < 0); put('k-meta', NUM.format(res.meta) + '%');
    const d = { acima: ['▲ Acima do normal', 'acima'], normal: ['● Normal', ''], abaixo: ['▼ Abaixo do normal', 'abaixo'] }[res.desempenho] || ['Sem vendas no mês', ''];
    const b = $('k-desemp'); b.className = 'badge' + (d[1] ? ' ' + d[1] : ''); b.textContent = d[0];
    const tbm = $('tb-mensal'); tbm.replaceChildren();
    [...men].reverse().forEach(r => linha(tbm, [{ t: mesLabel(r.mes) }, { t: brl(r.faturamento), n: 1 }, { t: brl(r.custo), n: 1 }, { t: brl(r.lucro), n: 1 }, { t: NUM.format(r.margem) + '%', n: 1 }]));
    grafico(C.acumulado(S.compras, S.vendas, S.investimentos));
  }

  // Gráfico de linhas: investido e faturado acumulados (SVG simples, sem biblioteca).
  function grafico(pontos) {
    const el = $('grafico'); el.replaceChildren();
    if (!pontos.length) { const p = document.createElement('p'); p.className = 'vazio'; p.textContent = 'O gráfico aparece quando houver compras ou vendas registradas.'; el.appendChild(p); return; }
    const SER = [{ k: 'investido', n: 'Investido', c: 'var(--s1)' }, { k: 'faturado', n: 'Faturado', c: 'var(--s2)' }];
    const NS = 'http://www.w3.org/2000/svg';
    const mk = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); (parent || svg).appendChild(n); return n; };
    const W = Math.max(280, el.clientWidth || 600), H = 280, top = 14, bot = 28;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('width', '100%'); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Gráfico de linhas com investido e faturado acumulados ao longo do tempo');
    el.appendChild(svg);
    const hiV = Math.max(1, ...pontos.flatMap(p => SER.map(s => p[s.k])));
    const passo = (() => { const raw = hiV / 5; const p = Math.pow(10, Math.floor(Math.log10(raw))); const f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; })();
    const hi = Math.ceil(hiV / passo) * passo;
    const y = v => top + (hi - v) / hi * (H - bot - top);
    const fm = v => Math.abs(v) >= 1000 ? NUM.format(v / 1000) + ' mil' : NUM.format(v);
    const ticks = []; for (let t = 0; t <= hi + 1e-9; t += passo) ticks.push(Math.round(t * 100) / 100);
    let left = 30;
    ticks.forEach(t => { const tx = mk('text', { class: 'tick' }); tx.textContent = fm(t); left = Math.max(left, tx.getComputedTextLength ? tx.getComputedTextLength() : 40); tx.remove(); });
    left = Math.ceil(left) + 10;
    const right = W - 12;
    // eixo x pelo tempo real (dias)
    const dia = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
    const t0 = dia(pontos[0].data), t1 = dia(pontos[pontos.length - 1].data);
    const x = s => (t1 === t0 ? (left + right) / 2 : left + (dia(s) - t0) / (t1 - t0) * (right - left));
    ticks.forEach(t => {
      mk('line', { x1: left, x2: right, y1: y(t), y2: y(t), stroke: 'var(--grid)' });
      const tx = mk('text', { class: 'tick', x: left - 6, y: y(t), dy: '0.32em', 'text-anchor': 'end' }); tx.textContent = fm(t);
    });
    mk('line', { x1: left, x2: right, y1: y(0), y2: y(0), stroke: 'var(--axis)' });
    // rótulos de data: primeiro, último e alguns no meio, sem se encostarem
    const dataCurta = s => s.slice(8, 10) + '/' + s.slice(5, 7);
    let ultimoX = -1e9;
    const idx = pontos.length <= 2 ? pontos.map((_, i) => i) : [0, ...pontos.map((_, i) => i).slice(1, -1), pontos.length - 1];
    const marcados = [];
    idx.forEach(i => {
      const px = x(pontos[i].data);
      if (px - ultimoX < 48 && i !== pontos.length - 1) return;
      if (i === pontos.length - 1 && marcados.length && px - ultimoX < 48) marcados.pop().remove();
      const tx = mk('text', { class: 'tick', x: px, y: H - 8, 'text-anchor': i === 0 && pontos.length > 1 ? 'start' : (i === pontos.length - 1 && pontos.length > 1 ? 'end' : 'middle') });
      tx.textContent = dataCurta(pontos[i].data); marcados.push(tx); ultimoX = px;
    });
    SER.forEach(s => {
      const d = pontos.map((p, i) => (i ? 'L' : 'M') + x(p.data).toFixed(1) + ' ' + y(p[s.k]).toFixed(1)).join(' ');
      mk('path', { d, fill: 'none', stroke: s.c, 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
      pontos.forEach(p => mk('circle', { cx: x(p.data), cy: y(p[s.k]), r: 4, fill: s.c, stroke: 'var(--panel)', 'stroke-width': 2 }));
    });
    // linha guia + tooltip no ponto mais próximo
    const guia = mk('line', { y1: top, y2: H - bot, stroke: 'var(--axis)', 'stroke-dasharray': '3 3', visibility: 'hidden' });
    const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; el.appendChild(tip);
    const hit = mk('rect', { x: left - 10, y: top, width: right - left + 20, height: H - bot - top, fill: 'transparent' });
    const show = ev => {
      const r = svg.getBoundingClientRect(); const mx = (ev.clientX - r.left) * W / r.width;
      let best = pontos[0]; pontos.forEach(p => { if (Math.abs(x(p.data) - mx) < Math.abs(x(best.data) - mx)) best = p; });
      guia.setAttribute('x1', x(best.data)); guia.setAttribute('x2', x(best.data)); guia.setAttribute('visibility', 'visible');
      tip.replaceChildren();
      const t = document.createElement('b'); t.textContent = dataBR(best.data); tip.appendChild(t);
      SER.forEach(s => { const l = document.createElement('div'); l.textContent = s.n + ' até aqui: ' + brl(best[s.k]); tip.appendChild(l); });
      tip.hidden = false;
      const bx = el.getBoundingClientRect();
      let lx = ev.clientX - bx.left + 12; lx = Math.min(lx, bx.width - tip.offsetWidth - 4);
      tip.style.left = Math.max(4, lx) + 'px'; tip.style.top = Math.max(4, ev.clientY - bx.top - tip.offsetHeight - 8) + 'px';
    };
    hit.addEventListener('pointermove', show); hit.addEventListener('pointerdown', show);
    hit.addEventListener('pointerleave', () => { tip.hidden = true; guia.setAttribute('visibility', 'hidden'); });
  }
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (S.user) grafico(C.acumulado(S.compras, S.vendas, S.investimentos)); }, 150); });

  // Início: o onAuthStateChange mostra a tela certa; se não houver sessão, mostra o login.
  // ---------- Menu lateral (☰) ----------
  // Abre no botão ☰ ou arrastando da borda esquerda; fecha no ✕, tocando fora, com Esc ou arrastando para a esquerda.
  function abrirMenu() {
    $('menu').classList.add('aberto'); $('menu').setAttribute('aria-hidden', 'false');
    $('menu-fundo').hidden = false; $('menu-abrir').setAttribute('aria-expanded', 'true');
    setTimeout(() => $('menu-fechar').focus(), 50);
  }
  function fecharMenu() {
    if (!$('menu').classList.contains('aberto')) return;
    $('menu').classList.remove('aberto'); $('menu').setAttribute('aria-hidden', 'true');
    $('menu-fundo').hidden = true; $('menu-abrir').setAttribute('aria-expanded', 'false');
    $('menu-abrir').focus();
  }
  $('menu-abrir').addEventListener('click', abrirMenu);
  $('menu-fechar').addEventListener('click', fecharMenu);
  $('menu-fundo').addEventListener('click', fecharMenu);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharMenu(); });
  $('trocar-senha').addEventListener('click', fecharMenu);
  $('sair').addEventListener('click', fecharMenu);
  let toqueX = null, toqueY = null, toqueBorda = false;
  document.addEventListener('touchstart', e => {
    const t = e.touches[0]; toqueX = t.clientX; toqueY = t.clientY;
    toqueBorda = !$('tela-app').hidden && !$('menu').classList.contains('aberto') && t.clientX < 24;
  }, { passive: true });
  document.addEventListener('touchend', e => {
    if (toqueX === null) return;
    const t = e.changedTouches[0], dx = t.clientX - toqueX, dy = Math.abs(t.clientY - toqueY);
    if ($('menu').classList.contains('aberto') && dx < -60 && dy < 60) fecharMenu();
    else if (toqueBorda && dx > 60 && dy < 60) abrirMenu();
    toqueX = null;
  }, { passive: true });

  // ---------- Abas ----------
  // Três abas: Visão geral, Balanço e Pagamentos. A aba aberta fica no endereço (#balanco) e é lembrada neste aparelho.
  const ABAS = ['visao-geral', 'balanco', 'pagamentos'];
  function abrirAba(nome, rolar) {
    if (!ABAS.includes(nome)) nome = 'visao-geral';
    ABAS.forEach(a => {
      $('aba-' + a).hidden = a !== nome;
      const b = $('tab-' + a); b.setAttribute('aria-selected', String(a === nome)); b.tabIndex = a === nome ? 0 : -1;
    });
    try { localStorage.setItem('ev-aba', nome); } catch (e) { /* sem armazenamento: tudo bem */ }
    if (location.hash !== '#' + nome) history.replaceState(null, '', '#' + nome);
    // o gráfico mede a largura da tela: redesenha quando a visão geral aparece
    if (nome === 'visao-geral' && S.user) grafico(C.acumulado(S.compras, S.vendas, S.investimentos));
    if (rolar) window.scrollTo({ top: 0 });
  }
  document.querySelectorAll('.aba-btn').forEach(b => b.addEventListener('click', () => abrirAba(b.dataset.aba, true)));
  document.querySelector('.abas').addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = ABAS.indexOf(document.activeElement.dataset.aba); if (i < 0) return;
    const n = ABAS[(i + (e.key === 'ArrowRight' ? 1 : ABAS.length - 1)) % ABAS.length];
    abrirAba(n, false); $('tab-' + n).focus();
  });
  window.addEventListener('hashchange', () => abrirAba(location.hash.slice(1), false));
  (function () {
    let inicial = location.hash.slice(1);
    if (!ABAS.includes(inicial)) { try { inicial = localStorage.getItem('ev-aba') || ''; } catch (e) { inicial = ''; } }
    abrirAba(inicial, false);
  })();

  sb.auth.getSession().then(({ data }) => { if (!data.session && !recuperando) { mostrar('tela-login'); atualizarModo(); } });
})();
