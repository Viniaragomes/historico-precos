"""Segunda rodada: lista de lojas do Big Box e do Super Veneza, palpites de subdomínio por loja (Big Box, Super Veneza,
Bellavia/Bevia na Instabuy), Sam's Club (VTEX) e Super Adega. Mesmas regras: robots.txt respeitado, robô identificado."""

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from diagnostico_mapear_lojas_df import abrir  # noqa: E402

BAIRROS = ["asanorte", "asasul", "lagonorte", "lagosul", "sudoeste", "noroeste", "aguasclaras", "guara", "guaraii", "guara2",
           "cruzeiro", "taguatinga", "taguatinganorte", "taguatingasul", "vicentepires", "ceilandia", "samambaia",
           "riachofundo", "sobradinho", "gama", "planaltina", "recanto", "santamaria", "paranoa", "itapoa",
           "jardimbotanico", "octogonal", "parkway", "nucleobandeirante", "arniqueiras", "saosebastiao"]


def texto(h):
    return " ".join(re.sub(r"<[^>]+>", " ", re.sub(r"<script.*?</script>|<style.*?</style>", " ", h, flags=re.S)).split())


def titulo(h):
    m = re.search(r"<title>([^<]{0,100})", h or "")
    return m.group(1).strip() if m else ""


print("######## Lojas do Big Box (site institucional)")
st, h, _ = abrir("https://institucional.bigbox.com.br/lojas")
t = texto(h)
print(f"HTTP {st}")
for m in re.finditer(r"((?:Big ?Box|BIG ?BOX)[^.]{0,120})", t):
    print("  ", m.group(1)[:140])
print("links:", sorted(set(re.findall(r'href="(https?://[^"]+)"', h)))[:60])

print("\n######## Lojas do Super Veneza (site institucional)")
for u in ["https://supervenezadf.com.br/", "https://supervenezadf.com.br/lojas/", "https://supervenezadf.com.br/nossas-lojas/"]:
    st, h, _ = abrir(u)
    print(u, "HTTP", st, "| links app:", sorted(set(re.findall(r"https?://[a-z0-9.-]*(?:appsuperveneza|instabuy)[a-z0-9./-]*", h))))
    if st == 200:
        print("   ", texto(h)[:800])

print("\n######## Palpites de subdomínio")
for padrao in ["https://{}.bigboxdelivery.com.br/", "https://{}.appsuperveneza.com/", "https://bellavia{}.instabuy.com.br/",
               "https://bevia{}.instabuy.com.br/", "https://superveneza{}.instabuy.com.br/", "https://bigbox{}.instabuy.com.br/"]:
    for b in BAIRROS:
        url = padrao.format(b)
        st, h, final = abrir(url, t=12)
        if st == 200:
            print(f"   ACHOU {url} → {final} | {titulo(h)}")
        elif st not in (-1, 0, 404):
            print(f"   {url}: HTTP {st}")

print("\n######## Sam's Club (VTEX): preço sai pela API pública?")
for u in ["https://www.samsclub.com.br/api/catalog_system/pub/products/search?fq=alternateIds_Ean:7897701101029",
          "https://www.samsclub.com.br/api/catalog_system/pub/products/search?ft=arroz&_from=0&_to=4"]:
    st, h, _ = abrir(u)
    print(u, "HTTP", st, "| preços:", re.findall(r'"Price":\s*([\d.]+)', h)[:6], "| disponível:", re.findall(r'"AvailableQuantity":\s*(\d+)', h)[:6],
          "| EAN:", re.findall(r'"ean":\s*"(\d+)"', h)[:4])
st, h, _ = abrir("https://www.samsclub.com.br/robots.txt")
print("robots Sam's:", h[:600].replace("\n", " | "))

print("\n######## Super Adega: onde fica e o que vende")
st, h, _ = abrir("https://www.superadega.com.br/")
t = texto(h)
print("trechos:", re.findall(r".{0,80}(?:Bras[ií]lia|DF|loja f[íi]sica|endere[çc]o|SIA|Guar[áa]|Taguatinga).{0,80}", t)[:6])
print("categorias:", sorted(set(re.findall(r'href="https://www\.superadega\.com\.br/([a-z-]+)/"', h)))[:40])
