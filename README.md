# Meus Investimentos

Carteira de investimentos da B3 que roda no navegador: ações, FIIs, BDRs, ETFs e renda fixa, com cotações do
Google Finance (atraso de ~15 min), proventos, rentabilidade contra CDI e Ibovespa, mapa de calor do dia e gráficos
de candles.

**Abrir:** <https://stonkswill.github.io/meus-investimentos/>

Seus dados ficam só no seu navegador, no seu computador. Não há conta, servidor nem cadastro. A página busca na
internet só duas coisas: a sua planilha de cotações no Google Sheets e a taxa do CDI no Banco Central.

## O que tem

- **Visão geral:** patrimônio, variação do dia, valorização sobre o preço médio, proventos em 12 meses,
  rentabilidade no ano, alocação por classe ou setor, meta de patrimônio e maiores posições.
- **Hoje:** quanto cada ativo, cada classe (Ações BR, FIIs, BDRs) e a carteira toda variaram desde o fechamento
  anterior, com mapa de calor.
- **Ativos:** preço médio, resultado, proventos e yield on cost de cada posição. A tela de cada ativo tem candles
  diários, as compras marcadas no gráfico e a faixa de 52 semanas.
- **Rentabilidade:** rentabilidade por cota (aportes e saques não distorcem), mês a mês, contra CDI e Ibovespa.
- **Proventos:** por mês, por ano e por ativo, e a agenda do que vai cair. Um provento anunciado que você lança vira
  recebido sozinho no dia do pagamento, pelo número de cotas que você tinha na data com (JCP já com 15% de IR).
- **Renda fixa:** CDB, LCI, LCA, Tesouro e afins, a um percentual do CDI ou prefixados. Cada aplicação rende desde
  a data dela até o vencimento, com valor bruto, IR estimado pela tabela regressiva (LCI e LCA isentas), valor
  líquido e gráfico da evolução. Lance cada aplicação como Compra, com a classe Renda fixa e o valor aplicado, e
  informe a taxa na tela do título, em *Taxa e vencimento*.
- **Aportes:** dinheiro novo que entrou em cada mês.
- **Lançamentos:** compra, venda, desdobramento, grupamento, bonificação e saldo inicial; proventos recebidos.
- **Ajustes:** planilha de cotações, importação de CSV (inclusive os extratos da Área do Investidor da B3),
  backup e restauração.

## Como começar

