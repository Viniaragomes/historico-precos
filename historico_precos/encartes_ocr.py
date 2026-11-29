"""Encartes do dia dos mercados do DF, lidos com reconhecimento de texto gratuito (Tesseract), sem IA paga.

Fontes: sites dos próprios mercados (Atacadão Dia a Dia, Dona; ver fontes/folhetos_df.py) e encartesdf.com.br
(robots.txt libera tudo; JSON público do WordPress). PDF com texto é lido direto; imagem passa pelo Tesseract
(português). O texto vira trechos "nome do produto + preço". A leitura de encarte por reconhecimento de texto erra às vezes (letras estilizadas, preços em destaque), por isso o app sempre
mostra o trecho lido e o link do encarte para a pessoa conferir. Nada disso entra como preço comprovado.
"""

from __future__ import annotations

import re
import shutil
import subprocess
import tempfile
from collections import defaultdict
from dataclasses import asdict, dataclass, field
from datetime import date
from pathlib import Path

from .fontes import encartesdf, folhetos_df
from .rede import Navegador

RE_PRECO = re.compile(r"(?:R\$\s*)?(\d{1,4})\s*[,.]\s*(\d{2})\b")
RE_G_COMO_9 = re.compile(r"\b(\d{1,3}0)[96]\b")  # "5009"/"5006": o leitor confunde o "g"/"G" de "500g" com 9 ou 6
RE_PREFIXO = re.compile(r"^(?:(?:distrito federal e entorno|a cada|cada|r\$|apenas|por|só|so|oferta|ofertas)(?=[\s.:,-]|$)[\s.:,-]*)+", re.I)
CURTAS_REAIS = {"pé", "pe", "pó", "po", "de", "da", "do", "no", "na", "ao", "kg", "lt"}  # começo de nome de verdade
RE_PALAVRA_BOA = re.compile(r"^[A-Za-zÀ-ú][A-Za-zÀ-ú-]{2,}[.,]?$")


def limpar_nome(texto: str) -> str | None:
    """Tira o que não é nome de produto e descarta leitura ruim (a maioria das palavras precisa ser palavra de verdade)."""
    texto = RE_G_COMO_9.sub(r"\1g", " ".join(texto.split()))
    texto = RE_PREFIXO.sub("", texto).strip(" -:|“”\"'[]()>*+.,")
    # sobras de leitura no começo ("sa Picanha", "AR e A A ei Costela"): palavrinhas de 1 ou 2 letras
    partes_ = texto.split()
    while len(partes_) > 1 and re.fullmatch(r"[A-Za-zÀ-ú]{1,2}", partes_[0]) and partes_[0].lower() not in CURTAS_REAIS:
        partes_.pop(0)
    texto = " ".join(partes_)
    # siglas e medidas (BDJ, C/5UN, KG, 1) não contam nem a favor nem contra
    partes = [p for p in texto.split() if not re.match(r"^(?:[A-Z]{1,3}|[A-Z0-9/]*[0-9/][A-Z0-9/]*)$", p)
              and p.lower() not in CURTAS_REAIS]
    boas = [p for p in partes if RE_PALAVRA_BOA.match(p) and re.search(r"[aeiouáéíóúâêôãõAEIOUÁÉÍÓÚÂÊÔÃÕ]", p)
            or re.match(r"^\d+(?:[.,]\d+)?(?:kg|g|ml|l|un)$", p, re.I)]
    if not partes or len(boas) / len(partes) < 0.6 or not any(len(p) >= 4 for p in boas):
        return None
    return texto[:120]


# a mesma rede com nomes diferentes conforme a fonte (encartesdf x site próprio)
MESMA_REDE = {"dia a dia atacadista": "Atacadão Dia a Dia", "atacadao dia a dia": "Atacadão Dia a Dia"}


def nome_da_rede(mercado: str) -> str:
    from .vinculo import normalizar

    return MESMA_REDE.get(normalizar(mercado), mercado)


@dataclass
class Trecho:
    texto: str
    preco: float
    eans: list[str] = field(default_factory=list)  # códigos de barras compatíveis com o anúncio (triangulação)


