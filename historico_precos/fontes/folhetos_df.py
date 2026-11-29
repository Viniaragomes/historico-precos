"""Encartes publicados nos sites dos próprios mercados do DF (sem intermediário).

- Atacadão Dia a Dia: ofertas.diaadiaatacadista.com.br é um WordPress com o tipo de conteúdo "ofertas"; o JSON público
  traz, para cada tabloide, a região (DF), as lojas, o PDF, as imagens das páginas e a data em que a oferta sai do ar.
- Dona: a página donafazbem.com.br/folheto/ofertas/ tem o link do PDF do folheto vigente; o nome do arquivo traz o
  período ("...-19-a-21-10-2026.pdf").
- Ultrabox: o WordPress do site (ultraboxatacado.com.br) publica as páginas do encarte como imagens na lista pública de
  mídia (/wp-json/wp/v2/media), com grupo de lojas e data no nome ("ultrabox-rede-2026-11-07-pagina-1.jpeg").
- Assaí DF: o site do Assaí recusa robôs; os folhetos "ofertas DF" diários são lidos no Portafolhetos
  (portafolhetos.com.br), que os republica. O robots.txt de lá permite a página de cada folheto e proíbe a paginação
  ("?page="); as imagens das páginas ficam num servidor de imagens que permite acesso, então são lidas direto de lá.
- Costa Atacadão: a página de ofertas (costaatacadao.com.br/ofertas/) lista as imagens dos tabloides, com a região no
  nome do arquivo ("...-df_0001_02.png" x "...-go-e-entorno..."); só entram os do DF.
- Primor: o WordPress do site publica as imagens de ofertas do dia na lista pública de mídia ("WhatsApp-Image-2026-11-07...").
robots.txt de todos libera esses caminhos (conferido em 08/11/2026).
"""

from __future__ import annotations

import re
from datetime import date, timedelta
from html import unescape

from ..rede import Navegador
from .encartesdf import Encarte

DIA_A_DIA = "https://ofertas.diaadiaatacadista.com.br/wp-json/wp/v2/ofertas?per_page=50"
DONA = "https://donafazbem.com.br/folheto/ofertas/"
_RE_PDF_DONA = re.compile(r"https?://donafazbem\.com\.br/wp-content/uploads/(\d{4})/(\d{2})/[^\"'\s<>]+?\.pdf", re.I)


def dia_a_dia(nav: Navegador) -> list[Encarte]:
    ofertas = nav.get_json(DIA_A_DIA)
    saida = []
    for x in ofertas if isinstance(ofertas, list) else []:
        acf = x.get("acf") or {}
        if "DF" not in (acf.get("regiao") or []):
            continue
        futuro = x.get("publishpress_future_action") or {}
        fim = (futuro.get("date") or "")[:10] if futuro.get("enabled") else None
        lojas = acf.get("segmentacao_df") or []
        titulo = " ".join(unescape((x.get("title") or {}).get("rendered", "")).split())
        for t in acf.get("tabloide") or []:
            imagens = [i for i in (t.get("paginas_do_tabloide") or []) if isinstance(i, str)]
            if imagens or t.get("pdf_do_tabloide"):
                saida.append(Encarte(post=x.get("link") or "https://ofertas.diaadiaatacadista.com.br/",
                                     titulo=f"{titulo} ({len(lojas)} lojas)" if lojas else titulo,
                                     mercado="Atacadão Dia a Dia", publicado=(x.get("date") or "")[:10],
                                     validade_fim=fim or None, imagens=imagens, pdf=t.get("pdf_do_tabloide") or None))
    return saida


def validade_do_arquivo(nome: str) -> str | None:
    """'DONA-Festival-Carrinho-Cheio-19-a-21-10-2026.pdf' -> '2026-10-21' (último dia do período no nome)."""
    datas = re.findall(r"(?<!\d)(\d{1,2})[-_.](\d{1,2})[-_.](20\d{2})(?!\d)", nome)
    if not datas:
        return None
    d, m, a = (int(v) for v in datas[-1])
    try:
        return date(a, m, d).isoformat()
    except ValueError:
        return None


