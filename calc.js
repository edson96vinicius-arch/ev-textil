// Cálculos do EV Textil (sem dependência da tela, para poder testar).
(function (root) {
  const r2 = v => Math.round((Number(v) || 0) * 100) / 100;
  const nome = n => String(n || '').trim();

  // Custo médio por kg de cada produto, somando todas as compras dele.
  function custoPorKg(compras) {
    const agg = {};
    compras.forEach(c => {
      const k = nome(c.produto);
      agg[k] = agg[k] || { custo: 0, kg: 0 };
      agg[k].custo += Number(c.custo_total) || 0;
      agg[k].kg += Number(c.qtd_kg) || 0;
    });
    const out = {};
    Object.keys(agg).forEach(k => { out[k] = agg[k].kg > 0 ? agg[k].custo / agg[k].kg : 0; });
    return out;
  }

  // Resultado de cada mês com vendas, do mais antigo ao mais recente.
  function mensal(compras, vendas) {
    const ck = custoPorKg(compras);
    const m = {};
    vendas.forEach(v => {
      const mes = String(v.data).slice(0, 7);
      const x = m[mes] = m[mes] || { mes, faturamento: 0, custo: 0 };
      const kg = Number(v.qtd_kg) || 0;
      x.faturamento += kg * (Number(v.preco_kg) || 0);
      x.custo += (ck[nome(v.produto)] || 0) * kg;
    });
    return Object.values(m).sort((a, b) => (a.mes < b.mes ? -1 : 1)).map(x => ({
      mes: x.mes,
      faturamento: r2(x.faturamento),
      custo: r2(x.custo),
      lucro: r2(x.faturamento - x.custo),
      margem: x.faturamento > 0 ? r2((x.faturamento - x.custo) / x.faturamento * 100) : 0,
      disponivel: r2(x.faturamento - x.custo)
    }));
  }

  // Números do mês escolhido e classificação frente à meta de margem.
  function resumo(meses, mesEscolhido, meta) {
    const mes = meses.some(x => x.mes === mesEscolhido) ? mesEscolhido : (meses.length ? meses[meses.length - 1].mes : '');
    const x = meses.find(y => y.mes === mes) || { faturamento: 0, custo: 0, lucro: 0, margem: 0, disponivel: 0 };
    let desempenho = 'normal';
    if (!(x.faturamento > 0)) desempenho = 'sem-vendas';
    else if (x.margem > meta + 5) desempenho = 'acima';
    else if (x.margem < meta - 5) desempenho = 'abaixo';
    return { mes, faturamento: x.faturamento, custo: x.custo, lucro: x.lucro, margem: x.margem, disponivel: x.disponivel, meta, desempenho };
  }

  // Saldo devedor de cada cliente: vendas menos pagamentos.
  // Data de vencimento de uma venda a prazo: data da venda + prazo em dias ('' se não tem prazo).
  function vencimento(v) {
    const dias = Number(v.prazo_dias);
    if (!(dias > 0) || !v.data) return '';
    const p = String(v.data).split('-').map(Number);
    const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + dias));
    return d.toISOString().slice(0, 10);
  }

  function saldos(vendas, pagamentos, hoje) {
    const m = Object.create(null);
    const pega = c => (m[c] = m[c] || { cliente: c, comprado: 0, pago: 0, ultimo: '', vendas: [] });
    vendas.forEach(v => { const c = nome(v.cliente); if (c) { const x = pega(c); x.comprado += Number(v.total) || 0; x.vendas.push(v); } });
    pagamentos.forEach(p => {
      const c = nome(p.cliente); if (!c) return;
      const x = pega(c); x.pago += Number(p.valor) || 0;
      if (String(p.data || '') > x.ultimo) x.ultimo = String(p.data || '');
    });
    return Object.values(m).map(x => {
      const s = r2(x.comprado - x.pago);
      // Os pagamentos quitam as vendas mais antigas primeiro; a primeira venda que ainda falta pagar dá o próximo vencimento.
      let resta = x.pago, prox = '';
      if (s > 0.004) {
        for (const v of [...x.vendas].sort((a, b) => String(a.data).localeCompare(String(b.data)))) {
          const t = Number(v.total) || 0;
          if (resta + 0.004 >= t) { resta -= t; continue; }
          resta = 0; // daqui em diante as vendas estão em aberto
          const vc = vencimento(v); if (vc) { prox = vc; break; }
        }
      }
      return {
        cliente: x.cliente, comprado: r2(x.comprado), pago: r2(x.pago), saldo: s,
        situacao: s > 0.004 ? 'Em aberto' : (s < -0.004 ? 'Crédito' : 'Quitado'),
        ultimo_pagamento: x.ultimo,
        proximo_vencimento: prox,
        vencido: !!(prox && hoje && prox < hoje)
      };
    }).sort((a, b) => b.saldo - a.saldo || a.cliente.localeCompare(b.cliente));
  }

  function aberto(lista) {
    const ab = lista.filter(x => x.saldo > 0.004);
    return { total: r2(ab.reduce((s, x) => s + x.saldo, 0)), clientes: ab.length };
  }

  // Visão geral: totais desde o início e série mês a mês com investido, faturado, gastos e lucro.
  function geral(compras, vendas, investimentos) {
    const men = mensal(compras, vendas);
    const m = {};
    const pega = mes => (m[mes] = m[mes] || { mes, investido: 0, faturado: 0, gastos: 0, lucro: 0 });
    compras.forEach(c => { pega(String(c.data).slice(0, 7)).investido += Number(c.custo_total) || 0; });
    investimentos.forEach(i => { pega(String(i.data).slice(0, 7)).investido += Number(i.valor) || 0; });
    men.forEach(x => { const y = pega(x.mes); y.faturado = x.faturamento; y.gastos = x.custo; y.lucro = x.lucro; });
    const meses = Object.values(m).sort((a, b) => (a.mes < b.mes ? -1 : 1)).map(x => ({ ...x, investido: r2(x.investido) }));
    const fat = r2(men.reduce((s, x) => s + x.faturamento, 0));
    const gastos = r2(men.reduce((s, x) => s + x.custo, 0));
    const invCompras = r2(compras.reduce((s, x) => s + (Number(x.custo_total) || 0), 0));
    const invOutros = r2(investimentos.reduce((s, x) => s + (Number(x.valor) || 0), 0));
    const inv = r2(invCompras + invOutros);
    const lucro = r2(fat - gastos);
    return {
      fat, gastos, lucro, inv, invCompras, invOutros, meses,
      margem: fat > 0 ? r2(lucro / fat * 100) : 0,
      cobertura: inv > 0 ? r2(fat / inv * 100) : 0,
      roi: inv > 0 ? r2(lucro / inv * 100) : 0
    };
  }
  // Saúde da loja pelo quanto do investido já voltou em vendas.
  function saude(g) {
    if (!(g.inv > 0)) return { nivel: '', titulo: 'Registre compras e investimentos para ver a saúde da loja.' };
    if (g.cobertura >= 100) return { nivel: 'bom', titulo: '● Saudável: o faturado já passou do que foi investido' };
    if (g.cobertura >= 60) return { nivel: 'medio', titulo: '● Em recuperação: as vendas já trouxeram boa parte do investido' };
    return { nivel: 'ruim', titulo: '● Atenção: o faturado ainda está bem abaixo do investido' };
  }

  // Investido e faturado acumulados, data a data (para o gráfico de linhas).
  function acumulado(compras, vendas, investimentos) {
    const d = {};
    const pega = k => (d[k] = d[k] || { data: k, inv: 0, fat: 0 });
    compras.forEach(c => { pega(String(c.data)).inv += Number(c.custo_total) || 0; });
    investimentos.forEach(i => { pega(String(i.data)).inv += Number(i.valor) || 0; });
    vendas.forEach(v => { pega(String(v.data)).fat += (Number(v.qtd_kg) || 0) * (Number(v.preco_kg) || 0); });
    let inv = 0, fat = 0;
    return Object.values(d).sort((a, b) => (a.data < b.data ? -1 : 1)).map(x => {
      inv += x.inv; fat += x.fat;
      return { data: x.data, investido: r2(inv), faturado: r2(fat) };
    });
  }

  // Estoque de cada produto: kg comprados menos kg vendidos, avaliado pelo custo médio de compra.
  // "Conferir" quando saiu mais do que entrou (ou vendeu um produto que nunca foi comprado).
  function estoque(compras, vendas) {
    const ck = custoPorKg(compras);
    const m = Object.create(null);
    const pega = p => (m[p] = m[p] || { produto: p, comprado: 0, vendido: 0 });
    compras.forEach(c => { const p = nome(c.produto); if (p) pega(p).comprado += Number(c.qtd_kg) || 0; });
    vendas.forEach(v => { const p = nome(v.produto); if (p) pega(p).vendido += Number(v.qtd_kg) || 0; });
    const zera = v => (Math.abs(v) < 0.005 ? 0 : v);
    const ordem = { 'Em estoque': 0, 'Esgotado': 1, 'Conferir': 2 };
    const produtos = Object.values(m).map(x => {
      const kg = zera(r2(x.comprado - x.vendido));
      const custo = ck[x.produto] || 0;
      return {
        produto: x.produto, comprado_kg: r2(x.comprado), vendido_kg: r2(x.vendido), estoque_kg: kg,
        custo_kg: r2(custo), valor_estoque: kg > 0 ? r2(kg * custo) : 0,
        situacao: kg > 0 ? 'Em estoque' : (kg < 0 ? 'Conferir' : 'Esgotado')
      };
    }).sort((a, b) => ordem[a.situacao] - ordem[b.situacao] || (a.situacao === 'Em estoque' ? b.estoque_kg - a.estoque_kg : 0) || a.produto.localeCompare(b.produto));
    const totCompras = r2(compras.reduce((s, x) => s + (Number(x.custo_total) || 0), 0));
    const kg = r2(produtos.reduce((s, x) => s + (x.estoque_kg > 0 ? x.estoque_kg : 0), 0));
    const valor = r2(produtos.reduce((s, x) => s + x.valor_estoque, 0));
    return {
      produtos, kg, valor, compras: totCompras, custoVendido: r2(totCompras - valor),
      conferir: produtos.filter(x => x.situacao === 'Conferir').length
    };
  }

  const api = { r2, custoPorKg, mensal, resumo, saldos, vencimento, aberto, geral, saude, acumulado, estoque };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EVCalc = api;
})(this);
