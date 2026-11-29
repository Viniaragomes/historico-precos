"""Terceira rodada: de onde o site do Big Box tira a lista de lojas (endereços de API no HTML e no JavaScript) e
palpites por quadra para Big Box, Super Veneza e Bellavia. Robô identificado; robots.txt respeitado."""

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from diagnostico_mapear_lojas_df import abrir  # noqa: E402


def titulo(h):
    m = re.search(r"<title>([^<]{0,100})", h or "")
    return m.group(1).strip() if m else ""


print("######## De onde vem a lista de lojas do Big Box")
st, h, _ = abrir("https://bigboxdelivery.com.br/")
print("HTTP", st)
print("URLs de API no HTML:", sorted(set(re.findall(r'https?://[a-z0-9.-]*(?:api|instabuy)[a-z0-9./?=&_-]*', h)))[:30])
scripts = re.findall(r'<script[^>]+src="([^"]+)"', h)
print("scripts:", scripts[:15])
for s in scripts[:8]:
    url = s if s.startswith("http") else "https://bigboxdelivery.com.br" + ("" if s.startswith("/") else "/") + s
    st2, js, _ = abrir(url, limite=8_000_000)
    achados = sorted(set(re.findall(r'https?://[a-z0-9.-]*api[a-z0-9.-]*\.[a-z]{2,}[a-z0-9/._-]*', js)))
    subs = sorted(set(re.findall(r'[a-z0-9-]+\.bigboxdelivery\.com\.br', js)))
    trechos = re.findall(r'.{0,60}(?:subdomain|store_list|stores|lojas)\b.{0,80}', js)[:6]
    print(f"  {url[:90]} HTTP {st2} {len(js)} bytes | api: {achados[:8]} | subdomínios: {subs[:20]}")
    for t in trechos:
        print("     ", t[:150])

print("\n######## Palpites por quadra")
quadras = ["102", "104", "105", "106", "107", "108", "109", "110", "112", "113", "114", "116", "202", "203", "204", "205", "206",
           "208", "209", "210", "211", "212", "213", "214", "216", "301", "302", "303", "304", "305", "306", "307", "308", "309",
           "310", "312", "314", "316", "402", "403", "404", "405", "406", "407", "408", "409", "410", "411", "412", "413", "414",
           "415", "416", "502", "503", "504", "505", "506", "508", "510", "512", "514", "516"]
sufixos = ["", "norte", "sul", "sudoeste", "noroeste", "asanorte", "asasul"]
prefixos = ["", "cls", "cln", "clsw", "clnw", "qi", "qd"]
nomes = sorted({f"{p}{q}{s}" for q in quadras for p in prefixos for s in sufixos if not (p and s)} |
               {f"qi{n}" for n in range(1, 30)} |
               {"asanorte", "asasul", "noroeste", "octogonal", "cruzeiro", "guara", "taguatinga", "vicentepires", "parkway",
                "jardimbotanico", "sobradinho", "lagosul2", "lagonorte2", "aguasclaras2", "sudoeste", "norte", "sul", "lagosulqi23",
                "lagosulqi11", "lagosulqi9", "lagosulqi13", "lagosulqi17", "lagosulqi25", "lagosulqi26", "lagonorteca1",
                "lagonorteca5", "lagonorteca9", "taguatinganorte", "taguatingasul", "aguasclarasnorte", "aguasclarassul",
                "castanheiras", "paineiras", "arniqueiras", "sia", "sig", "sof", "sct", "smu", "setorbancario"})
achou = []
for n in nomes:
    for dominio in ("bigboxdelivery.com.br",):
        url = f"https://{n}.{dominio}/"
        st, h, final = abrir(url, t=8, limite=20000)
        if st == 200:
            achou.append((url, final, titulo(h)))
            print("   ACHOU", url, "→", final, "|", titulo(h))
print(f"Big Box: {len(achou)} sites por loja achados em {len(nomes)} palpites")

print("\n######## Super Veneza e Bellavia: mais palpites")
for n in ["psul", "qnl", "cruzeiro", "cruzeiro1", "cruzeiro2", "cruzeiroi", "cruzeiroii", "cruzeironovo", "cruzeiro811",
          "guara", "guara1", "guarai", "guara2", "guaraii", "guaraii1", "guaraii2", "guara01", "guara02", "loja01", "loja02",
          "ceilandiasul", "ceilandianorte", "taguatingasul", "samambaia", "riachofundo", "aguasclaras", "sudoeste"]:
    for padrao in ("https://{}.appsuperveneza.com/", "https://superveneza{}.instabuy.com.br/"):
        url = padrao.format(n)
        st, h, final = abrir(url, t=8, limite=20000)
        if st == 200:
            print("   ACHOU", url, "→", final, "|", titulo(h))
for n in ["lagosul", "lagonorte", "parkway", "guara", "taguatinga", "vicentepires", "octogonal", "cruzeiro", "asasul",
          "sobradinho", "paranoa", "itapoa", "ceilandia", "samambaia", "noroeste2", "aguasclaras2", "jardimbotanico2", "bevia"]:
    url = f"https://bellavia{n}.instabuy.com.br/"
    st, h, final = abrir(url, t=8, limite=20000)
    if st == 200:
        print("   ACHOU", url, "→", final, "|", titulo(h))
