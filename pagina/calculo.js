// Cálculos da página de horas, sem DOM: o app.js desenha, os testes conferem.
// Horários de um dia são "HH:MM"; trechos do dia viram ms desde a meia-noite.
// Feriados e fim de semana vêm num calendário `cal` (feriados.js); sem ele,
// vale CAL_PADRAO: Brasil + 13/10.
import { calendario } from "./feriados.js";

export const HORA = 3600000;
export const MINUTO = 60000;
const MAX_HORAS = 1000;
const MAX_BOLSA = 1e12;

export const pad = n => String(n).padStart(2, "0");
// Texto que entra em HTML montado com innerHTML
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const hhmm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const chaveDia = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const deChave = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
export const somaDias = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const desdeMeiaNoite = d => d - new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

// Criar um formato do Intl custa mais que formatar: um por combinação de opções
const intl = new Map();
function formato(chave, criar) {
  if (!intl.has(chave)) intl.set(chave, criar());
  return intl.get(chave);
}
const formatoMoeda = (moeda, idioma) =>
  formato(`moeda:${moeda}:${idioma}`, () => new Intl.NumberFormat(idioma, { style: "currency", currency: moeda }));

export const dinheiro = (v, moeda = "BRL", idioma = "pt-BR") => formatoMoeda(moeda, idioma).format(v);
// Quanto vale 1 `de` em `para`, pelas cotações do servidor (todas contra a
// mesma base). null quando falta uma das duas: aí não se converte nada
export function taxaCambio(cambio, de, para) {
  if (de === para) return 1;
  const taxas = cambio?.taxas;
  if (!(taxas?.[de] > 0) || !(taxas?.[para] > 0)) return null;
  return taxas[para] / taxas[de];
}

// O símbolo da moeda sozinho ("R$", "US$")
export const simboloMoeda = (moeda = "BRL", idioma = "pt-BR") =>
  formatoMoeda(moeda, idioma).formatToParts(0).find(p => p.type === "currency").value;

// Valor oculto ("R$ •••••") montado pelo próprio Intl: o símbolo fica do lado
// e com o espaço que o idioma usa
export const dinheiroOculto = (moeda = "BRL", idioma = "pt-BR") => formatoMoeda(moeda, idioma).formatToParts(0)
  .map(p => (p.type === "integer" ? "•••••" : ["decimal", "fraction", "group"].includes(p.type) ? "" : p.value)).join("");

// Como um idioma escreve durações: `total` é a soma de horas ("6h00") e
// `almoco` a duração curta que se digita ("35min", "1h", "1h30"). O padrão é
// o português; idiomas/en.js tem o seu, e lerDuracao entende os dois.
export const DURACAO_PT = {
  total: (h, mm) => `${h}h${mm}`,
  almoco: (h, m) => (h ? `${h}h${m ? pad(m) : ""}` : `${m}min`),
};

export function fmtH(ms, d = DURACAO_PT) {
  const min = Math.round(Math.abs(ms) / MINUTO);
  return d.total(Math.floor(min / 60), pad(min % 60));
}
export const fmtSaldo = (ms, d = DURACAO_PT) => (Math.round(ms / MINUTO) < 0 ? "−" : "+") + fmtH(ms, d);

// Palavras de hora e de minuto em português e inglês, por extenso e abreviadas.
// Valem nos dois idiomas: quem digita "1 hour" com o app em português também é entendido.
const HORAS = ["horas", "hora", "hours", "hour", "hrs", "hr"];
const MINUTOS = ["minutos", "minuto", "minutes", "minute", "mins", "min"];
const UNIDADE = new Map([...HORAS.map(p => [p, "h"]), ...MINUTOS.map(p => [p, "m"])]);
// A mais longa primeiro ("horas" antes de "hora"), e o ponto de abreviação ("min.") vai junto
const PALAVRAS = new RegExp(`(${[...UNIDADE.keys()].sort((a, b) => b.length - a.length).join("|")})\\.?`, "g");

// Duração do almoço como a pessoa digita: "35", "35min", "1h30", "1:30", "1,5",
// "1.5", "1,5h", "1:10h" ou "1 hour 30 minutes". Número solto abaixo de 10 é
// hora, de 10 em diante é minuto (ninguém almoça 35 horas). Devolve horas, ou
// null se não der para entender.
export function lerDuracao(texto) {
  const s = String(texto ?? "").trim().toLowerCase()
    .replace(PALAVRAS, (_, p) => UNIDADE.get(p))
    .replace(/\s+/g, "");
  if (!s) return 0;
  let m;
  let h = null;
  if ((m = s.match(/^(\d+)h(?:(\d+)(?:m|min)?)?$/))) h = Number(m[1]) + Number(m[2] ?? 0) / 60;
  else if ((m = s.match(/^(\d+[.,]\d+)h$/))) h = Number(m[1].replace(",", "."));
  else if ((m = s.match(/^(\d+)(?:m|min)$/))) h = Number(m[1]) / 60;
  else if ((m = s.match(/^(\d+):(\d\d)h?$/))) h = Number(m[1]) + Number(m[2]) / 60;
  else if (/^\d+([.,]\d+)?$/.test(s)) {
    const n = Number(s.replace(",", "."));
    h = n < 10 ? n : n / 60;
  }
  return h !== null && Number.isFinite(h) && h >= 0 && h <= MAX_HORAS ? h : null;
}