@dataclass
class EncarteLido:
    mercado: str
    post: str
    publicado: str
    validade_fim: str | None
    imagens: list[str]
    pdf: str | None = None
    titulo: str = ""
    trechos: list[Trecho] = field(default_factory=list)
    nomes: list[str] = field(default_factory=list)  # produtos cujo nome foi lido, mas o preço não (preço estilizado)
    nomes_eans: dict[str, list[str]] = field(default_factory=dict)  # códigos compatíveis de cada nome lido sem preço


def tesseract_disponivel() -> bool:
    return shutil.which("tesseract") is not None


def linhas_do_tsv(tsv: str) -> list[dict]:
    """TSV do Tesseract ou do pdftotext -tsv -> linhas {texto, pagina, topo, base, esquerda, direita}, na ordem de leitura."""
    grupos: dict[tuple, list] = defaultdict(list)
    for linha in tsv.splitlines()[1:]:
        c = linha.split("\t")
        if len(c) < 12 or not c[11].strip() or c[10] in ("-1", "") or c[11].startswith("###"):
            continue
        try:
            if float(c[10]) < 20:  # confiança baixa: lixo do fundo
                continue
            chave = (int(c[1]), int(c[2]), int(c[3]), int(c[4]))  # página, bloco/parágrafo, parágrafo/bloco, linha
            grupos[chave].append((float(c[6]), float(c[7]), float(c[8]), float(c[9]), c[11]))
        except ValueError:
            continue
    saida = []
    for (pagina, *_), palavras in grupos.items():
        palavras.sort()
        saida.append({"texto": " ".join(p[4] for p in palavras), "pagina": pagina,
                      "topo": min(p[1] for p in palavras), "base": max(p[1] + p[3] for p in palavras),
                      "esquerda": min(p[0] for p in palavras), "direita": max(p[0] + p[2] for p in palavras)})
    saida.sort(key=lambda l: (l["pagina"], l["topo"], l["esquerda"]))
    return saida


def trechos_das_linhas(linhas: list[dict]) -> list[Trecho]:
    """Para cada preço, junta o texto do produto: o que vem antes na mesma linha ou nas linhas logo acima,
    na mesma coluna. Ignora trechos sem letras suficientes."""
    trechos = []
    for i, l in enumerate(linhas):
        achado = RE_PRECO.search(l["texto"])
        if not achado:
            continue
        preco = float(f"{achado.group(1)}.{achado.group(2)}")
        if not 0.2 <= preco <= 2000:
            continue
        nome = l["texto"][:achado.start()].replace("R$", "").strip()
        # linhas acima, na mesma coluna (sobreposição horizontal) e perto na vertical
        acima = []
        for anterior in reversed(linhas[:i]):
            if anterior["pagina"] != l["pagina"] or l["topo"] - anterior["base"] > 2.5 * max(1, l["base"] - l["topo"]):
                break
            sobrepoe = min(anterior["direita"], l["direita"]) - max(anterior["esquerda"], l["esquerda"]) > 0
            if sobrepoe and not RE_PRECO.search(anterior["texto"]):
                acima.insert(0, anterior["texto"])
            if len(acima) >= 3:
                break
        texto = limpar_nome(" ".join(acima + ([nome] if nome else [])))
        if texto:
            trechos.append(Trecho(texto, preco))
    return trechos


# hortifrúti, açougue e granel quase não têm código de barras, então pouco aparecem no dicionário das notas fiscais
VOCAB_BASE = set("""
banana nanica prata maca laranja limao tomate batata cebola alho cenoura beterraba abobora abobrinha chuchu couve alface
repolho brocolis pepino pimentao mamao formosa papaya melao melancia abacaxi manga palmer tommy uva thompson crimson
morango goiaba maracuja tangerina mexerica ponkan pera kiwi coco ovos ovo frango coxa sobrecoxa peito file carne bovina
bovino suina suino picanha alcatra maminha patinho acem costela linguica toscana calabresa pernil lombo bisteca
fraldinha cupim musculo moida peixe tilapia salmao sardinha merluza queijo presunto mussarela granel bandeja unidade
quilo pacote cheiro verde mandioca inhame milho vagem quiabo jilo berinjela rucula agriao espinafre salsa cebolinha
coentro hortela gengibre batata doce baroa mandioquinha abacate pessego ameixa caqui lima rosa amarelo amarela grape
cereja resfriado resfriada congelado congelada vacuo peca inteiro inteira fatiado fatiada temperado temperada
""".split())