def dona(nav: Navegador) -> list[Encarte]:
    html = nav.get_texto(DONA) or ""
    saida, vistos = [], set()
    for achado in _RE_PDF_DONA.finditer(html):
        url = achado.group(0)
        if url in vistos:
            continue
        vistos.add(url)
        nome = url.rsplit("/", 1)[-1]
        saida.append(Encarte(post=DONA, titulo=nome.rsplit(".", 1)[0].replace("-", " "), mercado="Dona",
                             publicado=f"{achado.group(1)}-{achado.group(2)}-01", validade_fim=validade_do_arquivo(nome),
                             imagens=[], pdf=url))
    return saida


ULTRABOX_MIDIA = "https://ultraboxatacado.com.br/wp-json/wp/v2/media?per_page=60&_fields=source_url,date"
ULTRABOX_OFERTAS = "https://ultraboxatacado.com.br/ofertas/"
_RE_ULTRABOX = re.compile(r"/ultrabox-([a-z0-9-]+?)-(\d{4})-(\d{2})-(\d{2})-pagina-(\d+)\.(?:jpe?g|png|webp)$", re.I)


def ultrabox(nav: Navegador, hoje: date | None = None, dias: int = 6) -> list[Encarte]:
    """Páginas de encarte publicadas nos últimos `dias`, agrupadas por grupo de lojas e data do nome do arquivo."""
    hoje = hoje or date.today()
    midia = nav.get_json(ULTRABOX_MIDIA)
    grupos: dict[tuple[str, str], list[tuple[int, str]]] = {}
    for m in midia if isinstance(midia, list) else []:
        url = (m.get("source_url") or "").strip()
        achado = _RE_ULTRABOX.search(url)
        if not achado:
            continue
        grupo, a, mes, d, pagina = achado.groups()
        try:
            dia = date(int(a), int(mes), int(d))
        except ValueError:
            continue
        if not (hoje - timedelta(days=dias) <= dia <= hoje + timedelta(days=7)):
            continue
        grupos.setdefault((grupo, dia.isoformat()), []).append((int(pagina), url))
    return [Encarte(post=ULTRABOX_OFERTAS, titulo=f"Ultrabox {grupo.replace('-', ' ')} {dia}", mercado="Supermercado Ultrabox",
                    publicado=dia, validade_fim=None, imagens=[u for _, u in sorted(set(paginas))])
            for (grupo, dia), paginas in sorted(grupos.items())]


PORTAFOLHETOS_ASSAI = "https://www.portafolhetos.com.br/assai-atacadista/"
_RE_FOLHETO_DF = re.compile(r'href="(/assai-atacadista/[^"]*?ofertas-df-de-[a-z-]*?(\d{2})-(\d{2})-(\d{4})-(\d+)/)"')
_RE_PAGINA_0 = re.compile(r"(https://na\.leafletscdn\.com/thumbor/[^\"'\s]+?/com\.br/data/\d+/\d+/)0\.jpg")


