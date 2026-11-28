"""Mapeia, um por um, sites de mercados do DF: dá para ler o preço direto do site?

Para cada site: robots.txt (respeitado: se não permitir, não abre mais nada), página inicial, plataforma
(Instabuy, VTEX, VipCommerce, osuper, WordPress...), sitemap com páginas de produto e, numa página de produto,
se há preço e código de barras no JSON-LD. Também procura as outras lojas do Big Box, Bellavia e Super Veneza
(cada loja tem o próprio site na Instabuy). Só lê; sempre se identifica como robô; não insiste em recusa.
"""

import json
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import urlsplit
from urllib.robotparser import RobotFileParser

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from historico_precos.rede import USER_AGENT  # noqa: E402

_ultimo: dict[str, float] = {}
_robots: dict[str, RobotFileParser | None] = {}


def pegar(url, t=20, limite=3_000_000):
    host = urlsplit(url).netloc
    espera = 1.5 - (time.monotonic() - _ultimo.get(host, 0))
    if espera > 0:
        time.sleep(espera)
    _ultimo[host] = time.monotonic()
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept-Language": "pt-BR"})
    try:
        with urllib.request.urlopen(req, timeout=t) as r:
            return r.status, r.read(limite).decode("utf-8", "replace"), r.geturl()
    except urllib.error.HTTPError as e:
        return e.code, "", url
    except Exception as e:  # noqa: BLE001
        return 0, repr(e)[:100], url


def permitido(url):
    p = urlsplit(url)
    base = f"{p.scheme}://{p.netloc}"
    if base not in _robots:
        st, txt, _ = pegar(base + "/robots.txt")
        if st == 0:
            _robots[base] = None
            return False, f"robots.txt sem resposta ({txt[:60]})"
        if st in (401, 403):
            _robots[base] = None
            return False, f"robots.txt HTTP {st}"
        rp = RobotFileParser()
        rp.parse(txt.splitlines() if st == 200 else [])
        rp.sitemaps_ = re.findall(r"(?im)^\s*sitemap:\s*(\S+)", txt) if st == 200 else []
        _robots[base] = rp
    rp = _robots[base]
    if rp is None:
        return False, "robots.txt recusado/sem resposta"
    return rp.can_fetch(USER_AGENT, url), "ok"


def abrir(url, **kw):
    ok, motivo = permitido(url)
    if not ok:
        return -1, motivo, url
    return pegar(url, **kw)


MARCAS = {"instabuy": r"instabuy", "vtex": r"vtex(?:assets|commercestable|\.com)", "vipcommerce": r"vipcommerce",
          "osuper": r"osuper", "wordpress": r"wp-content", "shopify": r"cdn\.shopify", "nuvemshop": r"nuvemshop|lojavirtualnuvem",
          "lojaintegrada": r"lojaintegrada", "tray": r"tray\.com\.br|traycorp", "magento": r"mage/|Magento",
          "next": r"__NEXT_DATA__", "jsonld-product": r'"@type"\s*:\s*"Product"'}
PRODUTO = re.compile(r"/p/|/p$|/produto|/produtos/|/product/", re.I)


def locs(xml):
    return re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", xml)


def sitemap_produtos(base, html_sitemaps):
    candidatos = list(dict.fromkeys(html_sitemaps + [base + "/sitemap.xml", base + "/sitemap_index.xml"]))
    for sm in candidatos[:3]:
        st, x, _ = abrir(sm)
        if st != 200 or "<loc>" not in x:
            continue
        ls = locs(x)
        produtos = [l for l in ls if PRODUTO.search(l)]
        filhos = [l for l in ls if l.endswith(".xml") or "sitemap" in l.lower()]
        for f in [f for f in filhos if re.search(r"prod", f, re.I)][:2] + [f for f in filhos if not re.search(r"prod", f, re.I)][:1]:
            st2, x2, _ = abrir(f)
            if st2 == 200:
                produtos += [l for l in locs(x2) if PRODUTO.search(l)]
        return sm, len(ls), produtos
    return None, 0, []