# propaganda e endereço: aparecem em todo encarte, mas não são produto
NAO_PRODUTO = set("""
preco precos baixo todo todos toda voce precisa oferta ofertas loja lojas modulo lote quadra valido valida validas
validos estoque estoques enquanto durarem cliente clientes clube exclusivo exclusiva sempre aproveite imperdivel
desconto descontos cada leve pague somente apenas partir vila setor avenida rua shopping conjunto norte centro
endereco telefone whatsapp delivery entrega site aplicativo cartao pagamento parcela parcelas dias semana
""".split())
HORTIFRUTI = set("""banana maca laranja limao tomate batata cebola alho cenoura beterraba abobora abobrinha chuchu couve
alface repolho pepino pimentao mamao melao melancia abacaxi manga uva goiaba tangerina mexerica pera mandioca""".split())


# frases de preço por unidade ou por quilo ao lado do preço da oferta: o número lido não é o preço do produto
RE_PRECO_UNITARIO = re.compile(r"sai\s+por|valor\s+unit|a\s+unidade|cada\s+unidade|o\s+quilo|nesta\s+embalagem|"
                               r"este\s+conjunto|pre[çc]o\s+por\s+(?:kg|quilo|unidade)", re.I)


def plausivel(t: Trecho) -> bool:
    """Preço lido de imagem que não pode ser verdade: hortifrúti acima de R$ 30, qualquer item acima de R$ 100 sem
    indicar volume (fardo, caixa, kit, cesta, 5 kg ou mais). Quase sempre é centavo colado no real ("1,99" + "2")."""
    from .vinculo import normalizar

    if RE_PRECO_UNITARIO.search(t.texto):
        return False
    nome = normalizar(t.texto)
    if HORTIFRUTI & set(nome.split()) and t.preco > 30:
        return False
    volume = re.search(r"fardo|caixa|\bcx\b|\bkit\b|cesta|\b([5-9]|\d{2,})\s*(kg|l|litros?)\b|com \d+|\d+\s*un", nome)
    return t.preco <= 100 or bool(volume)


def vocabulario(*cons, minimo: int = 20) -> set[str]:
    """Palavras (sem acento, 4+ letras) dos nomes de produtos que já conhecemos: catálogos das lojas, Open Food Facts,
    descrições de preços e o dicionário de códigos das notas fiscais do DF. Serve para descartar leitura de imagem que
    parece palavra mas não é ("posta sesaos"). Só vale palavra que aparece em `minimo` nomes diferentes: as notas fiscais
    têm muita abreviação e erro de digitação, e uma palavra rara ali não prova nada."""
    from collections import Counter

    from .vinculo import normalizar

    contagem: Counter = Counter()
    consultas = ["SELECT nome FROM produtos", "SELECT marca FROM produtos", "SELECT DISTINCT descricao FROM precos",
                 "SELECT nome FROM produtos_loja", "SELECT descricao FROM mapa_df_dicionario"]
    for con in cons:
        for sql in consultas:
            try:
                for (nome,) in con.execute(sql):
                    contagem.update(set(re.findall(r"[a-z]{4,}", normalizar(nome))))
            except Exception:  # tabela ainda não existe neste banco
                continue
    return {w for w, n in contagem.items() if n >= minimo} | VOCAB_BASE


def conhecido(texto: str, vocab: set[str]) -> bool:
    """A maioria das palavras de 4+ letras do trecho existe em nomes de produtos (as de 3 letras não contam)."""
    from .vinculo import normalizar

    ws = re.findall(r"[a-z]{4,}", normalizar(texto))
    return bool(ws) and sum(w in vocab and w not in NAO_PRODUTO for w in ws) / len(ws) >= 0.6


