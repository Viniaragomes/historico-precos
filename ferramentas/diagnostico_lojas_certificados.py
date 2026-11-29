"""Acha os sites das lojas Big Box, Super Veneza e Bellavia nos registros públicos de certificados (Cert Spotter, Certificate
Transparency: base pública feita para consulta). Depois abre a página inicial de cada site achado (respeitando o
robots.txt) para ver o nome da loja. Só lê; se identifica como robô."""

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from diagnostico_mapear_lojas_df import abrir  # noqa: E402

DOMINIOS = {"bigboxdelivery.com.br": None, "appsuperveneza.com": None, "instabuy.app.br": "bellavia"}
JA = set(json.dumps(json.load(open(Path(__file__).resolve().parent.parent / "lojas.json"))).split('"'))


def main():
    for dominio, prefixo in DOMINIOS.items():
        # crt.sh: o robots.txt de lá não permite robôs na consulta; Cert Spotter tem API pública própria para isso
        st, txt, _ = abrir(f"https://api.certspotter.com/v1/issuances?domain={dominio}&include_subdomains=true&expand=dns_names",
                           t=90, limite=30_000_000)
        print(f"\n===== {dominio}: Cert Spotter HTTP {st} ({len(txt)} bytes)")
        if st != 200:
            print("   ", txt[:200])
            continue
        try:
            nomes = {n.strip().lower() for c in json.loads(txt) for n in c.get("dns_names", [])}
        except Exception as e:  # noqa: BLE001
            print("   não é JSON:", e, txt[:200])
            continue
        hosts = sorted(n for n in nomes if n.endswith("." + dominio) and "*" not in n
                       and (prefixo is None or n.startswith(prefixo)))
        print(f"   {len(hosts)} sites:", hosts)
        for h in hosts:
            ja = any(h in x for x in JA)
            st, html, final = abrir(f"https://{h}/")
            titulo = re.search(r"<title>([^<]{0,120})", html or "")
            loja = re.search(r"Loja: (?:<!-- -->)?([^<]{0,80})", html or "")
            print(f"   {'(já lida) ' if ja else 'NOVA     '}{h}: HTTP {st} | {titulo.group(1).strip() if titulo else ''} | "
                  f"{loja.group(1).strip() if loja else ''}")


if __name__ == "__main__":
    main()
