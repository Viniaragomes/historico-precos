"""Procura a lista de lojas do Big Box (e do Super Veneza) nos scripts públicos do site de compras (Instabuy).

O site de cada loja é <loja>.bigboxdelivery.com.br; a lista de lojas costuma vir de uma API da plataforma, citada nos
scripts da página. Só lê o que o robots.txt permite, se identifica como robô e não insiste em recusa.
"""

import re
import sys
from pathlib import Path
from urllib.parse import urljoin

sys.path.insert(0, str(Path(__file__).resolve().parent))
from diagnostico_mapear_lojas_df import abrir  # noqa: E402

SUBS = re.compile(r"\b([a-z0-9-]{2,40})\.(bigboxdelivery\.com\.br|appsuperveneza\.com|instabuy\.app\.br|instabuy\.com\.br)\b")


def main():
    for base in ["https://bigboxdelivery.com.br", "https://guara2.appsuperveneza.com"]:
        print(f"\n===== {base}")
        st, h, final = abrir(base + "/")
        print("início:", st, final)
        if st != 200:
            continue
        scripts = list(dict.fromkeys(re.findall(r'<script[^>]+src="([^"]+)"', h)))
        print(len(scripts), "scripts:", scripts[:15])
        apis, subs, trechos = set(), set(), []
        for corpo in [h] + [abrir(urljoin(final, s))[1] for s in scripts[:15]]:
            apis.update(re.findall(r"https?://[a-z0-9.-]*(?:ibecom|instabuy)[a-z0-9./_-]*", corpo))
            subs.update(m.group(0) for m in SUBS.finditer(corpo))
            for m in re.finditer(r"(store|loja|subdomain|branch|filial)s?[\"']?\s*[:=]", corpo, re.I):
                if len(trechos) < 25:
                    trechos.append(corpo[max(0, m.start() - 60): m.end() + 120].replace("\n", " "))
        print("APIs citadas:", sorted(apis)[:40])
        print("lojas citadas:", sorted(subs))
        for t in trechos:
            print("   ", t)
        for api in sorted({re.match(r"https?://[^/]+", a).group(0) for a in apis}):
            st, txt, _ = abrir(api + "/robots.txt")
            print(f"robots de {api}: {st} {txt[:200]!r}")
        # caminhos de API usuais da plataforma (só se o robots permitir)
        for caminho in ["/api/v1/stores", "/api/stores", "/apiv3/stores", "/api/v3/store/list"]:
            for api in sorted({re.match(r"https?://[^/]+", a).group(0) for a in apis})[:3]:
                st, txt, _ = abrir(api + caminho)
                print(f"   {api}{caminho}: {st} {txt[:300]!r}")
                print("   lojas no corpo:", sorted({m.group(0) for m in SUBS.finditer(txt)})[:60])


if __name__ == "__main__":
    main()
