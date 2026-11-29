"""Segunda etapa: robots.txt completo da API da Instabuy (api.ibecom.com.br), como os scripts passam a loja (tenant)
e, se o robots permitir, a lista de lojas /api_ecommerce/v5/stores para Big Box e Super Veneza."""

import json
import re
import sys
from pathlib import Path
from urllib.parse import urljoin
import urllib.request

sys.path.insert(0, str(Path(__file__).resolve().parent))
from diagnostico_mapear_lojas_df import abrir, permitido, pegar, USER_AGENT  # noqa: E402

API = "https://api.ibecom.com.br"


def main():
    st, txt, _ = pegar(API + "/robots.txt")
    print("robots.txt da API:\n" + "\n".join(l for l in txt.splitlines() if l.strip() and not l.startswith("#  ")))
    st, h, final = abrir("https://bigboxdelivery.com.br/")
    scripts = list(dict.fromkeys(re.findall(r'<script[^>]+src="([^"]+)"', h)))
    for s in scripts:
        corpo = abrir(urljoin(final, s))[1]
        for padrao in [r"setTenant", r"subdomain\s*[:?]", r"x-[a-z-]*(?:tenant|subdomain|store)[a-z-]*", r"baseURL", r"api_ecommerce/v5/stores"]:
            for m in list(re.finditer(padrao, corpo, re.I))[:3]:
                print(f"[{s.rsplit('/', 1)[-1]}] {padrao}: ...{corpo[max(0, m.start() - 200): m.end() + 250]}...".replace("\n", " "))
    for sub in ["bigboxdelivery", "bigbox", "superveneza"]:
        for url, cab in [(f"{API}/api_ecommerce/v5/stores?subdomain={sub}", {}),
                         (f"{API}/api_ecommerce/v5/stores", {"x-subdomain": sub, "subdomain": sub})]:
            ok, motivo = permitido(url)
            if not ok:
                print(url, "robots não permite:", motivo)
                continue
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json", **cab})
            try:
                with urllib.request.urlopen(req, timeout=20) as r:
                    corpo = r.read(2_000_000).decode("utf-8", "replace")
                    print(url, cab, r.status, corpo[:600])
                    try:
                        d = json.loads(corpo)
                        itens = d.get("data", d) if isinstance(d, dict) else d
                        for i in (itens if isinstance(itens, list) else [])[:60]:
                            print("    LOJA:", i.get("name"), "|", i.get("subdomain"), "|", i.get("custom_domain"),
                                  "|", (i.get("address") or {}).get("city") if isinstance(i.get("address"), dict) else "")
                    except Exception as e:  # noqa: BLE001
                        print("   não é JSON:", e)
            except Exception as e:  # noqa: BLE001
                print(url, cab, "erro:", repr(e)[:200])


if __name__ == "__main__":
    main()
