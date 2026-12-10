// src/lib/paciente.js
// Estado global do paciente da consulta atual (peso, idade, IG) — external
// store no MESMO padrão de src/lib/favoritos.js (cache em memória + Set de
// ouvintes + useSyncExternalStore), MAS persistido em sessionStorage: dado de
// paciente NÃO deve sobreviver ao fechamento do app (some ao encerrar a aba).
//
// Todos os acessos a sessionStorage são guardados (typeof) e em try/catch:
// em ambiente de teste (node) não há sessionStorage, e no navegador o
// armazenamento pode estar cheio/indisponível — nada disso pode quebrar a UI.

import { useState, useSyncExternalStore } from "react";
import { dataExiste } from "./data.js";

const KEY = "pedhub-paciente";

// Estado vazio canônico. idadeUnidade nasce em "meses" (uso pediátrico mais
// comum); o RN em dias troca para "dias" na barra.
export const VAZIO = Object.freeze({
  peso: "",            // string como o médico digitou ("2,5" ou "2.5")
  idadeValor: "",      // string
  idadeUnidade: "meses", // "meses" | "dias"
  igSemanas: "",       // string
  igDias: "",          // string
  dataNascimento: "",  // string opcional (dd/mm/aaaa) — não deriva nada sozinha
  horaNascimento: "",  // string opcional (HH:mm) — junto com dataNascimento,
                        // permite que módulos específicos (ex: neonatologia-3,
                        // icterícia) calculem idade em horas quando necessário.
                        // A lib em si não deriva nada disso automaticamente —
                        // cada módulo decide se/como usar.
});

// Constantes clínicas REUSADAS de src/modulos/idade-gestacional.jsx (fonte da
// verdade). Não são valores novos — replicados aqui porque uma lib do App.jsx
// não pode importar um módulo lazy, e a spec do T1 proíbe tocar em src/modulos/.
const DIAS_POR_MES = 30.4375;  // idade-gestacional.jsx (fmtMesesDias)
const TERMO_DIAS = 280;        // 40 semanas — idade-gestacional.jsx (calcularIdadesPMA)
const LIMITE_CORRIGIR_DIAS = 24 * DIAS_POR_MES; // corrige até 24 meses (SBP/AAP)

/* ─── Helpers puros (testáveis, sem React nem storage) ─────────────────────── */

// Número em decimal-BR → Number finito, ou null. Regra 5 do CLAUDE.md.
function parseNum(valor) {
  if (valor === null || valor === undefined) return null;
  const s = String(valor).trim().replace(",", ".");
  if (s === "") return null;
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

// Peso em kg: só aceita positivo. 0, negativo, vazio, texto → null (nunca NaN).
export function parsePesoKg(valor) {
  const n = parseNum(valor);
  return n !== null && n > 0 ? n : null;
}

export function mesesParaDias(meses) {
  return meses * DIAS_POR_MES;
}

// Idade cronológica em dias a partir do valor + unidade. Inválido/negativo → null.
export function calcCronoDias({ idadeValor, idadeUnidade } = {}) {
  const n = parseNum(idadeValor);
  if (n === null || n < 0) return null;
  return idadeUnidade === "dias" ? n : mesesParaDias(n);
}

// Idade corrigida (derivada, não armazenada). Mesma conta de calcularIdadesPMA:
// corrigidaDias = pmaDias − 280 = cronoDias − (280 − gaNascDias).
// Só é aplicável para prematuro (IG < 37 sem) e idade cronológica < 24 meses.
export function calcIdadeCorrigida({ igSemanas, igDias, idadeValor, idadeUnidade } = {}) {
  const cronoDias = calcCronoDias({ idadeValor, idadeUnidade });
  const sem = parseNum(igSemanas);
  const dia = parseNum(igDias) ?? 0;

  const naoAplicavel = { aplicavel: false, corrigidaDias: null };
  if (cronoDias === null || sem === null || sem < 0 || dia < 0) return naoAplicavel;
  if (sem >= 37) return naoAplicavel;                 // só prematuro
  if (cronoDias >= LIMITE_CORRIGIR_DIAS) return naoAplicavel; // até 24 meses

  const gaNascDias = sem * 7 + dia;
  const corrigidaDias = cronoDias - (TERMO_DIAS - gaNascDias);
  return { aplicavel: true, corrigidaDias };
}

// Estado sem nenhum campo preenchido? (idadeUnidade sozinho não conta.)
export function pacienteVazio(e) {
  if (!e) return true;
  const preenchido = (v) => v !== null && v !== undefined && String(v).trim() !== "";
  return !(
    preenchido(e.peso) ||
    preenchido(e.idadeValor) ||
    preenchido(e.igSemanas) ||
    preenchido(e.igDias) ||
    preenchido(e.dataNascimento) ||
    preenchido(e.horaNascimento)
  );
}

/* ─── External store (espelha favoritos.js) ────────────────────────────────── */

function lerBruto() {
  try {
    if (typeof sessionStorage === "undefined") return null;
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function carregar() {
  try {
    const bruto = lerBruto();
    if (!bruto) return { ...VAZIO };
    const obj = JSON.parse(bruto);
    if (!obj || typeof obj !== "object") return { ...VAZIO };
    return { ...VAZIO, ...obj };
  } catch {
    return { ...VAZIO };
  }
}

let cache = carregar();
const ouvintes = new Set();

function persistir(estado) {
  try {
    if (typeof sessionStorage === "undefined") return;
    if (pacienteVazio(estado)) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, JSON.stringify(estado));
  } catch {
    /* ignora (armazenamento cheio/indisponível) */
  }
}

function salvar(proximo) {
  cache = { ...VAZIO, ...proximo }; // nova referência a cada mudança → re-render
  persistir(cache);
  ouvintes.forEach((fn) => fn());
}

/* Mescla campos parciais no estado atual. Ex.: setPaciente({ peso: "3,2" }). */
export function setPaciente(patch) {
  salvar({ ...cache, ...patch });
}

/* Zera o paciente (botão "limpar paciente"). */
export function limparPaciente() {
  salvar({ ...VAZIO });
}

function subscrever(fn) {
  ouvintes.add(fn);
  return () => ouvintes.delete(fn);
}

const getSnapshot = () => cache;

// Sync entre abas/instâncias do PWA. sessionStorage raramente é compartilhado
// entre abas, mas mantemos o ouvinte por paridade com favoritos.js e para o
// caso de contextos que o compartilham (aba duplicada).
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    if (typeof sessionStorage !== "undefined" && e.storageArea !== sessionStorage) return;
    try {
      cache = e.newValue ? { ...VAZIO, ...JSON.parse(e.newValue) } : { ...VAZIO };
    } catch {
      cache = { ...VAZIO };
    }
    ouvintes.forEach((fn) => fn());
  });
}