def abrir_dicionario(caminho: str | Path):
    """Conexão com o dicionário de códigos (dicionario.db ou .db.gz), ou None se não existir."""
    import gzip
    import sqlite3

    caminho = Path(caminho)
    if not caminho.exists():
        return None
    if caminho.suffix == ".gz":
        destino = Path(tempfile.mkdtemp()) / "dicionario.db"
        with gzip.open(caminho, "rb") as origem, open(destino, "wb") as saida:
            shutil.copyfileobj(origem, saida)
        caminho = destino
    return sqlite3.connect(caminho)


def nomes_com_caixa(linhas: list[dict], vocab: set[str]) -> list[tuple[str, dict]]:
    """Linhas sem preço que são nome de produto conhecido, com a caixa que ocupam na imagem; linhas seguidas na mesma
    coluna viram um nome só."""
    blocos, atual, anterior = [], [], None
    for l in linhas:
        junto = (anterior is not None and l["pagina"] == anterior["pagina"]
                 and 0 <= l["topo"] - anterior["base"] < 1.2 * max(1, l["base"] - l["topo"])
                 and min(l["direita"], anterior["direita"]) - max(l["esquerda"], anterior["esquerda"]) > 0)
        boa = not RE_PRECO.search(l["texto"]) and limpar_nome(l["texto"]) is not None
        if (not junto or not boa) and atual:
            blocos.append(atual)
            atual = []
        if boa:
            atual.append(l)
        anterior = l
    if atual:
        blocos.append(atual)
    saida, vistos = [], set()
    for bloco in blocos:
        n = limpar_nome(" ".join(l["texto"] for l in bloco))
        if n and len(n.split()) >= 2 and conhecido(n, vocab) and n not in vistos:
            vistos.add(n)
            caixa = {"pagina": bloco[0]["pagina"], "topo": min(l["topo"] for l in bloco), "base": max(l["base"] for l in bloco),
                     "esquerda": min(l["esquerda"] for l in bloco), "direita": max(l["direita"] for l in bloco),
                     "altura_linha": max(l["base"] - l["topo"] for l in bloco)}
            saida.append((n, caixa))
    return saida


def nomes_das_linhas(linhas: list[dict], vocab: set[str]) -> list[str]:
    """Linhas sem preço que são nome de produto conhecido; linhas seguidas na mesma coluna viram um nome só."""
    return [n for n, _ in nomes_com_caixa(linhas, vocab)]


def palavras_do_tsv(tsv: str) -> list[tuple]:
    saida = []
    for linha in tsv.splitlines()[1:]:
        c = linha.split("\t")
        try:
            if len(c) >= 12 and c[11].strip() and float(c[10]) > 0:
                saida.append((int(float(c[6])), int(float(c[7])), int(float(c[8])), int(float(c[9])), c[11]))
        except ValueError:
            continue
    return saida


def ocr_linhas(caminho: Path, estilizados: bool = True, cor: bool = False) -> list[dict]:
    """Linhas lidas pelo Tesseract + preços estilizados (centavos pequenos no alto, letra branca em etiqueta colorida)
    lidos à parte. A linha original que caiu em cima de um preço estilizado ("14º") sai, para não virar nome."""
    # leitura principal em tons de cinza ou em cores (cada encarte rende mais com uma delas); etiquetas pela cor
    cinza = caminho.with_name(caminho.stem + "-cinza.png")
    try:
        from PIL import Image

        if cor:
            cinza = caminho
        else:
            Image.open(caminho).convert("L").save(cinza)
    except Exception:
        cinza = caminho
    tsv = subprocess.run(["tesseract", str(cinza), "stdout", "-l", "por", "--psm", "11", "tsv"],
                         capture_output=True, text=True, timeout=120).stdout
    linhas = linhas_do_tsv(tsv)
    if not estilizados:
        return linhas
    try:
        from .precos_estilizados import linhas_de_preco

        extras = linhas_de_preco(caminho, palavras_do_tsv(tsv))
    except Exception as e:  # leitura extra nunca derruba a leitura principal
        print(f"preços estilizados: {e!r}")
        extras = []
    def sob(l, x):
        return not (l["direita"] <= x["esquerda"] or l["esquerda"] >= x["direita"] or l["base"] <= x["topo"] or l["topo"] >= x["base"])
    linhas = [l for l in linhas if not (re.search(r"\d", l["texto"]) and not RE_PRECO.search(l["texto"])
                                        and any(sob(l, x) for x in extras))]
    return sorted(linhas + extras, key=lambda l: (l["pagina"], l["topo"], l["esquerda"]))