def assai_df(nav: Navegador, hoje: date | None = None) -> list[Encarte]:
    """Folhetos "Assaí ofertas DF" de hoje em diante, republicados no Portafolhetos. Lê só a página principal de cada
    folheto (a paginação "?page=" é proibida pelo robots.txt de lá) e a imagem da capa, direto do servidor de imagens."""
    hoje = hoje or date.today()
    html = nav.get_texto(PORTAFOLHETOS_ASSAI) or ""
    saida, vistos = [], set()
    for caminho, d, mes, a, _id in _RE_FOLHETO_DF.findall(html):
        if caminho in vistos:
            continue
        vistos.add(caminho)
        try:
            dia = date(int(a), int(mes), int(d))
        except ValueError:
            continue
        if dia < hoje - timedelta(days=1):
            continue
        url = "https://www.portafolhetos.com.br" + caminho
        pagina = nav.get_texto(url) or ""
        base = _RE_PAGINA_0.search(pagina)
        if not base:
            continue
        # validade: "válidas até 08/11/2026" quando a página diz; senão, o dia do folheto
        fim = dia
        for trecho in re.findall(r"v[áa]lid[oa]s?([^<\"]{0,80})", pagina):
            for d_, m_, a_ in re.findall(r"(\d{2})/(\d{2})/(\d{4})", trecho):
                try:
                    fim = max(fim, date(int(a_), int(m_), int(d_)))
                except ValueError:
                    pass
        # só a capa: cada página tem endereço assinado próprio (não dá para montar) e a paginação é proibida no robots.txt
        saida.append(Encarte(post=url, titulo=f"Assaí ofertas DF de {dia.strftime('%d/%m/%Y')}", mercado="Assaí Atacadista",
                             publicado=dia.isoformat(), validade_fim=fim.isoformat(), imagens=[base.group(0)]))
    return saida


COSTA_OFERTAS = "https://costaatacadao.com.br/ofertas/"
_RE_COSTA = re.compile(r"https?://costaatacadao\.com\.br/wp-content/uploads/(\d{4})/(\d{2})/([a-z0-9-]+?-df)[-_]([0-9_-]+?)(?:-scaled)?\.(?:png|jpe?g|webp)", re.I)


def costa_df(nav: Navegador, hoje: date | None = None) -> list[Encarte]:
    """Tabloides do DF na página de ofertas do Costa Atacadão, agrupados pelo nome do tabloide (mês atual e anterior)."""
    hoje = hoje or date.today()
    html = nav.get_texto(COSTA_OFERTAS) or ""
    meses = {(hoje.year, hoje.month), ((hoje.replace(day=1) - timedelta(days=1)).year, (hoje.replace(day=1) - timedelta(days=1)).month)}
    grupos: dict[str, dict[str, str]] = {}
    for achado in _RE_COSTA.finditer(html):
        a, m, nome, pagina = achado.groups()
        if (int(a), int(m)) not in meses:
            continue
        # a mesma página aparece em vários tamanhos: fica a primeira (maior) de cada número de página
        grupos.setdefault(f"{a}-{m}|{nome}", {}).setdefault(pagina, achado.group(0))
    return [Encarte(post=COSTA_OFERTAS, titulo=nome.replace("-", " ").strip(), mercado="Costa Atacadão",
                    publicado=f"{chave.split('|')[0]}-01", validade_fim=None, imagens=[u for _, u in sorted(paginas.items())])
            for chave, paginas in sorted(grupos.items()) for nome in [chave.split("|")[1]]]


PRIMOR_MIDIA = "https://primorsupermercado.com.br/wp-json/wp/v2/media?per_page=40&_fields=source_url,date"


def primor(nav: Navegador, hoje: date | None = None, dias: int = 3) -> list[Encarte]:
    """Imagens de ofertas publicadas no site do Primor nos últimos `dias`, uma "edição" por dia de publicação."""
    hoje = hoje or date.today()
    midia = nav.get_json(PRIMOR_MIDIA)
    por_dia: dict[str, list[str]] = {}
    for m in midia if isinstance(midia, list) else []:
        url, dia = m.get("source_url") or "", (m.get("date") or "")[:10]
        if not re.search(r"\.(?:jpe?g|png|webp)$", url, re.I) or re.search(r"logo|banner|cover|linkedin", url, re.I):
            continue
        try:
            if date.fromisoformat(dia) < hoje - timedelta(days=dias):
                continue
        except ValueError:
            continue
        por_dia.setdefault(dia, []).append(url)
    return [Encarte(post="https://primorsupermercado.com.br/ofertas/", titulo=f"Primor ofertas {dia}", mercado="Supermercado Primor",
                    publicado=dia, validade_fim=None, imagens=sorted(urls)) for dia, urls in sorted(por_dia.items())]


