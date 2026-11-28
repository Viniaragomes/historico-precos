"""Sam's Club (VTEX): o preço da API pública é o de Brasília? Pergunta a região pelo CEP e compara preços com e sem a região."""

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from diagnostico_mapear_lojas_df import abrir  # noqa: E402

D = "https://www.samsclub.com.br"
for cep in ["70040010", "71200020", "01310100"]:
    st, h, _ = abrir(f"{D}/api/checkout/pub/regions?country=BRA&postalCode={cep}")
    print("CEP", cep, "HTTP", st, h[:500])
    try:
        reg = json.loads(h)
        rid = reg[0]["id"] if reg else None
    except Exception:  # noqa: BLE001
        rid = None
    for q in ["ft=arroz&_from=0&_to=9", "ft=leite&_from=0&_to=9"]:
        url = f"{D}/api/catalog_system/pub/products/search?{q}" + (f"&regionId={rid}" if rid else "")
        st, h, _ = abrir(url)
        try:
            itens = json.loads(h)
        except Exception:  # noqa: BLE001
            itens = []
        print(f"   {q} região={bool(rid)} HTTP {st}:", [(i["items"][0].get("ean"), i["productName"][:30], i["items"][0]["sellers"][0]["commertialOffer"]["Price"],
                                                   i["items"][0]["sellers"][0]["commertialOffer"]["AvailableQuantity"]) for i in itens[:6] if i.get("items")])