def ocr(caminho: Path) -> list[Trecho]:
    return trechos_das_linhas(ocr_linhas(caminho))


def _preparar(dados: bytes, pasta: Path, nome: str) -> Path:
    """Salva a imagem; se der, converte para PNG e amplia (o Tesseract lê melhor letras maiores)."""
    caminho = pasta / nome
    caminho.write_bytes(dados)
    try:
        from PIL import Image

        img = Image.open(caminho).convert("RGB")  # a cor ajuda a achar etiquetas de preço
        if img.width < 1600:
            fator = 1600 / img.width
            img = img.resize((1600, int(img.height * fator)))
        png = caminho.with_suffix(".png")
        img.save(png)
        return png
    except Exception:
        return caminho


def texto_do_pdf(caminho: Path) -> list[Trecho]:
    """Texto embutido no PDF (pdftotext -tsv tem o mesmo formato do Tesseract). Vazio se o PDF for só imagem."""
    if not shutil.which("pdftotext"):
        return []
    tsv = subprocess.run(["pdftotext", "-tsv", str(caminho), "-"], capture_output=True, text=True, timeout=120).stdout
    return trechos_das_linhas(linhas_do_tsv(tsv))


def paginas_do_pdf(caminho: Path, max_paginas: int = 8) -> list[Path]:
    """PDF só de imagem: vira PNG por página para o Tesseract."""
    if not shutil.which("pdftoppm"):
        return []
    subprocess.run(["pdftoppm", "-r", "120", "-l", str(max_paginas), "-png", str(caminho), str(caminho.with_suffix(""))],
                   capture_output=True, timeout=300)
    return sorted(caminho.parent.glob(caminho.stem + "-*.png"))


MAX_PAGINAS_POR_ENCARTE = 4  # as primeiras páginas concentram as ofertas principais; o resto do teto vai para outros mercados
MAX_NOMES_COM_PRECO_PERTO = 25  # por imagem: cada nome custa uma ou duas leituras extras de um recorte


def _ler_imagem(lido: EncarteLido, linhas: list[dict], vocab: set[str] | None, filtrar: bool,
                imagem: Path | None = None) -> None:
    from .vinculo import semelhanca, tokens

    from .vinculo import normalizar

    for t in trechos_das_linhas(linhas):
        if not plausivel(t) or (filtrar and not conhecido(t.texto, vocab)):
            continue
        palavras = re.findall(r"[a-z]{3,}", normalizar(t.texto))
        if len(palavras) < 2 and not (set(palavras) & VOCAB_BASE):
            continue  # nome de uma palavra só ("PLUS", "Vitória") quase sempre é lixo; hortifrúti ("ABACAXI") passa
        # a mesma oferta lida nas duas passadas (cinza e cores) entra uma vez só
        if any(abs(x.preco - t.preco) < 0.005 and semelhanca(tokens(x.texto), tokens(t.texto)) >= 0.5 for x in lido.trechos):
            continue
        lido.trechos.append(t)
    if filtrar:  # sem vocabulário, nome sem preço seria mais lixo que informação
        com_preco = {t.texto for t in lido.trechos}
        nomes = [(n, c) for n, c in nomes_com_caixa(linhas, vocab) if n not in com_preco]
        # nome lido sem preço: procura o preço logo abaixo ou ao lado, lendo só aquele pedaço da imagem
        if imagem is not None and nomes:
            achados = _precos_perto(imagem, nomes[:MAX_NOMES_COM_PRECO_PERTO])
            for n, preco in achados:
                t = Trecho(n, preco)
                if plausivel(t) and not any(abs(x.preco - preco) < 0.005 and x.texto == n for x in lido.trechos):
                    lido.trechos.append(t)
                    com_preco.add(n)
        lido.nomes += [n for n, _ in nomes if n not in com_preco and n not in lido.nomes][:300]


