# Oportunidades de otimização (banco de 2026-11-29)

Gerado por `ferramentas/oportunidades.py`. Rodar de novo daqui a alguns dias mostra se as previsões se confirmaram.

## 1. Quanto o app consegue comparar

- Produtos (códigos de barras) com algum preço: **8861**
- Com preço em 2 ou mais lojas nos últimos 3 dias: **2365**; em 3 ou mais: 2026; em 5 ou mais: 1281

## 2. Lojas lidas pelo nome (Instabuy, osuper)

| Loja | Catálogo | Já lidos | Ligados | Teto pela rede¹ | Nunca lidos | Dias para ler tudo² |
|---|---:|---:|---:|---:|---:|---:|
| Big Box | 13946 | 13613 | 3037 | 3059 | 333 | 2 |
| Fort Atacadista | 13036 | 12858 | 2244 | 2244 | 178 | 1 |
| Super Veneza Guará II | 21340 | 7314 | 1345 | 1386 | 14026 | 43 |
| Super Veneza Cruzeiro | 21362 | 6356 | 1238 | 1386 | 15006 | 46 |
| Bellavia Jardim Botânico | 9558 | 6551 | 1555 | 1581 | 3007 | 10 |
| Big Box Lago Sul QI 23 | 13245 | 6691 | 1843 | 3059 | 6554 | 20 |
| Big Box 105 Sudoeste | 13609 | 6856 | 1911 | 3059 | 6753 | 21 |
| Big Box Lago Sul QI 11 | 13552 | 5997 | 1797 | 3059 | 7555 | 23 |
| Bellavia Noroeste | 9344 | 2021 | 1166 | 1581 | 7323 | 23 |
| Bellavia Asa Norte | 9607 | 2028 | 456 | 1581 | 7579 | 12 |
| Bellavia Águas Claras | 9804 | 2254 | 1273 | 1581 | 7550 | 23 |
| Super Veneza Taguatinga Norte | 20691 | 2004 | 1055 | 1386 | 18687 | 57 |
| Big Box Lago Norte | 13635 | 2206 | 1246 | 3059 | 11429 | 35 |
| Big Box Águas Claras | 13557 | 2205 | 1236 | 3059 | 11352 | 35 |
| Super Veneza Ceilândia | 20440 | 2204 | 1125 | 1386 | 18236 | 56 |
| Bellavia Sudoeste | 9156 | 2254 | 1319 | 1581 | 6902 | 21 |
| Big Box 408 Norte | 13650 | 2168 | 1211 | 3059 | 11482 | 35 |
| Big Box 410/411 Sul | 13691 | 2206 | 586 | 3059 | 11485 | 23 |
| Big Box 413 Sul | 13656 | 2174 | 1214 | 3059 | 11482 | 35 |
| Super Veneza Guará I | 21408 | 2201 | 1175 | 1386 | 19207 | 59 |
| Super Veneza Cruzeiro 1101 | 21509 | 1171 | 1166 | 1386 | 20338 | 62 |

Total de vínculos loja×produto: **29198**; teto só com a herança entre irmãs: **45996** (+16798).

¹ Produtos que alguma loja da mesma rede já ligou: é o que cada loja pode ganhar herdando o código (se a página existir nela com o mesmo nome).  
² Páginas nunca lidas ÷ leituras do dia que sobram para descobrir: 1.100 por rodada menos uma releitura por produto ligado, nunca menos de 30% (330). Conta pessimista: com a releitura espaçada, sobra mais.

## 3. Releitura dos produtos já ligados

- Nas últimas 4 semanas, 82712 releituras do mesmo produto na mesma loja; **3118 (3.8%)** trouxeram preço diferente do anterior.
- Estoque da última leitura: o banco ainda não tem a coluna (entra na primeira coleta com o código de 29/11).
- Desde 29/11, preço parado há 14 dias ou mais é relido a cada 2 dias, e produto esgotado a cada 3: a leitura que sobra vai para páginas nunca lidas.

## 4. Preço entre lojas da mesma rede (mesmo produto, mesmo dia)

| Rede | Produto-dia em 2+ lojas | Preço igual em todas | Diferença mediana quando difere |
|---|---:|---:|---:|
| Bellavia | 1046 | 98% | 12.3% |
| Big Box | 6776 | 74% | 8.3% |
| Super Veneza | 4638 | 87% | 16.7% |

Cada loja continua lida separadamente: mesmo na rede com preço mais uniforme, a diferença existe e é o que interessa a quem compra.