BIGBOX_MIDIA = "https://institucional.bigbox.com.br/wp-json/wp/v2/media?per_page=60&_fields=source_url,date"
BIGBOX_OFERTAS = "https://institucional.bigbox.com.br/ofertas/"
# bigbox-acougue-1083-2026-11-25-pagina-1-scaled.webp, bigbox-black-1084-pagina-2-scaled.webp (sem data: vale a da mídia)
_RE_BIGBOX = re.compile(r"/bigbox-([a-z0-9-]+?)-(\d{3,5})(?:-(\d{4})-(\d{2})-(\d{2}))?-pagina-(\d+)(?:-scaled)?\.(?:jpe?g|png|webp)$", re.I)


def bigbox(nav: Navegador, hoje: date | None = None, dias: int = 6) -> list[Encarte]:
    """Folhetos oficiais do Big Box (site institucional, mídia pública do WordPress), um encarte por edição."""
    hoje = hoje or date.today()
    midia = nav.get_json(BIGBOX_MIDIA)
    edicoes: dict[str, dict] = {}
    for m in midia if isinstance(midia, list) else []:
        url = (m.get("source_url") or "").strip()
        achado = _RE_BIGBOX.search(url)
        if not achado:
            continue
        tema, edicao, a, mes, d, pagina = achado.groups()
        try:
            dia = date(int(a), int(mes), int(d)) if a else date.fromisoformat((m.get("date") or "")[:10])
        except ValueError:
            continue
        if not (hoje - timedelta(days=dias) <= dia <= hoje + timedelta(days=7)):
            continue
        e = edicoes.setdefault(edicao, {"tema": tema, "dia": dia, "paginas": set()})
        e["paginas"].add((int(pagina), url))
        e["dia"] = min(e["dia"], dia)
    return [Encarte(post=BIGBOX_OFERTAS, titulo=f"Big Box {e['tema'].replace('-', ' ')} {edicao}", mercado="Supermercado Big Box",
                    publicado=e["dia"].isoformat(), validade_fim=None, imagens=[u for _, u in sorted(e["paginas"])])
            for edicao, e in sorted(edicoes.items())]


SUPERVENEZA_MIDIA = "https://supervenezadf.com.br/wp-json/wp/v2/media?per_page=40&_fields=source_url,date"


def superveneza(nav: Navegador, hoje: date | None = None, dias: int = 4) -> list[Encarte]:
    """Imagens de ofertas que o Super Veneza publica no site (vêm do WhatsApp da rede), uma edição por dia."""
    hoje = hoje or date.today()
    midia = nav.get_json(SUPERVENEZA_MIDIA)
    por_dia: dict[str, list[str]] = {}
    for m in midia if isinstance(midia, list) else []:
        url, dia = (m.get("source_url") or "").strip(), (m.get("date") or "")[:10]
        arquivo = url.rsplit("/", 1)[-1]
        if not re.search(r"\.(?:jpe?g|png|webp)$", arquivo, re.I) or re.match(r"(?:logo|banner|loja-|app-|icone|icon)", arquivo, re.I):
            continue
        try:
            if date.fromisoformat(dia) < hoje - timedelta(days=dias):
                continue
        except ValueError:
            continue
        por_dia.setdefault(dia, []).append(url)
    return [Encarte(post="https://supervenezadf.com.br/", titulo=f"Super Veneza ofertas {dia}", mercado="Supermercado Super Veneza",
                    publicado=dia, validade_fim=None, imagens=sorted(urls)) for dia, urls in sorted(por_dia.items())]


def todos(nav: Navegador) -> list[Encarte]:
    saida = []
    for fonte in (dia_a_dia, dona, ultrabox, assai_df, costa_df, primor, bigbox, superveneza):
        try:
            saida += fonte(nav)
        except Exception as e:  # uma rede fora do ar não derruba as outras
            print(f"encartes de {fonte.__name__}: {e!r}")
    return saida