def _precos_perto(imagem: Path, nomes: list[tuple[str, dict]]) -> list[tuple[str, float]]:
    try:
        from PIL import Image

        from .precos_estilizados import preco_perto

        img = Image.open(imagem).convert("RGB")
    except Exception as e:
        print(f"preço perto do nome: {e!r}")
        return []
    saida = []
    for n, caixa in nomes:
        # o próximo nome abaixo, na mesma coluna, limita o recorte (para não pegar o preço do produto de baixo)
        abaixo = [c["topo"] for _, c in nomes if c["topo"] > caixa["base"]
                  and min(c["direita"], caixa["direita"]) - max(c["esquerda"], caixa["esquerda"]) > 0]
        try:
            preco = preco_perto(img, caixa, min(abaixo) if abaixo else None)
        except Exception as e:
            print(f"preço perto de {n!r}: {e!r}")
            continue
        if preco is not None:
            saida.append((n, preco))
    return saida


def ler_encartes(nav: Navegador, dias: int = 4, hoje: date | None = None, max_imagens: int = 150,
                 vocab: set[str] | None = None) -> list[EncarteLido]:
    """Encartes vigentes (validade de hoje em diante): do encartesdf.com.br e dos sites dos próprios mercados.
    Com `vocab` (palavras de nomes conhecidos, ao menos 5 mil), trechos lidos de imagem só ficam se forem nome de produto."""
    filtrar = vocab is not None and len(vocab - VOCAB_BASE) >= 5000
    hoje = hoje or date.today()
    saida, lidas = [], 0
    try:
        lista = folhetos_df.todos(nav) + encartesdf.listar(nav, dias=dias, hoje=hoje)
    except Exception as e:
        print(f"lista de encartes: {e!r}")
        lista = folhetos_df.todos(nav)
    # rodízio entre mercados: o 1º encarte de cada mercado antes do 2º de qualquer um, para o teto de imagens não ser
    # gasto todo pelas primeiras fontes da lista
    ordem: dict[str, int] = {}
    posicao = []
    for e in lista:
        ordem[e.mercado] = ordem.get(e.mercado, -1) + 1
        posicao.append(ordem[e.mercado])
    lista = [e for _, _, e in sorted(zip(posicao, range(len(lista)), lista), key=lambda x: (x[0], x[1]))]
    with tempfile.TemporaryDirectory() as tmp:
        pasta = Path(tmp)
        for n, e in enumerate(lista):
            if e.validade_fim and e.validade_fim < hoje.isoformat():
                continue
            lido = EncarteLido(nome_da_rede(e.mercado), e.post, e.publicado, e.validade_fim, e.imagens, e.pdf, e.titulo)
            if e.pdf and lidas < max_imagens:
                dados = nav.get_bytes(e.pdf)
                if dados:
                    arq = pasta / f"{n}.pdf"
                    arq.write_bytes(dados)
                    lido.trechos = texto_do_pdf(arq)
                    if len(lido.trechos) < 3 and not e.imagens and tesseract_disponivel():
                        for pagina in paginas_do_pdf(arq):
                            lidas += 1
                            png = _preparar(pagina.read_bytes(), pasta, f"{n}-{pagina.stem}.png")
                            for cor in (False, True):
                                _ler_imagem(lido, ocr_linhas(png, cor=cor), vocab, filtrar, None if cor else png)
            if len(lido.trechos) < 3 and not lido.nomes:
                lido.trechos = []
                for i, url in enumerate(e.imagens[:MAX_PAGINAS_POR_ENCARTE]):
                    if lidas >= max_imagens or not tesseract_disponivel():
                        break
                    dados = nav.get_bytes(url)
                    if not dados:
                        continue
                    lidas += 1
                    png = _preparar(dados, pasta, f"{n}-{i}{Path(url.split('?')[0]).suffix or '.img'}")
                    for cor in (False, True):
                        _ler_imagem(lido, ocr_linhas(png, cor=cor), vocab, filtrar, None if cor else png)
            saida.append(lido)
    return saida


