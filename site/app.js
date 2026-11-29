// Prova Preço: escaneia o código de barras e mostra onde está mais barato, o histórico e por que o preço mudou.
import { calcular, categoria, categoriaGeral, categoriaPorNcm } from "./impostos.js";
import { confiancaPreco, nivelPorPontos, precoSugerido, utilidade, chavePreco, chaveCausa, PONTOS, NIVEIS as NIVEIS_COMUNIDADE } from "./confianca.js";
import { criarComunidade, consentimento, ErroComunidade, TIPOS_REPORTE } from "./comunidade.js";

const VERSAO_APP = "v35"; // igual à VERSAO do sw.js

const conteudo = document.getElementById("conteudo");
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const pct = (v, sinal = true) => `${sinal && v > 0 ? "+" : ""}${v.toFixed(1).replace(".", ",")}%`;
const LEITOR_ALTERNATIVO = "https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js";

// ---------- ícones (traço 2px, 24x24) ----------

const ICONES = {
  casa: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  escanear: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 8v8M10 8v8M13 8v8M17 8v8"/>',
  lista: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  voltar: '<path d="m15 5-7 7 7 7"/>',
  fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
  seta: '<path d="m9 5 7 7-7 7"/>',
  compartilhar: '<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 15V3M7 8l5-5 5 5"/>',
  sobe: '<path d="M7 17 17 7M9 7h8v8"/>',
  desce: '<path d="M7 7l10 10M17 9v8H9"/>',
  economia: '<path d="M12 3v18M17 7.5C17 5.6 14.8 4.5 12 4.5S7 5.6 7 7.5 9.2 10.3 12 11s5 1.6 5 3.5-2.2 3-5 3-5-1.1-5-3"/>',
  escudo: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  duvida: '<circle cx="12" cy="12" r="9"/><path d="M9.2 9.2a3 3 0 0 1 5.6 1.3c0 2-2.8 2.4-2.8 4"/><path d="M12 17.5v.01"/>',
  megafone: '<path d="M3 10v4a1 1 0 0 0 1 1h3l6 4V5L7 9H4a1 1 0 0 0-1 1z"/><path d="M17 9a4 4 0 0 1 0 6"/>',
  elo: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  grafico: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 6-6"/>',
  recibo: '<path d="M6 3h12v18l-2.5-1.5L13 21l-2.5-1.5L8 21l-2-1.5z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  fonte: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  marcador: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  marcadorCheio: '<path d="M6 3h12v18l-6-4-6 4z" fill="currentColor"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
  lixeira: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  cadeado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  estrela: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  polegarCima: '<path d="M7 11v9H4v-9zM7 11l4-8a2 2 0 0 1 2 2v4h5a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 16.8 20H7"/>',
  polegarBaixo: '<path d="M17 13V4h3v9zM17 13l-4 8a2 2 0 0 1-2-2v-4H6a2 2 0 0 1-2-2.3l1.2-7A2 2 0 0 1 7.2 4H17"/>',
  usuario: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  documento: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  bandeira: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  martelo: '<path d="m14 6 4 4M12 8l4 4-7 7-4-4zM15 3l6 6"/>',
};

function icone(nome) {
  const span = document.createElement("span");
  span.className = "ic";
  span.setAttribute("aria-hidden", "true");
  span.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONES[nome] || ""}</svg>`;
  return span;
}

const NIVEIS = {
  "COMPROVADO": { classe: "comprovado", icone: "escudo", texto: "Comprovado" },
  "A CONFIRMAR": { classe: "a-confirmar", icone: "duvida", texto: "A confirmar" },
  "DECLARADO": { classe: "declarado", icone: "megafone", texto: "Declarado" },
  "ASSOCIADO": { classe: "associado", icone: "elo", texto: "Associado" },
  "REFERÊNCIA": { classe: "referencia", icone: "grafico", texto: "Referência" },
};

// ---------- utilidades ----------

function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  for (const f of filhos.flat()) {
    if (f == null || f === false) continue;
    n.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
  return n;
}

const svgNS = "http://www.w3.org/2000/svg";
function s(tag, attrs = {}, ...filhos) {
  const n = document.createElementNS(svgNS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
  for (const f of filhos) n.append(f instanceof Node ? f : document.createTextNode(String(f)));
  return n;
}

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const dia = (iso) => new Date(iso.slice(0, 10) + "T12:00:00");
const dataBR = (iso) => { const [a, m, d] = iso.slice(0, 10).split("-"); return `${d}/${m}/${a}`; };
const mesAno = (iso) => { const d = dia(iso); return `${MESES[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`; };

function idade(iso) {
  const dias = Math.round((Date.now() - dia(iso).getTime()) / 864e5);
  if (dias <= 0) return "hoje";
  if (dias === 1) return "ontem";
  if (dias < 30) return `há ${dias} dias`;
  return `em ${dataBR(iso)}`;
}

function host(url) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
}

function inicial(nome) {
  return (nome || "?").trim().charAt(0).toUpperCase();
}

// GTIN (EAN-8, UPC-A, EAN-13, GTIN-14): o último dígito confere os anteriores
function gtinValido(codigo) {
  if (!/^\d{8}$|^\d{12,14}$/.test(codigo)) return false;
  const d = codigo.split("").map(Number);
  const verificador = d.pop();
  const soma = d.reverse().reduce((t, n, i) => t + n * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (soma % 10)) % 10 === verificador;
}

async function carregarJSON(caminho) {
  const r = await fetch(caminho, { cache: "no-cache" });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

let indiceCache = null;
async function indice() {
  if (!indiceCache) {
    try { indiceCache = (await carregarJSON("dados/indice.json")) || { produtos: [] }; } catch { indiceCache = { produtos: [] }; }
  }
  return indiceCache;
}

function avisar(texto) {
  const caixa = document.getElementById("aviso-rapido");
  caixa.textContent = texto;
  caixa.classList.add("visivel");
  clearTimeout(avisar.t);
  avisar.t = setTimeout(() => caixa.classList.remove("visivel"), 2600);
}

// vistos recentemente: conveniência só deste aparelho
const recentes = {
  ler() { try { return JSON.parse(localStorage.getItem("recentes") || "[]"); } catch { return []; } },
  guardar(p) {
    try {
      const melhor = p.ofertas[0];
      const item = { ean: p.ean, nome: p.nome, preco: melhor?.preco ?? null, loja: melhor?.loja ?? null };
      const lista = [item, ...this.ler().filter((r) => r.ean !== p.ean)].slice(0, 12);
      localStorage.setItem("recentes", JSON.stringify(lista));
    } catch { /* navegação privada: segue sem histórico */ }
  },
};

// produtos que a pessoa acompanha: guarda o preço visto para avisar quando mudar
const favoritos = {
  ler() { try { return JSON.parse(localStorage.getItem("favoritos") || "[]"); } catch { return []; } },
  tem(ean) { return this.ler().some((f) => f.ean === ean); },
  salvar(lista) { try { localStorage.setItem("favoritos", JSON.stringify(lista)); return true; } catch { return false; } },
  alternar(p) {
    const lista = this.ler();
    if (lista.some((f) => f.ean === p.ean)) { this.salvar(lista.filter((f) => f.ean !== p.ean)); return false; }
    const preco = p.ofertas?.[0]?.preco ?? null;
    return this.salvar([{ ean: p.ean, nome: p.nome, preco_visto: preco }, ...lista]);
  },
  // ao abrir o produto, o preço atual vira o novo "visto"
  visto(p) {
    const preco = p.ofertas?.[0]?.preco;
    if (preco == null) return;
    this.salvar(this.ler().map((f) => (f.ean === p.ean ? { ...f, nome: p.nome, preco_visto: preco } : f)));
  },
};

let configCache = null;
async function config() {
  if (!configCache) {
    try { configCache = (await carregarJSON("config.json")) || {}; } catch { configCache = {}; }
  }
  return configCache;
}

let comunidadeCache = null;
async function comunidade() {
  if (!comunidadeCache) comunidadeCache = criarComunidade(await config());
  return comunidadeCache;
}

// janela que sobe de baixo, como nos apps de banco
function abrirFolha(titulo, ...filhos) {
  const fundo = el("div", { class: "folha-modal-fundo" });
  const fechar = () => { fundo.remove(); document.removeEventListener("keydown", aoTeclar); };
  const aoTeclar = (ev) => { if (ev.key === "Escape") fechar(); };
  fundo.addEventListener("click", (ev) => { if (ev.target === fundo) fechar(); });
  const painel = el("div", { class: "folha-modal", role: "dialog", "aria-modal": "true", "aria-label": titulo },
    el("div", { class: "puxador", "aria-hidden": "true" }),
    el("div", { class: "folha-modal-topo" }, el("h2", {}, titulo),
      el("button", { class: "botao-fechar", type: "button", "aria-label": "Fechar", onclick: fechar }, icone("fechar"))),
    ...filhos);
  fundo.append(painel);
  document.body.append(fundo);
  document.addEventListener("keydown", aoTeclar);
  setTimeout(() => painel.querySelector("button.principal, input, textarea")?.focus(), 50);
  return fechar;
}

function fecharFolhas() {
  document.querySelectorAll(".folha-modal-fundo").forEach((f) => f.remove());
}

// consentimento pedido no primeiro voto, nunca ao abrir o app
async function garantirConsentimento() {
  if (consentimento.valido()) return true;
  const modo = (await comunidade()).modo;
  return new Promise((resolver) => {
    let decidido = false;
    const decidir = (sim) => { if (!decidido) { decidido = true; resolver(sim); } fechar(); };
    const caixa = el("input", { type: "checkbox", id: "aceite" });
    const botao = el("button", { class: "botao-principal", type: "button", disabled: true, onclick: () => { consentimento.dar(); decidir(true); } },
      "Concordo e quero colaborar");
    caixa.addEventListener("change", () => { botao.disabled = !caixa.checked; });
    const fechar = abrirFolha("Antes de colaborar",
      modo === "teste" ? el("p", { class: "faixa-teste" }, "Modo de teste: por enquanto, suas contribuições ficam só neste aparelho.") : null,
      el("p", { class: "texto-folha" }, "Sua confirmação ajuda todo mundo a saber se a informação está certa. Para isso, guardamos:"),
      el("ul", { class: "lista-consentimento" },
        el("li", {}, "um identificador anônimo deste aparelho (sem e-mail, telefone, CPF ou localização);"),
        el("li", {}, "o que você confirmou ou informou, com data, e seus pontos;"),
        el("li", {}, "um apelido, só se você quiser aparecer no ranking.")),
      el("p", { class: "texto-folha" }, "Os outros só veem totais, sem saber quem votou. Tudo é apagado em 12 meses, e você pode apagar antes, a qualquer hora, no seu perfil."),
      el("label", { class: "checagem", for: "aceite" }, caixa,
        el("span", {}, "Tenho 18 anos ou mais e li os ", el("a", { href: "#/termos", target: "_blank" }, "termos de uso"), " e a ",
          el("a", { href: "#/privacidade", target: "_blank" }, "política de privacidade"), ".")),
      botao,
      el("button", { class: "botao-texto", type: "button", onclick: () => decidir(false) }, "Agora não"));
    const observador = new MutationObserver(() => { if (!document.body.contains(botao)) { observador.disconnect(); if (!decidido) { decidido = true; resolver(false); } } });
    observador.observe(document.body, { childList: true });
  });
}

// executa uma contribuição com consentimento, aviso de pontos e tratamento de erro
async function contribuir(acao) {
  if (!(await garantirConsentimento())) return false;
  try {
    const { ganho } = await acao(await comunidade());
    avisar(ganho ? `Obrigado! +${ganho} ponto${ganho > 1 ? "s" : ""}` : "Obrigado! Vamos conferir antes de publicar.");
    return true;
  } catch (e) {
    avisar(e instanceof ErroComunidade ? e.message : "Não deu certo agora. Tente de novo.");
    return false;
  }
}

function estrelas(n, rotulo) {
  return el("span", { class: "estrelas", role: "img", "aria-label": rotulo || `${String(n).replace(".", ",")} de 5 estrelas` },
    el("span", { class: "estrelas-fundo", "aria-hidden": "true" }, "★★★★★"),
    el("span", { class: "estrelas-cheias", "aria-hidden": "true", style: `width:${(n / 5) * 100}%` }, "★★★★★"));
}

let tabelaImpostos = null;
async function impostos() {
  if (!tabelaImpostos) {
    try { tabelaImpostos = await carregarJSON("impostos.json"); } catch { tabelaImpostos = null; }
  }
  return tabelaImpostos;
}

// nome e foto pela base aberta Open Food Facts (consulta feita pelo próprio aparelho)
const cacheOFF = new Map();
// consulta o Open Food Facts. Devolve o produto, {naoEncontrado: true} ou {falhou: true} (rede lenta/sem internet).
// Falha não fica guardada: na próxima vez tenta de novo.
function produtoAberto(ean) {
  if (!cacheOFF.has(ean)) {
    const controle = new AbortController();
    const prazo = setTimeout(() => controle.abort(), 10000);
    const nomeBom = (t) => (t && (t.match(/\p{L}/gu) || []).length >= 3 ? t.trim() : null);
    const consulta = fetch(`https://world.openfoodfacts.org/api/v2/product/${ean}.json?fields=product_name,product_name_pt,brands,quantity,image_front_small_url,image_front_url`,
      { signal: controle.signal })
      .then(async (r) => {
        if (r.status === 404) return { naoEncontrado: true };
        if (!r.ok) return { falhou: true };
        const d = await r.json();
        if (d.status !== 1) return { naoEncontrado: true };
        const marca = d.product.brands ? d.product.brands.split(",")[0].trim() : null;
        return {
          nome: nomeBom(d.product.product_name_pt) || nomeBom(d.product.product_name) || (marca ? `Produto ${marca}` : null),
          marca: d.product.brands || null,
          quantidade: d.product.quantity || null,
          foto: d.product.image_front_small_url || d.product.image_front_url || null,
        };
      })
      .catch(() => ({ falhou: true }))
      .finally(() => clearTimeout(prazo));
    cacheOFF.set(ean, consulta);
    consulta.then((r) => { if (r.falhou) cacheOFF.delete(ean); });
  }
  return cacheOFF.get(ean);
}