export function lerDuracaoComSinal(texto) {
  const s = String(texto ?? "").trim();
  if (!s) return 0;
  const sinal = s[0] === "-" || s[0] === "−" ? -1 : s[0] === "+" ? 1 : 0;
  const resto = sinal ? s.slice(1).trim() : s;
  if (!resto) return null;
  const h = lerDuracao(resto);
  if (h == null) return null;
  return h === 0 ? 0 : (sinal || 1) * h;
}

export function fmtDuracao(horas, d = DURACAO_PT) {
  const min = Math.round((horas || 0) * 60);
  if (!min) return "0";
  return d.almoco(Math.floor(min / 60), min % 60);
}

export const emMs = t => { const [h, m] = t.split(":").map(Number); return (h * 60 + m) * MINUTO; };

// Arredonda para cima: "posso sair às" nunca pode adiantar o horário
export function msParaHhmm(ms, arredonda = Math.floor) {
  const min = arredonda(ms / MINUTO);
  return `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`;
}

// Horário e data para mostrar, no jeito do idioma ("17:00", "5:00 PM";
// "22/10", "10/22"). O que se guarda continua "HH:MM".
export function fmtHora(ms, locale = "pt-BR", arredonda = Math.floor) {
  const f = formato(`hora:${locale}`, () => {
    const doze = new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions().hour12;
    // No relógio de 12 horas, "5:00 PM" em vez de "05:00 PM"
    return new Intl.DateTimeFormat(locale, { hour: doze ? "numeric" : "2-digit", minute: "2-digit", timeZone: "UTC" });
  });
  const min = ((arredonda(ms / MINUTO) % 1440) + 1440) % 1440;
  return f.format(Date.UTC(2000, 0, 1, 0, min));
}
export const fmtDiaMes = (d, locale = "pt-BR") =>
  formato(`dm:${locale}`, () => new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit" })).format(d);
export const fmtData = (d, locale, opcoes) =>
  formato(`d:${locale}:${JSON.stringify(opcoes)}`, () => new Intl.DateTimeFormat(locale, opcoes)).format(d);
export const fmtNumero = (n, locale = "pt-BR", casas = 2) =>
  formato(`n:${locale}:${casas}`, () => new Intl.NumberFormat(locale, { maximumFractionDigits: casas, useGrouping: false })).format(n);

// ------------------------------------------------------------------ calendário

// Brasil mais o aniversário da cidade (13/10): o padrão de toda função que
// recebe `cal`, usado nos testes
export const CAL_PADRAO = calendario({ extras: [{ data: "10-13", nome: "Aniversário da cidade", tipo: "feriado" }] });

export const feriadoNacional = (d, cal = CAL_PADRAO) => cal.feriado(d);
export const inicioDaSemana = d => somaDias(d, -((d.getDay() + 6) % 7));

// ------------------------------------------------------------------ dias

// Como cada tipo de dia entra nas contas. `meta`: conta na meta da semana
// (folga conta e não tem horas, então gasta saldo). `util`: divide a bolsa
// do mês (férias e atestado são pagos; feriado/recesso sai da divisão).
export const TIPOS = {
  trabalho: { nome: "Trabalho", meta: true, util: true },
  folga: { nome: "Folga", meta: true, util: true },
  ferias: { nome: "Férias", meta: false, util: true },
  atestado: { nome: "Atestado", meta: false, util: true },
  feriado: { nome: "Feriado/recesso", meta: false, util: false },
};

// Apagar um dia deixa uma lápide ({ apagado, atualizado }) para a sincronização
// saber que ele saiu; para as contas, é como se não existisse
export const vivo = reg => (reg && !reg.apagado ? reg : undefined);
export const tipoDe = reg => vivo(reg)?.tipo || "trabalho";

export function util(d, registro = {}, cal = CAL_PADRAO) {
  if (cal.folga(d)) return false;
  return TIPOS[tipoDe(registro[chaveDia(d)])].util;
}

export function diasUteisMes(ano, mes, registro = {}, cal = CAL_PADRAO) {
  let n = 0;
  for (let d = new Date(ano, mes, 1); d.getMonth() === mes; d = somaDias(d, 1)) {
    if (util(d, registro, cal)) n++;
  }
  return n;
}

// A bolsa é fixa no mês, então cada dia útil vale a mesma fração dela:
// meses com menos dias úteis pagam mais por dia
export const valorDia = (d, salario, registro = {}, cal = CAL_PADRAO) =>
  salario / (diasUteisMes(d.getFullYear(), d.getMonth(), registro, cal) || 1);

// A bolsa vale do mês em que foi ajustada em diante. `bolsasAte` guarda as
// antigas: { "AAAA-MM": valor até esse mês }. Mês depois da última entrada: a atual
const chaveMes = d => chaveDia(d).slice(0, 7);
export function bolsaDoMes(bolsasAte, d, atual) {
  const mes = chaveMes(d);
  const k = Object.keys(bolsasAte ?? {}).filter(m => m >= mes).sort()[0];
  return k ? Number(bolsasAte[k]) || 0 : atual;
}

// Ajustar a bolsa encerra o mês passado com a antiga. Digitar "2000" chega aqui
// quatro vezes no mesmo mês: só a primeira conta
export function fecharBolsa(bolsasAte, antiga, hoje) {
  const k = chaveMes(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1));
  return { ...bolsasAte, [k]: bolsasAte?.[k] ?? antiga };
}

