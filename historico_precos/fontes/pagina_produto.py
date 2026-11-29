"""Preço lido direto da página pública do produto, pelo dado estruturado que a loja publica para buscadores.

Muitas lojas bloqueiam robôs na API de catálogo, mas liberam no robots.txt as páginas de produto e publicam um
mapa do site (sitemap) com todas elas. Cada página traz um bloco JSON-LD (schema.org/Product) com nome, GTIN,
marca e preço: é o que o Google lê. Aqui lemos o mesmo, respeitando o robots.txt e o intervalo entre acessos.
"""

from __future__ import annotations

import gzip
import re
from datetime import date, timedelta
from urllib.parse import urlsplit

from ..modelo import PontoDePreco, Produto
from ..rede import Navegador
from ..extratores import precos_json_ld

_RE_LOC = re.compile(r"<loc>\s*([^<\s]+)\s*</loc>")


def ler(nav: Navegador, url: str, loja: str, cidade: str | None = None, hoje: date | None = None) -> tuple[Produto | None, PontoDePreco | None]:
    """Lê uma página de produto. Só devolve preço se a página declara GTIN válido e o produto está em estoque."""
    html = nav.get_texto(url)
    if not html:
        return None, None
    for p in precos_json_ld(html):
        gtin = re.sub(r"\D", "", p.gtin or "")
        if not re.fullmatch(r"\d{8}|\d{12,14}", gtin):
            continue
        produto = Produto(gtin, nome=p.nome, fonte=f"página da loja ({loja})")
        if re.search(r'"availability"\s*:\s*"[^"]*OutOfStock', html):
            return produto, None  # sem estoque: o preço exibido não vale como preço de venda
        return produto, PontoDePreco(
            ean=gtin, preco=p.preco, preco_de=p.preco_de, data_observada=(hoje or date.today()).isoformat(),
            fonte="pagina-produto", loja=loja, url_origem=url, url_evidencia=url, metodo="json-ld", cidade=cidade,
            descricao=p.nome,
        )
    return None, None


def urls_do_sitemap(nav: Navegador, sitemap: str, padrao_produto: str = r"/p$", termos: list[str] | None = None,
                    max_arquivos: int = 60) -> list[str]:
    """URLs de produto listadas no sitemap da loja; com `termos`, só as que têm o termo no endereço."""
    from .wayback import normalizar_slug

    padrao = re.compile(padrao_produto)
    filtros = [re.sub(r"[^a-z0-9]+", "-", normalizar_slug(t)).strip("-") for t in (termos or [])]
    fila, lidos, achadas = [sitemap], 0, []
    while fila and lidos < max_arquivos:
        url = fila.pop(0)
        if urlsplit(url).path.endswith(".gz"):
            # sitemap comprimido (Nuvemshop: sitemap.xml.gz)
            bruto = nav.get_bytes(url)
            # alguns servidores já entregam o .gz descomprimido (Super Adega)
            try:
                texto = (gzip.decompress(bruto) if bruto[:2] == b"\x1f\x8b" else bruto).decode("utf-8", "replace") if bruto else None
            except (OSError, EOFError):
                texto = None
        else:
            texto = nav.get_texto(url)
        lidos += 1
        if not texto:
            continue
        locs = _RE_LOC.findall(texto)
        if "<sitemapindex" in texto:
            # índices: primeiro os sitemaps de produto
            fila = sorted(locs, key=lambda u: 0 if re.search(r"product|produto", u, re.I) else 1) + fila
            fila = [u for u in fila if not re.search(r"categor|brand|marca|institucional|collection", u, re.I)]
            continue
        for u in locs:
            caminho = urlsplit(u).path
            if padrao.search(caminho) and (not filtros or any(f in caminho.lower() for f in filtros)):
                achadas.append(u)
    return list(dict.fromkeys(achadas))


