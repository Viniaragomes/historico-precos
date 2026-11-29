"""Encartes no site das redes: Super Veneza (ofertas por loja) e Big Box (institucional). Lista páginas de ofertas,
imagens/PDF e a mídia pública do WordPress (como já fazemos com Ultrabox e Primor)."""

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from diagnostico_mapear_lojas_df import abrir  # noqa: E402

for base in ["https://supervenezadf.com.br", "https://institucional.bigbox.com.br"]:
    print(f"\n######## {base}")
    st, h, _ = abrir(base + "/")
    links = sorted(set(u for u in re.findall(r'href="([^"]+)"', h) if re.search(r"oferta|encarte|tabloide|folheto|promo", u, re.I)))
    print("páginas de ofertas:", links[:25])
    for u in links[:10]:
        u = u if u.startswith("http") else base + u
        st2, h2, _ = abrir(u)
        imgs = [i for i in sorted(set(re.findall(r'(https?://[^"\'\s>]+?\.(?:jpe?g|png|webp|pdf))', h2, re.I)))
                if not re.search(r"logo|icon|favicon|avatar|-\d{2,3}x\d{2,3}\.", i, re.I)]
        print(f"  {u}: HTTP {st2}, {len(imgs)} imagens/PDF")
        for i in imgs[:8]:
            print("     ", i)
    st, m, _ = abrir(base + "/wp-json/wp/v2/media?per_page=30&_fields=source_url,date,mime_type")
    if st == 200 and m.strip().startswith("["):
        itens = json.loads(m)
        print("mídia recente do WordPress:", [(x["date"][:10], x["source_url"].rsplit("/", 1)[-1]) for x in itens][:30])
    else:
        print("mídia do WordPress: HTTP", st)