// Tempo entre a chegada e `ate`, menos a parte do almoço que já passou
export function trabalhadoMs(reg, ate) {
  const entrada = emMs(reg.entrada);
  let ms = Math.max(0, ate - entrada);
  if (reg.almoco) {
    const ini = emMs(reg.almoco);
    const fim = ini + (reg.almocoHoras || 0) * HORA;
    ms -= Math.max(0, Math.min(ate, fim) - Math.max(ini, entrada));
  }
  return Math.max(0, ms);
}

// Saída antes da chegada é erro de digitação (07:00 por 17:00): contar como
// 0h tiraria a meta inteira do saldo sem ninguém perceber
export const saidaAntes = reg => Boolean(vivo(reg)?.entrada && reg.saida && emMs(reg.saida) <= emMs(reg.entrada));

// Dia fechado = tem chegada e saída, nessa ordem
export const fechado = reg => Boolean(vivo(reg)?.entrada && reg.saida) && !saidaAntes(reg);
// Em minutos inteiros, como a meta: um almoço de 35min em horas (0,5833…) e uma
// meta de 5,5h / 5 deixam um resto, e o saldo de um dia exato nunca daria zero
export const trabalhadoDia = reg => Math.round(trabalhadoMs(reg, emMs(reg.saida)) / MINUTO) * MINUTO;
const metaMs = (reg, metaPadrao) => Math.round((reg?.meta ?? metaPadrao) * 60) * MINUTO;

// Quanto um dia entra no saldo: trabalho fechado conta horas e meta; folga só
// a meta; férias, atestado e feriado ficam de fora
export function noSaldo(reg, metaPadrao) {
  if (!vivo(reg)) return null;
  const tipo = tipoDe(reg);
  const meta = metaMs(reg, metaPadrao);
  if (tipo === "folga") return { ms: 0, meta };
  if (tipo !== "trabalho" || !fechado(reg)) return null;
  return { ms: trabalhadoDia(reg), meta };
}

// Saldo da semana (segunda a domingo), parando antes do dia `ate` e pulando
// os dias antes de `de`, se houver
export function semana(segunda, registro, metaPadrao, ate = null, de = null) {
  let ms = 0, meta = 0;
  for (let i = 0; i < 7; i++) {
    const k = chaveDia(somaDias(segunda, i));
    if (ate && k >= ate) break;
    if (de && k < de) continue;
    const c = noSaldo(registro[k], metaPadrao);
    if (c) {
      ms += c.ms;
      meta += c.meta;
    }
  }
  return { ms, meta, saldo: ms - meta };
}

// Saldo de um intervalo [de, ate), usado para compensar semana, mês ou total
export function saldoAte(registro, metaPadrao, ate, de = null) {
  let ms = 0, meta = 0;
  for (const [k, reg] of Object.entries(registro)) {
    if (ate && k >= ate) continue;
    if (de && k < de) continue;
    const c = noSaldo(reg, metaPadrao);
    if (c) {
      ms += c.ms;
      meta += c.meta;
    }
  }
  return { ms, meta, saldo: ms - meta };
}