def catalogar(nav: Navegador, banco, loja: dict, termos: list[str], limite: int = 100, lojas_arquivo: list[str] | None = None,
              ja_conhecidas: set[str] | None = None) -> dict:
    """Acha páginas de produto pelo sitemap, lê cada uma (no máximo `limite`) e guarda produto, página e preço de hoje.

    A mesma página também entra para as lojas do tipo 'arquivo' do mesmo domínio, para o histórico vir do Wayback.
    """
    conhecidas = ja_conhecidas if ja_conhecidas is not None else {
        u for (u,) in banco.con.execute("SELECT url FROM paginas_produto WHERE loja = ?", (loja["nome"],))}
    urls = [u for u in urls_do_sitemap(nav, loja["sitemap"], loja.get("padrao_produto", r"/p$"), termos) if u not in conhecidas]
    resumo = {"no_sitemap": len(urls), "lidas": 0, "com_gtin": 0, "precos": 0}
    pontos = []
    for url in urls[:limite]:
        produto, ponto = ler(nav, url, loja["nome"], loja.get("cidade"))
        resumo["lidas"] += 1
        if produto is None:
            continue
        resumo["com_gtin"] += 1
        if not banco.produto(produto.ean):
            banco.salvar_produto(produto)
        for nome in [loja["nome"], *(lojas_arquivo or [])]:
            banco.salvar_pagina(produto.ean, nome, url)
        if ponto:
            pontos.append(ponto)
    resumo["precos"] = banco.salvar_precos(pontos)
    return resumo


# ---------------- lojas sem código de barras no site: vínculo por nome ----------------

_ESQUEMA_LOJA = """
CREATE TABLE IF NOT EXISTS produtos_loja (
    loja TEXT NOT NULL, url TEXT PRIMARY KEY, nome TEXT, marca TEXT, preco REAL, data TEXT,
    ean TEXT, semelhanca REAL, nome_catalogo TEXT, lido_em TEXT, estoque INTEGER, mudou_em TEXT
);
CREATE INDEX IF NOT EXISTS produtos_loja_ean ON produtos_loja (ean);
"""
# colunas que entraram depois (bancos antigos não têm): estoque da última leitura (1/0) e dia em que o preço mudou
_COLUNAS_NOVAS = (("estoque", "INTEGER"), ("mudou_em", "TEXT"))


def preparar_tabela(con) -> None:
    con.executescript(_ESQUEMA_LOJA)
    tem = {r[1] for r in con.execute("PRAGMA table_info(produtos_loja)")}
    for nome, tipo in _COLUNAS_NOVAS:
        if nome not in tem:
            con.execute(f"ALTER TABLE produtos_loja ADD COLUMN {nome} {tipo}")
    con.commit()


# releitura de produto já ligado: preço que não muda há 14 dias é relido a cada 2 dias; esgotado, a cada 3. Medido em
# 29/11/2026: só 3,8% de 81 mil releituras traziam preço diferente do anterior, e ~1/3 dos ligados do Big Box estava
# sem preço havia 14 dias, mas era relido antes de tudo
DIAS_PRECO_PARADO = 14
INTERVALO_PARADO = 2
INTERVALO_ESGOTADO = 3
# parte da leitura do dia guardada para páginas nunca lidas (sem isso, com mais produtos ligados do que páginas lidas
# por dia, a loja nunca mais descobriria produtos)
FRACAO_DESCOBERTA = 0.3


def _dias_entre(a: str | None, b: str) -> int | None:
    if not a:
        return None
    try:
        return (date.fromisoformat(b) - date.fromisoformat(a[:10])).days
    except ValueError:
        return None


def montar_fila(linhas, dia: str, herdados: dict, limite: int, fracao_descoberta: float = FRACAO_DESCOBERTA) -> list[str]:
    """linhas: (url, ligado, lido_em, data, estoque, mudou_em). Ordem da leitura do dia:
    1) ligados vencidos (em estoque e com preço mudando: todo dia; preço parado: a cada 2 dias; esgotado: a cada 3),
       o lido há mais tempo primeiro, intercalados com 2) as nunca lidas (primeiro as que uma loja irmã já ligou),
       que ficam com pelo menos `fracao_descoberta` da leitura; 3) o resto, o lido há mais tempo primeiro."""
    reler, descobrir, resto = [], [], []
    for url, ligado, lido_em, data, estoque, mudou_em in linhas:
        if lido_em is None:
            descobrir.append((urlsplit(url).path not in herdados, url))
            continue
        idade = _dias_entre(data, dia)
        if ligado:
            parado = _dias_entre(mudou_em, dia)
            intervalo = INTERVALO_ESGOTADO if estoque == 0 else INTERVALO_PARADO if (parado or 0) >= DIAS_PRECO_PARADO else 1
            if idade is None or idade >= intervalo:
                reler.append((-(idade if idade is not None else 9999), url))
                continue
        resto.append((lido_em, url))
    reler.sort()
    descobrir.sort(key=lambda r: r[0])  # sort estável: dentro de cada grupo, a ordem do sitemap
    resto.sort()
    reler, descobrir, resto = [u for _, u in reler], [u for _, u in descobrir], [u for _, u in resto]
    n_desc = min(len(descobrir), max(limite - len(reler), round(limite * fracao_descoberta)))
    n_reler = min(len(reler), limite - n_desc)
    fila, i, j = [], 0, 0
    while i < n_reler or j < n_desc:  # intercala, para o fim do tempo da rodada não cortar só um dos lados
        if j < n_desc and (i >= n_reler or j * (n_reler + n_desc) < (i + j + 1) * n_desc):
            fila.append(descobrir[j]); j += 1
        else:
            fila.append(reler[i]); i += 1
    sobra = [u for u in reler[n_reler:] + descobrir[n_desc:] + resto]
    return (fila + sobra)[:limite]


