"""Relatório de oportunidades de otimização, medido no banco (e não estimado no escuro).

Uso: python ferramentas/oportunidades.py [precos.db] > relatorios/oportunidades.md
Sem argumento, usa o banco do ramo "dados" (git show origin/dados:precos.db.gz).

Cada número sai de uma consulta; as previsões dizem a conta que fizeram, para poderem ser conferidas na rodada
seguinte (rodar de novo e comparar).
"""

import gzip
import json
import math
import sqlite3
import statistics
import subprocess
import sys
import tempfile
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import urlsplit

RAIZ = Path(__file__).resolve().parent.parent
LEITURAS_POR_RODADA = 1100  # medido em 29/11/2026: ~1.050 a 1.180 páginas em 40 min (2 s entre acessos ao mesmo site)
FRACAO_DESCOBERTA = 0.3  # igual a pagina_produto.FRACAO_DESCOBERTA


def abrir_banco(caminho: str | None) -> sqlite3.Connection:
    if caminho:
        return sqlite3.connect(caminho)
    git = ["git", "-C", str(RAIZ)]
    if subprocess.run(git + ["rev-parse", "-q", "--verify", "origin/dados"], capture_output=True).returncode:
        subprocess.run(git + ["fetch", "-q", "--depth=1", "origin", "dados:refs/remotes/origin/dados"], check=True)
    dados = subprocess.run(git + ["show", "origin/dados:precos.db.gz"], capture_output=True, check=True).stdout
    tmp = Path(tempfile.mkdtemp()) / "precos.db"
    tmp.write_bytes(gzip.decompress(dados))
    return sqlite3.connect(tmp)


def lojas():
    d = json.loads((RAIZ / "lojas.json").read_text())
    return d if isinstance(d, list) else d["lojas"]