function normalizar(t) {
  return (t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// ---------- cupom fiscal (NFC-e do DF) ----------

const RE_CUPOM = /^https?:\/\/(www\.)?fazenda\.df\.gov\.br\/nfce\/qrcode\?p=\d{44}\|/i;

function enviarCupom(link) {
  const enviar = async () => {
    fechar();
    const com = await comunidade();
    if (com.modo === "teste") {
      avisar("O envio de cupons começa quando a comunidade online estiver ligada.");
      return;
    }
    try {
      await com.enviarCupom(link);
      avisar("Cupom enviado. Obrigado! Os preços aparecem depois da próxima coleta.");
    } catch (e) {
      avisar(e instanceof ErroComunidade ? e.message : "Não deu para enviar agora.");
    }
  };
  const fechar = abrirFolha("Enviar cupom fiscal",
    el("p", { class: "texto-folha" }, "Os preços deste cupom ajudam todo mundo a saber quanto custa cada produto em cada mercado do DF."),
    el("ul", { class: "lista-simples" },
      el("li", {}, "Usamos só os produtos, os preços, o mercado e a data."),
      el("li", {}, "O CPF e o nome do consumidor, se estiverem no cupom, nunca são lidos nem guardados."),
      el("li", {}, "O link do cupom fica numa área fechada e é apagado assim que os preços são extraídos.")),
    el("button", { class: "botao-principal", type: "button", onclick: enviar }, "Enviar cupom"),
    el("button", { class: "botao-texto", type: "button", onclick: () => fechar() }, "Agora não"));
}

// ---------- leitor em tela cheia ----------

let pararCamera = null;

async function desligarCamera() {
  if (pararCamera) {
    const parar = pararCamera;
    pararCamera = null;
    try { await parar(); } catch { /* já parada */ }
  }
}

function fecharLeitor() {
  desligarCamera();
  document.querySelector(".leitor")?.remove();
}

function irParaCodigo(codigo, aoFalhar) {
  codigo = String(codigo).replace(/\D/g, "");
  if (!gtinValido(codigo)) {
    aoFalhar?.(codigo);
    return false;
  }
  if (navigator.vibrate) navigator.vibrate(40);
  document.querySelector(".leitor")?.classList.add("lido");
  setTimeout(() => { fecharLeitor(); location.hash = `#/p/${codigo}`; }, 120);
  return true;
}

function abrirLeitor() {
  if (document.querySelector(".leitor")) return;
  const dica = el("p", { class: "leitor-dica", role: "status" }, "Centralize o código de barras");
  const entrada = el("input", { inputmode: "numeric", placeholder: "Digitar o código", "aria-label": "Código de barras", autocomplete: "off" });
  const tela = el("div", { class: "leitor", role: "dialog", "aria-modal": "true", "aria-label": "Escanear código de barras" },
    el("video", { playsinline: true, muted: true }),
    el("div", { id: "leitor-alternativo" }),
    el("div", { class: "moldura" }, el("div", { class: "laser" })),
    el("div", { class: "leitor-topo" },
      el("button", { class: "botao-redondo", type: "button", "aria-label": "Fechar", onclick: fecharLeitor }, icone("fechar")),
      el("strong", {}, "Escanear produto ou cupom"),
      el("span", { style: "width:44px" })),
    dica,
    el("div", { class: "leitor-base" },
      el("form", {
        onsubmit: (ev) => {
          ev.preventDefault();
          irParaCodigo(entrada.value, () => { avisar("Esse código não parece válido. Confira os números."); entrada.focus(); });
        },
      }, entrada, el("button", { type: "submit" }, "Ver"))));
  document.body.append(tela);
  ligarCamera(tela, dica);
}

async function ligarCamera(tela, dica) {
  if (!navigator.mediaDevices || !window.isSecureContext) {
    dica.textContent = "A câmera precisa de conexão segura. Digite o código abaixo.";
    return;
  }
  const formatos = ["ean_13", "ean_8", "upc_a", "upc_e", "qr_code"];
  let nativo = false;
  if ("BarcodeDetector" in window) {
    try { nativo = (await BarcodeDetector.getSupportedFormats()).some((f) => formatos.includes(f)); }
    catch { nativo = false; }
  }
  const lido = (codigo) => {
    if (/^https?:\/\//i.test(codigo)) {  // QR code: cupom fiscal do DF?
      if (RE_CUPOM.test(codigo)) { fecharLeitor(); enviarCupom(codigo); return true; }
      dica.textContent = "Este QR code não é de um cupom fiscal do DF.";
      return false;
    }
    // só aceita depois de ler o mesmo código duas vezes seguidas: evita leitura parcial ou errada
    const limpo = String(codigo).replace(/\D/g, "");
    const agora = Date.now();
    if (limpo !== ultimaLeitura.codigo || agora - ultimaLeitura.em > 2000) {
      ultimaLeitura.codigo = limpo;
      ultimaLeitura.em = agora;
      dica.textContent = "Segure firme…";
      return false;
    }
    return irParaCodigo(codigo, () => { dica.textContent = "Não consegui ler direito. Aproxime um pouco."; });
  };
  const ultimaLeitura = { codigo: null, em: 0 };
  try {
    if (nativo) await cameraNativa(tela, formatos, lido);
    else await cameraAlternativa(lido);
  } catch (e) {
    dica.textContent = e && e.name === "NotAllowedError"
      ? "Sem permissão para a câmera. Libere nas configurações ou digite o código abaixo."
      : "Não consegui abrir a câmera. Digite o código abaixo.";
  }
}

async function cameraNativa(tela, formatos, lido) {
  const video = tela.querySelector("video");
  const fluxo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
  video.srcObject = fluxo;
  await video.play();
  const suportados = await BarcodeDetector.getSupportedFormats();
  const detector = new BarcodeDetector({ formats: formatos.filter((f) => suportados.includes(f)) });
  let ativo = true;
  pararCamera = async () => { ativo = false; fluxo.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
  const procurar = async () => {
    if (!ativo) return;
    try {
      for (const a of await detector.detect(video)) if (lido(a.rawValue)) return;
    } catch { /* quadro ainda não pronto */ }
    setTimeout(procurar, 180);
  };
  procurar();
}

// iPhone e navegadores sem leitor nativo: biblioteca carregada só quando precisa
async function cameraAlternativa(lido) {
  if (!window.Html5Qrcode) {
    await new Promise((ok, erro) => {
      const t = el("script", { src: LEITOR_ALTERNATIVO });
      t.onload = ok;
      t.onerror = () => erro(new Error("leitor indisponível"));
      document.head.append(t);
    });
  }
  const F = window.Html5QrcodeSupportedFormats;
  const leitor = new window.Html5Qrcode("leitor-alternativo", { formatsToSupport: [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.QR_CODE], verbose: false });
  await leitor.start({ facingMode: "environment" }, { fps: 12, qrbox: { width: 280, height: 130 } }, (t) => { lido(t); }, () => {});
  pararCamera = async () => { await leitor.stop(); leitor.clear(); };
}

// ---------- tela inicial ----------

async function telaInicio() {
  const busca = el("input", { type: "search", placeholder: "Buscar produto ou código", "aria-label": "Buscar produto ou código", enterkeyhint: "search" });
  const formBusca = el("form", { class: "busca", role: "search", onsubmit: (ev) => {
    ev.preventDefault();
    const t = busca.value.trim();
    if (/^\d{8,14}$/.test(t)) irParaCodigo(t, () => avisar("Esse código não parece válido."));
    else location.hash = `#/produtos?q=${encodeURIComponent(t)}`;
  } }, icone("busca"), busca);

  const vistos = recentes.ler();
  const { produtos } = await indice();

  conteudo.replaceChildren(
    el("header", { class: "hero" },
      el("div", { class: "hero-barra" },
        el("span", { class: "marca-logo" }, el("img", { src: "icone.svg", alt: "" }), "Prova Preço"),
        el("span", { class: "acoes-hero" },
          el("a", { class: "botao-redondo", href: "#/perfil", "aria-label": "Seu perfil e pontos" }, icone("usuario")),
          el("a", { class: "botao-redondo", href: "#/sobre", "aria-label": "Sobre e privacidade" }, icone("info")))),
      el("h1", { class: "titulo-inicio" }, "Compare preços no DF"),
      el("p", {}, "Escaneie o código de barras e veja onde está mais barato."),
      el("button", { class: "botao-escanear-grande", type: "button", onclick: abrirLeitor }, icone("escanear"), "Escanear produto")),
    el("div", { class: "folha" },
      el("div", { class: "entrar" }, formBusca),
      secaoSeusProdutos(produtos),
      vistos.length ? [
        el("div", { class: "titulo-secao entrar entrar-2" }, el("h2", {}, "Vistos por você")),
        el("div", { class: "carrossel entrar entrar-2" }, vistos.map((r) =>
          el("a", { class: "mini", href: `#/p/${r.ean}` },
            el("span", { class: "nome" }, r.nome || r.ean),
            el("span", { class: "valor" }, r.preco != null ? brl.format(r.preco) : "—"),
            el("span", { class: "loja" }, r.loja ? `em ${r.loja}` : "sem preço recente")))),
      ] : null,
      produtos.length ? [
        el("div", { class: "titulo-secao entrar entrar-2" }, el("h2", {}, "Mais comparados no DF"), el("a", { href: "#/produtos" }, "Ver todos")),
        el("section", { class: "cartao entrar entrar-2" }, listaProdutos(maisComparados(produtos).slice(0, 5))),
      ] : null,
      secaoEncartes(),
      secaoAtacado(),
      el("p", { class: "rodape-nota" }, "Preços coletados de fontes públicas. A câmera funciona só no seu aparelho.", el("br"), `Versão ${VERSAO_APP}`)));
}

// atacado de hortifrúti da CEASA-DF: preço mais comum do dia, R$/kg (carrega depois, sem travar a tela)
function secaoAtacado() {
  const secao = el("div", { hidden: true });
  carregarJSON("dados/ceasa-df.json").then((d) => {
    const series = (d?.series || []).filter((x) => x.ultimo);
    if (!series.length) return;
    const fmtVar = (v) => `${v > 0 ? "+" : ""}${String(v).replace(".", ",")}%`;
    const linha = (x) => el("li", { class: "linha-atacado" },
      el("span", { class: "nome" }, x.produto, el("small", {}, ` ${brl.format(x.ultimo.preco)} · ${x.unidade}`)),
      el("span", { class: "valor" }, x.ultimo.preco_kg ? `${brl.format(x.ultimo.preco_kg)}/kg` : brl.format(x.ultimo.preco)),
      x.variacao_pct != null && Math.abs(x.variacao_pct) >= 1
        ? el("span", { class: `etiqueta ${x.variacao_pct > 0 ? "alta" : "baixa"}` }, fmtVar(x.variacao_pct))
        : el("span", { class: "etiqueta neutra" }, "estável"));
    const ordem = [...series].sort((a, b) => Math.abs(b.variacao_pct ?? 0) - Math.abs(a.variacao_pct ?? 0));
    const ultimo = series.map((x) => x.ultimo.data).sort().pop();
    secao.hidden = false;
    secao.replaceChildren(dobra("Atacado de hortifrúti (CEASA-DF)", `Boletim de ${dataBR(ultimo)} · ${series.length} produtos`,
      el("section", { class: "cartao" },
        el("p", { class: "sub" }, "Preço mais comum na CEASA-DF. As maiores mudanças desde o boletim anterior primeiro."),
        el("ul", { class: "lista lista-atacado" }, ordem.slice(0, 6).map(linha)),
        ordem.length > 6 ? el("details", { class: "expansivel" },
          el("summary", {}, `Ver os ${ordem.length} produtos`, icone("seta")),
          el("ul", { class: "lista lista-atacado" }, ordem.slice(6).map(linha))) : null,
        el("p", { class: "minusculo", style: "margin:10px 0 0" },
          "Atacado não é o preço da feira ou do mercado, mas costuma andar antes dele. Fonte: ",
          el("a", { href: d.evidencia, target: "_blank", rel: "noopener" }, "CEASA-DF"), "."),
        comparativoConab)));
  }).catch(() => {});
  const comparativoConab = el("div", { hidden: true });
  carregarJSON("dados/conab.json").then((c) => {
    const series = c?.series || [];
    if (!series.length) return;
    const porProduto = new Map();
    for (const x of series) porProduto.set(x.produto, [...(porProduto.get(x.produto) || []), x]);
    const mesTexto = (m) => { const [a, mm] = m.split("-"); return `${mm}/${a}`; };
    const fmtVar = (v) => v == null ? "" : ` (${v > 0 ? "+" : ""}${String(v).replace(".", ",")}% no mês)`;
    comparativoConab.hidden = false;
    comparativoConab.replaceChildren(el("details", { class: "expansivel" },
      el("summary", {}, "Comparar com Goiânia e São Paulo (Conab, mensal)", icone("seta")),
      el("ul", { class: "lista lista-atacado" }, [...porProduto].map(([produto, xs]) => el("li", { class: "linha-atacado" },
        el("span", { class: "nome" }, produto, ...xs.map((x) => el("small", {},
          `${x.ceasa.replace(/^Ceasa\/|^Ceagesp - /, "")}: ${brl.format(x.ultimo.preco_kg)}/kg em ${mesTexto(x.ultimo.mes)}${fmtVar(x.variacao_pct)}`))),
        el("span", {}), el("span", {})))),
      el("p", { class: "minusculo", style: "margin:8px 0 0" },
        "A CEASA-DF quase não informa a Conab; Goiânia é a principal origem do hortifrúti do DF. Fonte: ",
        el("a", { href: c.evidencia, target: "_blank", rel: "noopener" }, "Conab, Boletim Hortigranjeiro"), ".")));
  }).catch(() => {});
  return secao;
}

// ---------- encartes do dia (tabloides publicados pelos mercados; texto lido por Tesseract, pode errar) ----------

let _encartes;
function encartes() {
  _encartes ??= carregarJSON("dados/encartes.json").then((d) => {
    const hoje = new Date().toISOString().slice(0, 10);
    return { ...d, encartes: (d?.encartes || []).filter((e) => !e.validade_fim || e.validade_fim >= hoje) };
  }).catch(() => ({ encartes: [] }));
  return _encartes;
}

// palavras de variante (mesma lista do vínculo por nome): se só um lado tem, é outro produto
const VARIANTES = new Set("abacaxi acerola acucar adocado alho amora apimentado atum bacalhau bacon banana baunilha bovina cafe caju calabresa camarao canela cappuccino carne catupiry cebola cereja cheddar chocolate coco defumado descafeinado desnatado diet ervas expresso extra forte framboesa frango glutem gluten goiaba guarana hortela integral intenso kiwi lactose laranja leite light limao manga maracuja melancia melao menta mexerica mocha morango mussarela ninho organico ovo ovos parmesao peru pessego picante pimenta presunto queijo requeijao salmao sardinha sem semidesnatado suave suina tangerina tomate uva zero".split(" "));

// trechos de encarte que parecem o produto: pelo menos 2 palavras em comum e tamanho igual quando os dois informam
// estrito (tela do produto): ao menos 75% das palavras do produto no trecho, o que na prática exige a marca
function trechosParecidos(lista, nome, limite = 8, estrito = false) {
  const alvo = palavras(nome);
  if (alvo.size < 2) return [];
  const tam = tamanho(nome);
  const achados = [];
  for (const e of lista) {
    for (const t of itensDoEncarte(e)) {
      const w = palavras(t.t);
      const comuns = [...alvo].filter((x) => w.has(x)).length;
      if (comuns < 2) continue;
      if ([...alvo].some((x) => VARIANTES.has(x) && !w.has(x)) || [...w].some((x) => VARIANTES.has(x) && !alvo.has(x))) continue;
      const tt = tamanho(t.t);
      if (tam && tt && (tt[1] !== tam[1] || Math.abs(tt[0] - tam[0]) > 1e-6)) continue;
      if (estrito && comuns / alvo.size < 0.75) continue;
      const nota = comuns / Math.min(alvo.size, w.size || 1) + (tam && tt ? 0.3 : 0);
      if (nota >= 0.6) achados.push({ e, t, nota });
    }
  }
  // com preço lido primeiro; depois os que só tiveram o nome lido
  return achados.sort((a, b) => (a.t.p == null) - (b.t.p == null) || b.nota - a.nota || a.t.p - b.t.p).slice(0, limite);
}

// trechos com preço + nomes lidos sem preço (encarte com preço estilizado que a leitura automática não pega)
function itensDoEncarte(e) {
  return [...(e.trechos || []), ...(e.nomes || []).map((t) => ({ t, p: null, e: e.nomes_eans?.[t] }))];
}

// anúncios dos encartes ligados a este código de barras na coleta (triangulação com cadastro, notas do DF e sites)
function anunciosDoCodigo(lista, ean) {
  return lista.flatMap((e) => itensDoEncarte(e).filter((t) => t.e?.includes(ean)).map((t) => ({ e, t })));
}

function linhaEncarte({ e, t }) {
  return el("div", { class: "loja-linha" },
    el("div", { class: "meio" },
      el("div", { class: "nome" }, e.mercado),
      el("div", { class: "detalhe" }, `lido no encarte: “${t.t}”`, el("br"),
        e.validade_fim ? `válido até ${dataBR(e.validade_fim)} · ` : `publicado em ${dataBR(e.publicado)} · `,
        el("a", { href: e.post, target: "_blank", rel: "noopener" }, "ver encarte"))),
    el("div", { class: "direita" }, t.p != null ? el("div", { class: "valor" }, brl.format(t.p))
      : el("a", { class: "minusculo", href: e.pdf || e.post, target: "_blank", rel: "noopener" }, "preço no encarte")));
}

const AVISO_ENCARTE = "Texto e preço lidos automaticamente da imagem do encarte: podem ter erro. Confira no encarte antes de ir ao mercado.";

function cartaoEncartes(...nomes) {
  const cartao = el("section", { class: "cartao entrar entrar-2", hidden: true });
  encartes().then((d) => {
    const vistos = new Set();
    const achados = nomes.filter(Boolean).flatMap((n) => trechosParecidos(d.encartes, n, 8, true))
      .filter((a) => { const k = `${a.e.post}|${a.t.t}|${a.t.p}`; return !vistos.has(k) && vistos.add(k); }).slice(0, 8);
    if (!achados.length) return;
    cartao.hidden = false;
    cartao.replaceChildren(el("h2", {}, "Nos encartes de hoje"),
      el("p", { class: "sub" }, "Ofertas parecidas com este produto nos tabloides vigentes dos mercados do DF."),
      ...achados.map(linhaEncarte),
      el("p", { class: "minusculo", style: "margin:10px 0 0" }, AVISO_ENCARTE));
  });
  return cartao;
}

// mesmo produto em encartes de mercados diferentes, do mais barato ao mais caro (agrupado na coleta)
function blocoComparacoes(d) {
  const hoje = new Date().toISOString().slice(0, 10);
  const grupos = (d.comparacoes || []).map((c) => ({ ...c, ofertas: c.ofertas.filter((o) => !o.validade_fim || o.validade_fim >= hoje) }))
    .filter((c) => c.ofertas.length >= 2);
  if (!grupos.length) return null;
  const item = (c) => {
    const comPreco = c.ofertas.filter((o) => o.p != null);
    const [barato, caro] = [comPreco[0], comPreco.at(-1)];
    const dif = caro.p - barato.p;
    return el("details", { class: "comp-encarte" },
      el("summary", {},
        el("span", { class: "nome" }, nomeLegivel(c.produto),
          el("small", {}, `${c.ofertas.length} mercados · ` + (comPreco.length > 1 ? `mais barato no ${barato.mercado}` : `preço lido só no ${barato.mercado}`))),
        el("span", { class: "direita" }, el("span", { class: "valor" }, brl.format(barato.p)),
          dif > 0.004 ? el("span", { class: "etiqueta baixa" }, `até ${brl.format(dif)} a menos`) : null)),
      el("ul", { class: "lista-comp" }, c.ofertas.map((o, i) => el("li", { class: "linha-comp" },
        el("div", { class: "linha-comp-topo" },
          el("span", { class: "nome" }, o.mercado, i === 0 && comPreco.length > 1 ? el("span", { class: "etiqueta melhor" }, "Mais barato") : null),
          o.p != null ? el("span", { class: "valor" }, brl.format(o.p)) : el("span", { class: "dif-media" }, "preço no encarte")),
        el("div", { class: "dif-media" }, `lido: “${o.t}” · `, o.validade_fim ? `até ${dataBR(o.validade_fim)} · ` : "",
          el("a", { href: o.link, target: "_blank", rel: "noopener" }, "ver encarte"))))));
  };
  return el("div", { class: "comparacoes-encarte" },
    el("h3", {}, "Mesmo produto, mercados diferentes"),
    el("p", { class: "sub" }, "Produtos anunciados em mais de um encarte vigente. Maior diferença de preço primeiro; toque para ver todos os mercados."),
    ...grupos.slice(0, 5).map(item),
    grupos.length > 5 ? el("details", { class: "expansivel" },
      el("summary", {}, `Ver os ${grupos.length} produtos comparados`, icone("seta")), ...grupos.slice(5).map(item)) : null);
}

function secaoEncartes() {
  const secao = el("div", { hidden: true });
  encartes().then((d) => {
    if (!d.encartes.length) return;
    const resultado = el("div");
    const campo = el("input", { type: "search", class: "campo-texto", placeholder: "Procurar nos encartes (ex.: café 500g)",
      "aria-label": "Procurar produto nos encartes", enterkeyhint: "search" });
    const procurar = () => {
      const q = campo.value.trim();
      if (q.length < 3) { resultado.replaceChildren(); return; }
      const alvo = palavras(q);
      const achados = alvo.size >= 2 ? trechosParecidos(d.encartes, q, 20) : d.encartes.flatMap((e) =>
        itensDoEncarte(e).filter((t) => [...palavras(t.t)].some((w) => alvo.has(w))).map((t) => ({ e, t })))
        .sort((a, b) => (a.t.p == null) - (b.t.p == null) || a.t.p - b.t.p).slice(0, 20);
      resultado.replaceChildren(achados.length ? el("div", {}, ...achados.map(linhaEncarte))
        : el("p", { class: "sub" }, "Nada parecido nos encartes lidos. O encarte pode ter o produto com outro nome: abra-o abaixo."));
    };
    campo.addEventListener("input", procurar);
    const porMercado = [...d.encartes].sort((a, b) => a.mercado.localeCompare(b.mercado, "pt-BR"));
    secao.hidden = false;
    secao.replaceChildren(dobra("Encartes de hoje",
      `${d.encartes.length} ${d.encartes.length === 1 ? "folheto" : "folhetos"} de ${new Set(d.encartes.map((e) => e.mercado)).size} mercados · procure uma oferta`,
      el("section", { class: "cartao" },
        el("p", { class: "sub" }, "Dos sites dos próprios mercados e do encartesdf.com.br. Procure um produto:"),
        campo, resultado,
        blocoComparacoes(d),
        el("details", { class: "expansivel" },
          el("summary", {}, "Ver todos os encartes", icone("seta")),
          el("ul", { class: "lista lista-atacado" }, porMercado.map((e) => el("li", { class: "linha-atacado" },
            el("span", { class: "nome" }, e.mercado,
              e.titulo && e.titulo !== e.mercado ? el("small", {}, ` ${e.titulo}`) : null,
              el("small", {}, ` ${e.validade_fim ? `até ${dataBR(e.validade_fim)}` : `publicado ${dataBR(e.publicado)}`}`,
                e.trechos?.length ? ` · ${e.trechos.length} preços lidos` : "",
                e.nomes?.length ? ` · ${e.nomes.length} produtos sem preço lido` : "")),
            el("a", { href: e.pdf || e.post, target: "_blank", rel: "noopener" }, "abrir"), el("span", {}))))),
        el("p", { class: "minusculo", style: "margin:10px 0 0" }, AVISO_ENCARTE, " Cada linha tem o link do encarte de onde veio."))));
  });
  return secao;
}

function secaoSeusProdutos(produtos) {
  const meus = favoritos.ler();
  if (!meus.length) return null;
  const atual = new Map(produtos.map((p) => [p.ean, p]));
  return [
    el("div", { class: "titulo-secao entrar entrar-2" }, el("h2", {}, "Seus produtos")),
    el("section", { class: "cartao entrar entrar-2" }, el("ul", { class: "lista" }, meus.map((f) => {
      const agora = atual.get(f.ean)?.menor_preco ?? null;
      const dif = agora != null && f.preco_visto != null ? agora - f.preco_visto : 0;
      const status = Math.abs(dif) < 0.005
        ? el("span", { class: "detalhe" }, "sem mudança desde sua última visita")
        : el("span", { class: `detalhe ${dif < 0 ? "texto-desce" : "texto-sobe"}` },
            `${dif < 0 ? "baixou" : "subiu"} ${brl.format(Math.abs(dif))} desde sua última visita`);
      return el("li", {}, el("a", { class: "item-produto", href: `#/p/${f.ean}` },
        el("span", { class: "avatar", "aria-hidden": "true" }, icone("marcadorCheio")),
        el("span", { class: "meio" }, el("span", { class: "nome", style: "display:block" }, f.nome || f.ean), status),
        el("span", { class: "valor" }, agora != null ? brl.format(agora) : "—"),
        icone("seta")));
    }))),
  ];
}

function passo(nomeIcone, titulo, texto) {
  return el("div", { class: "passo" }, el("span", { class: "icone-passo" }, icone(nomeIcone)),
    el("div", {}, el("strong", {}, titulo), el("span", {}, texto)));
}

// produtos com preço em mais lojas primeiro (são os que dá para comparar); empate: o mais barato
function maisComparados(produtos) {
  return [...produtos].filter((p) => p.menor_preco != null)
    .sort((a, b) => (b.lojas || 0) - (a.lojas || 0) || (a.nome || "").localeCompare(b.nome || "", "pt-BR"));
}

function listaProdutos(itens) {
  return el("ul", { class: "lista" }, itens.map((p) => el("li", {},
    el("a", { class: "item-produto", href: `#/p/${p.ean}` },
      el("span", { class: "avatar", "aria-hidden": "true" }, inicial(p.nome)),
      el("span", { class: "meio" },
        el("span", { class: "nome", style: "display:block" }, p.nome || p.ean),
        el("span", { class: "detalhe" }, p.loja ? (p.lojas > 1 ? `em ${p.lojas} lojas` : p.loja) : "sem preço recente")),
      el("span", { class: "valor" }, p.menor_preco != null ? brl.format(p.menor_preco) : "—"),
      icone("seta")))));
}

// ---------- lista de produtos ----------

async function telaProdutos(consulta = "") {
  const { produtos, atualizado_em } = await indice();
  const lista = el("div");
  const busca = el("input", { type: "search", placeholder: "Buscar produto ou código", "aria-label": "Buscar produto", value: consulta });
  // desenhar os 9 mil de uma vez travava o celular: 40 por vez, os mais comparados primeiro
  const POR_VEZ = 40;
  const ordenados = [...maisComparados(produtos), ...produtos.filter((p) => p.menor_preco == null)];
  let mostrar = POR_VEZ;
  const desenhar = () => {
    const f = normalizar(busca.value);
    const itens = ordenados.filter((p) => !f || p.ean.includes(f) || normalizar(p.nome).includes(f));
    lista.replaceChildren(itens.length
      ? el("section", { class: "cartao" },
          el("p", { class: "sub" }, f ? `${itens.length} ${itens.length === 1 ? "produto encontrado" : "produtos encontrados"}` : "Os com preço em mais lojas primeiro."),
          listaProdutos(itens.slice(0, mostrar)),
          itens.length > mostrar ? el("button", { class: "botao-secundario-neutro", type: "button", style: "margin-top:12px",
            onclick: () => { mostrar += POR_VEZ * 2; desenhar(); } }, `Mostrar mais (${itens.length - mostrar} restantes)`) : null)
      : el("section", { class: "cartao" }, el("p", { class: "sub", style: "margin:0" },
          produtos.length ? "Nenhum produto com esse nome por aqui ainda." : "Os produtos aparecem aqui depois da primeira coleta.")));
  };
  busca.addEventListener("input", () => { mostrar = POR_VEZ; desenhar(); });
  conteudo.replaceChildren(
    el("header", { class: "hero" },
      el("div", { class: "hero-barra" }, el("span", { class: "marca-logo" }, el("img", { src: "icone.svg", alt: "" }), "Prova Preço")),
      el("h1", {}, "Produtos acompanhados"),
      el("p", {}, produtos.length ? `${produtos.length} produtos${atualizado_em ? ` · atualizado ${idade(atualizado_em)}` : ""}` : "Nenhum produto ainda")),
    el("div", { class: "folha" },
      el("div", { class: "busca entrar", style: "margin-bottom:14px" }, icone("busca"), busca),
      el("div", { class: "entrar entrar-2" }, lista)));
  desenhar();
}

// ---------- produto ----------

function esqueletoProduto() {
  const bloco = (w, h, extra = "") => el("div", { class: "esqueleto", style: `width:${w};height:${h}px;${extra}` });
  conteudo.replaceChildren(
    el("header", { class: "hero" },
      el("div", { class: "hero-barra" }, bloco("44px", 44, "border-radius:50%")),
      bloco("60%", 18, "margin-bottom:22px"), bloco("40%", 14, "margin-bottom:8px"), bloco("55%", 44, "margin-bottom:10px"), bloco("35%", 16)),
    el("div", { class: "folha" },
      el("section", { class: "cartao" }, bloco("45%", 20, "margin-bottom:18px"), bloco("100%", 44, "margin-bottom:12px"), bloco("100%", 44)),
      el("section", { class: "cartao" }, bloco("35%", 20, "margin-bottom:18px"), bloco("100%", 180))));
}

function tendencia(p) {
  // variação do menor preço de hoje contra o preço da mesma loja há ~1 ano (ou o mais antigo que houver)
  const melhor = p.ofertas[0];
  if (!melhor) return null;
  const daLoja = p.historico.filter((h) => h.loja === melhor.loja).sort((a, b) => a.data.localeCompare(b.data));
  if (daLoja.length < 2) return null;
  const umAno = new Date(dia(melhor.data).getTime() - 365 * 864e5).toISOString().slice(0, 10);
  const base = daLoja.filter((h) => h.data <= umAno).pop() || daLoja[0];
  if (base.data === melhor.data) return null;
  const variacao = (melhor.preco / base.preco - 1) * 100;
  const periodo = base.data <= umAno ? "em 1 ano" : `desde ${mesAno(base.data)}`;
  return { variacao, periodo };
}

async function telaProduto(ean) {
  esqueletoProduto();
  let p;
  try { p = await carregarJSON(`dados/${ean}.json`); } catch {
    conteudo.replaceChildren(heroSimples("Sem conexão", "Não deu para carregar este produto agora. Tente de novo em instantes."));
    return;
  }
  const [tabela, aberto] = await Promise.all([impostos(), produtoAberto(ean)]);
  if (!p) {
    await telaNaoAcompanhado(ean, aberto, tabela);
    return;
  }
  recentes.guardar(p);
  favoritos.visto(p);
  document.title = `${p.nome || ean} · Prova Preço`;
  const com = await comunidade();
  const [votos, evidencias] = await Promise.all([com.votos(ean).catch(() => []), com.evidenciasPublicas(ean).catch(() => [])]);
  const contexto = { p, votos, evidencias, ean };
  const painel = painelDePrecos({ ean, p, nomes: [p.nome, aberto?.nome], referencia: referenciaCompra(p, null), votos,
    atualizarVotos: () => contexto.atualizar() });
  contexto.atualizar = async (chaveAberta) => {
    contexto.votos = await com.votos(ean).catch(() => contexto.votos);
    painel.votos = contexto.votos;
    document.querySelector('[data-cartao="onde"]')?.replaceWith(cartaoOndeEncontrar(painel));
    document.querySelector('[data-cartao="causas"]')?.replaceWith(cartaoCausas(contexto, chaveAberta));
  };
  const secaoEncartes = dobra("Nos encartes de hoje", "Procurando nos folhetos dos mercados…", cartaoEncartesDoProduto(painel));
  painel.ao(() => {
    const v = painel.encartesVerificados;
    if (!v) return;
    const n = painel.lugares().filter((l) => l.tipo === "encarte").length;
    secaoEncartes.resumo(n ? `${n} ${n === 1 ? "anúncio" : "anúncios"} em folhetos de hoje`
      : v.encartes ? `Nenhum dos ${v.encartes} folhetos de hoje anuncia este produto` : "Folhetos de hoje ainda não carregados");
  });
  const secaoLojas = dobra("Cada loja, com a fonte", "", cartaoOndeEncontrar(painel));
  painel.ao(() => {
    const n = new Set(painel.lugares().filter((l) => l.tipo !== "encarte").map((l) => l.lugar)).size;
    secaoLojas.hidden = !n;
    secaoLojas.resumo(`${n} ${n === 1 ? "lugar" : "lugares"}: link de cada preço e "está certo?"`);
  });
  conteudo.replaceChildren(el("div", { class: "tela-produto" }, heroProduto(p, aberto?.foto, painel), el("div", { class: "folha" },
    cartaoInformar(painel, p.nome),
    secaoEncartes,
    secaoLojas,
    secaoHistorico(cartaoHistorico(p), cartaoCompraDF(p), cartaoCampo(p, tabela), cartaoCausas(contexto)),
    dobra("Impostos no preço", "Quanto do preço é imposto (estimativa)", cartaoImpostos(tabela, [p.nome, aberto?.nome], p.ofertas[0]?.preco ?? null, ean)),
    dobra("Conferir no Menor Preço Brasil", "App oficial com o preço das notas fiscais", cartaoMenorPreco(ean)),
    dobra("Identificação do produto", `Código ${ean} e o nome em cada fonte`, cartaoIdentificacao(ean, p, aberto)),
    cartaoReportar(ean),
    el("p", { class: "rodape-nota" }, p.aviso, ` Atualizado ${idade(p.atualizado_em)}.`))));
}

// ---------- painel de preços do produto: junta todas as fontes e alimenta resumo, lugares e comparativo ----------

// replaceChildren escreveria "null" na tela: só entram filhos de verdade
function preencher(no, ...filhos) {
  no.replaceChildren(...filhos.flat(Infinity).filter((f) => f != null && f !== false));
}

const TIPO_LUGAR = {
  site: { rotulo: "site da loja", classe: "melhor" },
  encarte: { rotulo: "encarte", classe: "promo" },
  comunidade: { rotulo: "informado por pessoas", classe: "neutra" },
};

// como o produto é vendido: "kg" (preço por quilo: "BANANA KG", "peça ou pedaço kg", "a granel") ou "un" (unidade ou
// embalagem com tamanho: "Arroz 5kg", "Leite 1L"). Preços de tipos diferentes não entram na mesma comparação.
function unidadeVenda(texto) {
  const t = normalizar(texto || "");
  if (/\d\s*(kg|g|gr|ml|l|lt|litros?)\b/.test(t)) return "un";
  if (/\b(kg|quilo|granel)\b|pedaco/.test(t)) return "kg";
  return "un";
}
const ROTULO_UNIDADE = { kg: "por kg", un: "por unidade" };

// preços de prateleira de todas as fontes. Cada fonte chega no seu tempo; a cada chegada, a tela se redesenha.
// referencia = preço de compra do comércio (notas entre empresas): aparece no comparativo, mas fica fora da média.
function painelDePrecos({ ean, p, nomes, referencia, votos = [], atualizarVotos }) {
  const estado = { site: [], encarte: [], comunidade: [] };
  estado.site = (p?.ofertas || []).map((o) => ({
    lugar: o.loja, tipo: "site", preco: o.preco, data: o.data, link: o.evidencia, oferta: o,
    detalhe: o.metodo === "vinculo-nome" ? `Vinculado pelo nome: “${o.descricao || "?"}”. Confira o tamanho.` : null,
    aviso: o.aviso || null,
    promo: o.em_promocao, preco_de: o.preco_de, unidade: unidadeVenda(o.descricao || p?.nome),
  }));
  const ouvintes = [];
  const lugares = () => [...estado.site, ...estado.encarte, ...estado.comunidade];
  const todosComPreco = () => lugares().filter((l) => l.preco != null);
  // o tipo de venda mais comum entre os preços (empate: por unidade) define a comparação; o outro aparece à parte
  const unidadePrincipal = () => {
    const kg = todosComPreco().filter((l) => (l.unidade || "un") === "kg").length;
    return kg > todosComPreco().length - kg ? "kg" : "un";
  };
  const comPreco = () => todosComPreco().filter((l) => (l.unidade || "un") === unidadePrincipal());
  const outraUnidade = () => todosComPreco().filter((l) => (l.unidade || "un") !== unidadePrincipal());
  const resumo = () => {
    const xs = comPreco().map((l) => l.preco);
    if (!xs.length) return null;
    const media = xs.reduce((a, b) => a + b, 0) / xs.length;
    return { media, min: Math.min(...xs), max: Math.max(...xs), n: xs.length, lugares: new Set(comPreco().map((l) => l.lugar)).size };
  };
  const avisar = () => ouvintes.forEach((f) => f());
  const painel = { lugares, comPreco, outraUnidade, unidadePrincipal, resumo, referencia, p, ean, votos, atualizarVotos,
    ao: (f) => { ouvintes.push(f); f(); } };

  encartes().then((d) => {
    const vistos = new Set();
    const novo = (a) => { const k = `${a.e.post}|${a.t.t}|${a.t.p}`; return !vistos.has(k) && vistos.add(k); };
    // 1) pelo código: o anúncio foi ligado a este código na coleta (um código só = confirmado; vários = variante não dita)
    const porCodigo = anunciosDoCodigo(d.encartes, ean).filter(novo)
      .map((a) => ({ ...a, precisao: a.t.e.length === 1 ? "codigo" : "variante" }));
    // 2) reserva pelo nome, só entre anúncios que a coleta não ligou a código nenhum
    const semCodigo = d.encartes.map((e) => ({ ...e, trechos: (e.trechos || []).filter((t) => !t.e),
      nomes: (e.nomes || []).filter((n) => !e.nomes_eans?.[n]) }));
    const porNome = nomes.filter(Boolean).flatMap((n) => trechosParecidos(semCodigo, n, 8, true)).filter(novo)
      .map((a) => ({ ...a, precisao: "nome" }));
    painel.encartesVerificados = { encartes: d.encartes.length, mercados: new Set(d.encartes.map((e) => e.mercado)).size };
    estado.encarte = [...porCodigo, ...porNome]
      .map(({ e, t, precisao }) => ({ lugar: e.mercado, tipo: "encarte", preco: t.p, validade: e.validade_fim, data: e.publicado,
        link: e.pdf || e.post, precisao, variantes: t.e?.length || 0, detalhe: `lido no encarte: “${t.t}”`, unidade: unidadeVenda(t.t) }));
    // preço lido no encarte muito longe do que as lojas cobram (menos de 40% ou mais de 2,5 vezes a mediana dos sites,
    // mesma unidade de venda): quase sempre leitura errada; fica o anúncio, sem o preço entrar na média
    const mediana = (xs) => { const o = [...xs].sort((a, b) => a - b); const m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };
    estado.encarte = estado.encarte.map((l) => {
      const ref = estado.site.filter((x) => x.preco != null && (x.unidade || "un") === (l.unidade || "un")).map((x) => x.preco);
      if (l.preco == null || !ref.length) return l;
      const m = mediana(ref);
      if (l.preco >= m * 0.4 && l.preco <= m * 2.5) return l;
      return { ...l, preco: null, detalhe: `${l.detalhe} · o preço lido (${brl.format(l.preco)}) não confere com as lojas; confira no encarte` };
    });
    // mercado com preço lido no encarte não precisa repetir a linha "só o nome foi lido"
    const comPrecoLido = new Set(estado.encarte.filter((l) => l.preco != null).map((l) => l.lugar));
    estado.encarte = estado.encarte.filter((l) => l.preco != null || !comPrecoLido.has(l.lugar));
    avisar();
  });
  painel.recarregarComunidade = async () => {
    const com = await comunidade();
    const lista = await com.precosInformados(ean).catch(() => []);
    estado.comunidade = lista.map((x) => ({ lugar: x.mercado, tipo: "comunidade", preco: x.preco_mediano, data: x.ultimo_dia,
      detalhe: `${x.pessoas === 1 ? "1 pessoa informou" : `${x.pessoas} pessoas informaram`}` + (x.pessoas >= 3 ? " · confirmado" : " · não verificado") }));
    painel.modoTeste = com.modo === "teste";
    avisar();
  };
  painel.recarregarComunidade();
  return painel;
}

// "estou neste mercado": a pessoa toca no mercado em que está e o topo passa a mostrar quanto ali custa a mais que o
// melhor preço. Vale por 4 horas (a ida ao mercado), para os próximos produtos escaneados já virem comparados.
const AQUI_HORAS = 4;
function mercadoAqui() {
  try {
    const x = JSON.parse(localStorage.getItem("pp-aqui") || "null");
    return x && x.ate > Date.now() ? x.lugar : null;
  } catch { return null; }
}
function marcarAqui(lugar) {
  try {
    if (lugar) localStorage.setItem("pp-aqui", JSON.stringify({ lugar, ate: Date.now() + AQUI_HORAS * 36e5 }));
    else localStorage.removeItem("pp-aqui");
  } catch { /* sem armazenamento: vale só nesta tela */ }
}

// redes com várias lojas lidas no site: o nome da loja começa pelo nome da rede ("Big Box 413 Sul"; "Big Box" é a 402/403 Norte)
const REDES = ["Big Box", "Bellavia", "Super Veneza"];
const UNIDADE_SEM_NOME = { "Big Box": "402/403 Norte" };
function redeDe(lugar) {
  return REDES.find((r) => lugar === r || lugar.startsWith(r + " ")) || null;
}

// topo da tela do produto: melhor preço, preço médio e mais caro lado a lado e, logo abaixo, todos os mercados do mais
// barato ao mais caro (sem precisar rolar nem abrir nada). Vale para produto acompanhado ou não.
function resumoPreco(painel, semPreco) {
  const caixa = el("div", { class: "resumo-preco" });
  let aquiLocal;  // se o aparelho não guardar, a escolha vale enquanto a tela estiver aberta
  const desenhar = () => {
    const r = painel.resumo();
    if (!r) { preencher(caixa, ...[].concat(semPreco || [])); return; }
    // um preço por lugar (o menor dele), do mais barato ao mais caro
    const porLugar = new Map();
    for (const l of painel.comPreco()) { const a = porLugar.get(l.lugar); if (!a || l.preco < a.preco) porLugar.set(l.lugar, l); }
    const lista = [...porLugar.values()].sort((a, b) => a.preco - b.preco);
    const melhor = lista[0], caro = lista[lista.length - 1];
    // lojas da mesma rede com o mesmo preço viram uma linha só ("Bellavia · 5 lojas")
    const linhas = [];
    for (const l of lista) {
      const rede = redeDe(l.lugar);
      const g = rede && linhas.find((x) => x.rede === rede && Math.abs(x.preco - l.preco) < 0.005 && x.tipo === l.tipo);
      if (g) g.lojas.push(l); else linhas.push({ rede, preco: l.preco, tipo: l.tipo, lojas: [l] });
    }
    const nomeLinha = (g) => (g.lojas.length > 1 ? `${g.rede} (${g.lojas.length})` : g.lojas[0].lugar);
    const aqui = aquiLocal !== undefined ? aquiLocal : mercadoAqui();
    // "aqui" é uma loja ("Big Box 413 Sul") ou uma rede inteira, quando a linha tocada juntava várias lojas
    const lAqui = aqui ? porLugar.get(aqui) || lista.find((l) => redeDe(l.lugar) === aqui) : null;
    const porKg = painel.unidadePrincipal() === "kg" ? " (kg)" : "";
    const bloco = (rotulo, valor, onde, classe = "") => el("div", { class: `bloco-resumo ${classe}` },
      el("span", { class: "rotulo-bloco" }, rotulo), el("strong", {}, brl.format(valor)), el("small", {}, onde));
    const escolher = (lugar) => { aquiLocal = lugar; marcarAqui(lugar); desenhar(); };
    let frase = null;
    if (lAqui) {
      const dif = lAqui.preco - melhor.preco;
      frase = dif < 0.005 ? `Aqui (${aqui}) está o melhor preço.`
        : `Aqui (${aqui}): ${brl.format(lAqui.preco)}. Custa ${brl.format(dif)} a mais (${pct((dif / melhor.preco) * 100, false)}) que no melhor preço, em ${linhas[0].lojas.length > 1 ? linhas[0].rede : melhor.lugar}.`;
    } else if (aqui) {
      frase = `Sem preço de ${aqui} para este produto. Se estiver vendo, informe o preço mais abaixo.`;
    }
    const outra = painel.outraUnidade();
    const ref = painel.referencia;
    preencher(caixa,
      el("div", { class: "blocos-resumo entrar" },
        bloco(`Melhor preço${porKg}`, melhor.preco, nomeLinha(linhas[0]), "destaque"),
        bloco("Preço médio", r.media, `${r.lugares} ${r.lugares === 1 ? "lugar" : "lugares"}`),
        lista.length > 1 ? bloco("Mais caro", caro.preco, nomeLinha(linhas[linhas.length - 1])) : null),
      frase ? el("p", { class: `aqui-resumo entrar${lAqui && lAqui.preco - melhor.preco < 0.005 ? " bom" : ""}` }, frase) : null,
      el("ul", { class: "tabela-precos entrar entrar-2" }, linhas.map((g) => {
        const varias = g.lojas.length > 1;
        const chave = varias ? g.rede : g.lojas[0].lugar;
        const marcada = aqui === chave || g.lojas.some((l) => l.lugar === aqui);
        const dif = g.preco - melhor.preco;
        const l = g.lojas[0];
        const unidades = varias ? g.lojas.map((x) => x.lugar.slice(g.rede.length).trim() || UNIDADE_SEM_NOME[g.rede] || x.lugar).join(", ") : null;
        return el("li", { class: marcada ? "aqui" : "" },
          el("button", { class: "linha-preco", type: "button", "aria-pressed": String(marcada),
            onclick: () => escolher(marcada ? null : chave) },
            el("span", { class: "lugar" }, varias ? `${g.rede} · ${g.lojas.length} lojas` : l.lugar,
              marcada ? el("em", {}, " · você está aqui") : null,
              varias ? el("small", { class: "unidades" }, unidades) : null,
              el("small", {}, [TIPO_LUGAR[l.tipo].rotulo, quando(l), g.lojas.some((x) => x.aviso) ? "conferir" : null].filter(Boolean).join(" · "))),
            el("span", { class: "valor" }, brl.format(g.preco)),
            el("span", { class: `dif${dif < 0.005 ? " melhor" : ""}` }, dif < 0.005 ? "melhor" : `+${brl.format(dif)}`)));
      })),
      el("p", { class: "dica-resumo" }, aqui ? "Toque no mercado de novo para desmarcar." : "Está num destes mercados? Toque nele para comparar com o melhor preço."),
      outra.length ? el("p", { class: "dica-resumo" }, `Vendido ${ROTULO_UNIDADE[painel.unidadePrincipal() === "kg" ? "un" : "kg"]}, fora da conta: `,
        outra.sort((a, b) => a.preco - b.preco).map((l) => `${l.lugar} ${brl.format(l.preco)}`).join(" · ")) : null,
      ref ? el("p", { class: "dica-resumo" }, `Custo do comércio no DF (notas entre empresas): ${brl.format(ref.preco)}, fora da média.`) : null);
  };
  painel.ao(desenhar);
  return caixa;
}

function quando(l) {
  if (l.tipo === "encarte") return l.validade ? `válido até ${dataBR(l.validade)}` : `publicado ${dataBR(l.data)}`;
  return l.data ? idade(l.data) : "";
}

// 0) identificação: quais fontes conhecem este código e com que nome (a base da triangulação)
function cartaoIdentificacao(ean, p, aberto) {
  const cartao = el("section", { class: "cartao entrar" });
  codigoDF(ean).then((dic) => {
    const fontes = [];
    if (aberto?.nome) fontes.push(["Cadastro aberto de produtos", aberto.nome, `https://world.openfoodfacts.org/product/${ean}`]);
    else if (p?.nome) fontes.push(["Cadastro do app", p.nome, null]);
    if (dic?.n) fontes.push(["Notas fiscais do DF", `${nomeLegivel(dic.n)} · ${dic.q} ${dic.q === 1 ? "nota" : "notas"}`,
      "https://paineis.fazenda.df.gov.br/mapadeprecos/"]);
    const lojas = new Map();
    for (const o of p?.ofertas || []) if (o.descricao && !lojas.has(o.loja)) lojas.set(o.loja, o);
    for (const [loja, o] of lojas) fontes.push([`Site ${loja}`, o.metodo === "vinculo-nome" ? `${o.descricao} (ligado pelo nome)` : o.descricao, o.evidencia]);
    preencher(cartao,
      el("div", { class: "cabecalho-impostos" }, el("h2", {}, "Identificação do produto"),
        el("span", { class: `selo-breve${fontes.length ? " conferido" : ""}` }, fontes.length ? `${fontes.length} ${fontes.length === 1 ? "FONTE" : "FONTES"}` : "SEM CADASTRO")),
      el("p", { class: "sub" }, fontes.length
        ? `Código ${ean}. Cada fonte chama o produto de um jeito; o app cruza todos esses nomes para achar o produto nos encartes.`
        : `O código ${ean} ainda não aparece no cadastro aberto, nas notas fiscais do DF nem nos sites das lojas.`),
      fontes.length ? el("ul", { class: "lista lista-atacado" }, fontes.map(([fonte, nome, link]) => el("li", { class: "linha-atacado" },
        el("span", { class: "nome" }, fonte, el("small", {}, ` ${nome}`)),
        link ? el("a", { href: link, target: "_blank", rel: "noopener" }, "ver") : el("span", {}), el("span", {})))) : null);
  });
  return cartao;
}

// 1) encartes, panfletos e tabloides de hoje que anunciam este produto
function cartaoEncartesDoProduto(painel) {
  const cartao = el("section", { class: "cartao entrar entrar-2" });
  const rotulo = { codigo: ["mesmo código", "melhor"], variante: ["variante não especificada", "promo"], nome: ["parecido pelo nome", "neutra"] };
  painel.ao(() => {
    const lista = painel.lugares().filter((l) => l.tipo === "encarte")
      .sort((a, b) => (a.preco == null) - (b.preco == null) || (a.preco ?? 0) - (b.preco ?? 0));
    const v = painel.encartesVerificados;
    preencher(cartao, el("h2", {}, "Nos encartes, panfletos e tabloides"),
      !v ? el("p", { class: "sub", style: "margin:0" }, "Procurando nos encartes de hoje…")
        : !lista.length ? el("p", { class: "sub", style: "margin:0" },
          `Nenhum dos ${v.encartes} encartes vigentes de ${v.mercados} mercados do DF anuncia este produto hoje.`)
          : [el("p", { class: "sub" }, `${lista.length} ${lista.length === 1 ? "anúncio" : "anúncios"} em ${new Set(lista.map((l) => l.lugar)).size} ` +
            `${new Set(lista.map((l) => l.lugar)).size === 1 ? "mercado" : "mercados"}, entre ${v.encartes} encartes vigentes verificados.`),
            el("ul", { class: "lojas" }, lista.map((l) => el("li", {}, el("div", { class: "loja-linha" },
              el("div", { class: "meio" },
                el("div", { class: "nome" }, l.lugar, el("span", { class: `etiqueta ${rotulo[l.precisao]?.[1] || "neutra"}` },
                  rotulo[l.precisao]?.[0] || "encarte")),
                el("div", { class: "detalhe" }, `${quando(l)} · ${l.detalhe}`,
                  l.precisao === "variante" ? ` · o anúncio vale para ${l.variantes} produtos parecidos` : "",
                  " · ", el("a", { href: l.link, target: "_blank", rel: "noopener" }, "ver encarte"))),
              el("div", { class: "direita" }, l.preco != null ? el("div", { class: "valor" }, brl.format(l.preco))
                : el("div", { class: "diferenca" }, "preço no encarte")))))),
            el("p", { class: "minusculo", style: "margin:10px 0 0" }, AVISO_ENCARTE)]);
  });
  return cartao;
}

// 2b) onde encontrar (sites e comunidade): os lugares, de que tipo é a informação e o link da fonte
function cartaoOndeEncontrar(painel) {
  const cartao = el("section", { class: "cartao entrar", "data-cartao": "onde" });
  painel.ao(() => {
    const lista = painel.lugares().filter((l) => l.tipo !== "encarte");
    const porTipo = (t) => lista.filter((l) => l.tipo === t);
    if (!lista.length) { cartao.hidden = true; return; }
    cartao.hidden = false;
    preencher(cartao, el("h2", {}, "Nos sites e informado por pessoas"),
      lista.length
        ? el("p", { class: "sub" }, `${new Set(lista.map((l) => l.lugar)).size} ${new Set(lista.map((l) => l.lugar)).size === 1 ? "lugar" : "lugares"} com este produto. Toque em "ver fonte" para conferir de onde veio cada informação.`)
        : el("p", { class: "sub", style: "margin:0" }, "Ainda não encontramos este produto em nenhum mercado do DF. Se você viu, informe o preço logo abaixo."),
      ...["site", "comunidade"].filter((t) => porTipo(t).length).map((t) => el("ul", { class: "lojas" },
        porTipo(t).map((l) => el("li", {},
          el("div", { class: "loja-linha" },
            el("div", { class: "meio" },
              el("div", { class: "nome" }, l.lugar, el("span", { class: `etiqueta ${TIPO_LUGAR[t].classe}` }, TIPO_LUGAR[t].rotulo),
                l.promo ? el("span", { class: "etiqueta promo" }, "Promoção") : null),
              el("div", { class: "detalhe" }, [quando(l), l.detalhe].filter(Boolean).join(" · "),
                l.link ? [" · ", el("a", { href: l.link, target: "_blank", rel: "noopener" }, t === "encarte" ? "ver encarte" : "ver fonte")] : null)),
            l.preco == null ? el("div", { class: "direita" }, el("div", { class: "diferenca" }, "preço no encarte")) : null),
          l.aviso ? el("div", { class: "detalhe aviso-vinculo" }, `⚠ Confira: ${l.aviso}`) : null,
          t === "site" && painel.p ? linhaConfianca(painel.p, l.oferta, painel.votos, painel.atualizarVotos) : null)))),
      painel.p?.ofertas_antigas?.length ? el("p", { class: "minusculo", style: "margin:10px 0 0" }, "Preços antigos, fora da conta: ",
        painel.p.ofertas_antigas.map((o) => `${o.loja} ${brl.format(o.preco)} em ${dataBR(o.data)}`).join("; ")) : null);
  });
  return cartao;
}

// conferir no Menor Preço Brasil: app oficial (Receita do RS e Confaz; o DF participa) com o preço das notas fiscais de
// consumidor em cada estabelecimento. Não tem dados abertos nem API pública: o app só leva a pessoa até lá, com o código copiado.
const MENOR_PRECO_IOS = "https://apps.apple.com/br/app/id1483644418";
const MENOR_PRECO_ANDROID = "https://play.google.com/store/search?q=Menor%20Pre%C3%A7o%20Brasil&c=apps";

function cartaoMenorPreco(ean) {
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const aviso = el("p", { class: "minusculo", style: "margin:8px 0 0", hidden: true });
  const abrir = async () => {
    try {
      await navigator.clipboard.writeText(ean);
      aviso.textContent = `Código ${ean} copiado: cole na busca do Menor Preço Brasil.`;
    } catch {
      aviso.textContent = `Na busca do Menor Preço Brasil, digite o código ${ean}.`;
    }
    aviso.hidden = false;
  };
  return el("section", { class: "cartao entrar entrar-3" },
    el("h2", {}, "Conferir no Menor Preço Brasil"),
    el("p", { class: "sub" }, "App oficial e gratuito da Receita Estadual do RS, adotado pelo DF no Confaz. Mostra o preço das notas fiscais de consumidor ",
      "em cada mercado, inclusive os que não têm site nem encarte. Pede login gov.br."),
    el("a", { class: "botao-secundario-neutro", href: ios ? MENOR_PRECO_IOS : MENOR_PRECO_ANDROID, target: "_blank", rel: "noopener",
      onclick: abrir }, "Abrir o Menor Preço Brasil"),
    aviso,
    el("p", { class: "minusculo", style: "margin:8px 0 0" },
      "Esse app não tem dados abertos nem acesso automático, então os preços dele não entram aqui: você confere lá, no seu celular."));
}

// seção que abre e fecha: título e uma linha dizendo o que tem dentro; fechada, a tela fica curta e a pessoa abre só o
// que quiser ver. O título de dentro do primeiro cartão some (o da seção já diz).
function dobra(titulo, sub, ...cartoes) {
  const dentro = cartoes.flat().filter(Boolean);
  if (!dentro.length) return null;
  const resumo = el("small", {}, sub || "");
  const d = el("details", { class: "cartao recolhido entrar" },
    el("summary", {}, el("span", {}, el("strong", {}, titulo), resumo), icone("seta")), ...dentro);
  d.resumo = (texto) => { resumo.textContent = texto; };
  return d;
}

// 3) histórico: recolhido, abre ao tocar (gráfico, preço de compra, campo e causas)
function secaoHistorico(...cartoes) {
  return dobra("Histórico do preço", "Quanto já custou, custo de compra e por que mudou", ...cartoes);
}

// informar preço (a lista de quem informou já entra em "Onde encontrar" e no comparativo)
function cartaoInformar(painel, nome) {
  return el("section", { class: "cartao cartao-acao entrar" },
    el("div", { class: "cartao-acao-texto" }, el("strong", {}, "Viu outro preço?"),
      el("small", {}, "Conte o que você viu. Com 3 pessoas no mesmo mercado, vira confirmado.")),
    el("button", { class: "botao-principal botao-compacto", type: "button", onclick: () => informarPreco(painel.ean, nome, () => painel.recarregarComunidade()) },
      "Informar"),
    painel.modoTeste ? el("p", { class: "minusculo", style: "margin:10px 0 0" },
      "Modo de teste: o que você informar fica só neste aparelho até a comunidade online ser ligada.") : null);
}

// só serve de referência quando a nota é por unidade: "por caixa" ou "por fardo" confundiria com o preço do item
function referenciaCompra(p, dic) {
  const ultimo = p?.compra_df?.serie?.at(-1);
  if (ultimo && UNIDADE_SIMPLES.test(p.compra_df.unidade || "un")) return { preco: ultimo.mediana, texto: `por ${(p.compra_df.unidade || "un").toLowerCase()}, ${dataBR(ultimo.data)}` };
  if (dic?.p != null && UNIDADE_SIMPLES.test(dic.u || "un")) return { preco: dic.p, texto: `por ${(dic.u || "un").toLowerCase()}, mediana de ${dic.q} ${dic.q === 1 ? "nota" : "notas"}` };
  return null;
}

// ---------- preços informados pela comunidade (cobre mercados sem site) ----------

const MERCADOS_DF = ["Atacadão", "Atacadão Dia a Dia", "Assaí", "Bellavia", "Big Box", "Carrefour", "Comper", "Costa Atacadão", "Dona", "Fort Atacadista",
  "Oba Hortifruti", "Pague Pouco", "Pão de Açúcar", "Primor", "Super Adega", "Superbom", "Supermercado Tatico", "Ultrabox", "Veneza"];

// código desconhecido: pede a inclusão (uma vez por aparelho e por dia); a coleta diária procura em todas as fontes
// busca na hora (só com a comunidade online): consulta as lojas no momento do escaneamento
function cartaoBuscaNaHora(ean) {
  const cartao = el("section", { class: "cartao entrar entrar-2", hidden: true }, el("h2", {}, "Encontrado agora nas lojas"));
  (async () => {
    const com = await comunidade();
    if (com.modo !== "online") return;
    cartao.hidden = false;
    const status = el("p", { class: "sub" }, "Procurando nas lojas…");
    cartao.append(status);
    const r = await com.buscarAgora(ean);
    if (!r?.ofertas?.length) {
      status.textContent = r ? "Nenhuma loja com catálogo online tem este código agora. Ele entrou na lista da próxima coleta." : "Não deu para procurar agora.";
      return;
    }
    status.textContent = `Consulta de ${idade(r.buscado_em)}.`;
    cartao.append(el("ul", { class: "lista lista-atacado" }, r.ofertas.map((o) => el("li", { class: "linha-atacado" },
      el("span", { class: "nome" }, o.loja, el("small", {}, o.nome || "")),
      el("span", { class: "valor" }, brl.format(o.preco)),
      el("a", { href: o.link || o.evidencia, target: "_blank", rel: "noopener", class: "etiqueta neutra" }, "fonte")))));
  })();
  return cartao;
}

function cartaoPedido(ean) {
  const texto = el("p", { class: "sub", style: "margin:0" }, "Registrando o pedido…");
  const cartao = el("section", { class: "cartao entrar entrar-2" }, el("h2", {}, "Pedido de inclusão"), texto);
  const chave = `pedido_${ean}_${new Date().toISOString().slice(0, 10)}`;
  (async () => {
    const com = await comunidade();
    let ja = false;
    try { ja = !!localStorage.getItem(chave); } catch { /* sem armazenamento */ }
    const r = ja ? { registrado: true } : await com.pedirCodigo(ean).catch(() => ({ registrado: false }));
    if (r.registrado) {
      try { localStorage.setItem(chave, "1"); } catch { /* sem armazenamento */ }
      texto.textContent = "Pedimos a inclusão deste código. A próxima coleta (todo dia, de manhã) procura o produto nas lojas e no Mapa de Preços do DF; se achar, ele passa a ser acompanhado.";
    } else if (com.modo === "teste") {
      texto.textContent = "Quando a comunidade online estiver ligada, este código vai entrar sozinho na próxima coleta. Enquanto isso, você pode informar o preço que viu.";
    } else {
      texto.textContent = "Não deu para registrar o pedido agora. Tente de novo mais tarde.";
    }
  })();
  return cartao;
}

function ultimosMercados() {
  try { return JSON.parse(localStorage.getItem("ultimos_mercados") || "[]"); } catch { return []; }
}

function informarPreco(ean, nome, depois) {
  const mercado = el("input", { list: "mercados-df", autocomplete: "off", placeholder: "Ex.: Big Box", "aria-label": "Mercado", class: "campo-texto" });
  const local = el("input", { autocomplete: "off", placeholder: "Bairro ou região (opcional)", "aria-label": "Bairro ou região", class: "campo-texto", style: "margin-top:8px" });
  const preco = el("input", { inputmode: "decimal", placeholder: "0,00", "aria-label": "Preço em reais" });
  const sugestoes = [...new Set([...ultimosMercados(), ...MERCADOS_DF])];
  const enviar = async () => {
    const n = parseFloat(preco.value.replace(/\./g, "").replace(",", "."));
    const ok = await contribuir((com) => com.informarPreco({ ean, mercado: mercado.value, local: local.value, preco: Number.isFinite(n) ? n : null }));
    if (ok) {
      try { localStorage.setItem("ultimos_mercados", JSON.stringify([mercado.value.trim(), ...ultimosMercados()].filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 5))); } catch { /* sem armazenamento */ }
      fechar();
      depois();
    }
  };
  const fechar = abrirFolha("Informar preço",
    el("p", { class: "texto-folha" }, nome ? `${nome}` : `Código ${ean}`),
    el("label", { class: "rotulo-campo" }, "Em qual mercado?"), mercado,
    el("datalist", { id: "mercados-df" }, sugestoes.map((m) => el("option", { value: m }))),
    local,
    el("label", { class: "campo-preco" }, el("span", {}, "Preço na prateleira"), el("span", { class: "entrada" }, "R$ ", preco)),
    el("p", { class: "minusculo" }, "Informe só o preço que você viu hoje, sem promoção de cartão ou clube."),
    el("button", { class: "botao-principal", type: "button", onclick: enviar }, "Enviar"));
  setTimeout(() => mercado.focus(), 50);
}

function cartaoReportar(ean) {
  return el("section", { class: "cartao reportar" },
    el("div", { class: "passo" }, el("span", { class: "icone-passo" }, icone("bandeira")),
      el("div", {}, el("strong", {}, "Encontrou algum erro?"),
        el("span", {}, "Avise a gente. Lojas e fabricantes também podem contestar uma informação por aqui."))),
    el("button", { class: "botao-secundario-neutro", type: "button", onclick: () => abrirReporte(ean) }, "Reportar um problema"));
}

async function abrirReporte(ean = null, tipoInicial = null) {
  const contato = (await config()).contato;
  let tipo = tipoInicial;
  const opcoes = el("div", { class: "opcoes-reporte", role: "radiogroup", "aria-label": "Tipo de problema" },
    Object.entries(TIPOS_REPORTE).map(([chave, texto]) => {
      const radio = el("input", { type: "radio", name: "tipo-reporte", value: chave, checked: chave === tipoInicial,
        onchange: () => { tipo = chave; dicaLink.hidden = chave !== "contestacao_loja"; } });
      return el("label", { class: "opcao" }, radio, el("span", {}, texto));
    }));
  const descricao = el("textarea", { class: "campo-texto", rows: 3, maxlength: 1000, placeholder: "O que está errado? Ex.: na loja o preço é R$ 23,90.", "aria-label": "Descrição do problema" });
  const link = el("input", { class: "campo-texto", type: "url", placeholder: "Link que comprove (opcional)", "aria-label": "Link que comprove" });
  const dicaLink = el("p", { class: "minusculo", hidden: tipoInicial !== "contestacao_loja" }, "Para contestar, inclua um link ou documento público que sustente a correção.");
  const email = el("input", { class: "campo-texto", type: "email", placeholder: "Seu e-mail, se quiser resposta (opcional)", "aria-label": "E-mail para resposta", autocomplete: "email" });
  const fechar = abrirFolha("Reportar um problema",
    opcoes, descricao, link, dicaLink, email,
    el("p", { class: "minusculo" }, "Não é preciso ter conta. O e-mail é opcional, serve só para responder e é apagado quando o caso for resolvido (no máximo em 12 meses)."),
    el("button", { class: "botao-principal", type: "button", onclick: async () => {
      try {
        await (await comunidade()).reportar({ ean, tipo, descricao: descricao.value, link: link.value.trim() || null, contato: email.value });
        fechar();
        avisar("Recebemos. Obrigado por ajudar a corrigir.");
      } catch (e) { avisar(e instanceof ErroComunidade ? e.message : "Não deu certo agora."); }
    } }, "Enviar"),
    contato ? el("p", { class: "minusculo", style: "text-align:center" }, "Ou escreva para ", el("a", { href: `mailto:${contato}` }, contato)) : null);
}

// dicionário de códigos (Mapa de Preços do DF): nome e preço de compra de quase todo código vendido no DF
async function codigoDF(ean) {
  try {
    const parte = await carregarJSON(`dados/codigos/${ean.slice(0, 6)}.json`);
    return parte?.[ean] || null;
  } catch { return null; }
}

// "CAFE TORRADO PILAO 500G" -> "Cafe Torrado Pilao 500g" (as notas fiscais vêm em maiúsculas)
function nomeLegivel(t) {
  if (!t) return null;
  const letras = t.replace(/[^A-Za-zÀ-ú]/g, "");
  // nome "gritado" (quase tudo maiúsculo, como nas notas e encartes): "CAFÉ PILÃO 500g" vira "Café Pilão 500g"
  if (letras.replace(/[^a-zà-ú]/g, "").length > letras.length * 0.2) return t;
  return t.toLowerCase().replace(/(^|\s)([a-zà-ú])/g, (m, a, b) => a + b.toUpperCase())
    .replace(/(\d)(Kg|G|Ml|L|Un)\b/g, (m, n, u) => n + u.toLowerCase());
}

// ---------- produtos parecidos (para nunca terminar em tela vazia) ----------

const PALAVRAS_VAZIAS = new Set(["de", "da", "do", "das", "dos", "e", "com", "sem", "para", "em", "tipo", "pct", "pacote", "un", "und",
  "cx", "caixa", "lata", "garrafa", "pet", "pote", "sache", "bandeja", "kg", "g", "gr", "ml", "l", "lt", "c", "unid"]);

function palavras(t) {
  return new Set(normalizar(t).replace(/\d+(?:[.,]\d+)?\s*(kg|g|gr|ml|l|lt|litros?)\b/g, " ").split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !PALAVRAS_VAZIAS.has(w) && !/^\d+$/.test(w)));
}

function tamanho(t) {
  const m = [...normalizar(t).matchAll(/(\d+(?:[.,]\d+)?)\s*(kg|g|gr|ml|l|lt|litros?)\b/g)].pop();
  if (!m) return null;
  const n = parseFloat(m[1].replace(",", ".")), u = m[2];
  return u === "kg" ? [n * 1000, "g"] : ["l", "lt", "litro", "litros"].includes(u) ? [n * 1000, "ml"] : [n, u === "gr" ? "g" : u];
}

async function parecidos(nome, ean, limite = 4) {
  const alvo = palavras(nome);
  if (alvo.size < 1) return [];
  const tam = tamanho(nome);
  const { produtos } = await indice();
  return produtos.filter((p) => p.ean !== ean && p.menor_preco != null && p.nome).map((p) => {
    const w = palavras(p.nome);
    const comuns = [...alvo].filter((x) => w.has(x)).length;
    const t = tamanho(p.nome);
    const mesmoTamanho = tam && t && t[1] === tam[1] && Math.abs(t[0] - tam[0]) < 1e-6;
    return { p, nota: comuns / Math.max(alvo.size, 1) + (mesmoTamanho ? 0.3 : 0), comuns };
  }).filter((x) => x.comuns >= Math.min(2, alvo.size)).sort((a, b) => b.nota - a.nota).slice(0, limite).map((x) => x.p);
}

function cartaoParecidos(nome, ean) {
  const cartao = el("section", { class: "cartao entrar entrar-2", hidden: true }, el("h2", {}, "Parecidos com preço"));
  parecidos(nome, ean).then((lista) => {
    if (!lista.length) return;
    cartao.hidden = false;
    cartao.append(el("p", { class: "sub" }, "Não são este produto: são os mais parecidos que acompanhamos (tipo, marca ou tamanho). Use como referência."),
      listaProdutos(lista));
  });
  return cartao;
}

// sem nome em nenhuma fonte: a pessoa digita o que está na embalagem e já vê parecidos e impostos
function cartaoDigiteNome(ean, tabela) {
  const resultado = el("div");
  const campo = el("input", { class: "campo-texto", placeholder: "Ex.: Água mineral Platina 310ml", "aria-label": "Nome do produto na embalagem",
    autocomplete: "off" });
  const ver = () => {
    const nome = campo.value.trim();
    if (nome.length < 3) return;
    try { localStorage.setItem(`nome_${ean}`, nome); } catch { /* sem armazenamento */ }
    resultado.replaceChildren(cartaoEncartes(nome), cartaoParecidos(nome, ean), cartaoImpostos(tabela, [nome], null, ean));
  };
  try { campo.value = localStorage.getItem(`nome_${ean}`) || ""; } catch { /* sem armazenamento */ }
  const cartao = el("section", { class: "cartao entrar entrar-2" },
    el("h2", {}, "Como se chama este produto?"),
    el("p", { class: "sub" }, "Digite o nome e o tamanho que aparecem na embalagem para ver produtos parecidos com preço e os impostos."),
    campo,
    el("button", { class: "botao-principal", type: "button", style: "margin-top:10px", onclick: ver }, "Ver parecidos e impostos"));
  campo.addEventListener("keydown", (ev) => { if (ev.key === "Enter") ver(); });
  if (campo.value) setTimeout(ver, 0);
  return el("div", {}, cartao, resultado);
}

async function telaNaoAcompanhado(ean, aberto, tabela) {
  const dic = await codigoDF(ean);
  const nome = aberto?.nome || nomeLegivel(dic?.n);
  const subtitulo = [aberto?.marca, aberto?.quantidade].filter(Boolean).join(" · ");
  const painel = painelDePrecos({ ean, p: null, nomes: [nome, nomeLegivel(dic?.n)], referencia: referenciaCompra(null, dic) });
  conteudo.replaceChildren(
    el("header", { class: "hero" },
      el("div", { class: "hero-barra" },
        el("button", { class: "botao-redondo", type: "button", "aria-label": "Voltar", onclick: voltar }, icone("voltar"))),
      el("div", { class: "produto-topo entrar" },
        aberto?.foto ? el("img", { class: "foto-produto", src: aberto.foto, alt: "" }) : null,
        el("h1", { class: "produto-nome" }, nome || "Produto não identificado", el("small", {}, [subtitulo, `código ${ean}`].filter(Boolean).join(" · ")),
          aberto?.foto || aberto?.nome ? creditoFoto(ean) : null)),
      resumoPreco(painel, dic?.p != null ? [
        el("p", { class: "rotulo entrar" }, "Preço de compra no DF"),
        el("p", { class: "preco-hero entrar" }, brl.format(dic.p)),
        el("p", { class: "onde entrar" }, "Ainda sem preço de prateleira: ajude informando o que você viu."),
      ] : [
        el("p", { class: "rotulo entrar" }, "Ainda sem preço deste produto"),
        el("p", { class: "onde entrar" }, "Pedimos a inclusão e você pode informar o preço que viu."),
      ])),
    el("div", { class: "folha" },
      cartaoInformar(painel, nome),
      cartaoBuscaNaHora(ean),
      dobra("Nos encartes de hoje", "Anúncios deste produto nos folhetos dos mercados", cartaoEncartesDoProduto(painel)),
      dobra("Cada lugar, com a fonte", "Preços informados e link de cada um", cartaoOndeEncontrar(painel)),
      nome ? cartaoParecidos(nome, ean) : null,
      nome || dic ? dobra("Impostos no preço", "Quanto do preço é imposto (estimativa)", cartaoImpostos(tabela, [nome], null, ean)) : aberto?.falhou ? el("section", { class: "cartao entrar" },
        el("h2", {}, "Não deu para consultar agora"),
        el("p", { class: "sub" }, "A base aberta de produtos não respondeu a tempo (internet lenta ou instável)."),
        el("button", { class: "botao-secundario-neutro", type: "button", onclick: () => telaProduto(ean) }, "Tentar de novo"))
        : el("section", { class: "cartao entrar" },
          el("h2", {}, "Produto ainda sem cadastro"),
          el("p", { class: "sub" }, `O código ${ean} ainda não aparece em nenhuma fonte pública. `,
            "Se o código na tela não for o da embalagem, escaneie de novo."),
          el("p", { class: "sub" }, "Qualquer pessoa pode cadastrar o produto na base aberta, com fotos da embalagem; depois disso o nome e a foto aparecem aqui."),
          el("a", { class: "botao-secundario-neutro", href: `https://world.openfoodfacts.org/cgi/product.pl?type=search_or_add&code=${ean}`,
            target: "_blank", rel: "noopener" }, "Cadastrar no Open Food Facts")),
      nome ? null : cartaoDigiteNome(ean, tabela),
      dobra("Conferir no Menor Preço Brasil", "App oficial com o preço das notas fiscais", cartaoMenorPreco(ean)),
      dobra("Identificação do produto", `Código ${ean} e o nome em cada fonte`, cartaoIdentificacao(ean, null, aberto)),
      cartaoPedido(ean),
      el("section", { class: "cartao entrar entrar-2" },
        el("button", { class: "botao-escanear-grande botao-marca", type: "button", onclick: abrirLeitor }, icone("escanear"), "Escanear outro produto"))));
}

function heroSimples(titulo, texto) {
  return el("header", { class: "hero" },
    el("div", { class: "hero-barra" },
      el("button", { class: "botao-redondo", type: "button", "aria-label": "Voltar", onclick: voltar }, icone("voltar"))),
    el("h1", {}, titulo), el("p", {}, texto));
}

function voltar() {
  if (history.length > 1) history.back();
  else location.hash = "#/";
}

function heroProduto(p, foto, painel) {
  const subtitulo = [p.marca, p.quantidade].filter(Boolean).join(" · ");
  const tend = tendencia(p);
  return el("header", { class: "hero" },
    el("div", { class: "hero-barra" },
      el("button", { class: "botao-redondo", type: "button", "aria-label": "Voltar", onclick: voltar }, icone("voltar")),
      el("span", { class: "acoes-hero" },
        botaoFavorito(p),
        el("button", { class: "botao-redondo", type: "button", "aria-label": "Compartilhar", onclick: () => compartilhar(p) }, icone("compartilhar")))),
    el("div", { class: "produto-topo entrar" },
      foto ? el("img", { class: "foto-produto", src: foto, alt: "" }) : null,
      el("h1", { class: "produto-nome" }, p.nome || "Produto sem nome", el("small", {}, [subtitulo, `código ${p.ean}`].filter(Boolean).join(" · ")),
        foto ? creditoFoto(p.ean) : null)),
    resumoPreco(painel, [
      el("p", { class: "rotulo" }, "Sem preço recente"),
      el("p", { class: "onde" }, "Não encontramos preço deste produto nos últimos 30 dias."),
    ]),
    tend ? el("div", { class: "pilulas entrar entrar-2" },
      el("span", { class: "pilula" }, icone(tend.variacao >= 0 ? "sobe" : "desce"), `${pct(tend.variacao)} ${tend.periodo}`)) : null);
}

// licença das fotos e dados do Open Food Facts: CC BY-SA (fotos) e ODbL (dados), com crédito obrigatório
function creditoFoto(ean) {
  return el("a", { class: "credito", href: `https://world.openfoodfacts.org/product/${ean}`, target: "_blank", rel: "noopener" },
    "Foto e dados: Open Food Facts (CC BY-SA / ODbL)");
}

function botaoFavorito(p) {
  const botao = el("button", { class: "botao-redondo", type: "button" });
  const desenhar = () => {
    const ativo = favoritos.tem(p.ean);
    botao.setAttribute("aria-pressed", String(ativo));
    botao.setAttribute("aria-label", ativo ? "Deixar de acompanhar" : "Acompanhar este produto");
    botao.replaceChildren(icone(ativo ? "marcadorCheio" : "marcador"));
  };
  botao.addEventListener("click", () => {
    const ativo = favoritos.alternar(p);
    desenhar();
    avisar(ativo ? "Pronto! Vamos avisar na tela inicial quando o preço mudar." : "Você deixou de acompanhar este produto.");
  });
  desenhar();
  return botao;
}

async function compartilhar(p) {
  const melhor = p.ofertas[0];
  const texto = melhor
    ? `${p.nome}: ${brl.format(melhor.preco)} em ${melhor.loja}. Veja o histórico e as provas no Prova Preço.`
    : `${p.nome} no Prova Preço.`;
  try {
    if (navigator.share) await navigator.share({ title: p.nome, text: texto, url: location.href });
    else { await navigator.clipboard.writeText(`${texto} ${location.href}`); avisar("Link copiado"); }
  } catch { /* compartilhamento cancelado */ }
}

function linhaConfianca(p, o, votos, atualizar) {
  const meus = votos.filter((v) => v.alvo === "preco" && v.chave === chavePreco(o));
  const c = confiancaPreco({ fonte: o.fonte, data: o.data }, meus);
  const sugerido = precoSugerido(meus);
  const partes = [c.rotulo];
  if (c.confirmacoes) partes.push(c.confirmacoes === 1 ? "1 pessoa confirmou" : `${c.confirmacoes} confirmaram`);
  if (c.contestacoes) partes.push(c.contestacoes === 1 ? "1 pessoa contestou" : `${c.contestacoes} contestaram`);
  return el("div", { class: "confianca" },
    el("div", { class: "confianca-linha" },
      estrelas(c.estrelas, `Confiança da comunidade: ${String(c.estrelas).replace(".", ",")} de 5`),
      el("span", {}, partes.join(" · "))),
    sugerido ? el("div", { class: "sugerido" }, `${sugerido.informantes} pessoas informaram ${brl.format(sugerido.preco)}`) : null,
    el("button", { class: "botao-pilula", type: "button", onclick: () => confirmarPreco(p, o, atualizar) }, "Está certo?"));
}

function confirmarPreco(p, o, atualizar) {
  const chave = chavePreco(o);
  const enviar = async (valor, preco = null) => {
    fechar();
    if (await contribuir((com) => com.votar({ ean: p.ean, alvo: "preco", chave, valor, preco_informado: preco }))) await atualizar();
  };
  const entrada = el("input", { inputmode: "decimal", placeholder: "0,00", "aria-label": "Preço que você viu, em reais" });
  const correcao = el("div", { class: "correcao", hidden: true },
    el("label", { class: "campo-preco" }, el("span", {}, "Qual preço você viu?"), el("span", { class: "entrada" }, "R$ ", entrada)),
    el("button", { class: "botao-principal", type: "button", onclick: () => {
      const n = parseFloat(entrada.value.replace(/\./g, "").replace(",", "."));
      enviar(false, Number.isFinite(n) ? n : null);
    } }, "Enviar correção"),
    el("button", { class: "botao-texto", type: "button", onclick: () => enviar(false) }, "Está diferente, mas não sei o valor"));
  const fechar = abrirFolha("Confirme o preço",
    el("p", { class: "texto-folha" }, `${p.nome || "Este produto"} em ${o.loja} está custando `, el("strong", {}, brl.format(o.preco)), "?"),
    el("p", { class: "minusculo" }, "Responda só se você viu o preço hoje, na loja ou no site."),
    el("div", { class: "botoes-lado" },
      el("button", { class: "botao-principal", type: "button", onclick: () => enviar(true) }, icone("polegarCima"), "Sim, está certo"),
      el("button", { class: "botao-secundario-neutro", type: "button", onclick: () => { correcao.hidden = false; entrada.focus(); } },
        icone("polegarBaixo"), "Não, está diferente")),
    correcao);
}

// ---------- histórico ----------

function cartaoHistorico(p) {
  const cartao = el("section", { class: "cartao entrar entrar-2" }, el("h2", {}, "Histórico do preço"));
  const pontos = p.historico.map((h) => ({ ...h, t: dia(h.data).getTime() }));
  if (new Set(pontos.map((h) => h.data)).size < 2) {
    cartao.append(el("div", { class: "vazio-curto" }, "O histórico começa agora. A cada coleta este gráfico ganha mais pontos."));
    return cartao;
  }

  // até 3 lojas (as mais observadas); a cor segue a loja (ordem alfabética), nunca a posição no ranking
  const porLoja = new Map();
  for (const h of pontos) porLoja.set(h.loja, [...(porLoja.get(h.loja) || []), h]);
  const lojas = [...porLoja.keys()].sort((a, b) => porLoja.get(b).length - porLoja.get(a).length).slice(0, 3).sort();
  const cores = ["var(--serie-1)", "var(--serie-2)", "var(--serie-3)"];
  const todasSeries = lojas.map((loja, i) => ({ loja, cor: cores[i], pts: porLoja.get(loja).sort((a, b) => a.t - b.t) }));
  const fim = Math.max(...pontos.map((h) => h.t));
  const inicioTotal = Math.min(...pontos.map((h) => h.t));

  const periodos = [["6M", 182], ["1A", 365], ["Tudo", null]];
  let escolhido = (fim - inicioTotal) / 864e5 > 5 * 365 ? "1A" : "Tudo";
  const seg = el("div", { class: "segmentado", role: "group", "aria-label": "Período" });
  const caixa = el("div", { class: "grafico" });
  const desenharPeriodo = () => {
    seg.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.p === escolhido)));
    const dias = periodos.find(([n]) => n === escolhido)[1];
    const inicio = dias ? Math.max(inicioTotal, fim - dias * 864e5) : inicioTotal;
    const series = todasSeries.map((serie) => {
      const anteriores = serie.pts.filter((h) => h.t < inicio);
      const dentro = serie.pts.filter((h) => h.t >= inicio);
      const ancora = anteriores.length ? [{ ...anteriores[anteriores.length - 1], t: inicio, ancora: true }] : [];
      return { ...serie, pts: [...ancora, ...dentro] };
    }).filter((serie) => serie.pts.length);
    grafico(caixa, series, inicio, fim);
  };
  for (const [nome] of periodos) {
    seg.append(el("button", { type: "button", "data-p": nome, onclick: () => { escolhido = nome; desenharPeriodo(); } }, nome));
  }

  cartao.append(el("p", { class: "sub" }, `Desde ${mesAno(new Date(inicioTotal).toISOString())} · ${pontos.length} preços registrados`), seg);
  if (todasSeries.length > 1) {
    cartao.append(el("ul", { class: "legenda" }, todasSeries.map((serie) =>
      el("li", {}, el("span", { class: "amostra", style: `background:${serie.cor}` }), serie.loja))));
  } else {
    cartao.append(el("p", { class: "minusculo", style: "margin:0 0 6px" }, todasSeries[0].loja));
  }
  cartao.append(caixa);
  if (p.qualidade?.ocultos) {
    cartao.append(el("p", { class: "minusculo", style: "margin:8px 0 0" },
      `${p.qualidade.ocultos} preço${p.qualidade.ocultos > 1 ? "s" : ""} com sinal de erro (valor absurdo ou pico que voltou logo) ${p.qualidade.ocultos > 1 ? "foram ocultados" : "foi ocultado"} pela checagem de qualidade.`));
  }

  let largura = 0;
  new ResizeObserver(([e]) => {
    const w = Math.floor(e.contentRect.width);
    if (w > 0 && w !== largura) { largura = w; desenharPeriodo(); }
  }).observe(caixa);

  const linhas = [...p.historico].reverse().map((h) => el("tr", {},
    el("td", {}, dataBR(h.data)), el("td", {}, h.loja), el("td", { class: "num" }, brl.format(h.preco)),
    el("td", {}, el("a", { href: h.evidencia, target: "_blank", rel: "noopener" }, "fonte"))));
  cartao.append(el("details", { class: "expansivel" },
    el("summary", {}, `Ver os ${p.historico.length} preços e fontes`, icone("seta")),
    el("table", { class: "tabela" },
      el("thead", {}, el("tr", {}, el("th", {}, "Data"), el("th", {}, "Loja"), el("th", { class: "num" }, "Preço"), el("th", {}, ""))),
      el("tbody", {}, linhas))));
  return cartao;
}