def ean_valido(codigo: str) -> bool:
    """Confere o dígito verificador de EAN-8, UPC-12, EAN-13 e GTIN-14."""
    if not re.fullmatch(r"\d{8}|\d{12,14}", codigo or ""):
        return False
    corpo, dv = codigo[:-1], int(codigo[-1])
    soma = sum(int(d) * (3 if i % 2 == 0 else 1) for i, d in enumerate(reversed(corpo)))
    return (10 - soma % 10) % 10 == dv


def _palavras(texto: str) -> set[str]:
    from .wayback import normalizar_slug

    return {p for p in re.split(r"[^a-z0-9]+", normalizar_slug(texto or "")) if len(p) > 1}


def _dados_pagina(html: str, url: str | None = None, exigir_endereco: bool = False) -> dict | None:
    """Nome, marca, preço, GTIN e estoque do JSON-LD de produto.

    Página com mais de um produto no JSON-LD (Super Adega põe o destaque da Black Friday antes do produto da página):
    fica o que tem o mesmo endereço ou o nome mais parecido com o endereço; se nenhum bate, nada (melhor sem preço
    do que o preço de outro produto). Com `exigir_endereco` (loja marcada com "conferir_endereco"), mesmo um produto
    só precisa bater com o endereço: na Super Adega, endereços antigos do sitemap abrem a página de outro produto."""
    import json

    from ..extratores import para_float

    achados = []
    for bloco in re.findall(r'<script[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', html or "", re.S | re.I):
        try:
            dado = json.loads(bloco.strip())
        except json.JSONDecodeError:
            continue
        for obj in (dado if isinstance(dado, list) else [dado] + (dado.get("@graph", []) if isinstance(dado, dict) else [])):
            if not isinstance(obj, dict) or "Product" not in (obj.get("@type") if isinstance(obj.get("@type"), list) else [obj.get("@type")]):
                continue
            ofertas = obj.get("offers") or {}
            ofertas = ofertas[0] if isinstance(ofertas, list) and ofertas else ofertas
            if isinstance(ofertas, dict) and isinstance(ofertas.get("offers"), list) and ofertas["offers"]:
                ofertas = ofertas["offers"][0]
            ofertas = ofertas if isinstance(ofertas, dict) else {}
            marca = obj.get("brand")
            achados.append(({
                "nome": obj.get("name"), "marca": marca.get("name") if isinstance(marca, dict) else marca,
                "gtin": str(obj.get("gtin13") or obj.get("gtin") or obj.get("gtin14") or obj.get("gtin12") or obj.get("gtin8") or ""),
                "preco": para_float(ofertas.get("price") or ofertas.get("lowPrice")),
                "sem_estoque": "OutOfStock" in str(ofertas.get("availability") or ""),
            }, str(obj.get("url") or ofertas.get("url") or "")))
    if not achados:
        return None
    if not url or (len(achados) == 1 and not exigir_endereco):
        return achados[0][0]
    caminho = urlsplit(url).path.rstrip("/")
    for dado, endereco in achados:
        if endereco and urlsplit(endereco).path.rstrip("/") == caminho:
            return dado
    slug = _palavras(caminho.rsplit("/", 1)[-1])
    nota, melhor = max(((len(slug & _palavras(d["nome"])) / max(len(slug), 1), d) for d, _ in achados), key=lambda x: x[0])
    return melhor if nota >= 0.5 else None