def main():
    con = abrir_banco(sys.argv[1] if len(sys.argv) > 1 else None)
    hoje = con.execute("SELECT MAX(data_observada) FROM precos").fetchone()[0]
    h = date.fromisoformat(hoje)
    tres = (h - timedelta(days=2)).isoformat()
    print(f"# Oportunidades de otimização (banco de {hoje})\n")
    print("Gerado por `ferramentas/oportunidades.py`. Rodar de novo daqui a alguns dias mostra se as previsões se confirmaram.\n")

    # ---------- 1. comparação: o que o app consegue comparar hoje
    n_ean = con.execute("SELECT COUNT(DISTINCT ean) FROM precos").fetchone()[0]
    comp = {k: con.execute("SELECT COUNT(*) FROM (SELECT ean FROM precos WHERE data_observada >= ? GROUP BY ean "
                           "HAVING COUNT(DISTINCT loja) >= ?)", (tres, k)).fetchone()[0] for k in (2, 3, 5)}
    print("## 1. Quanto o app consegue comparar\n")
    print(f"- Produtos (códigos de barras) com algum preço: **{n_ean}**")
    print(f"- Com preço em 2 ou mais lojas nos últimos 3 dias: **{comp[2]}**; em 3 ou mais: {comp[3]}; em 5 ou mais: {comp[5]}\n")

    # ---------- 2. lojas lidas pelo nome: leitura, vínculo e o teto que a herança entre irmãs permite
    ls = [l for l in lojas() if l.get("vinculo") == "nome" and l.get("ativa", True)]
    rede_eans: dict[str, set] = {}
    for l in ls:
        if l.get("rede"):
            rede_eans.setdefault(l["rede"], set()).update(
                e for (e,) in con.execute("SELECT ean FROM produtos_loja WHERE loja = ? AND ean IS NOT NULL", (l["nome"],)))
    print("## 2. Lojas lidas pelo nome (Instabuy, osuper)\n")
    print("| Loja | Catálogo | Já lidos | Ligados | Teto pela rede¹ | Nunca lidos | Dias para ler tudo² |")
    print("|---|---:|---:|---:|---:|---:|---:|")
    total_lig = total_teto = 0
    for l in ls:
        n, lidos, lig = con.execute("SELECT COUNT(*), SUM(lido_em IS NOT NULL), SUM(ean IS NOT NULL) FROM produtos_loja WHERE loja = ?",
                                    (l["nome"],)).fetchone()
        lidos, lig = lidos or 0, lig or 0
        teto = len(rede_eans.get(l.get("rede"), set())) if l.get("rede") else lig
        nunca = n - lidos
        # releitura diária no pior caso (cada ligado uma vez por dia); o resto da rodada vai para descobrir, nunca menos de 30%
        descobre = max(LEITURAS_POR_RODADA * FRACAO_DESCOBERTA, LEITURAS_POR_RODADA - lig)
        dias = math.ceil(nunca / descobre) if nunca else 0
        total_lig += lig
        total_teto += max(teto, lig)
        print(f"| {l['nome']} | {n} | {lidos} | {lig} | {max(teto, lig)} | {nunca} | {dias if n else '—'} |")
    print(f"\nTotal de vínculos loja×produto: **{total_lig}**; teto só com a herança entre irmãs: **{total_teto}** "
          f"(+{total_teto - total_lig}).\n")
    print("¹ Produtos que alguma loja da mesma rede já ligou: é o que cada loja pode ganhar herdando o código (se a página "
          "existir nela com o mesmo nome).  \n² Páginas nunca lidas ÷ leituras do dia que sobram para descobrir: 1.100 por rodada "
          "menos uma releitura por produto ligado, nunca menos de 30% (330). Conta pessimista: com a releitura espaçada, sobra mais.\n")

    # ---------- 3. releitura: quanto muda o preço entre leituras
    linhas = con.execute("SELECT loja, ean, data_observada, preco FROM precos WHERE fonte = 'pagina-produto' "
                         "AND data_observada >= ? ORDER BY loja, ean, data_observada", ((h - timedelta(days=28)).isoformat(),)).fetchall()
    mud = tot = 0
    ant = None
    for lo, e, d, p in linhas:
        if ant and ant[:2] == (lo, e):
            tot += 1
            mud += abs(p - ant[3]) > 0.005
        ant = (lo, e, d, p)
    print("## 3. Releitura dos produtos já ligados\n")
    print(f"- Nas últimas 4 semanas, {tot} releituras do mesmo produto na mesma loja; **{mud} ({100 * mud / max(1, tot):.1f}%)** "
          "trouxeram preço diferente do anterior.")
    tem_estoque = "estoque" in {r[1] for r in con.execute("PRAGMA table_info(produtos_loja)")}
    if tem_estoque:
        esg = con.execute("SELECT COUNT(*) FROM produtos_loja WHERE ean IS NOT NULL AND estoque = 0").fetchone()[0]
        print(f"- Produtos ligados que estavam esgotados na última leitura: {esg}.")
    else:
        print("- Estoque da última leitura: o banco ainda não tem a coluna (entra na primeira coleta com o código de 29/11).")
    print("- Desde 29/11, preço parado há 14 dias ou mais é relido a cada 2 dias, e produto esgotado a cada 3: a leitura "
          "que sobra vai para páginas nunca lidas.\n")

    # ---------- 4. preço igual entre lojas da mesma rede
    rede = {l["nome"]: l.get("rede") for l in ls}
    g: dict = {}
    for e, d, lo, p in con.execute("SELECT ean, data_observada, loja, preco FROM precos WHERE fonte = 'pagina-produto' AND data_observada >= ?",
                                   ((h - timedelta(days=9)).isoformat(),)):
        if rede.get(lo):
            g.setdefault((rede[lo], e, d), {})[lo] = p
    print("## 4. Preço entre lojas da mesma rede (mesmo produto, mesmo dia)\n")
    print("| Rede | Produto-dia em 2+ lojas | Preço igual em todas | Diferença mediana quando difere |")
    print("|---|---:|---:|---:|")
    for r in sorted({v for v in rede.values() if v}):
        pares = [v for k, v in g.items() if k[0] == r and len(v) >= 2]
        iguais = sum(len(set(v.values())) == 1 for v in pares)
        difs = [(max(v.values()) / min(v.values()) - 1) * 100 for v in pares if len(set(v.values())) > 1]
        print(f"| {r} | {len(pares)} | {100 * iguais / max(1, len(pares)):.0f}% | {statistics.median(difs) if difs else 0:.1f}% |")
    print("\nCada loja continua lida separadamente: mesmo na rede com preço mais uniforme, a diferença existe e é o que "
          "interessa a quem compra.\n")

    # ---------- 5. encartes
    caminho = RAIZ / "site" / "dados" / "encartes.json"
    if caminho.exists():
        enc = json.loads(caminho.read_text())
        lista = enc.get("encartes", enc) if isinstance(enc, dict) else enc
        trechos = [t for e in lista for t in e.get("trechos", [])]
        com_codigo = sum(1 for t in trechos if t.get("e"))
        print("## 5. Encartes\n")
        print(f"- {len(lista)} encartes, {len(trechos)} preços lidos, {com_codigo} ligados a código de barras "
              f"({100 * com_codigo / max(1, len(trechos)):.0f}%).\n")


if __name__ == "__main__":
    main()