// ---------- preço no campo (CEPEA, código oficial de incorporação) ----------

let cepeaCache = null;
async function cepea() {
  if (!cepeaCache) cepeaCache = carregarJSON("cepea.json").catch(() => null);
  return cepeaCache;
}

function cartaoCampo(p, tabela) {
  const cat = categoria(tabela, p.nome || "");
  const cartao = el("section", { class: "cartao entrar entrar-3", hidden: true }, el("h2", {}, "Preço no campo"));
  cepea().then((cfg) => {
    const item = cat && cfg?.categorias?.[cat.id];
    if (!item) return;
    cartao.hidden = false;
    const caixa = el("div", { class: "campo-cepea" });
    const mostrar = el("button", { class: "botao-secundario-neutro", type: "button", onclick: () => {
      const escuro = matchMedia("(prefers-color-scheme: dark)").matches;
      const q = new URLSearchParams({ fonte: "arial", tamanho: "10", largura: "100%",
        corfundo: escuro ? "151b19" : "ffffff", corlinha: escuro ? "1d2522" : "f3f5f4", cortexto: escuro ? "e6ece9" : "1b1f1d" });
      item.ids.forEach((id) => q.append("id_indicador[]", id));
      // isolado: o quadro roda numa moldura sem acesso ao app (sem allow-same-origin)
      const quadro = el("iframe", { title: "Cotações do CEPEA", sandbox: "allow-scripts allow-popups", loading: "lazy",
        style: "width:100%;border:0;min-height:" + (60 + 60 * item.ids.length) + "px" });
      quadro.srcdoc = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:transparent">` +
        `<script src="${cfg.widget}?${q.toString()}"><\/script></body>`;
      caixa.replaceChildren(quadro);
    } }, "Mostrar cotações do CEPEA");
    caixa.append(mostrar);
    cartao.append(
      el("p", { class: "sub" }, item.explica, " Quando o preço no campo sobe, o da prateleira costuma vir depois."),
      caixa,
      el("p", { class: "minusculo", style: "margin:10px 0 0" },
        "Carregado direto do CEPEA no seu aparelho, só quando você toca no botão: o CEPEA vê o seu endereço de internet, como em qualquer site. ",
        "Fonte: ", el("a", { href: cfg.licenca_url, target: "_blank", rel: "noopener" }, cfg.licenca), "."));
  });
  return cartao;
}