def revincular(banco, loja: dict, catalogo, dias: int = 30, hoje: date | None = None) -> dict:
    """Revalida os vínculos já feitos e refaz o das páginas já lidas e ainda sem código de barras, sem acessar o site
    de novo (útil quando a referência cresce ou as regras melhoram). O preço entra com a data em que a página foi lida."""
    con = banco.con
    preparar_tabela(con)
    desde = ((hoje or date.today()) - timedelta(days=dias)).isoformat()
    resumo, pontos = {"sem_vinculo": 0, "vinculadas": 0, "precos": 0, "desfeitos": 0}, []
    # 1) vínculos antigos que as regras atuais não aceitam mais (ex.: arroz preto ligado a arroz integral) são desfeitos,
    #    e os preços que vieram deles saem do banco
    for url, nome, marca, ean in list(con.execute(
            "SELECT url, nome, marca, ean FROM produtos_loja WHERE loja = ? AND ean IS NOT NULL AND nome IS NOT NULL "
            "AND semelhanca < 1", (loja["nome"],))):
        if catalogo.compativel(nome, marca, ean) or not catalogo.por_ean.get(ean):
            continue  # par ainda válido (ou código fora da referência desta rodada: não há como julgar)
        con.execute("UPDATE produtos_loja SET ean=NULL, semelhanca=NULL, nome_catalogo=NULL WHERE url=?", (url,))
        con.execute("DELETE FROM precos WHERE ean=? AND loja=? AND url_origem=? AND metodo='vinculo-nome'", (ean, loja["nome"], url))
        resumo["desfeitos"] += 1
    usados = {e for (e,) in con.execute("SELECT ean FROM produtos_loja WHERE loja = ? AND ean IS NOT NULL", (loja["nome"],))}
    for url, nome, marca, preco, dia in list(con.execute(
            "SELECT url, nome, marca, preco, data FROM produtos_loja WHERE loja = ? AND ean IS NULL AND nome IS NOT NULL "
            "AND preco IS NOT NULL AND (estoque IS NULL OR estoque <> 0) AND data >= ?", (loja["nome"], desde))):
        resumo["sem_vinculo"] += 1
        v = catalogo.vincular(nome, marca)
        if not v or v.ean in usados:  # um código de barras só vale para um produto da mesma loja
            continue
        usados.add(v.ean)
        con.execute("UPDATE produtos_loja SET ean=?, semelhanca=?, nome_catalogo=? WHERE url=?", (v.ean, v.semelhanca, v.nome_catalogo, url))
        resumo["vinculadas"] += 1
        pontos.append(PontoDePreco(ean=v.ean, preco=preco, data_observada=dia, fonte="pagina-produto", loja=loja["nome"],
                                   cidade=loja.get("cidade"), url_origem=url, url_evidencia=url, metodo="vinculo-nome",
                                   descricao=nome))
    con.commit()
    resumo["precos"] = banco.salvar_precos(pontos)
    return resumo


def _nome_igual(a: str | None, b: str | None) -> bool:
    return bool(a and b) and " ".join(a.lower().split()) == " ".join(b.lower().split())


def vinculos_das_irmas(con, loja: str, irmas) -> dict[str, tuple]:
    """Lojas da mesma rede (Big Box, Bellavia, Super Veneza na Instabuy) usam o mesmo endereço para o mesmo produto:
    caminho da página -> (ean, nome, semelhança, nome no catálogo) já ligado numa loja irmã. Conferido em 29/11/2026:
    em mais de 99% dos produtos ligados nas duas lojas o código era o mesmo. Caminho com códigos diferentes entre as
    irmãs fica de fora."""
    irmas = [n for n in (irmas or []) if n != loja]
    if not irmas:
        return {}
    marcas = ",".join("?" * len(irmas))
    vistos: dict[str, tuple | None] = {}
    for url, ean, nome, nota, nome_cat in con.execute(
            f"SELECT url, ean, nome, semelhanca, nome_catalogo FROM produtos_loja WHERE loja IN ({marcas}) "
            "AND ean IS NOT NULL AND nome IS NOT NULL", irmas):
        caminho = urlsplit(url).path
        atual = vistos.get(caminho, ())
        if atual == ():
            vistos[caminho] = (ean, nome, nota, nome_cat)
        elif atual is not None and atual[0] != ean:
            vistos[caminho] = None
    return {c: v for c, v in vistos.items() if v}


