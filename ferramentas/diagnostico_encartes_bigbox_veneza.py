"""Lê, pelo código da coleta, os encartes oficiais do Big Box e do Super Veneza (2 páginas de cada) e mostra o que saiu."""

import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from historico_precos import encartes_ocr  # noqa: E402
from historico_precos.encartes_ocr import EncarteLido, _ler_imagem, _preparar, ocr_linhas  # noqa: E402
from historico_precos.fontes import folhetos_df  # noqa: E402
from historico_precos.rede import Navegador  # noqa: E402

nav = Navegador(intervalo=1.5)
for fonte in (folhetos_df.bigbox, folhetos_df.superveneza):
    encartes = fonte(nav)
    print(f"\n===== {fonte.__name__}: {len(encartes)} encarte(s)")
    for e in encartes:
        print("  ", e.titulo, e.publicado, len(e.imagens), "imagem(ns)", e.imagens[:2])
    with tempfile.TemporaryDirectory() as tmp:
        for e in encartes[-1:]:
            lido = EncarteLido(e.mercado, e.post, e.publicado, e.validade_fim, e.imagens, e.pdf, e.titulo)
            for i, url in enumerate(e.imagens[:2]):
                dados = nav.get_bytes(url)
                if not dados:
                    print("   sem imagem:", url)
                    continue
                png = _preparar(dados, Path(tmp), f"{i}{Path(url).suffix}")
                for cor in (False, True):
                    _ler_imagem(lido, ocr_linhas(png, cor=cor), None, False, None if cor else png)
            print(f"   {len(lido.trechos)} preço(s) lido(s), {len(lido.nomes)} nome(s) sem preço")
            for t in lido.trechos[:25]:
                print(f"      R$ {t.preco:>7.2f}  {t.texto[:70]}")
print("tesseract:", encartes_ocr.tesseract_disponivel())