// Quantas horas por dia útil são precisas para chegar a `alvoMs` até `ate`
export function calcularPlano(registro, agora, metaPadrao, { escopo = "total", alvoMs = 0, ate } = {}, cal = CAL_PADRAO) {
  if (!ate || !/^\d{4}-\d{2}-\d{2}$/.test(ate)) return null;
  const hoje = chaveDia(agora);
  const deSaldo = escopo === "semana" ? chaveDia(inicioDaSemana(agora))
    : escopo === "mes" ? chaveDia(new Date(agora.getFullYear(), agora.getMonth(), 1))
      : null;
  const regHoje = vivo(registro[hoje]);
  const hojeContado = tipoDe(regHoje) !== "trabalho" || fechado(regHoje);
  const saldoAtual = saldoAte(registro, metaPadrao, hojeContado ? chaveDia(somaDias(agora, 1)) : hoje, deSaldo).saldo;
  const inicioContagem = hojeContado ? somaDias(deChave(hoje), 1) : deChave(hoje);
  let dias = 0, folgas = 0, folgasMs = 0;
  for (let d = inicioContagem; chaveDia(d) <= ate; d = somaDias(d, 1)) {
    const k = chaveDia(d);
    const reg = vivo(registro[k]);
    if (!reg && !util(d, registro, cal)) continue;
    const tipo = tipoDe(reg);
    if (tipo === "trabalho") dias++;
    else if (tipo === "folga") {
      folgas++;
      folgasMs += metaMs(reg, metaPadrao);
    }
  }
  const faltaMs = alvoMs - saldoAtual + folgasMs;
  const porDiaMs = dias ? (Math.ceil(faltaMs / dias / MINUTO) * MINUTO || 0) : null;
  return { saldoAtual, dias, folgas, folgasMs, faltaMs, porDiaMs };
}

// Como fechar a meta da semana: `porDia` é o que cada dia de trabalho que
// sobra precisa ter, contando hoje como dia inteiro enquanto não tiver saída.
// `msHoje` é o trabalhado de hoje até agora, que só a tela sabe.
export function ritmoSemana(registro, agora, metaPadrao, msHoje, cal = CAL_PADRAO) {
  const hoje = chaveDia(agora);
  let antes = 0, meta = 0, dias = 0, comHoje = false;
  for (let i = 0; i < 7; i++) {
    const d = somaDias(inicioDaSemana(agora), i);
    const k = chaveDia(d);
    const reg = vivo(registro[k]);
    if (k < hoje) {
      const c = noSaldo(reg, metaPadrao);
      if (c) {
        antes += c.ms;
        meta += c.meta;
      }
      continue;
    }
    // Daqui em diante, fim de semana e feriado só entram se tiverem registro
    const tipo = tipoDe(reg);
    if ((!reg && !util(d, registro, cal)) || !TIPOS[tipo].meta) continue;
    meta += metaMs(reg, metaPadrao);
    if (tipo !== "trabalho") continue;
    if (k === hoje && fechado(reg)) antes += trabalhadoDia(reg);
    else {
      dias++;
      comHoje ||= k === hoje;
    }
  }
  const feito = antes + (comHoje ? msHoje : 0);
  return {
    feito, meta, dias, comHoje,
    falta: Math.max(0, meta - feito),
    porDia: dias ? Math.max(0, meta - antes) / dias : null,
  };
}

// Saldo do mês até agora e onde ele chega no fim do mês se os dias de trabalho
// que faltam seguirem a média dos já fechados. Folga marcada à frente entra
// na conta, porque gasta a meta. `base`: quantos dias fechados fazem a média.
export function projecaoMes(registro, agora, metaPadrao, cal = CAL_PADRAO) {
  const hoje = chaveDia(agora);
  let saldo = 0, sobra = 0, base = 0, restantes = 0, folgas = 0;
  for (let d = new Date(agora.getFullYear(), agora.getMonth(), 1); d.getMonth() === agora.getMonth(); d = somaDias(d, 1)) {
    const k = chaveDia(d);
    const reg = vivo(registro[k]);
    const tipo = tipoDe(reg);
    if (k < hoje || (k === hoje && (tipo !== "trabalho" || fechado(reg)))) {
      const c = noSaldo(reg, metaPadrao);
      if (!c) continue;
      saldo += c.ms - c.meta;
      if (tipo === "trabalho") {
        sobra += c.ms - c.meta;
        base++;
      }
    } else if (reg || util(d, registro, cal)) {
      if (tipo === "trabalho") restantes++;
      else if (tipo === "folga") folgas += metaMs(reg, metaPadrao);
    }
  }
  const media = base ? sobra / base : null;
  return { saldo, base, restantes, media, fim: base ? saldo + media * restantes - folgas : null };
}

// Horário (ms desde a meia-noite) em que se completam `horas` de trabalho,
// empurrado pelo trecho do almoço que cai dentro do expediente
export function saidaPara(reg, horas) {
  const entrada = emMs(reg.entrada);
  let s = entrada + Math.max(0, horas) * HORA;
  if (reg.almoco) {
    const ini = emMs(reg.almoco);
    const ref = Math.max(ini, entrada);
    if (ref < s) s += Math.max(0, ini + (reg.almocoHoras || 0) * HORA - ref);
  }
  return s;
}

// O histórico começa no primeiro dia registrado: antes disso não há o que mostrar
export function inicio(registro, hoje = new Date()) {
  let primeiro = chaveDia(hoje);
  for (const [k, reg] of Object.entries(registro)) if (vivo(reg) && k < primeiro) primeiro = k;
  return primeiro;
}

