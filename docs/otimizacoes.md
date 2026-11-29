# Otimizações: medidas, feitas, previstas e descartadas

Os números vêm do banco de 29/11/2026 (`relatorios/oportunidades.md`, gerado por `ferramentas/oportunidades.py`).
Para conferir uma previsão, basta rodar o script de novo e comparar com a coluna "Previsão".

## O gargalo

Cada loja lida pelo nome tem de 9 a 21 mil produtos, e uma rodada lê cerca de **1.100 páginas** (2 segundos entre
acessos ao mesmo site, por cortesia; não vamos acelerar isso). Ganhar é decidir **melhor o que ler**, e não ler mais rápido.

## Feitas em 29/11

| # | Otimização | Evidência | Previsão (conferir com o relatório) |
|---|---|---|---|
| F1 | **Herança entre lojas irmãs**: página que outra loja da mesma rede já ligou é lida primeiro e herda o código (se o nome for igual) | mesmo endereço, mesmo código em mais de 99% dos produtos ligados nas duas lojas | os vínculos loja×produto devem ir de **15.612** para perto de **44.922** (teto pela rede). Lojas novas do Big Box: de ~206 para ~1.800 ligados em 2 a 3 rodadas; Bellavia e Super Veneza novas: de ~200 para ~1.000 a 1.300 |
| F2 | **Releitura espaçada**: preço parado há 14 dias ou mais é relido a cada 2 dias; esgotado, a cada 3 | só **3,8%** de 81.329 releituras trouxeram preço diferente; ~1.170 dos 3.024 ligados do Big Box sem preço havia 14 dias, mas relidos antes de tudo | a partir de meados de dezembro (quando os preços completarem 14 dias parados), a releitura de cada loja deve cair para cerca da metade, e a sobra vai para páginas nunca lidas |
| F3 | **30% da leitura reservada para descobrir** páginas nunca lidas, intercaladas com as releituras | com a herança, cada loja terá mais ligados (até ~3.000) do que leituras por dia (~1.100): sem reserva, a descoberta pararia de vez | toda loja com páginas nunca lidas lê pelo menos ~330 novas por rodada. Catálogo inteiro lido: de 14 a 60 dias por loja (coluna "Dias para ler tudo") |
| F4 | **Tempo que sobra passa para a loja seguinte** do grupo | o Fort é recusado logo no início e os 40 min dele ficavam parados | +~1.100 páginas por dia para a loja do grupo do Fort |
| F5 | Super Veneza Cruzeiro 1101, achada nos registros públicos de certificados | 21.509 produtos no sitemap; leitura de teste correta | entra com os códigos herdados das outras Super Veneza |

**Resultado medido de F1 (coleta de 29/11, tarde, uma rodada):** vínculos loja×produto de **15.612 para 29.198**;
produtos com preço em 2 ou mais lojas (últimos 3 dias) de **1.564 para 2.365**, em 5 ou mais de 419 para 1.281.
Exemplos: Super Veneza Cruzeiro 1101 entrou já com 1.166 ligados; Big Box Lago Norte de 206 para 1.246; Bellavia
Noroeste de 209 para 1.166. Exceções: Bellavia Asa Norte (0 herdados: os endereços dela são diferentes dos das irmãs)
e Big Box 410/411 Sul (245 herdados, pelo mesmo motivo em parte). F2 a F4 entram na coleta de 30/11.

## Propostas (ainda não feitas)

| # | Oportunidade | Evidência | Ganho previsto | Custo |
|---|---|---|---|---|
| P1 | Tirar o "catálogo pelo sitemap (domingos)" do passo `base` e rodá-lo num passo à parte | aos domingos o `base` leva 2h03 (40 min só desse passo) e vira o caminho mais longo; em dia de semana ele leva 45 min e as lojas, 81 | coleta de domingo termina ~30 a 40 min antes. Nenhum ganho nos outros dias | baixo |
| P2 | Medir quanto dos 466 preços de encarte vira comparação com código de barras | o relatório ainda não lê `encartes.json` (só existe no site publicado) | sem previsão até medir | baixo |
| P3 | Fort: coletor no seu PC (seu acesso de usuário, no seu ritmo) ou pedido à rede | 2.236 produtos ligados parados desde 14/11 | volta um atacadista inteiro à comparação | depende de você |
| P4 | Endereços das outras 15 lojas Big Box | 9 de 24 achadas; com a herança, cada loja nova entraria já com ~3.000 produtos ligáveis | ~15 lojas × ~1.800 vínculos herdáveis | depende de você me passar os endereços |

## Descartadas, e por quê

| Ideia | Por que não |
|---|---|
| Ler só uma loja por rede e copiar o preço para as irmãs | o preço é igual em todas em 75% dos casos no Big Box, 91% no Super Veneza e 98% no Bellavia; quando difere, a diferença mediana é de 7,7% a 25%. Copiar esconderia justamente a diferença que interessa |
| Diminuir o intervalo entre acessos ou abrir mais leituras ao mesmo tempo | 2 s por site é cortesia com o mercado; as 10 partes já rodam em paralelo |
| Lista de lojas pela API interna da Instabuy | exige parâmetros não documentados; a checagem de segurança barrou como acesso não autorizado e concordamos |
| Consulta ao crt.sh | o robots.txt de lá não permite robôs na consulta (usamos o Cert Spotter, que tem API pública para isso) |