def catalogar_por_nome(nav: Navegador, banco, loja: dict, catalogo, limite: int = 1000, hoje: date | None = None, ate=None,
                       irmas=None) -> dict:
    """Lê, em rodízio, até `limite` páginas de produto da loja (ordem em `montar_fila`) e vincula cada uma a um EAN pelo nome. Preço só entra quando o
    vínculo passa nas regras de `vinculo`."""
    from ..modelo import agora_iso

    con = banco.con
    preparar_tabela(con)
    dia = (hoje or date.today()).isoformat()
    conhecidas = {u for (u,) in con.execute("SELECT url FROM produtos_loja WHERE loja = ?", (loja["nome"],))}
    novas = [u for u in urls_do_sitemap(nav, loja["sitemap"], loja.get("padrao_produto", r"/p/")) if u not in conhecidas]
    con.executemany("INSERT OR IGNORE INTO produtos_loja (loja, url) VALUES (?, ?)", [(loja["nome"], u) for u in novas])
    con.commit()
    # ordem da leitura: ver montar_fila (ligados vencidos intercalados com as nunca lidas, depois o resto)
    herdados = vinculos_das_irmas(con, loja["nome"], irmas)
    linhas = con.execute("SELECT url, ean IS NOT NULL, lido_em, data, estoque, mudou_em FROM produtos_loja WHERE loja = ? "
                         "AND NOT (ean IS NOT NULL AND data = ?)", (loja["nome"], dia)).fetchall()
    fila = montar_fila(linhas, dia, herdados, limite)
    resumo = {"novas_no_sitemap": len(novas), "lidas": 0, "com_preco": 0, "vinculadas": 0, "precos": 0, "bloqueios": 0,
              "herdadas": 0}
    pontos = []
    for url in fila:
        if ate and ate():
            resumo["parou"] = "tempo da rodada acabou; a próxima continua de onde parou"
            break
        html = nav.get_texto(url)
        if html is None:
            ultimo = nav.registro[-1] if nav.registro else {}
            if ultimo.get("status") in (403, 429, -1):
                resumo["bloqueios"] += 1
                if resumo["bloqueios"] >= 5:
                    resumo["parou"] = f"o site recusou {resumo['bloqueios']} acessos seguidos (HTTP {ultimo.get('status')}); paramos"
                    break
            continue
        resumo["bloqueios"] = 0
        resumo["lidas"] += 1
        d = _dados_pagina(html, url, bool(loja.get("conferir_endereco"))) or {}
        ean, nota, nome_cat, por_codigo = None, None, None, False
        if ean_valido(re.sub(r"\D", "", d.get("gtin") or "")):
            ean, nota, por_codigo = re.sub(r"\D", "", d["gtin"]), 1.0, True
        elif d.get("nome"):
            irma = herdados.get(urlsplit(url).path)
            if irma and _nome_igual(d["nome"], irma[1]):
                candidato = (irma[0], irma[2], irma[3])
            else:
                irma = None
                v = catalogo.vincular(d["nome"], d.get("marca"))
                candidato = (v.ean, v.semelhanca, v.nome_catalogo) if v else None
            # um código de barras só pode valer para um produto da mesma loja: o primeiro vínculo fica
            ja = candidato and con.execute("SELECT 1 FROM produtos_loja WHERE loja = ? AND ean = ? AND url <> ? LIMIT 1",
                                           (loja["nome"], candidato[0], url)).fetchone()
            if candidato and not ja:
                ean, nota, nome_cat = candidato
                resumo["herdadas"] += bool(irma)
        antes = con.execute("SELECT preco, mudou_em FROM produtos_loja WHERE url=?", (url,)).fetchone() or (None, None)
        mudou_em = dia if antes[1] is None or (d.get("preco") is not None and antes[0] is not None
                                               and abs(d["preco"] - antes[0]) > 0.005) else antes[1]
        estoque = None if not d else 0 if d.get("sem_estoque") or not d.get("preco") else 1
        con.execute("UPDATE produtos_loja SET nome=?, marca=?, preco=?, data=?, ean=?, semelhanca=?, nome_catalogo=?, lido_em=?, "
                    "estoque=?, mudou_em=? WHERE url=?",
                    (d.get("nome"), d.get("marca"), d.get("preco"), dia, ean, nota, nome_cat, agora_iso(), estoque, mudou_em, url))
        if d.get("preco") and not d.get("sem_estoque"):
            resumo["com_preco"] += 1
            if ean:
                resumo["vinculadas"] += 1
                pontos.append(PontoDePreco(
                    ean=ean, preco=d["preco"], data_observada=dia, fonte="pagina-produto", loja=loja["nome"],
                    cidade=loja.get("cidade"), url_origem=url, url_evidencia=url,
                    metodo="json-ld" if por_codigo else "vinculo-nome", descricao=d.get("nome"),
                ))
    con.commit()
    resumo["precos"] = banco.salvar_precos(pontos)
    return resumo