// Dias que o histórico e o relatório mostram num mês: os dias úteis a partir
// do primeiro registro (os futuros também, para marcar férias), qualquer dia
// com registro e os feriados nacionais em dia de semana
export function diasDoMes(ano, mes, registro, hoje = new Date(), cal = CAL_PADRAO) {
  const primeiro = inicio(registro, hoje);
  const dias = [];
  for (let d = new Date(ano, mes, 1); d.getMonth() === mes; d = somaDias(d, 1)) {
    const k = chaveDia(d);
    const reg = vivo(registro[k]);
    const feriado = cal.feriado(d);
    if (reg) dias.push({ k, reg });
    else if (k < primeiro || cal.fimDeSemana(d)) continue;
    else dias.push(feriado ? { k, feriado } : { k });
  }
  return dias;
}

// ------------------------------------------------------------------ sincronização

// Junta dois objetos campo a campo: fica o valor editado por último. `ta` e
// `tb` guardam a hora (ms) da edição de cada campo; sem esse mapa (dados
// antigos), vale a hora geral `qa`/`qb`. Empate fica com `b`, que é o arquivo.
// Campo apagado (o tipo que volta a ser "trabalho") também tem hora no mapa.
function juntar(a, ta, qa, b, tb, qb) {
  const out = { ...b };
  const t = tb ? { ...tb } : (qb ? Object.fromEntries(Object.keys(b).map(c => [c, qb])) : {});
  let aGanhou = false;
  const quando = (mapa, geral, campo) => (mapa ? mapa[campo] ?? 0 : geral);
  for (const campo of new Set([...Object.keys(a), ...Object.keys(b), ...Object.keys(ta ?? {})])) {
    const qA = quando(ta, qa, campo);
    if (qA <= quando(tb, qb, campo)) continue;
    if (campo in a) out[campo] = a[campo];
    else delete out[campo];
    t[campo] = qA;
    aGanhou = true;
  }
  return { out, t, aGanhou };
}

const semMeta = ({ t, atualizado, ...resto }) => resto;

function mesclarDia(a, b) {
  // Apagar e editar o mesmo dia: vale o que aconteceu por último
  if (a.apagado || b.apagado) {
    const aGanhou = (a.atualizado ?? 0) > (b.atualizado ?? 0);
    return { dia: aGanhou ? a : b, aGanhou };
  }
  const { out, t, aGanhou } = juntar(semMeta(a), a.t, a.atualizado ?? 0, semMeta(b), b.t, b.atualizado ?? 0);
  return { dia: { ...out, t, atualizado: Math.max(a.atualizado ?? 0, b.atualizado ?? 0) }, aGanhou };
}

// Junta a cópia do navegador com a do arquivo. Campo a campo, para que duas
// abas (ou um navegador que ficou sem servidor) mexendo no mesmo dia não
// apaguem a mudança uma da outra. `localGanhou`: o local tinha novidade.
export function mesclar(local, remoto) {
  const registro = { ...(remoto.registro ?? {}) };
  let localGanhou = false;
  for (const [k, reg] of Object.entries(local?.registro ?? {})) {
    if (!registro[k]) {
      registro[k] = reg;
      localGanhou = true;
      continue;
    }
    const { dia, aGanhou } = mesclarDia(reg, registro[k]);
    registro[k] = dia;
    localGanhou ||= aGanhou;
  }
  const campos = juntar(local?.campos ?? {}, local?.camposT, local?.camposAtualizado ?? 0,
    remoto.campos ?? {}, remoto.camposT, remoto.camposAtualizado ?? 0);
  return {
    dados: {
      campos: campos.out,
      camposT: campos.t,
      camposAtualizado: Math.max(local?.camposAtualizado ?? 0, remoto.camposAtualizado ?? 0),
      registro,
    },
    localGanhou: localGanhou || campos.aGanhou,
  };
}

const canon = v => (v && typeof v === "object" && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])]))
  : v);
const mesmoConteudo = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

// Volta o registro ao de um backup sem brigar com a sincronização: todo campo
// de um dia que muda ganha a hora de agora, e o dia que o backup não tinha
// vira lápide. Assim a cópia antiga de outra aba não desfaz a volta. Os
// ajustes ficam como estão. `mudados`: os dias que mudaram, em ordem.
export function restaurar(dados, backup, agora = Date.now()) {
  const registro = { ...dados.registro };
  const mudados = [];
  for (const k of new Set([...Object.keys(registro), ...Object.keys(backup.registro ?? {})])) {
    const atual = vivo(registro[k]);
    const velho = vivo(backup.registro?.[k]);
    if (!velho) {
      if (atual) {
        registro[k] = { apagado: true, atualizado: agora };
        mudados.push(k);
      }
      continue;
    }
    const conteudo = semMeta(velho);
    if (atual && mesmoConteudo(semMeta(atual), conteudo)) continue;
    // Inclui os campos que só o atual tem, para a ausência deles também ganhar
    const t = {};
    for (const c of [...Object.keys(conteudo), ...Object.keys(atual ?? {}), ...Object.keys(atual?.t ?? {})]) t[c] = agora;
    delete t.t;
    delete t.atualizado;
    registro[k] = { ...conteudo, t, atualizado: agora };
    mudados.push(k);
  }
  return { dados: { ...dados, registro }, mudados: mudados.sort() };
}

