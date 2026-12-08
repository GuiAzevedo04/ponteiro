// Os três gráficos das estatísticas, em SVG, com a tabela de cada um e a dica
// que segue o mouse e o teclado. O app.js calcula os dados e passa os formatos
// do idioma da tela; aqui só se desenha.
import { HORA, MINUTO, deChave, fmtDuracao, esc } from "./calculo.js";

const $ = id => document.getElementById(id);

// Formatos do idioma da tela (os mesmos do app.js), trocados a cada desenho
let T, t, H, S, hora, dm, nomeDoDia;

// `barras` são semanas ou dias ({ data, ms, meta, saldo }), conforme `verDias`;
// `dias` são os dias fechados, para o gráfico do expediente; `ateHoje`: o
// período chega a hoje, então a última semana ainda não terminou
export function desenharGraficos(formatos, barras, verDias, dias, resumo, ateHoje) {
  esconderDica();
  ({ T, t, H, S, hora, dm, nomeDoDia } = formatos);
  const x = t();
  // Os textos de cada unidade, com os mesmos campos nos dois lados
  const U = verDias
    ? {
      rot: b => nomeDoDia(b.data),
      titulo: rot => rot,
      ate: x.ateDia,
      naUnidade: x.noDia,
      col: x.colDia,
      colAte: x.colAteDia,
      colSaldo: x.colSaldoDia,
      graf: x.grafPorDiaAria,
      grafSaldo: x.grafSaldoDiaAria,
      ultimaAberta: false,
    }
    : {
      rot: b => dm(b.data),
      titulo: x.semanaDe,
      ate: x.ateSemanaDe,
      naUnidade: x.naSemana,
      col: x.colSemanaDe,
      colAte: x.colAteSemanaDe,
      colSaldo: x.colSaldoSemana,
      graf: x.grafSemanasAria,
      grafSaldo: x.grafSaldoAria,
      ultimaAberta: ateHoje,
    };
  graficoHoras(barras, U);
  graficoSaldo(barras, U);
  graficoExpediente(dias, resumo);
}

const PASSOS_HORAS = [0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100];
const eixoDuracao = v => (Math.abs(v) < 1e-9 ? T.eixoHoras("0") : fmtDuracao(Math.abs(v), T.duracao));

function passoHoras(lo, hi, h) {
  const max = Math.max(4, Math.floor(h / 18));
  const cabe = p => Math.ceil(hi / p - 1e-9) - Math.floor(lo / p + 1e-9) <= max;
  let p = PASSOS_HORAS.find(cabe);
  if (p) return p;
  p = PASSOS_HORAS.at(-1);
  while (!cabe(p)) p *= 2;
  return p;
}