def triangular(encartes: list[EncarteLido], catalogo) -> dict:
    """Liga cada anúncio lido aos códigos de barras compatíveis, cruzando o texto do encarte com todos os nomes que
    cada código tem (cadastro aberto, notas fiscais do DF, sites das lojas). Devolve um resumo para o log."""
    resumo = {"anuncios": 0, "com_codigo": 0, "um_codigo": 0}
    for e in encartes:
        for t in e.trechos:
            t.eans = [ean for ean, _c, _n in catalogo.compativeis(t.texto)]
            resumo["anuncios"] += 1
            resumo["com_codigo"] += bool(t.eans)
            resumo["um_codigo"] += len(t.eans) == 1
        for nome in e.nomes:
            eans = [ean for ean, _c, _n in catalogo.compativeis(nome)]
            if eans:
                e.nomes_eans[nome] = eans
    return resumo


ABAIXO_DA_LOJA = 0.4  # preço de encarte abaixo de 40% do preço das lojas para o mesmo código: leitura errada
ACIMA_DA_LOJA = 2.5  # acima de 2,5 vezes: leitura errada ou outro produto


def conferir_com_lojas(encartes: list[EncarteLido], referencia: dict[str, float]) -> int:
    """Tira os preços de encarte muito longe do preço que as lojas mostram para os mesmos códigos (mediana dos
    últimos 30 dias). Só vale para anúncios ligados a código; os outros seguem os filtros de sempre. Devolve quantos saíram."""
    tirados = 0
    for e in encartes:
        mantidos = []
        for t in e.trechos:
            refs = sorted(referencia[x] for x in t.eans if x in referencia)
            if refs:
                ref = refs[len(refs) // 2]
                if not (ABAIXO_DA_LOJA * ref <= t.preco <= ACIMA_DA_LOJA * ref):
                    tirados += 1
                    continue
            mantidos.append(t)
        e.trechos = mantidos
    return tirados


def referencia_das_lojas(con, dias: int = 30) -> dict[str, float]:
    """Mediana do preço de cada código nas lojas (sites), nos últimos `dias`."""
    from statistics import median

    precos: dict[str, list[float]] = {}
    try:
        for ean, preco in con.execute("SELECT ean, preco FROM precos WHERE data_observada >= date('now', ?)", (f"-{dias} day",)):
            precos.setdefault(ean, []).append(preco)
    except Exception:
        return {}
    return {e: median(v) for e, v in precos.items()}


def unidade_venda(texto: str) -> str:
    """"kg" para preço por quilo ("BANANA KG", "peça ou pedaço kg", "a granel"); "un" para unidade ou embalagem com
    tamanho ("Arroz 5kg"). Mesma regra do app: preços de tipos diferentes não se comparam."""
    from .vinculo import normalizar

    t = normalizar(texto)
    if re.search(r"\d\s*(kg|g|gr|ml|l|lt|litros?)\b", t):
        return "un"
    return "kg" if re.search(r"\b(kg|quilo|granel)\b|pedaco", t) else "un"


def _mesmo_produto(a: tuple, b: tuple) -> bool:
    """Dois trechos de encarte são o mesmo produto? Mesmas regras de fundo do vínculo por nome: tamanho igual,
    nenhuma palavra de variante (sabor, integral/desnatado) só de um lado e nomes parecidos. Sem tamanho
    (hortifrúti por kg), só quando as palavras são praticamente as mesmas."""
    from .vinculo import DISTINTIVAS, semelhanca

    (tka, qa, ea, ua), (tkb, qb, eb, ub) = a, b
    if ua != ub:
        return False  # um por quilo, outro por unidade: não se comparam
    if ea and eb:
        return bool(set(ea) & set(eb))  # os dois anúncios apontam para o mesmo código de barras
    if not tka or not tkb or (tka ^ tkb) & DISTINTIVAS:
        return False
    if (qa is None) != (qb is None) or (qa and (qa[1] != qb[1] or abs(qa[0] - qb[0]) > 1e-6)):
        return False
    j = semelhanca(tka, tkb)
    if qa is None:
        return j >= 0.8 and len(tka & tkb) >= 2
    comuns = len(tka & tkb)
    return j >= 0.6 or (comuns >= 2 and comuns == min(len(tka), len(tkb)))


FATOR_ENTRE_ENCARTES = 2.5


def _chave_mercado(nome: str) -> str:
    """"Dona" (site do mercado) e "Supermercado Dona" (encartesdf) são o mesmo mercado na comparação."""
    import unicodedata
    s = unicodedata.normalize("NFKD", nome).encode("ascii", "ignore").decode().lower().strip()
    return re.sub(r"^(?:supermercados?|mercado)\s+", "", s)


def comparar_mercados(encartes: list[EncarteLido]) -> list[dict]:
    """Agrupa o mesmo produto anunciado em encartes de mercados diferentes e põe os preços lado a lado.
    Fica só o que aparece em 2 ou mais mercados; de cada mercado, o menor preço. Mais diferença primeiro. Mercado em que
    só o nome foi lido entra sem preço ("preço no encarte"), para a pessoa saber que lá também está em oferta."""
    from .causas.embalagem import quantidade
    from .vinculo import tokens

    grupos: list[dict] = []
    for e in encartes:
        for t in e.trechos:
            chave = (tokens(t.texto), quantidade(t.texto), t.eans, unidade_venda(t.texto))
            g = next((g for g in grupos if _mesmo_produto(g["chave"], chave)), None)
            if g is None:
                g = {"chave": chave, "ofertas": {}, "eans": set()}
                grupos.append(g)
            g["eans"].update(t.eans)
            km = _chave_mercado(e.mercado)
            atual = g["ofertas"].get(km)
            if atual is None or t.preco < atual["p"]:
                g["ofertas"][km] = {"mercado": max(e.mercado, (atual or {}).get("mercado", ""), key=len), "p": t.preco, "t": t.texto, "validade_fim": e.validade_fim,
                                           "link": e.pdf or e.post, "pdf": bool(e.pdf)}
    # nome lido sem preço (preço estilizado): entra como "também anunciado aqui", só em produto que já tem preço lido
    for e in encartes:
        for nome in e.nomes:
            chave = (tokens(nome), quantidade(nome), e.nomes_eans.get(nome, []), unidade_venda(nome))
            g = next((g for g in grupos if _mesmo_produto(g["chave"], chave)), None)
            if g is not None:
                g["eans"].update(e.nomes_eans.get(nome, []))
            if g is not None and _chave_mercado(e.mercado) not in g["ofertas"]:
                g["ofertas"][_chave_mercado(e.mercado)] = {"mercado": e.mercado, "p": None, "t": nome, "validade_fim": e.validade_fim,
                                           "link": e.pdf or e.post, "pdf": bool(e.pdf)}
    saida = []
    for g in grupos:
        ofertas = sorted(g["ofertas"].values(), key=lambda o: (o["p"] is None, o["p"] or 0))
        if len(ofertas) < 2:
            continue
        com_preco = [o for o in ofertas if o["p"] is not None]
        # nome do grupo: o texto vindo de PDF (lido sem erro) ou o mais curto
        nome = min(com_preco, key=lambda o: (not o["pdf"], len(o["t"])))["t"]
        barato, caro = com_preco[0]["p"], com_preco[-1]["p"]
        if barato and caro / barato > FATOR_ENTRE_ENCARTES:
            # "Zero Açúcar R$ 1,57 x R$ 9,98": quase sempre leitura errada ou produtos diferentes com nome parecido;
            # como a lista mostra a maior diferença primeiro, esses erros iam justamente para o topo
            continue
        saida.append({"produto": nome, "ofertas": ofertas, "eans": sorted(g["eans"])[:30], "diferenca": round(caro - barato, 2),
                      "diferenca_pct": round((caro / barato - 1) * 100, 1) if barato else None})
    return sorted(saida, key=lambda c: -(c["diferenca_pct"] or 0))


def para_json(encartes: list[EncarteLido]) -> list[dict]:
    return [{**{k: v for k, v in asdict(e).items() if k != "trechos"},
             "trechos": [{"t": t.texto, "p": t.preco, **({"e": t.eans} if t.eans else {})} for t in e.trechos]}
            for e in encartes]