// Lê um arquivo exportado (ou um backup). É a única porta de entrada de dados
// de fora: um valor que derruba as contas derrubaria toda tela, e o servidor
// guardaria o erro. Os limites só barram o que estoura: o que a tela de ajustes
// aceita digitar tem de voltar do próprio arquivo.
const objeto = v => v !== null && typeof v === "object" && !Array.isArray(v);
const HORARIO = /^([01]\d|2[0-3]):[0-5]\d$/;

const ehTexto = v => typeof v === "string";
const horario = v => ehTexto(v) && (v === "" || HORARIO.test(v));
const numeroEm = max => v => ehTexto(v) && (v === "" || (v.trim() !== "" && Number(v) >= 0 && Number(v) <= max));
const moeda = v => ehTexto(v) && /^([A-Za-z]{3})?$/.test(v);
const horas = v => typeof v === "number" && v >= 0 && v <= MAX_HORAS;
const marca = v => v === undefined || Number.isFinite(v);
const marcas = m => m === undefined || (objeto(m) && Object.values(m).every(Number.isFinite));

// Ajuste fora da tabela (nome, tema, o `pais` que saiu do app...) só precisa ser texto
const AJUSTES = {
  horasSemana: numeroEm(MAX_HORAS),
  almocoHoras: numeroEm(MAX_HORAS),
  salario: numeroEm(MAX_BOLSA),
  entrada: horario,
  almoco: horario,
  moeda,
  moedaBolsa: moeda,
  idioma: v => ehTexto(v) && /^[a-z]{2}$/.test(v), // idioma que saiu do app cai em português
  bolsasAte: v => objeto(v) && Object.entries(v).every(([m, b]) => /^\d{4}-\d{2}$/.test(m) && numeroEm(MAX_BOLSA)(b)),
};

export function lerCopia(texto) {
  const recusa = motivo => { throw new Error(motivo); };
  const copia = JSON.parse(texto);
  if (!objeto(copia) || !objeto(copia.registro)) recusa("sem registro");
  // Sem ajustes, substituir apagaria todos; o app sempre grava ao menos o idioma
  if (!objeto(copia.campos) || !Object.keys(copia.campos).length) recusa("sem ajustes");
  if (!marcas(copia.camposT) || !marca(copia.camposAtualizado)) recusa("hora de edição inválida");
  for (const [k, reg] of Object.entries(copia.registro)) {
    // Um dia perdido em outra década faria o histórico e as contas começarem lá
    if (!/^20[2-9]\d-/.test(k) || chaveDia(deChave(k)) !== k) recusa(`dia inválido: ${k}`);
    if (!objeto(reg)) recusa(`${k}: não é um dia`);
    if (!marcas(reg.t) || !marca(reg.atualizado)) recusa(`${k}: hora de edição inválida`);
    for (const c of ["entrada", "almoco", "saida"]) {
      if (reg[c] !== undefined && !horario(reg[c])) recusa(`${k}: ${c} inválido`);
    }
    if (reg.meta !== undefined && !horas(reg.meta)) recusa(`${k}: meta inválida`);
    if (reg.almocoHoras !== undefined && !horas(reg.almocoHoras)) recusa(`${k}: almocoHoras inválido`);
    if (reg.almoco && reg.almocoHoras === undefined) recusa(`${k}: almoço sem duração`);
    if (reg.tipo && !Object.hasOwn(TIPOS, reg.tipo)) recusa(`${k}: tipo desconhecido`);
  }
  for (const [c, v] of Object.entries(copia.campos)) {
    if (!(Object.hasOwn(AJUSTES, c) ? AJUSTES[c] : ehTexto)(v)) recusa(`ajuste inválido: ${c}`);
  }
  return copia;
}

// Edição do futuro (relógio adiantado na máquina do arquivo) venceria tudo o
// que for digitado aqui até o relógio chegar lá
const ateAgora = (mapa, agora) => Object.fromEntries(Object.entries(mapa).map(([c, q]) => [c, Math.min(q, agora)]));
function semFuturo(copia, agora) {
  const registro = {};
  for (const [k, reg] of Object.entries(copia.registro)) {
    registro[k] = { ...reg, atualizado: Math.min(reg.atualizado ?? 0, agora), ...(reg.t && { t: ateAgora(reg.t, agora) }) };
  }
  return { ...copia, registro, camposAtualizado: Math.min(copia.camposAtualizado ?? 0, agora),
    ...(copia.camposT && { camposT: ateAgora(copia.camposT, agora) }) };
}

