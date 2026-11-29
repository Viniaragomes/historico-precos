import json
import os
import tempfile
import unittest
from datetime import date

from historico_precos.armazenamento import Banco
from historico_precos.fontes import pagina_produto

from test_agente import Fake, nav_com

INDICE = """<?xml version="1.0"?><sitemapindex><sitemap><loc>https://loja.com.br/sitemap/category-0.xml</loc></sitemap>
<sitemap><loc>https://loja.com.br/sitemap/product-0.xml</loc></sitemap></sitemapindex>"""
PRODUTOS = """<urlset><url><loc>https://loja.com.br/cafe-uniao-tradicional-500g-123/p</loc></url>
<url><loc>https://loja.com.br/cafe-sem-estoque-250g-9/p</loc></url>
<url><loc>https://loja.com.br/arroz-camil-5kg-456/p</loc></url>
<url><loc>https://loja.com.br/institucional/cafe</loc></url></urlset>"""


def pagina(gtin, preco, estoque="InStock"):
    ld = {"@context": "https://schema.org", "@type": "Product", "name": "Café União Tradicional 500g", "gtin13": gtin,
          "offers": {"@type": "AggregateOffer", "lowPrice": preco, "priceCurrency": "BRL",
                     "offers": [{"@type": "Offer", "price": preco, "availability": f"https://schema.org/{estoque}"}]}}
    return f'<html><script type="application/ld+json">{json.dumps(ld)}</script></html>'


def internet():
    return Fake([
        ("https://loja.com.br/robots.txt", (200, "User-agent: *\nDisallow: /checkout/\nSitemap: https://loja.com.br/sitemap.xml")),
        ("https://loja.com.br/sitemap.xml", (200, INDICE)),
        ("https://loja.com.br/sitemap/product-0.xml", (200, PRODUTOS)),
        ("https://loja.com.br/cafe-uniao-tradicional-500g-123/p", (200, pagina("7891910030378", 24.9))),
        ("https://loja.com.br/cafe-sem-estoque-250g-9/p", (200, pagina("7891910030347", 13.5, "OutOfStock"))),
    ])


LOJA = {"nome": "Loja (site)", "tipo": "sitemap", "sitemap": "https://loja.com.br/sitemap.xml", "padrao_produto": "/p$", "cidade": None}