// ---------- preço de compra no DF (NF-e entre empresas, Mapa de Preços do DF) ----------

const UNIDADE_SIMPLES = /^(un|und|unid|unidade|pc|pç|peça|peca)\b/i;

function cartaoCompraDF(p) {
  const c = p.compra_df;
  if (!c || !c.serie?.length) return null;
  const cartao = el("section", { class: "cartao entrar entrar-3" }, el("h2", {}, "Preço de compra no DF"));
  const ultimo = c.serie[c.serie.length - 1];
  const t = c.tendencia || {};
  cartao.append(el("p", { class: "sub" }, `Quanto o comércio pagou, por ${c.unidade.toLowerCase()}: mediana das notas fiscais entre empresas.`));
  cartao.append(el("div", { class: "loja-linha" },
    el("div", { class: "meio" },
      el("div", { class: "nome" }, "Último dia com notas"),
      el("div", { class: "detalhe" }, `${dataBR(ultimo.data)} · ${ultimo.itens} ${ultimo.itens === 1 ? "item de nota" : "itens de notas"}`)),
    el("div", { class: "direita" }, el("div", { class: "valor" }, brl.format(ultimo.mediana)))));

  if (t.variacao_pct != null) {
    const sobe = t.variacao_pct >= 2, cai = t.variacao_pct <= -2;
    const v = `${t.variacao_pct > 0 ? "+" : ""}${String(t.variacao_pct).replace(".", ",")}%`;
    cartao.append(el("p", { class: "texto-folha", style: "margin:12px 0 0" },
      el("strong", {}, sobe ? `Custo subindo: ${v} em 7 dias.` : cai ? `Custo caindo: ${v} em 7 dias.` : `Custo estável (${v} em 7 dias).`),
      sobe ? " Quando o custo de compra sobe, a prateleira costuma subir depois. Não é certeza." :
      cai ? " Se a queda se mantiver, pode abrir espaço para o preço da prateleira cair. Não é certeza." : ""));
  } else if (t.nota) {
    cartao.append(el("p", { class: "minusculo", style: "margin:12px 0 0" }, `Tendência de 7 dias: ${t.nota}.`));
  }

  const prateleira = p.ofertas[0];
  if (prateleira && UNIDADE_SIMPLES.test(c.unidade) && ultimo.mediana > 0) {
    const dif = (prateleira.preco / ultimo.mediana - 1) * 100;
    cartao.append(el("p", { class: "minusculo", style: "margin:8px 0 0" },
      `Na prateleira hoje: ${brl.format(prateleira.preco)} em ${prateleira.loja} (${dif >= 0 ? "+" : ""}${dif.toFixed(0).replace(".", ",")}% sobre a mediana de compra). ` +
      "A diferença inclui frete, perdas, impostos e margem; não é só lucro."));
  }

  if (c.serie.length >= 2) {
    const caixa = el("div", { class: "grafico" });
    const pts = c.serie.filter((d) => d.mediana > 0).map((d) => ({ data: d.data, preco: d.mediana, t: dia(d.data).getTime() }));
    const serie = [{ loja: "Mediana de compra", cor: "var(--serie-2)", pts }];
    cartao.append(caixa);
    let largura = 0;
    new ResizeObserver(([e]) => {
      const w = Math.floor(e.contentRect.width);
      if (w > 0 && w !== largura) { largura = w; grafico(caixa, serie, pts[0].t, pts[pts.length - 1].t); }
    }).observe(caixa);
  }
  cartao.append(el("p", { class: "minusculo", style: "margin:10px 0 0" }, c.aviso, " ",
    el("a", { href: c.evidencia, target: "_blank", rel: "noopener" }, "Ver o painel oficial")));
  return cartao;
}