// O que só o arquivo tem entra, salvo se uma hora aqui disser que foi tirado.
// Ganha a hora de agora: sem ela, a próxima junção tiraria de novo. Diz se entrou algo.
function completar(juntos, t, arquivo, horasAqui, agora) {
  const novos = Object.keys(arquivo).filter(c => !(c in juntos) && !horasAqui?.[c]);
  for (const c of novos) {
    juntos[c] = arquivo[c];
    t[c] = agora;
  }
  return novos.length > 0;
}

const MODOS_IMPORTAR = {
  // Fica igual ao arquivo, ajustes inclusive. Todo ajuste ganha a hora de agora,
  // para um que o arquivo não tem também vencer a cópia velha de outra aba.
  substituir(dados, copia, agora) {
    const camposT = {};
    for (const c of new Set([...Object.keys(dados.campos ?? {}), ...Object.keys(dados.camposT ?? {}), ...Object.keys(copia.campos)])) camposT[c] = agora;
    return { ...restaurar(dados, copia, agora).dados, campos: { ...copia.campos }, camposT, camposAtualizado: agora };
  },
  // Campo a campo, vale a edição mais recente. No empate fica o que está aqui:
  // é o contrário da sincronização, em que o arquivo do servidor é a verdade.
  juntar(dados, bruta, agora) {
    const copia = semFuturo(bruta, agora);
    const juntos = mesclar(copia, dados).dados;
    for (const [k, reg] of Object.entries(copia.registro)) {
      const aqui = vivo(dados.registro[k]);
      const dia = juntos.registro[k];
      if (!aqui || !vivo(reg) || !vivo(dia)) continue;
      if (completar(dia, dia.t, semMeta(reg), aqui.t, agora)) dia.atualizado = agora;
    }
    if (completar(juntos.campos, juntos.camposT, copia.campos, dados.camposT, agora)) juntos.camposAtualizado = agora;
    return { ...dados, ...juntos };
  },
};

// `mudados`: os dias que ficam, novos ou diferentes. `saem`: os que deixam de
// existir. `ajustesMudam`: os ajustes não ficam como estavam. Tudo em ordem.
export function importar(dados, copia, modo, agora = Date.now()) {
  const novos = MODOS_IMPORTAR[modo](dados, copia, agora);
  const mudados = [];
  const saem = [];
  for (const k of [...new Set([...Object.keys(dados.registro), ...Object.keys(novos.registro)])].sort()) {
    const antes = vivo(dados.registro[k]);
    const depois = vivo(novos.registro[k]);
    if (antes && !depois) saem.push(k);
    else if (depois && (!antes || !mesmoConteudo(semMeta(antes), semMeta(depois)))) mudados.push(k);
  }
  return { dados: novos, mudados, saem, ajustesMudam: !mesmoConteudo(dados.campos ?? {}, novos.campos ?? {}) };
}

// A volta é datada logo depois da importação (`quando`): vence a cópia importada
// de outra aba e perde de quem editou depois, então essas edições ficam.
export function desfazerImportacao(dados, antes, depois, quando) {
  return { ...dados, ...mesclar(dados, importar(depois, antes, "substituir", quando + 1).dados).dados };
}

// ------------------------------------------------------------------ relatório

export function linhasDoMes(ano, mes, registro, metaPadrao, hoje = new Date(), cal = CAL_PADRAO) {
  const ultimo = chaveDia(hoje);
  return diasDoMes(ano, mes, registro, hoje, cal).map(({ k, reg, feriado }) => {
    // Folga marcada à frente só entra no saldo quando o dia chega
    const conta = k > ultimo ? null : noSaldo(reg, metaPadrao);
    const tipo = feriado ? "feriado" : tipoDe(reg);
    const trabalho = tipo === "trabalho";
    return {
      k,
      tipo,
      feriado: feriado ?? null,
      entrada: trabalho ? (reg?.entrada ?? "") : "",
      almoco: trabalho ? (reg?.almoco ?? "") : "",
      almocoHoras: trabalho && reg?.almoco ? Number(reg.almocoHoras) || 0 : 0,
      saida: trabalho ? (reg?.saida ?? "") : "",
      trabalhado: conta?.ms ?? null,
      meta: conta?.meta ?? null,
    };
  });
}

export function totaisDoMes(linhas) {
  const t = { trabalhado: 0, meta: 0, diasTrabalhados: 0, porTipo: {} };
  for (const l of linhas) {
    if (l.trabalhado != null) t.trabalhado += l.trabalhado;
    if (l.meta != null) t.meta += l.meta;
    if (l.tipo === "trabalho" && l.trabalhado != null) t.diasTrabalhados++;
    if (l.tipo !== "trabalho" && !l.feriado) t.porTipo[l.tipo] = (t.porTipo[l.tipo] ?? 0) + 1;
  }
  t.saldo = t.trabalhado - t.meta;
  return t;
}

// O CSV em português: ";" e vírgula decimal, que é como o LibreOffice e o
// Excel em português abrem certo. O inglês passa o seu.
export const CSV_PT = {
  cab: ["data", "dia_semana", "tipo", "chegada", "almoco_inicio", "almoco_horas", "saida",
    "horas_trabalhadas", "meta_horas"],
  diaSemana: k => DIAS[deChave(k).getDay()],
  tipo: t => TIPOS[t].nome,
  decimal: ",",
};

