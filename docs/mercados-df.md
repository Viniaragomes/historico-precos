# Supermercados do DF: situação de cada fonte (atualizado em 28/11/2026)

Levantamento a partir de fontes públicas: encartesdf.com.br (60 nomes de mercados com encarte no último ano),
busca dos sites oficiais e teste direto de cada site a partir do GitHub (robots.txt lido e respeitado, sem login,
sem burlar bloqueio). Detalhes: `reports/Fontes de preços do DF.md` e `research_notes/Fontes de preços do DF/`.

## 1. Preço lido direto do site da loja (catálogo)

| Mercado | Como | Código de barras |
|---|---|---|
| Atacadão | API pública VTEX (o GitHub é limitado por excesso de acessos) | sim |
| Oba Hortifruti | API pública VTEX (idem) | sim |
| Carrefour | sitemap + JSON-LD | sim |
| Big Box 402/403 Norte ("Big Box"), Lago Sul QI 23, 105 Sudoeste, Lago Sul QI 11, **Lago Norte, Águas Claras, 408 Norte, 410/411 Sul, 413 Sul** | Instabuy, um site por loja | não: vínculo pelo nome |
| Fort Atacadista | osuper, sitemap + JSON-LD. **Recusa o robô (HTTP 403) desde 14/11/2026** | não: vínculo pelo nome |
| Super Veneza Guará II, Cruzeiro 811, **Taguatinga Norte, Ceilândia, Guará I, Cruzeiro 1101** | Instabuy | não: vínculo pelo nome |
| Bellavia Jardim Botânico, **Noroeste, Asa Norte, Águas Claras, Sudoeste** | Instabuy | não: vínculo pelo nome |

Em negrito, as lojas achadas no mapeamento de 28 e 29/11/2026 (`ferramentas/diagnostico_mapear_lojas_df*.py`).

**Lojas da mesma rede (campo `rede` em `lojas.json`):** na Instabuy, as lojas de uma rede usam o mesmo endereço de
página para o mesmo produto. Conferido em 29/11/2026 no banco: entre produtos ligados nas duas lojas, o código de barras
era o mesmo em mais de 99% dos casos. Por isso, uma página que uma loja irmã já ligou a um código é lida primeiro e herda
o código, **mas só se o nome na página for igual ao da irmã** (e não herda quando duas irmãs discordam do código).
Na data, eram cerca de 15 mil páginas das lojas novas nessa situação.

### Testadas em 28/11 e não ligadas

| Mercado | Motivo |
|---|---|
| Super Adega (Ceilândia, bebidas) | o site permite e tem 5.300 produtos, mas a página aberta pelo endereço mostra **outro produto** (Hennessy XO abre Hennessy VS): preço não confiável |
| Sam's Club | API pública da VTEX dá preço e código de barras, mas a consulta da região pelo CEP é recusada ao GitHub (HTTP 429): sem garantia de que o preço é o de Brasília |
| Dia a Dia (diaadiaatacadista.com.br) | site institucional, sem preço de produto (o encarte em PDF continua sendo lido) |
| União, Bistecão (osuper) | sem sitemap de produtos |
| Ponto Alto, Caprichoso, Varejão da Fartura, Melhor Atacadista, Dona de Casa | sem loja online com preço |
| Super Maia, Bonamix, Vivendas | domínio não existe |
| Supercei, Tatico | certificado de segurança inválido / erro de conexão segura |
| Extra, Pão de Açúcar | preço só carregado por JavaScript, sem sitemap |
| Comper | robots.txt recusa (HTTP 403) |
| Big Box: outras 15 lojas (são 24 no DF) | o endereço de cada loja não segue um padrão; 888 palpites por quadra acharam 9 de 24. Os registros públicos de certificados (Cert Spotter, 29/11) mostram só as 8 já lidas: as outras devem estar sob certificado curinga. A lista de lojas da API interna da plataforma não foi usada (parâmetros não documentados) |
| Super Veneza PSUL, QNL, loja 02 do Guará II (a Cruzeiro II deve ser a Cruzeiro 1101, ligada em 29/11) | têm página de ofertas no site da rede, mas o site da loja na Instabuy não foi achado (PSUL e QNL podem ser as lojas de Ceilândia e Taguatinga Norte) |

## 2. Encarte lido no site do próprio mercado

| Mercado | Formato |
|---|---|
| Atacadão Dia a Dia | PDF com texto (leitura exata), por região DF |
| Dona | PDF do folheto |
| Ultrabox | imagens das páginas (mídia pública do WordPress) |
| Costa Atacadão | imagens dos tabloides "DF" (os de Goiás ficam de fora) |
| Primor | imagens das ofertas do dia |
| **Big Box** | folhetos oficiais (mídia pública do site institucional), desde 29/11/2026 |
| **Super Veneza** | imagens de ofertas publicadas no site da rede (muitas são do cartão da rede, pouco aproveitáveis), desde 29/11/2026 |
| Assaí Atacadista | capa do folheto "ofertas DF" via Portafolhetos (site do Assaí recusa robôs; paginação proibida no robots.txt de lá) |

## 3. Só pelo encartesdf.com.br (imagens republicadas)

União, Supercei, Atacadista Super Adega, Superbom, Bevia, Bellavia (demais lojas), Bistecão (e 421), Ideal, Mineirão,
Varejão da Fartura, Mais Econômico, Tatico, Brandão, Comper, Super Frota, Mega Box, SuperGiro, Então, Caprichoso,
Planeta, Via Norte, Favorito, Serve Mais, Vivendas Atacadão, Melhor Atacadista, Atacarejo Bonamix, G&L Atacarejo,
Espírito Santo, Indaiá, Barbosa, Ponto Alto, Tend Tudo, Ki Preço, Bom Preço, Mix, Rei Arthur, Guarapari.

Motivo de não haver fonte própria: site sem preço ou sem encarte (Tatico, Caprichoso, Varejão da Fartura), plataforma
sem lista de produtos (União e Bistecão: osuper sem sitemap), encarte desatualizado (Melhor Atacadista: abril/2026),
site com certificado inválido (Supercei, Mineirão), ofertas só por WhatsApp, Instagram ou Telegram (a maioria das
redes de bairro; Instagram e Facebook proíbem coleta automática), bloqueio a robôs (Comper: 403 até no robots.txt;
Super Adega e Superbom: captcha).

## 4. Fora do DF (Goiás, Entorno)

Cristal (Cidade Ocidental), Super Big e Atacadão Premium (Santo Antônio do Descoberto), Vizinhança e Tio Max
(Valparaíso e Luziânia), Super Marques (Planaltina-GO). Continuam aparecendo se o encartesdf publicar, mas não são DF.

## 5. Sem acesso legítimo hoje

Pão de Açúcar e Extra (preço só carregado por JavaScript, sem sitemap), iFood (403), apps de dark store (preço
próprio), Menor Preço Brasil (exige login gov.br). Dados de notas fiscais de consumidor do DF: pedido pela LAI
negado; cabe recurso (ver relatório).