function grafico(caixa, series, t0, t1) {
  const W = Math.floor(caixa.clientWidth);
  if (!W) return;
  const H = 210, L = 64, R = 8, T = 10, B = 24;
  const usados = series.flatMap((x) => x.pts);
  let y0 = Math.min(...usados.map((h) => h.preco)), y1 = Math.max(...usados.map((h) => h.preco));
  const folga = (y1 - y0) * 0.15 || y1 * 0.1;
  y0 = Math.max(0, y0 - folga); y1 += folga;
  const x = (t) => L + ((t - t0) / (t1 - t0 || 1)) * (W - L - R);
  const y = (v) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);

  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img",
    "aria-label": `Histórico de preço de ${series.map((x) => x.loja).join(", ")}` });
  for (let i = 0; i <= 3; i++) {
    const v = y0 + ((y1 - y0) * i) / 3;
    svg.append(s("line", { class: "grade", x1: L, x2: W - R, y1: y(v), y2: y(v) }));
    svg.append(s("text", { class: "eixo", x: L - 8, y: y(v) + 4, "text-anchor": "end" }, brl.format(v)));
  }
  [[t0, "start"], [(t0 + t1) / 2, "middle"], [t1, "end"]].forEach(([t, ancora]) =>
    svg.append(s("text", { class: "eixo", x: x(t), y: H - 4, "text-anchor": ancora }, mesAno(new Date(t).toISOString()))));

  for (const serie of series) {
    // degraus: cada preço vale até a próxima observação
    let d = `M${x(serie.pts[0].t)},${y(serie.pts[0].preco)}`;
    for (const h of serie.pts.slice(1)) d += ` H${x(h.t)} V${y(h.preco)}`;
    svg.append(s("path", { d, fill: "none", stroke: serie.cor, "stroke-width": 2.5, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    for (const h of serie.pts) {
      if (h.ancora || serie.pts.length > 40) continue; // série diária longa: só a linha
      svg.append(s("circle", { cx: x(h.t), cy: y(h.preco), r: 4, fill: serie.cor, stroke: "var(--superficie)", "stroke-width": 2 }));
    }
  }

  const mira = s("line", { class: "mira-x", y1: T, y2: H - B, visibility: "hidden" });
  const area = s("rect", { x: L, y: 0, width: W - L - R, height: H, fill: "transparent" });
  svg.append(mira, area);
  const dica = el("div", { class: "dica", hidden: true });
  const instantes = [...new Set(usados.filter((h) => !h.ancora).map((h) => h.t))].sort((a, b) => a - b);

  const mostrar = (ev) => {
    if (!instantes.length) return;
    const px = ev.clientX - svg.getBoundingClientRect().left;
    const t = instantes.reduce((m, c) => (Math.abs(x(c) - px) < Math.abs(x(m) - px) ? c : m), instantes[0]);
    mira.setAttribute("x1", x(t)); mira.setAttribute("x2", x(t)); mira.setAttribute("visibility", "visible");
    const itens = series.map((serie) => {
      const vigente = serie.pts.filter((h) => h.t <= t).pop();
      return vigente ? el("div", { class: "item" }, el("span", { class: "amostra", style: `background:${serie.cor}` }),
        el("strong", {}, brl.format(vigente.preco)), ` ${serie.loja}`) : null;
    }).filter(Boolean);
    dica.replaceChildren(el("div", { class: "data" }, dataBR(new Date(t).toISOString())), ...itens);
    dica.hidden = false;
    dica.style.left = `${Math.min(Math.max(x(t) - 80, 0), W - 170)}px`;
    dica.style.top = "0px";
  };
  area.addEventListener("pointermove", mostrar);
  area.addEventListener("pointerdown", mostrar);
  area.addEventListener("pointerleave", () => { dica.hidden = true; mira.setAttribute("visibility", "hidden"); });
  caixa.replaceChildren(svg, dica);
}

// ---------- por que mudou ----------

function seloNivel(nivel) {
  const n = NIVEIS[nivel] || NIVEIS["ASSOCIADO"];
  return el("span", { class: `nivel ${n.classe}` }, icone(n.icone), n.texto.toUpperCase());
}

function cartaoCausas({ p, votos, evidencias = [], atualizar }, chaveAberta = null) {
  const cartao = el("section", { class: "cartao", "data-cartao": "causas" }, el("h2", {}, "Por que o preço mudou"));
  if (!p.mudancas.length) {
    cartao.append(el("div", { class: "vazio-curto" }, "Nenhuma mudança de preço registrada ainda."));
    return cartao;
  }
  cartao.append(el("p", { class: "sub" }, "Toque numa mudança para ver as provas."));
  // evidências enviadas pela comunidade e aceitas pela moderação entram junto, sempre com o nível dado na moderação
  const daComunidade = (m) => evidencias.filter((e) => e.chave === chaveCausa(m)).map((e) => ({
    nivel: e.nivel, tipo: "comunidade", descricao: e.descricao || "Evidência enviada pela comunidade.", fontes: [e.url], comunidade: true,
  }));
  const comEvidencias = p.mudancas.map((m) => ({ ...m, evidencias: [...m.evidencias, ...daComunidade(m)] }));
  const aberta = comEvidencias.slice(0, 8).findIndex((m) => m.evidencias.length);
  comEvidencias.slice(0, 8).forEach((m, i) => {
    const sobe = m.variacao_pct > 0;
    const provas = m.evidencias.map((e) => {
      const fontes = e.fontes.slice(0, 2);
      const mesmoSite = fontes.length === 2 && host(fontes[0]) === host(fontes[1]);
      return el("li", { class: "prova" },
        seloNivel(e.nivel),
        e.comunidade ? el("span", { class: "selo-comunidade" }, "enviada pela comunidade e conferida") : null,
        el("div", {}, e.descricao),
        fontes.length ? el("div", { class: "fontes" }, fontes.map((f, j) => f.startsWith("http")
          ? el("a", { href: f, target: "_blank", rel: "noopener" }, icone("fonte"), mesmoSite ? ["Fonte antes", "Fonte depois"][j] : host(f))
          : el("span", { class: "minusculo" }, f))) : null);
    });
    const chave = chaveCausa(m);
    cartao.append(el("details", { class: "mudanca", open: chaveAberta ? chave === chaveAberta : i === aberta },
      el("summary", {},
        el("span", { class: `seta-var ${sobe ? "sobe" : "desce"}` }, icone(sobe ? "sobe" : "desce")),
        el("span", { class: "meio" },
          el("span", { class: "linha-titulo" },
            el("span", { class: `titulo ${sobe ? "sobe" : "desce"}` }, `${sobe ? "Subiu" : "Caiu"} ${pct(Math.abs(m.variacao_pct), false)}`),
            el("span", { class: `contagem${m.evidencias.length ? " com" : ""}` },
              m.evidencias.length ? `${m.evidencias.length} prova${m.evidencias.length > 1 ? "s" : ""}` : "sem provas")),
          el("span", { class: "detalhe", style: "display:block" },
            `${m.loja} · ${brl.format(m.preco_anterior)} → ${brl.format(m.preco_novo)}`),
          el("span", { class: "detalhe", style: "display:block" }, `${mesAno(m.data_anterior)} a ${mesAno(m.data_nova)}`)),
        el("span", { class: "chevron" }, icone("seta"))),
      provas.length
        ? el("ul", { class: "provas" }, provas)
        : el("p", { class: "minusculo", style: "margin:0 14px 14px" }, "Ainda não encontramos evidências para este período."),
      m.comprovado_pct
        ? el("p", { class: "resumo-prova" }, `Imposto comprovado explica ${pct(m.comprovado_pct)}. O restante (${pct(m.nao_explicado_pct)}) ainda não tem causa comprovada.`)
        : null,
      blocoComunidadeCausa(p, chave, votos.filter((v) => v.alvo === "causa" && v.chave === chave), atualizar)));
  });
  if (p.mudancas.length > 8) cartao.append(el("p", { class: "minusculo", style: "margin:12px 0 0" }, `E mais ${p.mudancas.length - 8} mudanças anteriores.`));

  cartao.append(el("details", { class: "expansivel" },
    el("summary", {}, "Como lemos as provas", icone("seta")),
    el("div", { class: "legenda-niveis" }, Object.keys(NIVEIS).map(seloNivel)),
    el("p", { class: "explica-niveis" },
      "Comprovado: fato documentado, com efeito que dá para calcular. A confirmar: encontramos, mas a lei ainda não foi conferida. ",
      "Declarado: alguém afirmou publicamente. Associado e Referência: aconteceram no mesmo período, mas não provam a causa.")));
  return cartao;
}

function blocoComunidadeCausa(p, chave, votosCausa, atualizar) {
  const u = utilidade(votosCausa);
  const avaliar = async (valor) => {
    if (await contribuir((com) => com.votar({ ean: p.ean, alvo: "causa", chave, valor }))) await atualizar(chave);
  };
  return el("div", { class: "comunidade-causa" },
    el("div", { class: "pergunta" },
      el("span", {}, "Essa explicação ajudou?"),
      el("span", { class: "botoes-voto" },
        el("button", { class: "voto", type: "button", "aria-label": "Sim, ajudou", onclick: () => avaliar(true) }, icone("polegarCima")),
        el("button", { class: "voto", type: "button", "aria-label": "Não ajudou", onclick: () => avaliar(false) }, icone("polegarBaixo")))),
    u.total ? el("p", { class: "minusculo", style: "margin:4px 0 0" },
      `${u.total === 1 ? (u.uteis ? "1 pessoa achou útil" : "1 pessoa não achou útil") : `${u.uteis} de ${u.total} pessoas acharam útil`}. Opinião não muda o nível de prova.`)
      : el("p", { class: "minusculo", style: "margin:4px 0 0" }, "A opinião da comunidade não muda o nível de prova."),
    el("button", { class: "botao-texto alinhado", type: "button", onclick: () => sugerirEvidencia(p, chave) }, icone("documento"), "Tenho uma evidência"));
}

function sugerirEvidencia(p, chave) {
  const url = el("input", { type: "url", placeholder: "https://", "aria-label": "Link da evidência", class: "campo-texto" });
  const descricao = el("textarea", { rows: 3, maxlength: 500, placeholder: "O que esse link mostra? (opcional)", "aria-label": "Descrição", class: "campo-texto" });
  const fechar = abrirFolha("Enviar uma evidência",
    el("p", { class: "texto-folha" }, "Uma notícia, um comunicado do fabricante, uma lei ou um dado oficial que ajude a explicar esta mudança de preço."),
    url, descricao,
    el("p", { class: "minusculo" }, "Vamos conferir antes de publicar. Não envie dados pessoais nem acusações sem fonte."),
    el("button", { class: "botao-principal", type: "button", onclick: async () => {
      if (await contribuir((com) => com.sugerirEvidencia({ ean: p.ean, chave, url: url.value.trim(), descricao: descricao.value.trim() }))) fechar();
    } }, "Enviar para conferência"));
}

// categoria pelo nome na hora; se o código tiver NCM nas notas do DF, a categoria pelo NCM (mais precisa) ou a regra
// geral (quando o nome não classificou) substitui
function cartaoImpostos(tabela, nomes, precoInicial, ean) {
  const cartao = el("section", { class: "cartao entrar entrar-4" });
  const porNome = tabela ? categoria(tabela, ...nomes) : null;
  preencherImpostos(cartao, tabela, porNome, precoInicial);
  if (tabela && ean) {
    codigoDF(ean).then((d) => {
      if (!d?.ncm) return;
      const cat = categoriaPorNcm(tabela, d.ncm) || (porNome ? null : categoriaGeral(tabela, d.ncm));
      if (cat && cat.id !== porNome?.id) {
        cartao.replaceChildren();
        preencherImpostos(cartao, tabela, cat, precoInicial, d.ncm);
      }
    });
  }
  return cartao;
}

function preencherImpostos(cartao, tabela, cat, precoInicial, ncm = null) {
  const cabecalho = el("div", { class: "cabecalho-impostos" },
    el("h2", {}, "Impostos no preço"), el("span", { class: "selo-breve" }, "ESTIMATIVA"));
  const seloConferido = (cat) => {
    if (!cat.conferencia?.conferido_em) return;
    cabecalho.querySelector(".selo-breve").replaceWith(el("span", { class: "selo-breve conferido" }, "LEI CONFERIDA"));
  };
  if (!tabela) {
    cartao.append(cabecalho, el("p", { class: "sub", style: "margin:0" }, "Não foi possível carregar a tabela de impostos agora."));
    return cartao;
  }
  if (!cat) {
    cartao.append(cabecalho, el("p", { class: "sub", style: "margin:0" },
      "Ainda não sabemos classificar este produto para estimar os impostos: ele não está nas notas fiscais do DF nem nas categorias que cobrimos."));
    return cartao;
  }

  seloConferido(cat);
  const resultado = el("div");
  const desenhar = (preco) => {
    if (!(preco > 0)) {
      resultado.replaceChildren(el("p", { class: "sub", style: "margin:0" }, "Informe o preço para ver quanto dele é imposto."));
      return;
    }
    const r = calcular(tabela, cat, preco);
    const fatia = (v) => `${Math.max(0, Math.min(100, (v / preco) * 100))}%`;
    const reformaTexto = r.reforma.regime === "zero"
      ? "Cesta básica nacional: IBS e CBS com alíquota zero."
      : `${r.reforma.regime === "reduzida_60" ? "Redução de 60%: " : ""}IBS + CBS de ${pct(r.reforma.aliquota, false)} sobre o preço sem imposto.`;
    resultado.replaceChildren(
      el("div", { class: "imposto-total" },
        el("span", { class: "valor" }, `≈ ${brl.format(r.total)}`),
        el("span", { class: "sub", style: "margin:0" }, `${pct(r.percentual, false)} de ${brl.format(preco)} são impostos na venda`)),
      el("div", { class: "barra-imposto", role: "img", "aria-label": `ICMS ${brl.format(r.icms.valor)}, PIS/Cofins ${brl.format(r.pisCofins.valor)}` },
        el("span", { class: "fatia icms", style: `width:${fatia(r.icms.valor)}` }),
        el("span", { class: "fatia pis", style: `width:${fatia(r.pisCofins.valor)}` })),
      el("ul", { class: "linhas-imposto" },
        el("li", {}, el("span", { class: "amostra icms" }),
          el("span", { class: "meio" }, el("strong", {}, "ICMS (DF)"),
            el("span", { class: "detalhe" }, r.icms.regra === "cesta" ? `carga de ${pct(r.icms.carga, false)} (cesta básica)` : `alíquota geral de ${pct(r.icms.carga, false)}`)),
          el("span", { class: "valor" }, brl.format(r.icms.valor))),
        el("li", {}, el("span", { class: "amostra pis" }),
          el("span", { class: "meio" }, el("strong", {}, "PIS/Cofins (federal)"),
            el("span", { class: "detalhe" }, r.pisCofins.aliquota === 0 ? "zerado por lei para este produto" : `${pct(r.pisCofins.aliquota, false)} sobre o preço sem ICMS`)),
          el("span", { class: "valor" }, brl.format(r.pisCofins.valor)))),
      el("div", { class: "reforma" },
        el("strong", {}, `Com a Reforma Tributária (${r.reforma.ano})`),
        el("p", {}, reformaTexto, " ",
          r.reforma.valor > 0.004
            ? `No mesmo preço final, seriam ≈ ${brl.format(r.reforma.valor)} (${pct(r.reforma.percentual, false)}).`
            : "O imposto na venda cairia para zero."),
        el("p", { class: "minusculo", style: "margin:4px 0 0" }, "A alíquota oficial da Reforma ainda não foi definida; usamos 26,5%, a estimativa da regulamentação.")));
  };

  let preco = precoInicial;
  const entradaPreco = precoInicial == null ? el("label", { class: "campo-preco" },
    el("span", {}, "Quanto custa aí?"),
    el("span", { class: "entrada" }, "R$ ",
      el("input", { inputmode: "decimal", placeholder: "0,00", "aria-label": "Preço do produto em reais",
        oninput: (ev) => { preco = parseFloat(ev.target.value.replace(/\./g, "").replace(",", ".")); desenhar(preco); } }))) : null;

  cartao.append(...[cabecalho,
    el("p", { class: "sub" }, `Categoria: ${cat.nome}${ncm ? ` (pelo NCM ${ncm}, das notas fiscais do DF)` : ""}. ${precoInicial != null ? "Calculado sobre o menor preço de hoje." : ""}`),
    entradaPreco, resultado,
    cat.pendente ? el("p", { class: "pendente" }, icone("duvida"), el("span", {}, `A confirmar: ${cat.pendente}`)) : null,
    cat.conferencia?.conferido_em
      ? el("p", { class: "conferida" }, icone("escudo"), el("span", {}, `Leis desta categoria conferidas no texto oficial em ${dataBR(cat.conferencia.conferido_em)}.`))
      : null,
    el("details", { class: "expansivel" },
      el("summary", {}, "Leis usadas no cálculo", icone("seta")),
      el("ul", { class: "fontes-lei" }, calcularFontes(tabela, cat).map((id) => {
        const f = tabela.fontes[id];
        return el("li", {}, f.url ? el("a", { href: f.url, target: "_blank", rel: "noopener" }, f.titulo) : f.titulo);
      })),
      el("p", { class: "minusculo" }, tabela.aviso))].filter(Boolean));
  desenhar(preco);
  return cartao;
}

function calcularFontes(tabela, cat) {
  return calcular(tabela, cat, 1).fontes;
}

// ---------- sobre e privacidade ----------

function telaSobre() {
  const apagar = async () => {
    try { localStorage.removeItem("recentes"); localStorage.removeItem("favoritos"); } catch { /* nada salvo */ }
    try { await (await comunidade()).apagarTudo(); } catch { /* sem conexão: tente de novo */ }
    avisar("Pronto. Apagamos seus dados e suas contribuições.");
  };
  const bloco = (nomeIcone, titulo, ...texto) => el("section", { class: "cartao entrar" },
    el("div", { class: "passo" }, el("span", { class: "icone-passo" }, icone(nomeIcone)),
      el("div", {}, el("strong", { style: "font-size:17px" }, titulo), ...texto.map((t) => el("p", { class: "texto-sobre" }, t)))));
  conteudo.replaceChildren(
    el("header", { class: "hero" },
      el("div", { class: "hero-barra" },
        el("button", { class: "botao-redondo", type: "button", "aria-label": "Voltar", onclick: voltar }, icone("voltar"))),
      el("h1", {}, "Sobre o Prova Preço"),
      el("p", {}, "Preços com fonte, histórico real e causas separadas por nível de prova.")),
    el("div", { class: "folha" },
      el("section", { class: "cartao passos entrar" },
        passo("fonte", "Preço com fonte", "Cada preço tem o link de onde veio."),
        passo("grafico", "Histórico real", "Veja quanto o produto já custou em cada loja."),
        passo("escudo", "Causa com prova", "Separamos o que é fato comprovado do que é só suposição.")),
      bloco("fonte", "De onde vêm os preços",
        "De páginas públicas de supermercados, de cópias antigas guardadas pelo Internet Archive e de bases abertas como o Open Prices. Cada preço tem o link de onde veio.",
        "Preços online podem ser diferentes dos da loja física."),
      bloco("escudo", "Como lemos as causas",
        "Só chamamos de comprovado o que é fato documentado e com efeito calculável, como uma lei de imposto ou uma embalagem que encolheu. O resto aparece como contexto, sem afirmar a causa, e nunca acusamos nenhuma loja."),
      bloco("cadeado", "Sua privacidade",
        "Não há cadastro nem conta. A câmera funciona só no seu aparelho: nenhuma imagem é enviada.",
        "Os produtos que você viu e os que acompanha ficam guardados só neste aparelho.",
        "Para mostrar nome e foto, o aparelho consulta o código do produto na base aberta Open Food Facts. No iPhone, o leitor de código é baixado do serviço jsDelivr."),
      bloco("documento", "Licenças e créditos",
        "Nomes e fotos de produtos: Open Food Facts (dados ODbL, fotos CC BY-SA). Preços colaborativos: Open Prices (ODbL). Cópias antigas de páginas: Internet Archive. Índices: IBGE e Banco Central. Notícias: GDELT. Marcas pertencem aos seus titulares."),
      el("section", { class: "cartao entrar lista-links" },
        el("a", { href: "#/termos" }, icone("documento"), "Termos de uso", icone("seta")),
        el("a", { href: "#/privacidade" }, icone("cadeado"), "Política de privacidade", icone("seta")),
        el("a", { href: "#/", onclick: (ev) => { ev.preventDefault(); abrirReporte(); } }, icone("bandeira"), "Reportar um problema ou contestar", icone("seta"))),
      el("section", { class: "cartao entrar" },
        el("button", { class: "botao-secundario", type: "button", onclick: apagar }, icone("lixeira"), "Apagar meus dados e contribuições")),
      el("p", { class: "rodape-nota" }, "Projeto em teste. Os números são estimativas com fonte; confira sempre o link.")));
}

// ---------- perfil e ranking ----------

async function telaPerfil() {
  const com = await comunidade();
  const perfil = await com.perfil().catch(() => ({ apelido: null, pontos: 0 }));
  const n = nivelPorPontos(perfil.pontos);
  const ranking = await com.ranking().catch(() => null);

  const apelido = el("input", { class: "campo-texto", value: perfil.apelido || "", maxlength: 24, placeholder: "Ex.: Maria do Guará", "aria-label": "Apelido" });
  const salvarApelido = async () => {
    if (!(await garantirConsentimento())) return;
    try { await com.definirApelido(apelido.value); avisar("Apelido salvo."); }
    catch (e) { avisar(e instanceof ErroComunidade ? e.message : "Não deu certo agora."); }
  };
  const apagar = async () => {
    await com.apagarTudo().catch(() => {});
    avisar("Pronto. Suas contribuições e seus pontos foram apagados.");
    telaPerfil();
  };

  conteudo.replaceChildren(
    el("header", { class: "hero" },
      el("div", { class: "hero-barra" },
        el("button", { class: "botao-redondo", type: "button", "aria-label": "Voltar", onclick: voltar }, icone("voltar"))),
      el("p", { class: "rotulo" }, perfil.apelido || "Seu perfil"),
      el("h1", {}, n.nome),
      el("div", { class: "nivel-estrelas" }, estrelas(n.nivel, `Nível ${n.nivel} de 5`), el("span", {}, `${perfil.pontos} pontos`)),
      el("div", { class: "progresso", role: "progressbar", "aria-label": "Progresso até o próximo nível", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": Math.round(n.progresso * 100) },
        el("span", { style: `width:${n.progresso * 100}%` })),
      el("p", {}, n.proximo ? `Faltam ${n.proximo.min - perfil.pontos} pontos para ${n.proximo.nome}.` : "Você chegou ao nível mais alto.")),
    el("div", { class: "folha" },
      com.modo === "teste" ? el("p", { class: "faixa-teste cartao" }, "Modo de teste: a comunidade ainda não está ligada. Seus pontos e contribuições ficam só neste aparelho.") : null,
      el("section", { class: "cartao entrar" },
        el("h2", {}, "Como ganhar pontos"),
        el("ul", { class: "lista-pontos" },
          el("li", {}, el("span", {}, "Confirmar um preço que você viu"), el("strong", {}, `+${PONTOS.confirmar}`)),
          el("li", {}, el("span", {}, "Corrigir um preço informando o valor"), el("strong", {}, `+${PONTOS.corrigir}`)),
          el("li", {}, el("span", {}, "Dizer se uma explicação ajudou"), el("strong", {}, `+${PONTOS.avaliar_causa}`)),
          el("li", {}, el("span", {}, "Evidência aceita depois da conferência"), el("strong", {}, `+${PONTOS.evidencia}`))),
        el("p", { class: "minusculo" }, "Quanto maior o nível, mais o seu voto pesa. Pontos não valem dinheiro, prêmios nem descontos.")),
      el("section", { class: "cartao entrar entrar-2" },
        el("h2", {}, "Níveis"),
        el("ul", { class: "lista-pontos" }, NIVEIS_COMUNIDADE.map((x) => el("li", { class: x.nivel === n.nivel ? "atual" : null },
          el("span", {}, estrelas(x.nivel, `Nível ${x.nivel}`), ` ${x.nome}`), el("strong", {}, `${x.min}+`))))),
      el("section", { class: "cartao entrar entrar-3" },
        el("h2", {}, "Ranking"),
        ranking && ranking.length
          ? el("ol", { class: "ranking" }, ranking.map((r) => el("li", {}, el("span", {}, r.apelido), el("strong", {}, `${r.pontos} pts`))))
          : el("p", { class: "sub", style: "margin:0" }, com.modo === "teste" ? "O ranking aparece quando a comunidade estiver ligada." : "Ainda não há ninguém no ranking."),
        el("label", { class: "rotulo-campo" }, "Seu apelido no ranking (opcional)"),
        el("div", { class: "linha-campo" }, apelido, el("button", { class: "botao-principal compacto", type: "button", onclick: salvarApelido }, "Salvar")),
        el("p", { class: "minusculo" }, "Sem apelido, você não aparece no ranking.")),
      el("section", { class: "cartao entrar entrar-4" },
        el("button", { class: "botao-secundario", type: "button", onclick: apagar }, icone("lixeira"), "Apagar minhas contribuições e pontos")),
      el("p", { class: "rodape-nota" }, el("a", { href: "#/moderar", class: "link-discreto" }, "Área de moderação"))));
}

// ---------- moderação ----------

// "Loja B|2023-05-20|2024-04-11" -> "mudança na Loja B de mai/23 a abr/24"
function descreverChave(chave) {
  const [loja, de, ate] = chave.split("|");
  return de && ate ? `mudança em ${loja}, de ${mesAno(de)} a ${mesAno(ate)}` : chave.replaceAll("|", " · ");
}

async function telaModeracao() {
  const com = await comunidade();
  const [moderador, meuId] = await Promise.all([com.souModerador().catch(() => false), com.meuId().catch(() => null)]);
  const corpo = el("div", { class: "folha" });
  conteudo.replaceChildren(
    el("header", { class: "hero" },
      el("div", { class: "hero-barra" },
        el("button", { class: "botao-redondo", type: "button", "aria-label": "Voltar", onclick: voltar }, icone("voltar"))),
      el("h1", {}, "Moderação"),
      el("p", {}, "Confira evidências e reportes antes que apareçam no app.")),
    corpo);

  if (!moderador) {
    corpo.append(el("section", { class: "cartao" },
      el("h2", {}, "Acesso restrito"),
      el("p", { class: "sub" }, "Esta área é só para quem modera. Para liberar este aparelho, quem administra o banco de dados roda:"),
      el("pre", { class: "codigo" }, `insert into public.moderadores (id) values ('${meuId || "faça uma contribuição primeiro para gerar seu id"}');`)));
    return;
  }
  if (com.modo === "teste") corpo.append(el("p", { class: "faixa-teste cartao" }, "Modo de teste: a fila mostra só o que foi enviado deste aparelho."));

  const desenhar = async () => {
    const fila = await com.filaModeracao().catch(() => ({ evidencias: [], reportes: [] }));
    const decidir = async (fn) => {
      try { await fn(); avisar("Decisão salva."); desenhar(); }
      catch (e) { avisar(e instanceof ErroComunidade ? e.message : "Não deu certo agora."); }
    };
    const blocoEvidencias = el("section", { class: "cartao" }, el("h2", {}, `Evidências (${fila.evidencias.length})`),
      fila.evidencias.length ? null : el("p", { class: "sub", style: "margin:0" }, "Nada pendente."),
      fila.evidencias.map((e) => {
        const motivo = el("input", { class: "campo-texto", placeholder: "Motivo (opcional, ajuda na recusa)", "aria-label": "Motivo" });
        return el("div", { class: "item-moderacao" },
          el("div", { class: "minusculo" }, `Produto ${e.ean} · ${descreverChave(e.chave)} · enviada em ${dataBR(e.criado_em)}`),
          el("a", { href: e.url, target: "_blank", rel: "noopener", class: "link-moderacao" }, icone("fonte"), host(e.url)),
          e.descricao ? el("p", { class: "texto-folha" }, e.descricao) : null,
          el("p", { class: "minusculo" }, "Abra o link e confira. Aceite só se a fonte for pública e sustentar o que diz; nunca aceite acusação sem prova."),
          motivo,
          el("div", { class: "botoes-moderacao" },
            el("button", { class: "botao-principal compacto", type: "button",
              onclick: () => decidir(() => com.moderarEvidencia(e.id, { status: "aceita", nivel: "DECLARADO", motivo: motivo.value })) }, "Aceitar: declarado"),
            el("button", { class: "botao-secundario-neutro compacto", type: "button",
              onclick: () => decidir(() => com.moderarEvidencia(e.id, { status: "aceita", nivel: "ASSOCIADO", motivo: motivo.value })) }, "Aceitar: associado"),
            el("button", { class: "botao-texto", type: "button",
              onclick: () => decidir(() => com.moderarEvidencia(e.id, { status: "recusada", motivo: motivo.value })) }, "Recusar")));
      }));
    const blocoReportes = el("section", { class: "cartao" }, el("h2", {}, `Reportes (${fila.reportes.length})`),
      fila.reportes.length ? null : el("p", { class: "sub", style: "margin:0" }, "Nada em aberto."),
      fila.reportes.map((r) => {
        const resposta = el("textarea", { class: "campo-texto", rows: 2, placeholder: "Resposta ou anotação (opcional)", "aria-label": "Resposta" });
        return el("div", { class: "item-moderacao" },
          el("div", { class: "minusculo" }, `${TIPOS_REPORTE[r.tipo] || r.tipo}${r.ean ? ` · produto ${r.ean}` : ""} · ${dataBR(r.criado_em)}`),
          el("p", { class: "texto-folha" }, r.descricao),
          r.link ? el("a", { href: r.link, target: "_blank", rel: "noopener", class: "link-moderacao" }, icone("fonte"), host(r.link)) : null,
          r.contato ? el("p", { class: "minusculo" }, `Responder para: ${r.contato}`) : null,
          resposta,
          el("div", { class: "botoes-moderacao" },
            el("button", { class: "botao-principal compacto", type: "button",
              onclick: () => decidir(() => com.responderReporte(r.id, { status: "resolvido", resposta: resposta.value })) }, "Resolvido"),
            el("button", { class: "botao-texto", type: "button",
              onclick: () => decidir(() => com.responderReporte(r.id, { status: "descartado", resposta: resposta.value })) }, "Descartar")));
      }));
    corpo.querySelectorAll(".cartao:not(.faixa-teste)").forEach((n) => n.remove());
    corpo.append(blocoEvidencias, blocoReportes);
  };
  await desenhar();
}

async function telaLegal(arquivo, titulo) {
  const corpo = el("div", { class: "texto-legal" }, el("p", { class: "carregando" }, "Carregando…"));
  conteudo.replaceChildren(
    el("header", { class: "hero" },
      el("div", { class: "hero-barra" },
        el("button", { class: "botao-redondo", type: "button", "aria-label": "Voltar", onclick: voltar }, icone("voltar"))),
      el("h1", {}, titulo)),
    el("div", { class: "folha" }, el("section", { class: "cartao" }, corpo)));
  try {
    const r = await fetch(`legal/${arquivo}.html`, { cache: "no-cache" });
    if (!r.ok) throw new Error();
    corpo.innerHTML = await r.text(); // arquivo estático do próprio app
  } catch {
    corpo.replaceChildren(el("p", {}, "Não foi possível carregar agora."));
  }
}

// ---------- rotas ----------

async function rotear() {
  fecharLeitor();
  fecharFolhas();
  document.getElementById("aviso-rapido").classList.remove("visivel");
  const hash = location.hash || "#/";
  const produto = hash.match(/^#\/p\/(\d{8,14})$/);
  const lista = hash.match(/^#\/produtos(?:\?q=(.*))?$/);
  document.querySelectorAll(".abas a").forEach((a) =>
    a.classList.toggle("ativa", (a.dataset.aba === "produtos" && !!lista) || (a.dataset.aba === "inicio" && hash === "#/")));
  document.title = "Prova Preço";
  if (produto) await telaProduto(produto[1]);
  else if (lista) await telaProdutos(decodeURIComponent(lista[1] || ""));
  else if (hash === "#/sobre") telaSobre();
  else if (hash === "#/perfil") await telaPerfil();
  else if (hash === "#/moderar") await telaModeracao();
  else if (hash === "#/termos") await telaLegal("termos", "Termos de uso");
  else if (hash === "#/privacidade") await telaLegal("privacidade", "Política de privacidade");
  else await telaInicio();
  conteudo.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

document.querySelectorAll("[data-icone]").forEach((n) => n.replaceWith(icone(n.dataset.icone)));
document.getElementById("aba-escanear").addEventListener("click", abrirLeitor);
document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") fecharLeitor(); });
window.addEventListener("hashchange", rotear);
rotear();

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  // versão nova do app: recarrega uma vez para já usar a nova (sem precisar fechar e abrir)
  const tinhaControle = !!navigator.serviceWorker.controller;
  let recarregou = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (tinhaControle && !recarregou) { recarregou = true; location.reload(); }
  });
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((r) => r.update()).catch(() => {});
}
