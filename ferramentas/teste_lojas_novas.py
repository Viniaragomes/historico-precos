"""Lê, pelo código da coleta, 2 produtos de cada loja nova: confirma sitemap, preço e nome antes da coleta da noite."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from historico_precos.fontes import pagina_produto  # noqa: E402
from historico_precos.rede import Navegador  # noqa: E402

NOVAS = {"Big Box", "Bellavia Noroeste", "Bellavia Asa Norte", "Bellavia Águas Claras", "Super Veneza Taguatinga Norte", "Big Box Lago Norte",
         "Big Box Águas Claras", "Super Veneza Ceilândia", "Bellavia Sudoeste", "Super Adega"}
nav = Navegador(intervalo=1.5)
for loja in json.load(open(Path(__file__).resolve().parent.parent / "lojas.json"))["lojas"]:
    if loja["nome"] not in NOVAS:
        continue
    if loja["sitemap"].endswith(".gz"):
        bruto = nav.get_bytes(loja["sitemap"])
        print("sitemap .gz:", loja["sitemap"], "permitido:", nav.permitido(loja["sitemap"]), "bytes:", len(bruto or b""), (bruto or b"")[:20])
    urls = pagina_produto.urls_do_sitemap(nav, loja["sitemap"], loja.get("padrao_produto", "/p/"))
    print(f"\n== {loja['nome']}: {len(urls)} páginas de produto no sitemap")
    for u in urls[len(urls) // 3: len(urls) // 3 + 2]:
        try:
            html = nav.get_texto(u)
            print("  ", u[:90], "→", pagina_produto._dados_pagina(html) if html else "sem resposta")
        except Exception as e:  # noqa: BLE001
            print("  ", u[:90], "ERRO", e)