// Com vírgula decimal, o separador é ";" (senão a planilha parte os números);
// com ponto, ",". O BOM faz o Excel ler UTF-8.
export function csvDoMes(linhas, o = CSV_PT) {
  const sep = o.decimal === "," ? ";" : ",";
  const decimal = n => n.toFixed(2).replace(".", o.decimal);
  const celula = v => (new RegExp(`[${sep}"\r\n]`).test(v) ? `"${v.replaceAll('"', '""')}"` : v);
  const horas = ms => (ms == null ? "" : decimal(ms / HORA));
  const corpo = linhas.map(l => [
    l.k, o.diaSemana(l.k), l.feriado ?? o.tipo(l.tipo), l.entrada, l.almoco,
    l.almoco ? decimal(l.almocoHoras) : "", l.saida, horas(l.trabalhado), horas(l.meta),
  ]);
  return "﻿" + [o.cab, ...corpo].map(c => c.map(celula).join(sep)).join("\r\n") + "\r\n";
}

// ------------------------------------------------------------------ estatísticas

// As semanas de `de` até `fim` (datas), mais antiga primeiro. As das pontas
// só somam os dias do período, e a primeira começa (`data`) em `de`.
export function semanasAte(de, fim, registro, metaPadrao) {
  const primeiro = chaveDia(de);
  const amanha = chaveDia(somaDias(fim, 1));
  const semanas = [];
  for (let s = inicioDaSemana(de); s <= fim; s = somaDias(s, 7)) {
    const data = s < de ? de : s;
    const r = semana(s, registro, metaPadrao, amanha, primeiro);
    if ((data.getDay() === 0 || data.getDay() === 6) && !r.ms && !r.meta) continue;
    semanas.push({ data, ...r });
  }
  return semanas;
}

// Os dias de `de` até `fim` (datas) que entram no saldo, mais antigo primeiro
export function diasAte(de, fim, registro, metaPadrao) {
  const ate = chaveDia(fim);
  const dias = [];
  for (let d = de; chaveDia(d) <= ate; d = somaDias(d, 1)) {
    const c = noSaldo(registro[chaveDia(d)], metaPadrao);
    if (c) dias.push({ data: d, ...c, saldo: c.ms - c.meta });
  }
  return dias;
}

// Dias de trabalho fechados entre `de` e `ate` (chaves, inclusive)
export function diasFechados(registro, de, ate) {
  return Object.keys(registro)
    .filter(k => k >= de && k <= ate && tipoDe(registro[k]) === "trabalho" && fechado(registro[k]))
    .sort()
    .map(k => {
      const reg = registro[k];
      const almoco = reg.almoco ? { ini: emMs(reg.almoco), fim: emMs(reg.almoco) + (reg.almocoHoras || 0) * HORA } : null;
      return { k, entrada: emMs(reg.entrada), saida: emMs(reg.saida), almoco, ms: trabalhadoDia(reg) };
    });
}

const media = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function resumoPeriodo(registro, de, hoje, bolsaDe, metaPadrao, cal = CAL_PADRAO, ateHoje = true) {
  const ate = chaveDia(hoje);
  // Antes do primeiro registro a bolsa não conta: inflaria o valor da hora
  de = de > inicio(registro, hoje) ? de : inicio(registro, hoje);
  const dias = diasFechados(registro, de, ate);
  let saldo = 0;
  let bolsa = 0;
  let folgas = 0;
  for (let d = deChave(de); chaveDia(d) <= ate; d = somaDias(d, 1)) {
    const k = chaveDia(d);
    // Trabalho de hoje ainda aberto: a bolsa do dia sem as horas inflaria o
    // valor da hora. Folga, férias e afins de hoje já estão completos.
    if (ateHoje && k === ate && tipoDe(registro[k]) === "trabalho" && !fechado(registro[k])) break;
    const c = noSaldo(registro[k], metaPadrao);
    if (c) saldo += c.ms - c.meta;
    if (c && tipoDe(registro[k]) === "folga") folgas++;
    if (util(d, registro, cal)) bolsa += valorDia(d, bolsaDe(d), registro, cal);
  }
  const horas = dias.reduce((a, d) => a + d.ms, 0);
  // Os dias do saldo são os trabalhados e as folgas: o dia em que não se foi
  // entra na média com 0h, senão a média passa da meta com o saldo negativo
  const previstos = dias.length + folgas;
  return {
    dias: dias.length,
    folgas,
    horas,
    meta: horas - saldo,
    mediaDia: previstos ? horas / previstos : null,
    chegada: media(dias.map(d => d.entrada)),
    saida: media(dias.map(d => d.saida)),
    saldo,
    porHora: horas ? bolsa / (horas / HORA) : null,
  };
}