/* Hook reativo: devolve o estado do paciente. */
export function usePaciente() {
  return useSyncExternalStore(subscrever, getSnapshot, getSnapshot);
}

/* ─── Peso da barra → campo de peso dos módulos ────────────────────────────── */

// Texto que vai para o campo de peso de um módulo a partir do peso da barra
// (sempre em kg). `unidade` é a do CAMPO de destino: "kg" ou "g". Sem peso
// válido na barra → "" (campo fica vazio, como sempre foi).
export function pesoParaCampo(pesoBarra, unidade = "kg") {
  const kg = parsePesoKg(pesoBarra);
  if (kg === null) return "";
  if (unidade === "g") return String(Math.round(kg * 1000));
  return String(kg).replace(".", ",");
}

/* Estado de um campo de PESO ATUAL que nasce com o peso da barra do paciente.
   Uso (troca direta do useState do módulo):
     const [peso, setPeso, pesoDaBarra] = useCampoPeso();      // campo em kg
     const [pesoG, setPesoG, pesoDaBarra] = useCampoPeso("g"); // campo em gramas
   - Enquanto o médico não digitar no campo, ele acompanha a barra (inclusive
     se o peso for alterado ou limpo lá).
   - Digitou no campo (ou apagou) → vale o que foi digitado; a barra não
     sobrescreve mais.
   - `pesoDaBarra` = true quando o valor mostrado veio da barra — os módulos
     exibem <OrigemPeso /> para deixar a origem visível.
   Só para campos de peso ATUAL. Peso de nascimento é outro dado: não usar. */
export function useCampoPeso(unidade = "kg") {
  const paciente = usePaciente();
  const [digitado, setDigitado] = useState(null); // null = ainda não mexeu no campo
  const daBarra = pesoParaCampo(paciente.peso, unidade);
  const valor = digitado === null ? daBarra : digitado;
  return [valor, setDigitado, digitado === null && daBarra !== ""];
}

