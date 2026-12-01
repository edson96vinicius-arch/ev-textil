# EV Textil

Sistema simples de controle de compra e venda de malhas.

- **Compras:** cadastro de produto com preço por kg, quantidade, frete e nota fiscal. O custo é calculado automaticamente.
- **Vendas:** cliente, produto, forma de pagamento (à vista, a prazo, cheque), kg e preço por kg.
- **Pagamentos:** pagamentos parciais em qualquer forma (Pix, dinheiro, cheque...) com saldo devedor de cada cliente.
- **Resultado do mês:** faturamento, custo, lucro (R$ e %), valor disponível para investir, desempenho frente à meta e gráfico mensal.

## Como funciona

Site estático (HTML + JavaScript) hospedado no GitHub Pages. Os dados ficam no Supabase, nas tabelas `ev_compras`, `ev_vendas`, `ev_pagamentos` e `ev_config`. Cada tabela tem regras de acesso (RLS): cada conta só lê e altera os próprios dados.

A chave em `config.js` é a chave **publicável** do Supabase, feita para ficar no navegador. Ela não dá acesso aos dados sem login.

## Arquivos

- `index.html`: telas e estilo
- `calc.js`: cálculos (custo médio, resultado mensal, saldos)
- `app.js`: login, gravação no Supabase e desenho da página
- `config.js`: endereço e chave publicável do Supabase