class TestPaginaProduto(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.banco = Banco(os.path.join(self.dir.name, "t.db"))

    def tearDown(self):
        self.banco.con.close()
        self.dir.cleanup()

    def test_sitemap_filtra_por_termo_e_ignora_categorias(self):
        fake = internet()
        urls = pagina_produto.urls_do_sitemap(nav_com(fake), LOJA["sitemap"], termos=["café"])
        self.assertEqual(urls, ["https://loja.com.br/cafe-uniao-tradicional-500g-123/p", "https://loja.com.br/cafe-sem-estoque-250g-9/p"])
        self.assertNotIn("https://loja.com.br/sitemap/category-0.xml", fake.acessos)

    def test_sitemap_comprimido(self):
        import gzip

        from historico_precos.rede import Navegador
        xml = ("<urlset><url><loc>https://adega.com.br/produtos/vinho-tinto-750ml/</loc></url>"
               "<url><loc>https://adega.com.br/vinho/</loc></url></urlset>").encode()
        nav = Navegador(intervalo=0, abrir=lambda u, d=None: (404, ""), dormir=lambda s: None, respeitar_robots=False,
                        abrir_bytes=lambda u: gzip.compress(xml))
        self.assertEqual(pagina_produto.urls_do_sitemap(nav, "https://adega.com.br/sitemap.xml.gz", r"/produtos/.+"),
                         ["https://adega.com.br/produtos/vinho-tinto-750ml/"])
        nav._abrir_bytes = lambda u: xml  # nome .gz, mas o servidor entrega descomprimido
        self.assertEqual(len(pagina_produto.urls_do_sitemap(nav, "https://adega.com.br/sitemap.xml.gz", r"/produtos/.+")), 1)

    def test_pagina_com_dois_produtos_fica_o_da_pagina(self):
        import json as _json

        def ld(nome, preco):
            return ('<script type="application/ld+json">' +
                    _json.dumps({"@type": "Product", "name": nome, "offers": {"price": preco}}) + "</script>")
        html = ld("Whisky Dewars 15 Anos 750ml - BlackFriday", 230.9) + ld("Whisky The Balvenie Doublewood 12 Anos 700ml", 599.0)
        url = "https://www.superadega.com.br/produtos/whisky-the-balvenie-doublewood-12-anos-700ml/"
        self.assertEqual(pagina_produto._dados_pagina(html, url)["preco"], 599.0)
        # nenhum bate com o endereço: sem preço, em vez do preço de outro produto
        self.assertIsNone(pagina_produto._dados_pagina(ld("Vinho A", 10) + ld("Vinho B", 20), "https://x/produtos/cerveja-lata/"))
        self.assertEqual(pagina_produto._dados_pagina(ld("Vinho A", 10), "https://x/produtos/cerveja-lata/")["preco"], 10)
        self.assertIsNone(pagina_produto._dados_pagina(ld("Whisky Dewars 15 Anos 750ml", 230.9), "https://x/produtos/whisky-the-balvenie-doublewood-12-anos-700ml/",
                                                       exigir_endereco=True))

    def test_ler_pagina(self):
        produto, ponto = pagina_produto.ler(nav_com(internet()), "https://loja.com.br/cafe-uniao-tradicional-500g-123/p",
                                            "Loja (site)", hoje=date(2026, 10, 20))
        self.assertEqual((produto.ean, ponto.preco, ponto.data_observada, ponto.metodo), ("7891910030378", 24.9, "2026-10-20", "json-ld"))
        self.assertEqual(ponto.url_evidencia, "https://loja.com.br/cafe-uniao-tradicional-500g-123/p")

    def test_catalogar_guarda_pagina_para_site_e_arquivo(self):
        r = pagina_produto.catalogar(nav_com(internet()), self.banco, LOJA, ["cafe"], lojas_arquivo=["Loja (arquivo)"])
        self.assertEqual((r["no_sitemap"], r["lidas"], r["com_gtin"], r["precos"]), (2, 2, 2, 1))  # sem estoque: sem preço
        self.assertEqual(sorted(l for l, _ in self.banco.paginas("7891910030378")), ["Loja (arquivo)", "Loja (site)"])
        # a segunda vez não relê páginas já catalogadas
        r2 = pagina_produto.catalogar(nav_com(internet()), self.banco, LOJA, ["cafe"])
        self.assertEqual(r2["lidas"], 0)

    def test_robots_proibe_pagina(self):
        fake = Fake([("https://loja.com.br/robots.txt", (200, "User-agent: *\nDisallow: /")),
                     ("https://loja.com.br/x/p", (200, pagina("7891910030378", 24.9)))])
        self.assertEqual(pagina_produto.ler(nav_com(fake), "https://loja.com.br/x/p", "L"), (None, None))
        self.assertNotIn("https://loja.com.br/x/p", fake.acessos)


if __name__ == "__main__":
    unittest.main()


class TestVinculoPorNome(unittest.TestCase):
    def test_le_vincula_e_respeita_bloqueio(self):
        from historico_precos.vinculo import Catalogo

        def pagina_sem_gtin(nome, marca, preco):
            ld = {"@context": "https://schema.org", "@type": "Product", "name": nome, "brand": {"@type": "Brand", "name": marca},
                  "sku": "8227963", "offers": {"@type": "Offer", "price": preco, "priceCurrency": "BRL", "availability": "https://schema.org/InStock"}}
            return f'<script type="application/ld+json">{json.dumps(ld)}</script>'

        sitemap = ("<urlset><url><loc>https://mercado.df/p/cafe-3c-500</loc></url><url><loc>https://mercado.df/p/cafe-3c-1kg</loc></url>"
                   "<url><loc>https://mercado.df/p/sem-par</loc></url></urlset>")
        fake = Fake([("https://mercado.df/robots.txt", (200, "User-agent: *\nAllow: /")),
                     ("https://mercado.df/sitemap.xml", (200, sitemap)),
                     ("https://mercado.df/p/cafe-3c-500", (200, pagina_sem_gtin("Café Torrado e Moído Tradicional 3 Corações 500g", "3 Corações", "18.90"))),
                     ("https://mercado.df/p/cafe-3c-1kg", (200, pagina_sem_gtin("Café 3 Corações Tradicional 1kg", "3 Corações", "35.90"))),
                     ("https://mercado.df/p/sem-par", (200, pagina_sem_gtin("Vela Aromática 200g", "Casa", "9.90")))])
        banco = Banco(os.path.join(tempfile.mkdtemp(), "t.db"))
        catalogo = Catalogo([("7896005800027", "Café Torrado e Moído 3 Corações Tradicional 500g", "3 Corações")])
        loja = {"nome": "Mercado DF", "sitemap": "https://mercado.df/sitemap.xml", "padrao_produto": "/p/", "cidade": "Brasília"}
        r = pagina_produto.catalogar_por_nome(nav_com(fake), banco, loja, catalogo, hoje=date(2026, 10, 21))
        self.assertEqual((r["novas_no_sitemap"], r["lidas"], r["com_preco"], r["vinculadas"], r["precos"]), (3, 3, 3, 1, 1))
        ponto = banco.precos("7896005800027")[0]
        self.assertEqual((ponto.loja, ponto.preco, ponto.metodo, ponto.descricao), ("Mercado DF", 18.9, "vinculo-nome", "Café Torrado e Moído Tradicional 3 Corações 500g"))
        # rodízio: na próxima rodada, nada novo no sitemap e as páginas são relidas
        r2 = pagina_produto.catalogar_por_nome(nav_com(fake), banco, loja, catalogo, limite=1, hoje=date(2026, 10, 22))
        self.assertEqual((r2["novas_no_sitemap"], r2["lidas"]), (0, 1))
        # com uma página por rodada, a primeira relida no dia seguinte é a do produto ligado a um código (preço do dia)
        self.assertEqual([u for u in fake.acessos if "/p/" in u][-1], "https://mercado.df/p/cafe-3c-500")
        self.assertEqual(banco.precos("7896005800027")[-1].data_observada, "2026-10-22")

    def test_para_depois_de_recusas_seguidas(self):
        from historico_precos.vinculo import Catalogo

        urls = "".join(f"<url><loc>https://bloqueia.df/p/{i}</loc></url>" for i in range(10))
        fake = Fake([("https://bloqueia.df/robots.txt", (200, "User-agent: *\nAllow: /")),
                     ("https://bloqueia.df/sitemap.xml", (200, f"<urlset>{urls}</urlset>")),
                     ("https://bloqueia.df/p/", (403, "Attention Required"))])
        banco = Banco(os.path.join(tempfile.mkdtemp(), "t.db"))
        loja = {"nome": "Bloqueia", "sitemap": "https://bloqueia.df/sitemap.xml", "padrao_produto": "/p/"}
        r = pagina_produto.catalogar_por_nome(nav_com(fake), banco, loja, Catalogo([]))
        self.assertIn("paramos", r["parou"])
        self.assertEqual(sum(1 for u in fake.acessos if "/p/" in u), 5)


class TestLojasIrmas(unittest.TestCase):
    def test_herda_codigo_da_loja_irma_e_le_essas_paginas_primeiro(self):
        from historico_precos.vinculo import Catalogo

        def pg(nome, preco):
            ld = {"@context": "https://schema.org", "@type": "Product", "name": nome, "brand": {"@type": "Brand", "name": "X"},
                  "offers": {"@type": "Offer", "price": preco, "priceCurrency": "BRL", "availability": "https://schema.org/InStock"}}
            return f'<script type="application/ld+json">{json.dumps(ld)}</script>'

        banco = Banco(os.path.join(tempfile.mkdtemp(), "t.db"))
        con = banco.con
        con.executescript(pagina_produto._ESQUEMA_LOJA)
        # loja irmã já ligou: biscoito (nome igual na loja nova), sabão (nome diferente na nova) e um caminho em que as
        # duas irmãs discordam do código
        con.executemany("INSERT INTO produtos_loja (loja, url, nome, ean) VALUES (?, ?, ?, ?)", [
            ("Rede Centro", "https://centro.rede.df/p/biscoito", "Biscoito Recheado Tal 140g", "7891000100103"),
            ("Rede Centro", "https://centro.rede.df/p/sabao", "Sabão em Pó Tal 800g", "7891000100110"),
            ("Rede Centro", "https://centro.rede.df/p/duvida", "Produto Dúvida 1kg", "7891000100127"),
            ("Rede Sul", "https://sul.rede.df/p/duvida", "Produto Dúvida 1kg", "7891000100134"),
            ("Outra Rede", "https://outra.df/p/vela", "Vela Aromática 200g", "7891000100141")])
        con.commit()
        urls = ["vela", "duvida", "aaa-nada", "sabao", "biscoito"]
        sitemap = "<urlset>" + "".join(f"<url><loc>https://norte.rede.df/p/{u}</loc></url>" for u in urls) + "</urlset>"
        fake = Fake([("https://norte.rede.df/robots.txt", (200, "User-agent: *\nAllow: /")),
                     ("https://norte.rede.df/sitemap.xml", (200, sitemap)),
                     ("https://norte.rede.df/p/biscoito", (200, pg("Biscoito  recheado Tal 140g", "4.99"))),
                     ("https://norte.rede.df/p/sabao", (200, pg("Sabão Líquido Outro 3L", "29.90"))),
                     ("https://norte.rede.df/p/duvida", (200, pg("Produto Dúvida 1kg", "10.00"))),
                     ("https://norte.rede.df/p/vela", (200, pg("Vela Aromática 200g", "9.90"))),
                     ("https://norte.rede.df/p/aaa-nada", (200, pg("Nada 1un", "1.00")))])
        loja = {"nome": "Rede Norte", "sitemap": "https://norte.rede.df/sitemap.xml", "padrao_produto": "/p/"}
        r = pagina_produto.catalogar_por_nome(nav_com(fake), banco, loja, Catalogo([]), limite=2, hoje=date(2026, 11, 29),
                                              irmas=["Rede Centro", "Rede Sul", "Rede Norte"])
        # com 2 páginas por rodada, lê primeiro as que a irmã ligou sem discordância (sabão e biscoito)
        self.assertEqual(sorted(u.rsplit("/", 1)[1] for u in fake.acessos if "/p/" in u), ["biscoito", "sabao"])
        self.assertEqual((r["vinculadas"], r["herdadas"]), (1, 1))  # sabão: o nome mudou, não herda
        self.assertEqual(banco.precos("7891000100103")[0].loja, "Rede Norte")
        r = pagina_produto.catalogar_por_nome(nav_com(fake), banco, loja, Catalogo([]), limite=10, hoje=date(2026, 11, 29),
                                              irmas=["Rede Centro", "Rede Sul"])
        self.assertEqual(r["herdadas"], 0)  # dúvida (irmãs discordam) e vela (outra rede) não herdam
        self.assertEqual(banco.precos("7891000100127") + banco.precos("7891000100134") + banco.precos("7891000100141"), [])


class TestFilaDeLeitura(unittest.TestCase):
    DIA = "2026-11-29"

    def test_releitura_espaçada_e_descoberta_garantida(self):
        L = [  # url, ligado, lido_em, data, estoque, mudou_em
            ("https://l/p/muda", 1, "2026-11-28T10", "2026-11-28", 1, "2026-11-28"),
            ("https://l/p/parado-ontem", 1, "2026-11-28T10", "2026-11-28", 1, "2026-10-01"),
            ("https://l/p/parado-anteontem", 1, "2026-11-27T10", "2026-11-27", 1, "2026-10-01"),
            ("https://l/p/esgotado-2d", 1, "2026-11-27T10", "2026-11-27", 0, "2026-11-01"),
            ("https://l/p/esgotado-3d", 1, "2026-11-26T10", "2026-11-26", 0, "2026-11-01"),
            ("https://l/p/sem-vinculo", 0, "2026-11-01T10", "2026-11-01", 1, "2026-11-01"),
        ] + [(f"https://l/p/nova{i}", 0, None, None, None, None) for i in range(10)]
        fila = pagina_produto.montar_fila(L, self.DIA, {}, limite=100)
        vencidos = ["https://l/p/esgotado-3d", "https://l/p/parado-anteontem", "https://l/p/muda"]
        self.assertEqual([u for u in fila if u in vencidos], vencidos)  # o lido há mais tempo primeiro
        # não vencidos (preço parado lido ontem; esgotado lido há 2 dias) e sem vínculo só depois das nunca lidas
        self.assertEqual(sorted(fila[-3:]), ["https://l/p/esgotado-2d", "https://l/p/parado-ontem", "https://l/p/sem-vinculo"])
        self.assertLess(fila.index("https://l/p/nova9"), fila.index("https://l/p/parado-ontem"))
        self.assertLess(fila.index("https://l/p/nova9"), fila.index("https://l/p/esgotado-2d"))

    def test_muitos_ligados_ainda_deixam_lugar_para_descobrir(self):
        L = [(f"https://l/p/lig{i}", 1, "2026-11-28T10", "2026-11-28", 1, "2026-11-28") for i in range(100)]
        L += [(f"https://l/p/nova{i}", 0, None, None, None, None) for i in range(100)]
        fila = pagina_produto.montar_fila(L, self.DIA, {"/p/nova50": ()}, limite=10)
        self.assertEqual(sum("nova" in u for u in fila), 3)  # 30%
        self.assertIn("https://l/p/nova50", fila[:4])  # a que a loja irmã já ligou vem primeiro entre as novas
        # intercaladas: se o tempo acabar no meio, já entrou alguma nova
        self.assertTrue(any("nova" in u for u in fila[:4]))

    def test_sem_ligados_tudo_vai_para_descobrir(self):
        L = [(f"https://l/p/nova{i}", 0, None, None, None, None) for i in range(5)]
        self.assertEqual(len(pagina_produto.montar_fila(L, self.DIA, {}, limite=3)), 3)


class TestEsgotado(unittest.TestCase):
    def test_revincular_nao_publica_preco_de_produto_esgotado(self):
        from historico_precos.vinculo import Catalogo

        banco = Banco(os.path.join(tempfile.mkdtemp(), "t.db"))
        pagina_produto.preparar_tabela(banco.con)
        banco.con.executemany("INSERT INTO produtos_loja (loja, url, nome, marca, preco, data, estoque) VALUES (?,?,?,?,?,?,?)", [
            ("L", "https://l/p/a", "Café Torrado e Moído Tradicional 3 Corações 500g", "3 Corações", 18.9, "2026-11-28", 0),
            ("L", "https://l/p/b", "Café 3 Corações Tradicional 1kg", "3 Corações", 35.9, "2026-11-28", 1)])
        banco.con.commit()
        catalogo = Catalogo([("7896005800027", "Café Torrado e Moído 3 Corações Tradicional 500g", "3 Corações"),
                             ("7896005800058", "Café Torrado e Moído 3 Corações Tradicional 1kg", "3 Corações")])
        r = pagina_produto.revincular(banco, {"nome": "L"}, catalogo, hoje=date(2026, 11, 29))
        self.assertEqual(banco.precos("7896005800027"), [])
        self.assertEqual(r["sem_vinculo"], 1)

    def test_tabela_antiga_ganha_as_colunas_novas(self):
        banco = Banco(os.path.join(tempfile.mkdtemp(), "t.db"))
        banco.con.execute("CREATE TABLE produtos_loja (loja TEXT NOT NULL, url TEXT PRIMARY KEY, nome TEXT, marca TEXT, "
                          "preco REAL, data TEXT, ean TEXT, semelhanca REAL, nome_catalogo TEXT, lido_em TEXT)")
        pagina_produto.preparar_tabela(banco.con)
        cols = {r[1] for r in banco.con.execute("PRAGMA table_info(produtos_loja)")}
        self.assertTrue({"estoque", "mudou_em"} <= cols)
