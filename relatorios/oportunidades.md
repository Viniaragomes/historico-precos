# Oportunidades de otimização (banco de 2026-11-29)

Gerado por `ferramentas/oportunidades.py`. Rodar de novo daqui a alguns dias mostra se as previsões se confirmaram.

## 1. Quanto o app consegue comparar

- Produtos (códigos de barras) com algum preço: **8592**
- Com preço em 2 ou mais lojas nos últimos 3 dias: **1564**; em 3 ou mais: 949; em 5 ou mais: 419

## 2. Lojas lidas pelo nome (Instabuy, osuper)

| Loja | Catálogo | Já lidos | Ligados | Teto pela rede¹ | Nunca lidos | Dias para ler tudo² |
|---|---:|---:|---:|---:|---:|---:|
| Big Box | 13946 | 13613 | 3024 | 3042 | 333 | 2 |
| Fort Atacadista | 13036 | 12858 | 2236 | 2236 | 178 | 1 |
| Super Veneza Guará II | 21340 | 6753 | 1271 | 1318 | 14587 | 45 |
| Super Veneza Cruzeiro | 21362 | 5615 | 1090 | 1318 | 15747 | 48 |
| Bellavia Jardim Botânico | 9558 | 5953 | 1434 | 1480 | 3605 | 11 |
| Big Box Lago Sul QI 23 | 13245 | 6200 | 1456 | 3042 | 7045 | 22 |
| Big Box 105 Sudoeste | 13609 | 6348 | 1401 | 3042 | 7261 | 23 |
| Big Box Lago Sul QI 11 | 13552 | 5202 | 1141 | 3042 | 8350 | 26 |
| Bellavia Noroeste | 9344 | 1060 | 209 | 1480 | 8284 | 10 |
| Bellavia Asa Norte | 9607 | 1060 | 222 | 1480 | 8547 | 10 |
| Bellavia Águas Claras | 9804 | 1178 | 268 | 1480 | 8626 | 11 |
| Super Veneza Taguatinga Norte | 20690 | 1067 | 179 | 1318 | 19623 | 22 |
| Big Box Lago Norte | 13635 | 1158 | 206 | 3042 | 12477 | 14 |
| Big Box Águas Claras | 13557 | 1168 | 206 | 3042 | 12389 | 14 |
| Super Veneza Ceilândia | 20440 | 1164 | 199 | 1318 | 19276 | 22 |
| Bellavia Sudoeste | 9156 | 1184 | 251 | 1480 | 7972 | 10 |
| Big Box 408 Norte | 13650 | 1155 | 206 | 3042 | 12495 | 14 |
| Big Box 410/411 Sul | 13691 | 1170 | 214 | 3042 | 12521 | 15 |
| Big Box 413 Sul | 13656 | 1159 | 207 | 3042 | 12497 | 14 |
| Super Veneza Guará I | 21408 | 1162 | 192 | 1318 | 20246 | 23 |
| Super Veneza Cruzeiro 1101 | 0 | 0 | 0 | 1318 | 0 | — |

Total de vínculos loja×produto: **15612**; teto só com a herança entre irmãs: **44922** (+29310).

¹ Produtos que alguma loja da mesma rede já ligou: é o que cada loja pode ganhar herdando o código (se a página existir nela com o mesmo nome).  
² Páginas nunca lidas ÷ leituras do dia que sobram para descobrir: 1.100 por rodada menos uma releitura por produto ligado, nunca menos de 30% (330). Conta pessimista: com a releitura espaçada, sobra mais.

## 3. Releitura dos produtos já ligados

- Nas últimas 4 semanas, 81329 releituras do mesmo produto na mesma loja; **3085 (3.8%)** trouxeram preço diferente do anterior.
- Estoque da última leitura: o banco ainda não tem a coluna (entra na primeira coleta com o código de 29/11).
- Desde 29/11, preço parado há 14 dias ou mais é relido a cada 2 dias, e produto esgotado a cada 3: a leitura que sobra vai para páginas nunca lidas.

## 4. Preço entre lojas da mesma rede (mesmo produto, mesmo dia)

| Rede | Produto-dia em 2+ lojas | Preço igual em todas | Diferença mediana quando difere |
|---|---:|---:|---:|
| Bellavia | 167 | 98% | 7.7% |
| Big Box | 6141 | 75% | 7.8% |
| Super Veneza | 4251 | 91% | 25.1% |

Cada loja continua lida separadamente: mesmo na rede com preço mais uniforme, a diferença existe e é o que interessa a quem compra.

