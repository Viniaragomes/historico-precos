# Registro de correções

Cada defeito achado, a causa, o conserto, como foi conferido e a situação hoje. Os mais recentes primeiro.
Situação: **resolvido** (conserto conferido numa coleta real), **no código** (consertado e com teste, falta a
coleta real confirmar), **aberto** (não depende só do código).

| Data | Problema | Causa | Correção | Como foi conferido | Situação |
|---|---|---|---|---|---|
| 29/11 | Tela "Produtos" travava o celular | desenhava os 9.052 produtos de uma vez (633 mil pixels de altura) | 40 por vez, os com preço em mais lojas primeiro, botão "mostrar mais" (v35) | foto no navegador simulado: 4,8 mil pixels | no código |
| 29/11 | Tela do produto era uma esteira (9 telas de rolagem) | cada loja aparecia duas vezes, com estrelas e "está certo?", e todas as seções abertas | resumo no topo; o resto em seções que abrem e fecham, cada uma com uma linha do que tem dentro (v35) | de 7.748 para 1.806 pixels de altura no celular | no código |
| 29/11 | Publicação do app v34 cancelada | a publicação rápida (ao mudar o app) relia todos os encartes (~23 min) e passava do limite de 20 min | ela mantém os encartes já publicados pela coleta do dia e só lê de novo se não houver nenhum; limite de 40 min | publicação seguinte | no código |
| 29/11 | Produto **esgotado podia ganhar preço** no app | ao ler a página, o preço é guardado mesmo sem estoque; a leitura normal o descarta, mas `revincular` (refaz vínculos sem abrir o site) o usava | a tabela das páginas guarda o estoque da última leitura (coluna `estoque`); `revincular` ignora página esgotada | teste `TestEsgotado` | no código (vale a partir da coleta de 30/11). Preços antigos vindos desse caminho não têm como ser achados: o estoque não era guardado. A janela de `revincular` é de 30 dias, então o efeito some sozinho até o fim de dezembro |
| 29/11 | Banco do ramo `dados` sem as colunas novas quebraria a junção das partes | `juntar` copia as colunas da parte para o banco de destino | `juntar` acrescenta no destino a coluna que só a parte tem | teste `test_parte_com_coluna_nova_entra_em_banco_antigo` | no código |
| 29/11 | Grupo de lojas com 3 lojas (21 lojas em 10 grupos) encostava no limite do passo (3 × 40 = 120 de 130 min) | loja nova sem ajuste de tempo | limite de 100 min por grupo (`--minutos-total 100`) | — | no código |
| 29/11 | 40 min por dia perdidos no grupo do Fort | o Fort recusa o robô logo no início, mas o tempo dele não ia para ninguém | o tempo que sobra do grupo passa para a loja seguinte | — | no código |
| 29/11 | **Dona aparecia duas vezes** na comparação de encartes ("Dona" e "Supermercado Dona") | o site da loja e o encartesdf dão nomes diferentes ao mesmo mercado | chave do mercado sem maiúsculas, acentos e o prefixo "Supermercado"; mostra o nome mais completo | teste `test_mesmo_mercado_com_nomes_diferentes_aparece_uma_vez`; coleta de 29/11 (tarde): comparações de encarte foram de 49 para 37 (sumiram as que eram o mesmo mercado com dois nomes) | resolvido |
| 28/11 | Super Adega: a página aberta pelo endereço **mostra outro produto** (Hennessy XO abre Hennessy VS) | defeito do site da loja | loja desligada; leitor confere o produto da página contra o endereço (`conferir_endereco`) | teste com página de dois produtos | resolvido (loja fora) |
| 28/11 | Sitemap `.gz` que chega já descomprimido dava erro | o servidor descomprime antes de entregar | confere os bytes do início antes de descomprimir | teste | resolvido |
| 28/11 | Filtro de imagens do Super Veneza descartava ofertas ("WhatsApp-Image" casava com "app-") | filtro procurava o texto em qualquer parte do nome | filtro só no início do nome do arquivo | teste | resolvido |
| 28/11 | Um envio foi feito com um teste falhando | o `tail` escondia o código de saída dos testes | rotina: só enviar quando a saída dos testes termina em `OK` | — | resolvido (processo) |
| 25/11 | Comparação de encartes com diferenças absurdas no topo ("Zero Açúcar R$ 1,57 × R$ 9,98") | erro de leitura ou produtos diferentes com nome parecido | comparação descarta mais de 2,5 vezes de diferença; preço de encarte que não confere com as lojas (fora de 0,4 a 2,5 vezes a mediana) fica fora da média (app v32) | testes | resolvido |
| 25/11 | Teste do app (impostos) falhava havia dias sem ninguém ver | os testes do app não rodavam a cada envio | teste corrigido; workflow `testes.yml` roda Python e app a cada envio | workflow verde | resolvido |
| 25/11 | Coleta publicou o app v31 por cima do v32 | a coleta tinha começado com o código anterior ao v32 | republicado; as coletas seguintes já publicam a versão do código | versão publicada conferida (`verificar_tudo.py`) | resolvido |
| 24–25/11 | **Banco corrompido** | um processo ainda gravava enquanto o banco era copiado | cópia pela API de backup do SQLite + `quick_check` antes de guardar; `recuperar` volta à última versão íntegra; `juntar` confere a parte antes | banco salvo com 82.308 preços; em 29/11, `quick_check` ok com 101.873 preços | resolvido |
| 20–25/11 | Coleta cancelada por tempo vários dias seguidos | a exportação travava calculando as causas de preço | causas limitadas a 15 min; exportação com tempo máximo de 30 min e segunda tentativa sem causas | coletas de 28 e 29/11 completas | resolvido |
| 14/11 | Fort Atacadista recusa o robô (HTTP 403) | decisão do site (o robots.txt continua servido) | a leitura para depois de 5 recusas seguidas; nada de contornar | coleta de 29/11: parou na 5ª recusa | **aberto**: depende de você (coletor no seu PC ou falar com a rede) |
| 09/11 | 30 min perdidos quando um site (IBGE) estava fora | cada acesso esperava o tempo-limite do robots.txt | desiste do site depois de 2 falhas no robots.txt na mesma rodada | teste `test_agente` | resolvido |
| 23/10 | Site que recusa tudo consumia o tempo da rodada | não havia limite de recusas | desiste do site e passa o tempo ao Big Box e ao Fort | coletas seguintes | resolvido |
| 23/10 | App ficava sem encartes quando a leitura do dia falhava | o arquivo era substituído mesmo vazio | mantém os encartes publicados se a leitura falhar | — | resolvido |

## Como acrescentar uma linha

Ao consertar algo: data, o que a pessoa via de errado, a causa, o conserto, o teste ou a coleta que provou e a
situação. Uma linha sai de "no código" para "resolvido" quando uma coleta real confirma.