/* ─── IG da barra → campos de IG dos módulos ───────────────────────────────── */
//
// A IG da barra é a IG AO NASCER (é a partir dela que a barra deriva a idade
// corrigida). Só vai para os módulos quando é plausível: semanas inteiras de
// 20 a 44 e dias inteiros de 0 a 6 (dias vazio = 0). Fora disso → null, e o
// campo do módulo fica como sempre foi (vazio/padrão).
export function igDaBarra(p) {
  const sem = parseNum(p?.igSemanas);
  if (sem === null || !Number.isInteger(sem) || sem < 20 || sem > 44) return null;
  const d = parseNum(p?.igDias);
  const dias = d === null ? 0 : d;
  if (!Number.isInteger(dias) || dias < 0 || dias > 6) return null;
  return { semanas: sem, dias };
}

// Data de nascimento da barra só quando completa (dd/mm/aaaa) — a barra grava
// no blur e pode ter ficado pela metade. A validação da data segue no módulo.
export function dnCompletaDaBarra(p) {
  const dn = String(p?.dataNascimento ?? "").trim();
  return /^\d{2}\/\d{2}\/\d{4}$/.test(dn) ? dn : null;
}

// Mesma DN em ISO (aaaa-mm-dd), para campos <input type="date">. Data que não
// existe no calendário (31/02) → null.
export function dnIsoDaBarra(p) {
  const dn = dnCompletaDaBarra(p);
  if (!dn) return null;
  const [d, m, a] = dn.split("/").map(Number);
  if (!dataExiste(d, m, a)) return null;
  return `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

// Idade pós-menstrual (IG ao nascer + idade cronológica, em dias completos).
// Precisa de IG e idade preenchidas na barra; senão null.
export function pmaDaBarra(p) {
  const ig = igDaBarra(p);
  const crono = calcCronoDias(p ?? {});
  if (!ig || crono === null) return null;
  const total = ig.semanas * 7 + ig.dias + Math.floor(crono);
  return { semanas: Math.floor(total / 7), dias: total % 7, totalDias: total };
}

/* Campo de IG AO NASCER (semanas + dias) que nasce com a IG da barra.
   Uso:
     const [igSem, setIgSem, igDias, setIgDias, igDaBarra] = useCampoIG();
   - `sem` / `dias` (opcionais) formatam o valor que vai para o campo — ex.:
     select com faixa "< 24" e "≥ 40". `padraoDias` = valor do campo de dias
     quando não há IG na barra (padrão "").
   - Semanas e dias andam JUNTOS: mexeu em qualquer um dos dois no módulo,
     os dois passam a valer o que está no módulo (nunca semanas digitadas
     com dias vindos da barra).
   - Último item = true quando os valores mostrados vieram da barra. */
export function useCampoIG({ sem: fSem = String, dias: fDias = String, padraoDias = "" } = {}) {
  const paciente = usePaciente();
  const [local, setLocal] = useState(null); // null = ainda não mexeu nos campos
  const deBarra = (snap) => {
    const ig = igDaBarra(snap);
    return ig ? { sem: fSem(ig.semanas), dias: fDias(ig.dias) } : null;
  };
  const barra = deBarra(paciente);
  const atual = local ?? barra ?? { sem: "", dias: padraoDias };
  const base = (prev) => prev ?? deBarra(getSnapshot()) ?? { sem: "", dias: padraoDias };
  const setSem = (v) => setLocal((prev) => ({ ...base(prev), sem: v }));
  const setDias = (v) => setLocal((prev) => ({ ...base(prev), dias: v }));
  return [atual.sem, setSem, atual.dias, setDias, local === null && barra !== null];
}

/* Campo genérico que nasce com um dado DERIVADO da barra (data de nascimento,
   faixa de IG, IG ≤ 32 sim/não, idade pós-menstrual…). Mesmo contrato de
   useCampoPeso: enquanto o médico não mexer no campo, ele acompanha a barra;
   mexeu → vale o do módulo.
     const [valor, setValor, daBarra] = useCampoDaBarra((p) => …, padrao);
   `derivar(paciente)` devolve o valor para o campo, ou null/"" quando a barra
   não tem o dado (aí vale `padrao`). */
const SEM_EDICAO = Symbol("sem-edicao");
export function useCampoDaBarra(derivar, padrao = "") {
  const paciente = usePaciente();
  const [local, setLocal] = useState(SEM_EDICAO);
  const doSnap = (snap) => {
    const v = derivar(snap);
    return v === null || v === undefined || v === "" ? null : v;
  };
  const derivado = doSnap(paciente);
  const valor = local !== SEM_EDICAO ? local : derivado ?? padrao;
  const set = (v) =>
    setLocal((prev) => {
      if (typeof v !== "function") return v;
      const anterior = prev !== SEM_EDICAO ? prev : doSnap(getSnapshot()) ?? padrao;
      return v(anterior);
    });
  return [valor, set, local === SEM_EDICAO && derivado !== null];
}