def preco_da_pagina(url):
    st, h, _ = abrir(url)
    if st != 200:
        return f"HTTP {st}"
    blocos = re.findall(r'<script[^>]+application/ld\+json[^>]*>(.*?)</script>', h, re.S | re.I)
    for b in blocos:
        try:
            d = json.loads(b.strip())
        except Exception:  # noqa: BLE001
            continue
        itens = d if isinstance(d, list) else d.get("@graph", [d]) if isinstance(d, dict) else []
        for i in itens:
            if isinstance(i, dict) and i.get("@type") in ("Product", ["Product"]):
                o = i.get("offers") or {}
                o = o[0] if isinstance(o, list) and o else o
                preco = (o or {}).get("price") or (o or {}).get("lowPrice")
                gtin = i.get("gtin13") or i.get("gtin") or i.get("gtin8") or i.get("gtin14")
                return f"JSON-LD: nome={str(i.get('name'))[:50]!r} preço={preco} código={gtin}"
    m = re.search(r"R\$\s*\d{1,4},\d{2}", h)
    return f"sem JSON-LD de produto; preço no HTML: {m.group(0) if m else 'não'}"


def mapear(nome, base):
    print(f"\n===== {nome}: {base}")
    st, h, final = abrir(base + "/")
    if st == -1:
        print("   robots.txt não permite / não responde:", h)
        return
    print(f"   início: HTTP {st}{' → ' + final if final.rstrip('/') != base.rstrip('/') else ''}")
    if st != 200:
        return
    marcas = [k for k, rx in MARCAS.items() if re.search(rx, h)]
    print("   plataforma:", marcas or "não identificada")
    rp = _robots.get(f"{urlsplit(final).scheme}://{urlsplit(final).netloc}")
    base_final = f"{urlsplit(final).scheme}://{urlsplit(final).netloc}"
    sm, n, produtos = sitemap_produtos(base_final, getattr(rp, "sitemaps_", []) if rp else [])
    print(f"   sitemap: {sm} ({n} entradas), {len(produtos)} páginas de produto. ex.: {produtos[:2]}")
    if produtos:
        print("   produto:", preco_da_pagina(produtos[len(produtos) // 2]))
    cidades = sorted(set(re.findall(r"(Bras[ií]lia|Guar[áa]|Riacho Fundo|Samambaia|Ceil[âa]ndia|Taguatinga|Gama|Sobradinho|"
                                    r"Planaltina|Santa Maria|Recanto|[ÁA]guas Claras|Asa (?:Norte|Sul)|Lago (?:Sul|Norte)|"
                                    r"Sudoeste|Noroeste|Cruzeiro|Vicente Pires|Paranoá|São Sebastião|Valpara[íi]so|Goi[âa]nia)", h)))
    print("   lugares citados:", cidades[:12])
    subs = sorted(set(re.findall(r"https?://([a-z0-9-]+\.(?:instabuy|bigboxdelivery)\.com\.br)", h)))
    if subs:
        print("   lojas Instabuy citadas:", subs)


def main():
    # ---- 1) descobrir as outras lojas das redes que já lemos (cada loja = um site na Instabuy)
    print("############ Descoberta de lojas (Big Box, Bellavia, Super Veneza)")
    achadas: set[str] = set()
    for url in ["https://bigboxdelivery.com.br/", "https://institucional.bigbox.com.br/lojas", "https://institucional.bigbox.com.br/",
                "https://www.bigbox.com.br/lojas", "https://superveneza.instabuy.com.br/", "https://supervenezacruzeiro811.instabuy.com.br/",
                "https://bellaviajardimbotanico.instabuy.com.br/", "https://linktr.ee/bellaviasupermercados", "https://linktr.ee/supercei",
                "https://bellaviasupermercados.com.br/", "https://superveneza.com.br/", "https://www.superveneza.com.br/"]:
        st, h, final = abrir(url)
        subs = sorted(set(re.findall(r"https?://([a-z0-9-]+\.(?:instabuy|bigboxdelivery)\.com\.br)", h)))
        achadas.update(subs)
        print(f"{url}: HTTP {st}; lojas citadas: {subs}")
        for trecho in re.findall(r'.{0,80}"subdomain"\s*:\s*"[^"]+".{0,80}', h)[:8]:
            print("    subdomain:", trecho)
    print("TODAS AS LOJAS ACHADAS:", sorted(achadas))

    # ---- 2) cada loja achada que ainda não lemos
    JA = {"bigboxdelivery.com.br", "qi23.bigboxdelivery.com.br", "105sudoeste.bigboxdelivery.com.br", "lagosul.bigboxdelivery.com.br",
          "superveneza.instabuy.com.br", "supervenezacruzeiro811.instabuy.com.br", "bellaviajardimbotanico.instabuy.com.br"}
    for host in sorted(achadas - JA):
        mapear(host, "https://" + host)

    # ---- 3) palpites de lojas na Instabuy (o padrão de nome é <rede><bairro>)
    print("\n############ Palpites na Instabuy")
    for sub in ["bellavianoroeste", "bellaviaasanorte", "bellaviaaguasclaras", "bellavia", "bevia", "supermercadofavorito", "favorito",
                "varejaodafartura", "supermaia", "donadecasa", "superdonadecasa", "pontoalto", "supercei", "superveneza2",
                "supervenezaguara", "supervenezataguatinga", "supervenezasamambaia", "bigbox"]:
        st, h, final = abrir(f"https://{sub}.instabuy.com.br/")
        titulo = re.search(r"<title>([^<]{0,90})", h or "")
        print(f"   {sub}.instabuy.com.br: HTTP {st} {titulo.group(1).strip() if titulo else ''}")
        if st == 200 and f"{sub}.instabuy.com.br" not in achadas | JA:
            mapear(sub, f"https://{sub}.instabuy.com.br")

    # ---- 4) redes com site próprio ainda não testadas a fundo
    print("\n############ Sites próprios")
    for nome, base in [
        ("Super Maia", "https://www.supermaia.com.br"), ("Dona de Casa", "https://www.superdonadecasa.com.br"),
        ("Dona de Casa (encomendas)", "https://donadecasasupermercados.com.br"), ("Ponto Alto", "https://mercadopontoalto.com.br"),
        ("Varejão da Fartura", "https://www.varejaodafartura.com"), ("União", "https://www.uniaosupermercados.com"),
        ("Bistecão", "https://supermercadobistecao.com"), ("Supercei", "https://supercei.com.br"),
        ("Bonamix", "https://bonamixatacarejo.com.br"), ("Vivendas", "https://grupovivendas.com.br"),
        ("Dia a Dia", "https://www.atacadaodiaadia.com.br"), ("Melhor Atacadista", "https://melhoratacadista.com.br"),
        ("Sam's Club", "https://www.samsclub.com.br"), ("Oba (loja)", "https://loja.obahortifruti.com.br"),
        ("Caprichoso", "https://supermercadocaprichoso.com.br"), ("Costa Atacadão", "https://costaatacadao.com.br"),
        ("Primor", "https://primorsupermercado.com.br"), ("Big Box (institucional)", "https://institucional.bigbox.com.br"),
        ("Bellavia (domínio)", "https://bellaviasupermercados.com.br"), ("Super Veneza (domínio)", "https://www.superveneza.com.br"),
        ("Tatico", "https://www.tatico.com.br"), ("Super Adega", "https://www.superadega.com.br"),
        ("Extra Mercado", "https://www.extramercado.com.br"), ("Pão de Açúcar", "https://www.paodeacucar.com"),
        ("Comper", "https://www.comperdelivery.com.br"), ("Daki", "https://www.daki.com.br"), ("Shopper", "https://shopper.com.br"),
    ]:
        mapear(nome, base)


if __name__ == "__main__":
    main()