1. Abra a página. Na primeira visita ela abre em **Ajustes**, com este passo a passo.
2. Monte a **planilha de cotações** (uma vez só):
   - Do zero: em [sheets.new](https://sheets.new), renomeie a aba para `cotacoes`, escreva `chave` em A1 e os
     tickers de A2 para baixo, um por linha (`PETR4`, `HGLG11`, `AAPL34`...). Para a fita de mercado, inclua
     `INDEXBVMF:IBOV`, `INDEXBVMF:IFIX`, `INDEXSP:.INX` e `CURRENCY:USDBRL`. Cole em B1 a fórmula abaixo.
   - Em *Compartilhar*, deixe o acesso geral como **Qualquer pessoa com o link: Leitor**. Copie o link e cole em Ajustes.
   - Comprou um ativo novo? Acrescente o ticker na coluna A. A página avisa no topo quando falta algum.
3. **Lance as operações** em Lançamentos, ou importe um CSV em Ajustes. Uma posição antiga pode entrar como
   *Saldo inicial*, pelo preço médio, sem precisar do histórico todo.
4. **Faça backup** de vez em quando: Ajustes, *Exportar backup*. Limpar os dados do navegador apaga a carteira.

### Fórmula da célula B1

Planilha em português (separador `;`):

```
=LET(tk;FILTER(A2:A;A2:A<>"");sm;MAP(tk;LAMBDA(t;IF(REGEXMATCH(TRIM(t);":");TRIM(t);"BVMF:"&UPPER(TRIM(t)))));at;SPLIT("price|closeyest|changepct|high52|low52|tradetime|datadelay|priceopen|high|low";"|");VSTACK(SPLIT("simbolo|preco|fech_ant|var_pct|max52|min52|hora|atraso|abertura|maxima|minima";"|");MAKEARRAY(ROWS(sm);11;LAMBDA(r;c;LET(s;INDEX(sm;r;1);IF(c=1;s;IFERROR(IF(AND(c=2;LEFT(s;9)="CURRENCY:");GOOGLEFINANCE(s);GOOGLEFINANCE(s;INDEX(at;1;c-1)));"")))))))
```

Planilha em inglês (separador `,`):

```
=LET(tk,FILTER(A2:A,A2:A<>""),sm,MAP(tk,LAMBDA(t,IF(REGEXMATCH(TRIM(t),":"),TRIM(t),"BVMF:"&UPPER(TRIM(t))))),at,SPLIT("price|closeyest|changepct|high52|low52|tradetime|datadelay|priceopen|high|low","|"),VSTACK(SPLIT("simbolo|preco|fech_ant|var_pct|max52|min52|hora|atraso|abertura|maxima|minima","|"),MAKEARRAY(ROWS(sm),11,LAMBDA(r,c,LET(s,INDEX(sm,r,1),IF(c=1,s,IFERROR(IF(AND(c=2,LEFT(s,9)="CURRENCY:"),GOOGLEFINANCE(s),GOOGLEFINANCE(s,INDEX(at,1,c-1))),"")))))))
```

A fórmula lê os tickers da coluna A e preenche as colunas B a L: símbolo, preço, fechamento anterior, variação,
máxima e mínima de 52 semanas, hora do último negócio, atraso, abertura, máxima e mínima do dia.

### CSV de operações

Cabeçalho na primeira linha. Separador vírgula, ponto e vírgula ou tab; datas `31/12/2025` ou `2025-12-31`;
números `1.234,56` ou `1234.56`.

```
data;ticker;tipo;quantidade;preco;taxas;corretora;obs
02/01/2025;BBDC4;Saldo inicial;300;14,20;;BTG;posição de antes
15/01/2025;PETR4;Compra;100;37,50;4,90;XP;
10/03/2025;PETR4;Venda;50;39,10;4,90;XP;
```

`tipo`: Compra, Venda, Saldo inicial, Bonificação ou Desdobramento (este com a coluna `fator`: 10 para 1:10,
0,1 para grupamento 10:1). O extrato de negociação da Área do Investidor da B3, salvo como CSV, também serve.

### CSV de proventos

```
data;ticker;tipo;valor;obs
14/02/2025;HGLG11;Rendimento;11,00;
31/03/2025;BBDC4;JCP;12,75;líquido de IR
```

`data` é a do pagamento e `valor` é o líquido que caiu na conta. O extrato de movimentação da B3 também serve:
só as linhas de dividendo, JCP e rendimento entram.

Os dois modelos estão em [`exemplos/`](exemplos/).

## Privacidade

- Os dados ficam no armazenamento local do navegador (`localStorage`), só neste computador e neste navegador.
  Outro navegador ou outro computador começa vazio: leve a carteira pelo backup.
- A planilha de cotações precisa estar aberta por link porque a página lê sem login. Ela tem só os tickers,
  sem quantidades nem valores.
- A página não usa cookies nem análise de tráfego.

## Limites

- Não há rotina automática. Os candles e os pontos diários da rentabilidade começam no dia em que você passa a usar
  e são gravados nos dias em que a página é aberta. Abrir uma vez por dia útil, de preferência depois do fechamento,
  deixa tudo completo.
- Proventos anunciados não chegam sozinhos: lance em Proventos, *+ Anunciado*.
- O calendário de feriados da B3 vai até 2027.
- O navegador costuma reservar 5 MB por site, o que cabe anos de carteira.

## Rodar no seu computador

Baixe o repositório e sirva a pasta, por exemplo com `python -m http.server 8000`, e abra
<http://localhost:8000>. Para ter o seu próprio link, faça um fork e ligue o GitHub Pages
(*Settings*, *Pages*, branch `main`).

## Arquivos

- `index.html`: a página inteira (layout, cálculos e gráficos).
- `armazenamento.js`: banco de dados no navegador e leitura da planilha.
- `exemplos/`: modelos de CSV.

## Créditos

Gráficos: [TradingView Lightweight Charts](https://www.tradingview.com/lightweight-charts/) (Apache 2.0).
Fontes: IBM Plex (SIL Open Font License). Cotações: Google Finance, pelo Google Sheets.
CDI: Banco Central do Brasil, séries SGS 12 e 4391.

Não é recomendação de investimento. Confira os números com os extratos da sua corretora.

Licença MIT.