// Coluna com a ponta de cima arredondada e a base reta, no eixo
function colunaPath(x, y, w, h, r = 4) {
  if (h <= 0) return "";
  r = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h}Z`;
}

function larguraArea(fig) {
  const area = fig.querySelector(".area");
  if (area.clientWidth) return Math.max(280, area.clientWidth);
  const cs = getComputedStyle(fig);
  return Math.max(280, fig.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
}

const estadoSaldo = ms => {
  const min = Math.round(ms / MINUTO);
  return min > 0 ? "acima" : min < 0 ? "abaixo" : "na-meta";
};
const rotuloEstado = estado => ({
  acima: t().acimaMetaLegenda,
  "na-meta": t().naMetaLegenda,
  abaixo: t().abaixoMetaLegenda,
}[estado] ?? "");
const celulaSaldo = ms => ({ texto: S(ms), estado: estadoSaldo(ms) });
const renderCelula = c => (c && typeof c === "object"
  ? `<td><span class="estado ${c.estado}" title="${esc(rotuloEstado(c.estado))}">${esc(c.texto)}</span></td>`
  : `<td>${esc(c)}</td>`);

function montarFigura(id, desenho, tabela) {
  const fig = $(id);
  const area = fig.querySelector(".area");
  let tab = fig.querySelector(".tabela-graf");
  if (!tab) {
    tab = document.createElement("div");
    tab.className = "tabela-graf";
    tab.hidden = true;
    fig.append(tab);
  }
  tab.innerHTML = `<table><thead><tr>${tabela.cab.map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead>`
    + `<tbody>${tabela.linhas.map(l => `<tr>${l.map(renderCelula).join("")}</tr>`).join("")}</tbody></table>`;
  area.innerHTML = desenho ?? `<p class="vazio">${esc(t().semDiasFechados)}</p>`;
  return area;
}

const svgAbre = (L, A, rotulo) => `<svg width="${L}" height="${A}" viewBox="0 0 ${L} ${A}" role="img" aria-label="${esc(rotulo)}">`;
// Rótulos do eixo x: um a cada tantos, contando da direita (a barra mais recente sempre aparece)
const mostraRotulo = (i, n, banda, largura = 48) => (n - 1 - i) % Math.max(1, Math.ceil(largura / banda)) === 0;

function graficoHoras(barras, U) {
  const fig = $("gHoras");
  const tabela = {
    cab: [U.col, t().colTrabalhado, t().colMeta, t().colSaldo],
    linhas: barras.map(b => [U.rot(b), H(b.ms), H(b.meta), celulaSaldo(b.saldo)]),
  };
  if (!barras.some(b => b.ms || b.meta)) return montarFigura("gHoras", null, { cab: tabela.cab, linhas: [] });
  const aberta = i => U.ultimaAberta && i === barras.length - 1;
  const L = larguraArea(fig);
  const A = 380;
  const m = { t: 10, r: 8, b: 28, l: 60 };
  const w = L - m.l - m.r;
  const h = A - m.t - m.b;
  const max = Math.max(1, ...barras.map(b => Math.max(b.ms, b.meta) / HORA));
  const passo = passoHoras(0, max, h);
  const snap = Math.min(passo, 0.5);
  const topo = Math.max(passo, Math.ceil(max / snap - 1e-9) * snap);
  const y = v => m.t + h - (v / topo) * h;
  const banda = w / barras.length;
  const larg = Math.min(24, Math.max(2, banda * 0.6));
  let g = "";
  for (let k = 0; k <= Math.floor(topo / passo + 1e-9); k++) {
    const v = k * passo;
    g += `<line class="grade${k ? "" : " base"}" x1="${m.l}" x2="${L - m.r}" y1="${y(v)}" y2="${y(v)}"/>`
      + `<text class="eixo" x="${m.l - 8}" y="${y(v)}" dy="0.32em" text-anchor="end">${eixoDuracao(v)}</text>`;
  }
  barras.forEach((b, i) => {
    const cx = m.l + banda * (i + 0.5);
    const hv = b.ms / HORA;
    const est = estadoSaldo(b.saldo);
    if (hv > 0) g += `<path class="barra ${est}${aberta(i) ? " parcial" : ""}" data-i="${i}" d="${colunaPath(cx - larg / 2, y(hv), larg, y(0) - y(hv))}"/>`;
    if (b.meta) g += `<line class="meta" x1="${cx - larg / 2 - 3}" x2="${cx + larg / 2 + 3}" y1="${y(b.meta / HORA)}" y2="${y(b.meta / HORA)}"/>`;
    if (mostraRotulo(i, barras.length, banda)) g += `<text class="eixo" x="${cx}" y="${A - 6}" text-anchor="middle">${dm(b.data)}</text>`;
  });
  barras.forEach((b, i) => {
    g += `<rect class="alvo" data-i="${i}" tabindex="${i === barras.length - 1 ? 0 : -1}" x="${m.l + banda * i}" y="${m.t}" width="${banda}" height="${h}" aria-label="${esc(t().barraAria(U.titulo(U.rot(b)), H(b.ms), H(b.meta)))}"/>`;
  });
  const area = montarFigura("gHoras", `${svgAbre(L, A, U.graf)}${g}</svg>`, tabela);
  ligarDicas(area, i => {
    const b = barras[i];
    const est = estadoSaldo(b.saldo);
    return {
      titulo: U.titulo(U.rot(b)) + (aberta(i) ? t().emAndamento : ""),
      linhas: [[H(b.ms), t().trabalhado, est], [H(b.meta), t().meta, "neutra"], [S(b.saldo), t().saldo, est]],
    };
  });
}

function graficoSaldo(barras, U) {
  const fig = $("gSaldo");
  let soma = 0;
  const acum = barras.map(b => (soma += b.saldo) / HORA);
  const tabela = {
    cab: [U.colAte, U.colSaldo, t().colAcumulado],
    linhas: barras.map((b, i) => [U.rot(b), celulaSaldo(b.saldo), celulaSaldo(acum[i] * HORA)]),
  };
  if (!barras.some(b => b.ms || b.meta)) return montarFigura("gSaldo", null, { cab: tabela.cab, linhas: [] });
  const L = larguraArea(fig);
  const A = 380;
  const m = { t: 14, r: 68, b: 28, l: 68 };
  const w = L - m.l - m.r;
  const h = A - m.t - m.b;
  const lo = Math.min(0, ...acum);
  const hi = Math.max(0, ...acum);
  const passo = passoHoras(lo, Math.max(hi, lo + 1), h);
  const snap = Math.min(passo, 0.5);
  const baixo = Math.floor(lo / snap + 1e-9) * snap;
  let alto = Math.ceil(hi / snap - 1e-9) * snap;
  if (alto <= baixo) alto = baixo + passo;
  const y = v => m.t + h - ((v - baixo) / (alto - baixo)) * h;
  const banda = w / barras.length;
  const x = i => m.l + banda * (i + 0.5);
  let g = "";
  for (let k = Math.ceil(baixo / passo - 1e-9); k <= Math.floor(alto / passo + 1e-9); k++) {
    const v = k * passo;
    g += `<line class="grade${k ? "" : " base"}" x1="${m.l}" x2="${L - m.r}" y1="${y(v)}" y2="${y(v)}"/>`
      + `<text class="eixo" x="${m.l - 8}" y="${y(v)}" dy="0.32em" text-anchor="end">${v > 0 ? "+" : v < 0 ? "−" : ""}${eixoDuracao(v)}</text>`;
  }
  barras.forEach((b, i) => {
    if (mostraRotulo(i, barras.length, banda)) g += `<text class="eixo" x="${x(i)}" y="${A - 6}" text-anchor="middle">${dm(b.data)}</text>`;
  });
  const pontos = acum.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  const est = i => estadoSaldo(barras[i].saldo);
  // Agrupa trechos seguidos no mesmo estado para manter as junções arredondadas
  const trechos = [];
  for (let i = 1; i < acum.length; i++) {
    const cl = ` ${est(i)}`;
    const ultTrecho = trechos.at(-1);
    if (ultTrecho && ultTrecho[2] === cl) ultTrecho[1] = i;
    else trechos.push([i - 1, i, cl]);
  }
  const y0 = y(0).toFixed(1);
  for (const [ini, fim, cl] of trechos) {
    g += `<path class="lavagem${cl}" d="M${x(ini).toFixed(1)},${y0}L${pontos.slice(ini, fim + 1).join("L")}L${x(fim).toFixed(1)},${y0}Z"/>`;
  }
  for (const [ini, fim, cl] of trechos) {
    g += `<path class="linha-serie${cl}" d="M${pontos.slice(ini, fim + 1).join("L")}"/>`;
  }
  const ult = acum.length - 1;
  g += `<circle class="ponto ${est(ult)}" cx="${x(ult)}" cy="${y(acum[ult])}" r="5"/>`;
  g += `<text class="rotulo-dado" x="${x(ult) + 10}" y="${y(acum[ult])}" dy="0.32em">${S(acum[ult] * HORA)}</text>`;
  acum.forEach((v, i) => {
    g += `<g class="foco" data-i="${i}"><line x1="${x(i)}" x2="${x(i)}" y1="${m.t}" y2="${m.t + h}"/><circle class="ponto ${est(i)}" cx="${x(i)}" cy="${y(v)}" r="5"/></g>`;
  });
  barras.forEach((b, i) => {
    g += `<rect class="alvo" data-i="${i}" tabindex="${i === barras.length - 1 ? 0 : -1}" x="${m.l + banda * i}" y="${m.t}" width="${banda}" height="${h}" aria-label="${esc(`${U.ate(U.rot(b))}: ${S(acum[i] * HORA)}`)}"/>`;
  });
  const area = montarFigura("gSaldo", `${svgAbre(L, A, U.grafSaldo)}${g}</svg>`, tabela);
  ligarDicas(area, i => ({
    titulo: U.ate(U.rot(barras[i])),
    linhas: [[S(acum[i] * HORA), t().acumulado, estadoSaldo(acum[i] * HORA)], [S(barras[i].saldo), U.naUnidade, est(i)]],
  }));
}

function graficoExpediente(dias, resumo) {
  const fig = $("gExpediente");
  const tabela = {
    cab: [t().colDia, t().colChegada, t().colAlmoco, t().colSaida, t().colTrabalhado],
    linhas: dias.map(d => [nomeDoDia(deChave(d.k)), hora(d.entrada),
      d.almoco ? `${hora(d.almoco.ini)}–${hora(d.almoco.fim)}` : "—", hora(d.saida), H(d.ms)]),
  };
  if (!dias.length) return montarFigura("gExpediente", null, tabela);
  const L = larguraArea(fig);
  const A = 380;
  const estreito = L < 460;
  const h = A - 10 - 28;
  // Encaixa nos horários reais do período, arredondando a cada 30 min
  const minEnt = Math.min(...dias.map(d => d.entrada));
  const maxSai = Math.max(...dias.map(d => d.saida));
  let ini = Math.max(0, Math.floor(minEnt / (30 * MINUTO) + 1e-9) * 30 * MINUTO);
  let fim = Math.min(24 * HORA, Math.ceil(maxSai / (30 * MINUTO) - 1e-9) * 30 * MINUTO);
  if (fim <= ini) fim = Math.min(24 * HORA, ini + HORA);
  if (fim <= ini) ini = Math.max(0, fim - HORA);
  const passoH = passoHoras(ini / HORA, fim / HORA, h);
  const passo = passoH * HORA;
  const m = { t: 10, r: estreito ? 116 : T.codigo === "en" ? 178 : 138, b: 28, l: passoH < 1 ? (T.codigo === "en" ? 68 : 54) : 48 };
  const w = L - m.l - m.r;
  const y = t => m.t + h - ((t - ini) / (fim - ini)) * h;
  const banda = w / dias.length;
  const larg = Math.min(24, Math.max(2, banda * 0.6));
  const raio = Math.min(4, larg / 2);
  let g = "";
  for (let k = Math.ceil(ini / passo - 1e-9); k <= Math.floor(fim / passo + 1e-9); k++) {
    const tMs = k * passo;
    const rot = passoH < 1 ? hora(tMs) : T.eixoHoraDoDia(tMs / HORA);
    g += `<line class="grade" x1="${m.l}" x2="${L - m.r}" y1="${y(tMs)}" y2="${y(tMs)}"/>`
      + `<text class="eixo" x="${m.l - 8}" y="${y(tMs)}" dy="0.32em" text-anchor="end">${rot}</text>`;
  }
  dias.forEach((d, i) => {
    const cx = m.l + banda * (i + 0.5);
    // O almoço que cai dentro do expediente vira um vão entre dois trechos
    const trechos = d.almoco && d.almoco.ini < d.saida && d.almoco.fim > d.entrada
      ? [[d.entrada, Math.max(d.entrada, d.almoco.ini)], [Math.min(d.saida, d.almoco.fim), d.saida]]
      : [[d.entrada, d.saida]];
    for (const [a, b] of trechos) {
      if (b - a <= 0) continue;
      g += `<rect class="seg" data-i="${i}" x="${cx - larg / 2}" y="${y(b)}" width="${larg}" height="${Math.max(1, y(a) - y(b) - 1)}" rx="${raio}"/>`;
    }
    if (mostraRotulo(i, dias.length, banda)) g += `<text class="eixo" x="${cx}" y="${A - 6}" text-anchor="middle">${dm(deChave(d.k))}</text>`;
  });
  const perto = Math.abs(y(resumo.chegada) - y(resumo.saida)) < (estreito ? 28 : 16);
  const dist = estreito ? 14 : 8;
  for (const [t, rot, off] of [[resumo.chegada, T.t.chegadaMediaRot, perto ? dist : 0], [resumo.saida, T.t.saidaMediaRot, perto ? -dist : 0]]) {
    const xRot = L - m.r + 8;
    const yRot = Math.min(m.t + h - 8, Math.max(m.t + 8, y(t) + off));
    const rotulo = estreito
      ? `<tspan x="${xRot}" dy="-0.15em">${esc(rot)}</tspan><tspan x="${xRot}" dy="1.15em">${esc(hora(t))}</tspan>`
      : `${esc(rot)} ${esc(hora(t))}`;
    g += `<line class="ref" x1="${m.l}" x2="${L - m.r + 4}" y1="${y(t)}" y2="${y(t)}"/>`
      + `<text class="ref-rot" x="${xRot}" y="${yRot}" dy="0.32em">${rotulo}</text>`;
  }
  dias.forEach((d, i) => {
    g += `<rect class="alvo" data-i="${i}" tabindex="${i === dias.length - 1 ? 0 : -1}" x="${m.l + banda * i}" y="${m.t}" width="${banda}" height="${h}" aria-label="${esc(tabela.linhas[i].join(", "))}"/>`;
  });
  const area = montarFigura("gExpediente", `${svgAbre(L, A, t().grafExpedienteAria)}${g}</svg>`, tabela);
  ligarDicas(area, i => {
    const [dia, chegada, almoco, saida, trab] = tabela.linhas[i];
    return { titulo: dia, linhas: [[`${chegada}–${saida}`, t().expediente, ""], [almoco, t().almoco, "nada"], [trab, t().trabalhado, "nada"]] };
  });
}

// Dica do gráfico: a área de cada coluna inteira é o alvo (não só a marca),
// e o teclado (Tab) mostra o mesmo que o mouse. Os ouvintes entram uma vez
// por gráfico; cada redesenho só troca o conteúdo.
const conteudoDaDica = new WeakMap();
let dicaAtiva = null;
function ligarDicas(area, conteudo) {
  const existente = conteudoDaDica.get(area);
  if (existente) {
    existente.sair();
    existente.conteudo = conteudo;
    return;
  }
  let atual = null;
  const marcar = (i, sim) => {
    for (const e of area.querySelectorAll(`[data-i="${i}"]:not(.alvo)`)) e.classList.toggle("ativo", sim);
  };
  const sair = () => {
    if (atual != null) marcar(atual, false);
    atual = null;
    if (dicaAtiva === sair) dicaAtiva = null;
    $("dica").hidden = true;
  };
  const estado = { conteudo, sair };
  conteudoDaDica.set(area, estado);
  const entrar = e => {
    const alvo = e.target;
    if (!alvo.classList?.contains("alvo")) return;
    const i = Number(alvo.dataset.i);
    if (atual === i) return;
    sair();
    atual = i;
    dicaAtiva = sair;
    marcar(i, true);
    const { titulo, linhas } = estado.conteudo(i);
    const dica = $("dica");
    const cab = document.createElement("div");
    cab.className = "titulo";
    cab.textContent = titulo;
    const filas = linhas.map(([valor, rotulo, tecla]) => {
      const fila = document.createElement("div");
      const t = document.createElement("span");
      t.className = `tecla ${tecla}`;
      const b = document.createElement("b");
      b.textContent = valor;
      fila.append(t, b, ` ${rotulo}`);
      return fila;
    });
    dica.replaceChildren(cab, ...filas);
    dica.hidden = false;
    const r = alvo.getBoundingClientRect();
    const d = dica.getBoundingClientRect();
    dica.style.left = `${Math.min(innerWidth - d.width - 8, Math.max(8, r.left + r.width / 2 - d.width / 2))}px`;
    dica.style.top = `${Math.max(8, r.top - d.height - 8)}px`;
  };
  area.addEventListener("pointerover", entrar);
  area.addEventListener("focusin", entrar);
  area.addEventListener("pointerleave", sair);
  area.addEventListener("focusout", sair);
  area.addEventListener("keydown", e => {
    const alvo = e.target;
    if (!alvo.classList?.contains("alvo")) return;
    const alvos = [...area.querySelectorAll(".alvo")];
    const i = alvos.indexOf(alvo);
    if (i < 0) return;
    let proximo = null;
    if (e.key === "ArrowLeft") proximo = Math.max(0, i - 1);
    else if (e.key === "ArrowRight") proximo = Math.min(alvos.length - 1, i + 1);
    else if (e.key === "Home") proximo = 0;
    else if (e.key === "End") proximo = alvos.length - 1;
    if (proximo === null || proximo === i) return;
    e.preventDefault();
    alvo.setAttribute("tabindex", "-1");
    alvos[proximo].setAttribute("tabindex", "0");
    alvos[proximo].focus();
  });
}

export function esconderDica() {
  dicaAtiva?.();
  $("dica").hidden = true;
}
addEventListener("scroll", esconderDica, { passive: true });
