// src/modulos/canguru.jsx
/* eslint-disable react-refresh/only-export-components -- exporta o motor de cálculo (calcular, finalDose) para testes unitários */
/**
 * canguru.jsx — PedHub
 * UCIN Canguru · Prescrição e Receituário Neonatal
 * Ref: ESPGHAN 2022 (nutrição enteral do pré-termo) · SBP 2024 (Manual de
 *      Seguimento do RN de Alto Risco) · NeoFax 2023 · rótulo do fabricante (FM85)
 */

import { useState } from 'react';
import AvisoSanidade from "../components/AvisoSanidade";
import BotaoCopiar from "../components/BotaoCopiar";
import RodapeModulo from "../components/RodapeModulo";
import { avisoPesoG } from "../lib/sanity";
import { montarTextoConduta } from "../lib/exportarTexto";
import {
  Scale, Calendar, Droplets, Pill,
  Printer, AlertTriangle, CheckCircle,
  Info, ClipboardList, RefreshCw, Clock,
} from 'lucide-react';
import { fmtBR, limparDecimal } from '../lib/numero';
import { useCampoPeso, useCampoIG, useCampoDaBarra, dnIsoDaBarra } from '../lib/paciente';
import OrigemPeso from '../components/OrigemPeso';

/* ── Paleta ── */
const COR = {
  prim:  '#10B981',
  dark:  '#065F46',
  mid:   '#047857',
  lite:  '#D1FAE5',
  fundo: "var(--tint-green)",
  card:  "var(--surface)",   // moldura neutra em token de tema (claro/escuro)
  borda: 'rgba(16,185,129,0.4)', // verde translúcido: ~#A7F3D0 sobre branco, suave sobre superfície escura
  texto: "var(--text)",
  txVerde: "var(--tx-green)", // texto verde que inverte de tom por tema
  liteBg: "var(--tint-green)", // fundo verde suave que acompanha o tema
  det:   "var(--text-2)",
  muted: "var(--muted)",
  warn:  '#D97706',
  warnL: "var(--tint-amber)",
  ok:    '#16A34A',
  okL:   "var(--tint-green)",
  err:   '#DC2626',
  errL:  "var(--tint-red)",
  roxo:  '#7C3AED',
  roxoL: "var(--tint-purple)",
  slate: "var(--muted)",
  slateL:"var(--tint-slate)",
};
const R = '12px', RS = '8px';

/* ── Constantes clínicas ── */
const LM_100 = { kcal: 67, prot: 1.2, p: 14,  zn: 0.15, vitD: 2  };

/* FM85 (Nestlé) — valores POR GRAMA; 1 sachê = 1 g (rótulo do fabricante).
   Fortificação padrão do fabricante: 1 g para cada 25 mL de leite materno
   (4 g/100 mL), atingida de forma gradual. A quantidade diária de FM85 é
   DERIVADA do volume de leite — nunca um número solto de sachês:
     plena  = 1 g/25 mL (4 g/100 mL)   ·   meia = 1 g/50 mL (2 g/100 mL)
     manual = o médico informa os sachês/dia e o módulo mostra a concentração
              resultante (avisa acima de 4 g/100 mL, padrão máximo do rótulo). */
const FM85   = { kcal: 4.3,prot: 0.36,p: 11,  zn: 0.24, vitD: 35 };
export const FM85_MODOS = {
  plena:  { key: 'plena',  btn: 'Plena',  det: '1 g/25 mL',  g100: 4, mlPorG: 25 },
  meia:   { key: 'meia',   btn: 'Meia',   det: '1 g/50 mL',  g100: 2, mlPorG: 50 },
  manual: { key: 'manual', btn: 'Manual', det: 'sachês/dia', g100: null, mlPorG: null },
};
export const FM85_G100_MAX = 4;   // g/100 mL — concentração padrão máxima do rótulo
const FM85_TOL = 0.05;            // tolerância de arredondamento na comparação com o máximo

/* Fosfato tricálcico 12,9% — 1 mL = 25 mg P + 50 mg Ca (mesma composição de
   referência do módulo Seguimento do Prematuro de Risco, dono do tema DMO).
   Decisão do responsável médico (20/12/2026): o cálcio NÃO entra na conta —
   ele já vai indiretamente pelo cálculo do fósforo. O módulo só informa
   quanto cálcio acompanha o fosfato prescrito; não soma o cálcio da dieta. */
const FOS_P_ML   = 25;
const FOS_CA_ML  = 50;

/* Faixas de referência de energia e proteína — ESPGHAN 2022 (Embleton et al.,
   J Pediatr Gastroenterol Nutr 2023;76:248-268), RNPT em crescimento com
   PN < 1.800 g: energia 115–140 kcal/kg/dia (acima de 140 só se o crescimento
   estiver abaixo do esperado, sem passar de 160); proteína 3,5–4,0 g/kg/dia
   (até 4,5 se o crescimento for lento). O módulo só COMPARA e sinaliza — não
   altera nenhuma dose. A comparação é exibida para pré-termo com PN < 1.800 g
   até 40 semanas de IGPM (as faixas descrevem a fase de crescimento do
   pré-termo, não o lactente após o termo). */
export const REF_ENTERAL = {
  kcal: { min: 115, max: 140, teto: 160 },
  prot: { min: 3.5, max: 4.0, teto: 4.5 },
};
const REF_PN_MAX_G   = 1800;
const REF_IGPM_MAX   = 40;

/* Zinco — teto do Manual SBP 2024 (sulfato de zinco 0,5–1 mg/kg/dia, de 36
   semanas até 6 meses de idade corrigida, máximo de 5 mg/dia).
   Decisão do responsável médico (20/12/2026): a dose sugerida segue a regra
   do protocolo (2 ou 1 mg/kg/dia menos o zinco da dieta) e PARA em 5 mg/dia.
   Se o médico editar a dose para acima do teto, o módulo só avisa. */
export const ZN_TETO_MG_DIA = 5;

/* Situa um valor numa faixa de referência { min, max, teto }. */
export function situarNaFaixa(valor, { min, max, teto }) {
  if (valor < min)   return 'abaixo';
  if (valor <= max)  return 'na-faixa';
  if (valor <= teto) return 'acima';
  return 'acima-teto';
}

const FORMULAS = {
  aptamil:     { nome: 'Aptamil Premium 1', kcal: 67, prot: 1.2, p: 38, zn: 0.59, vitD: 44 },
  nan_comfor:  { nome: 'NAN Comfor 1',      kcal: 67, prot: 1.2, p: 22, zn: 0.76, vitD: 52 },
  nan_supreme: { nome: 'NAN Supreme 1',     kcal: 67, prot: 1.2, p: 25, zn: 0.68, vitD: 36 },
  alfamino:    { nome: 'Alfamino',          kcal: 66, prot: 1.8, p: 48, zn: 0.66, vitD: 40 },
  pregomin:    { nome: 'Pregomin Pepti',    kcal: 66, prot: 1.8, p: 28, zn: 0.50, vitD: 44 },
};

/* ── Apresentações de Ferro ──
   Sulfato Ferroso: 1,25 mg Fe/gota (padrão institucional, referência SBP/NeoFax)
   Neutrofer (glicinato férrico): 250 mg/mL do complexo = 50 mg Fe III/mL = 2,5 mg Fe/gota (bula do fabricante)
   Myrafer (ferripolimaltose): 400 mg ferripolimaltose/mL = 100 mg Fe elementar/mL = 5 mg Fe/gota (bula do fabricante)
   Neutrofer e Myrafer NÃO são sulfato ferroso — são alternativas usadas em caso de
   intolerância gastrointestinal, com teor de ferro elementar equivalente na dose. */
const FERRO_PRODUTOS = {
  sulfato:   { key: 'sulfato',   btn: 'Sulfato Ferroso', nome: 'Sulfato Ferroso',
               sal: 'sulfato ferroso',   mgGota: 1.25, alternativa: false },
  neutrofer: { key: 'neutrofer', btn: 'Neutrofer',       nome: 'Neutrofer',
               sal: 'glicinato férrico', mgGota: 2.5,  alternativa: true  },
  myrafer:   { key: 'myrafer',   btn: 'Myrafer',         nome: 'Myrafer',
               sal: 'ferripolimaltose',  mgGota: 5,    alternativa: true  },
};

/* ── Apresentações de Zinco ──
   Padrão: solução 5 mg/mL (referência do protocolo institucional)
   Biozinc: 2 mg/0,5 mL = 4 mg/mL, gluconato de zinco (bula do fabricante)
   Unizinco: 4 mg/mL, sulfato de zinco heptaidratado 17,6 mg/mL (bula do fabricante) */
const ZINCO_PRODUTOS = {
  padrao:   { key: 'padrao',   btn: 'Padrão 5 mg/mL', nome: 'Zinco solução padrão',
              sal: 'sulfato de zinco 5 mg/mL',   mgMl: 5 },
  biozinc:  { key: 'biozinc',  btn: 'Biozinc',        nome: 'Biozinc',
              sal: 'gluconato de zinco 4 mg/mL', mgMl: 4 },
  unizinco: { key: 'unizinco', btn: 'Unizinco',       nome: 'Unizinco',
              sal: 'sulfato de zinco 4 mg/mL',   mgMl: 4 },
};

/* ── Apresentações de Polivitamínico (vitamínico puro, sem minerais) ──
   Regime prescrito padrão: 6 gotas VO 12/12h (12 gotas/dia) para ambas as marcas —
   só a concentração de vitamina D por gota muda o aporte final.
   Growvit BB (Cifarma): 5 mcg colecalciferol / 6 gotas (0,25 mL) = 200 UI/6 gotas (bula do fabricante)
   Nutrinfan Gotas (Exeltis, frasco 20 mL conta-gotas — não confundir com Nutrinfan
   Infantil 120 mL dosado em mL/colher, mesma fórmula porém apresentação diferente):
   5 mcg colecalciferol / 6 gotas (0,25 mL) = 200 UI/6 gotas (bula do fabricante)
   Ambas vitamínico puro — sem ferro, cálcio ou zinco na fórmula, não sobrepõe às
   linhas de Ferro/Fosfato/Zinco prescritas separadamente. Protovit Plus (Bayer) foi
   descontinuado definitivamente pelo fabricante e não é mais oferecido como opção. */
const POLIVIT_PRODUTOS = {
  growvit:   { key: 'growvit',   btn: 'Growvit BB',     nome: 'Growvit BB',
               sal: 'polivitamínico sem minerais', uiGota: 200 / 6 },
  nutrinfan: { key: 'nutrinfan', btn: 'Nutrinfan Gotas', nome: 'Nutrinfan Gotas',
               sal: 'polivitamínico sem minerais', uiGota: 200 / 6 },
};
const POLIVIT_GOTAS_DIA = 12; // 6 gotas 12/12h — regime padrão prescrito

const parseFld = v => parseFloat(String(v).replace(',', '.'));

/* Resolve a dose final exibida: usa o valor editado manualmente se for válido,
   caso contrário cai no valor sugerido pelo cálculo automático. */
// "1 gota" / "2 gotas" — aceita número ou texto com vírgula decimal.
const unGota = (n) => (Number(String(n).replace(',', '.')) === 1 ? 'gota' : 'gotas');

export function finalDose(manualStr, suggested) {
  const num = parseFld(manualStr);
  return manualStr !== '' && !Number.isNaN(num) && num >= 0 ? num : suggested;
}

function calcDias(dnStr) {
  if (!dnStr) return null;
  const [y, m, d] = dnStr.split('-').map(Number);
  const nasc = new Date(y, m - 1, d);
  const hoje = new Date();
  nasc.setHours(0, 0, 0, 0);
  hoje.setHours(0, 0, 0, 0);
  const diff = Math.floor((hoje - nasc) / 86400000);
  return diff >= 0 ? diff : null;
}

const HOJE_ISO = new Date().toISOString().split('T')[0];

/* ════════════════════════════════════════════
   MOTOR DE CÁLCULO COMPARTILHADO
════════════════════════════════════════════ */
export function calcular({ pesoG, pesornG, igSemStr, igDiasStr, diasVidaStr,
                    tipoDieta, volKgStr, tomadasStr, fm85Modo = 'plena', sachetStr, formula,
                    ferroMarca = 'sulfato', znMarca = 'padrao', polivitMarca = 'growvit' }) {
  const peso   = parseFld(pesoG);
  const pesorn = parseFld(pesornG);
  const ig     = parseInt(igSemStr,   10) || 0;
  const igd    = parseInt(igDiasStr,  10) || 0;
  const dias   = parseInt(diasVidaStr,10) || 0;
  const vol    = parseFld(volKgStr);
  const tom    = parseInt(tomadasStr, 10) || 8;

  if (!(peso > 0) || !(pesorn > 0) || ig < 22 || ig > 45 || !(vol > 0)) return null;

  const pk      = peso   / 1000;
  const pnk     = pesorn / 1000;
  const menor32 = ig < 32;
  const preT    = ig < 37;

  const ferroProd   = FERRO_PRODUTOS[ferroMarca]     || FERRO_PRODUTOS.sulfato;
  const znProd      = ZINCO_PRODUTOS[znMarca]        || ZINCO_PRODUTOS.padrao;
  const polivitProd = POLIVIT_PRODUTOS[polivitMarca] || POLIVIT_PRODUTOS.growvit;

  let dKcal = 0, dProt = 0, dP = 0, dZn = 0, dVitD = 0;
  const volTotal = vol * pk;
  const volTom   = tom > 0 ? volTotal / tom : 0;

  // FM85 em g/dia (1 g = 1 sachê): sai do volume de leite e da concentração
  // escolhida; no modo manual, vem do nº de sachês/dia informado pelo médico.
  let fm85G = 0;
  if (tipoDieta === 'lm_fm85') {
    const modoFm = FM85_MODOS[fm85Modo];
    if (!modoFm) return null;
    if (modoFm.key === 'manual') {
      const s = parseFld(sachetStr);
      if (!(s > 0)) return null;
      fm85G = s;
    } else {
      fm85G = volTotal * modoFm.g100 / 100;
    }
  }
  const fm85G100   = fm85G > 0 ? fm85G / volTotal * 100 : 0;   // concentração resultante
  const fm85MlPorG = fm85G > 0 ? volTotal / fm85G : 0;         // mL de LM por sachê
  const fm85Acima  = fm85G100 > FM85_G100_MAX + FM85_TOL;

  if (tipoDieta === 'lm' || tipoDieta === 'lm_fm85') {
    const f = volTotal / 100;
    dKcal += f * LM_100.kcal; dProt += f * LM_100.prot;
    dP    += f * LM_100.p;   dZn   += f * LM_100.zn; dVitD += f * LM_100.vitD;
    if (tipoDieta === 'lm_fm85') {
      dKcal += fm85G * FM85.kcal; dProt += fm85G * FM85.prot;
      dP    += fm85G * FM85.p;   dZn   += fm85G * FM85.zn; dVitD += fm85G * FM85.vitD;
    }
  } else if (formula && FORMULAS[formula]) {
    const fm = FORMULAS[formula];
    const f  = volTotal / 100;
    dKcal = f * fm.kcal; dProt = f * fm.prot;
    dP    = f * fm.p;   dZn   = f * fm.zn; dVitD = f * fm.vitD;
  }

  const kcalKg = pk > 0 ? dKcal / pk : 0;
  const protKg = pk > 0 ? dProt / pk : 0;

  const igCorrDias  = ig * 7 + igd + dias;
  const igCorrSem   = Math.floor(igCorrDias / 7);
  const igCorrResto = igCorrDias % 7;

  const diasTermoDiff   = (40 - ig) * 7 - igd;
  const idadeCorrigDias = preT ? Math.max(0, dias - diasTermoDiff) : dias;

  // Comparação com a faixa de referência (ESPGHAN 2022) — feita sobre o mesmo
  // valor arredondado que aparece na tela, para o selo nunca contradizer o número.
  const refAplica = preT && pesorn < REF_PN_MAX_G && igCorrSem < REF_IGPM_MAX;
  const kcalSit   = refAplica ? situarNaFaixa(Number(kcalKg.toFixed(1)), REF_ENTERAL.kcal) : null;
  const protSit   = refAplica ? situarNaFaixa(Number(protKg.toFixed(2)), REF_ENTERAL.prot) : null;

  const ferroAtivo    = preT ? dias >= 30 : true;
  const ferroRateBase = pesorn < 1000 ? 4 : pesorn < 1500 ? 3 : pesorn < 2500 ? 2 : 1;
  const ferroRate     = ferroAtivo ? ferroRateBase : 0;
  const ferroDose     = ferroRate * pk;
  const ferroGotas    = ferroAtivo ? Math.ceil(ferroDose / ferroProd.mgGota) : 0;
  const ferroDiasRest = (!ferroAtivo && preT) ? 30 - dias : 0;

  // Fósforo (Fosfato tricálcico 12,9%) — indicado se IG<32s ou PN<1500g,
  // SUSPENSO ao atingir IGPM ≥ 40 semanas (protocolo institucional).
  const fosIndicado = ig < 32 || pesorn < 1500;
  const fosSuspenso = fosIndicado && igCorrSem >= 40;
  const fosAtivo    = fosIndicado && !fosSuspenso;
  const pAlvo       = 75 * pk;   // alvo fixo de 75 mg P/kg/dia (evita cálculo dúbio no intervalo 75–100)
  const pNecRaw     = fosAtivo ? Math.max(0, pAlvo - dP) : 0;
  const pVol        = pNecRaw / FOS_P_ML;
  const pTom        = pVol / 4;
  const pSuficDieta = fosAtivo && dP >= 75 * pk;
  const pDoseMgKg   = pk > 0 ? pNecRaw / pk : 0;
  const pCaMgKg     = pk > 0 ? pVol * FOS_CA_ML / pk : 0;   // cálcio que acompanha o fosfato

  // Zinco — indicado por IG/PN ao nascimento, inicia com IGPM ≥ 36 semanas,
  // SUSPENSO ao atingir 6 meses de idade corrigida (protocolo institucional).
  const znHighCrit = ig < 32 || pesorn < 1500;
  const znMidCrit  = !znHighCrit && ig < 37;
  const znIndicado = znHighCrit || znMidCrit;
  const znSuspenso = znIndicado && idadeCorrigDias >= 180;
  const znAtivo    = znIndicado && !znSuspenso && igCorrSem >= 36;
  const znRate     = znAtivo ? (znHighCrit ? 2 : 1) : 0;
  const znNecRegra = znAtivo ? Math.max(0, znRate * pk - dZn) : 0;   // pela regra, antes do teto
  const znTetoAplicado = znNecRegra > ZN_TETO_MG_DIA;
  const znNec      = znTetoAplicado ? ZN_TETO_MG_DIA : znNecRegra;
  const znVol      = znNec / znProd.mgMl;
  const znSemRest  = (znIndicado && !znSuspenso && !znAtivo) ? 36 - igCorrSem : 0;

  // Vitamina D (colecalciferol) — alvo escalonado por IG ao nascimento (mesmo
  // esquema usado no módulo Seguimento do Prematuro de Risco), sempre como
  // complemento ao que já é recebido via dieta + polivitamínico (regime padrão
  // 6 gotas 12/12h = 12 gotas/dia, concentração conforme a marca selecionada).
  const vitDAlvo   = ig < 32 ? 800 : ig < 37 ? 600 : 400;
  const vitDDieta  = dVitD;
  const polivitVD  = polivitProd.uiGota * POLIVIT_GOTAS_DIA;
  const vitDTotal  = vitDDieta + polivitVD;
  const vitDNec    = Math.max(0, vitDAlvo - vitDTotal);
  const vitDG200   = Math.ceil(vitDNec / 200);

  const alertUSG = dias >= 0 && dias <= 7;
  const alertEco = ig < 34;
  const labHoje  = dias > 0 && dias % 21 === 0;
  const proxLab  = Math.ceil((dias + 1) / 21) * 21;
  const alert44  = igCorrSem >= 44;

  const alerta28apx     = preT
    ? (idadeCorrigDias >= 24 && idadeCorrigDias < 28)
    : (dias >= 24 && dias < 28);
  const alerta28ating   = preT ? idadeCorrigDias >= 28 : dias >= 28;

  return {
    pk, pnk, ig, igd, menor32, preT,
    volTotal, volTom, kcalKg, protKg, dP, dZn, dVitD,
    fm85Modo: tipoDieta === 'lm_fm85' ? fm85Modo : null,
    fm85G, fm85G100, fm85MlPorG, fm85Acima,
    refAplica, kcalSit, protSit,
    ferroProd, znProd, polivitProd,
    ferroAtivo, ferroRate, ferroDose, ferroGotas, ferroDiasRest,
    fosIndicado, fosSuspenso, fosAtivo, pVol, pTom, pSuficDieta, pDoseMgKg, pCaMgKg,
    znIndicado, znSuspenso, znAtivo, znHighCrit, znMidCrit, znRate, znNec, znNecRegra, znTetoAplicado, znVol, znSemRest,
    vitDAlvo, vitDDieta, polivitVD, vitDTotal, vitDNec, vitDG200,
    igCorrSem, igCorrResto,
    alertUSG, alertEco, labHoje, proxLab, alert44,
    alerta28apx, alerta28ating,
    tipoDieta, formulaNome: formula && FORMULAS[formula] ? FORMULAS[formula].nome : '',
    vol, tom, dias,
  };
}

/* Número com 1 casa decimal só quando precisa ("9" e não "9,0"; "8,9"). */
const fmt1 = n => (Number.isInteger(n) ? String(n) : fmtBR(n.toFixed(1)));

/* Linha do FM85 — fonte única para a tela e para o texto copiado. */
export function textoFm85(res) {
  const conc = `${fmtBR(res.fm85G100.toFixed(1))} g/100 mL`;
  if (res.fm85Modo === 'manual') {
    return `${fmt1(res.fm85G)} ${res.fm85G === 1 ? 'sachê' : 'sachês'}/dia (1 g cada) · ${conc} · 1 sachê para cada ${fmt1(res.fm85MlPorG)} mL de LM`;
  }
  const modo = FM85_MODOS[res.fm85Modo];
  return `1 sachê (1 g) para cada ${modo.mlPorG} mL de LM · ${conc} · ≈ ${fmtBR(res.fm85G.toFixed(1))} g/dia`;
}

/* Detalhe da dose de zinco — fonte única para a tela e para o texto copiado. */
export function detalheZinco(res) {
  if (res.znTetoAplicado) {
    return `teto de ${ZN_TETO_MG_DIA} mg/dia — SBP 2024 · pela regra de ${res.znRate} mg/kg/dia seriam ${fmtBR(res.znNecRegra.toFixed(1))} mg/dia · ${res.znProd.sal}`;
  }
  return `${res.znRate} mg/kg/dia · ${res.znHighCrit ? '<32s ou PN<1500g' : '32–37s'} · ${res.znProd.sal}`;
}

const ROTULO_FAIXA = {
  'abaixo':     'abaixo da faixa',
  'na-faixa':   'na faixa',
  'acima':      'acima da faixa',
  'acima-teto': 'acima do teto',
};

/* ── Impressão isolada: abre popup com apenas o bloco alvo ── */
function printById(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const w = window.open('', '_blank', 'width=700,height=900');
  if (!w) { window.print(); return; } // fallback se popup bloqueado
  w.document.write(
    '<!DOCTYPE html><html><head>' +
    '<meta charset="UTF-8">' +
    '<title>PedHub \u00B7 Canguru</title>' +
    '<link rel="preconnect" href="https://fonts.googleapis.com">' +
    '<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">' +
    '<style>' +
    '* { box-sizing: border-box; margin: 0; padding: 0; }' +
    // A impressão é sempre em papel claro: os tokens de tema usados nos estilos
    // inline do bloco recebem aqui os valores do tema claro.
    ':root { --bg:#F6F8FB; --surface:#FFFFFF; --surface-2:#F3F4F6; --border:#E5E7EB; --text:#1A2332; --text-2:#374151; --muted:#5B6B80;' +
    ' --tint-green:#ECFDF5; --tint-amber:#FFF7ED; --tint-red:#FEF2F2; --tint-purple:#F5F3FF; --tint-blue:#EFF6FF; --tint-teal:#F0FDFA; --tint-slate:#F8FAFC;' +
    ' --tx-green:#047857; --tx-amber:#B45309; --tx-red:#B91C1C; --tx-blue:#1D4ED8; --tx-purple:#6D28D9; --tx-teal:#0F766E; }' +
    'body { font-family: "DM Sans", Arial, sans-serif; padding: 20px; background: #fff; color: #1A2332; }' +
    '.print-hide { display: none !important; }' +
    '@media print { body { padding: 10mm; } button { display: none !important; } }' +
    '</style>' +
    '</head><body>' + el.innerHTML + '</body></html>'
  );
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 800);
}

/* ════════════════════════════════════════════
   COMPONENTE PRINCIPAL
════════════════════════════════════════════ */
export default function Canguru() {
  const [tab, setTab] = useState(0);

  return (
    <div style={{
      maxWidth: 480,
      margin: '0 auto',
      minHeight: '100vh',
      background: COR.fundo,
      fontFamily: "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      color: COR.texto,
      paddingBottom: 60,
    }}>

      <div style={{ display: 'flex', background: "var(--surface)", borderBottom: `2px solid ${COR.lite}` }}>
        {['Prescrição', 'Receituário'].map((t, i) => (
          <button key={i} onClick={() => setTab(i)} style={{
            flex: 1, padding: '12px 8px', fontSize: 13,
            fontWeight: tab === i ? 700 : 500,
            background: 'transparent', border: 'none', cursor: 'pointer',
            color: tab === i ? COR.prim : COR.muted,
            borderBottom: `3px solid ${tab === i ? COR.prim : 'transparent'}`,
            transition: 'all .15s',
          }}>
            {t}
          </button>
        ))}
      </div>

      {tab === 0 && <TabPrescricao />}
      {tab === 1 && <TabReceituario />}

      <RodapeModulo
        revisao="12/2026"
        fonte="ESPGHAN 2022 · SBP 2024 · NeoFax 2023"
      />
    </div>
  );
}

/* ════════════════════════════════════════════
   ABA 1 — PRESCRIÇÃO
════════════════════════════════════════════ */
function TabPrescricao() {
  const [nome,      setNome]      = useState('');
  const [pesoG, setPesoG, pesoDaBarra] = useCampoPeso("g");
  const [pesornG,   setPesornG]   = useState('');
  // IG ao nascer e DN nascem com a barra do paciente (editáveis aqui)
  const [igSem, setIgSem, igDias, setIgDias, igDaBarra] = useCampoIG();
  const [dataNasc, setDataNasc, dnDaBarra] = useCampoDaBarra(dnIsoDaBarra);
  const [tipoDieta, setTipoDieta] = useState('');
  const [volKg,     setVolKg]     = useState('');
  const [tomadas,   setTomadas]   = useState('');
  const [fm85Modo,  setFm85Modo]  = useState('plena');
  const [sachets,   setSachets]   = useState('');
  const [formula,   setFormula]   = useState('aptamil');
  const [ferroMarca, setFerroMarca] = useState('sulfato');
  const [znMarca,    setZnMarca]    = useState('padrao');
  const [polivitMarca, setPolivitMarca] = useState('growvit');
  const [ferroManual, setFerroManual] = useState('');
  const [znManual,    setZnManual]    = useState('');
  const [resultado, setResultado] = useState(null);
  const [erro,      setErro]      = useState('');

  const diasCalc = calcDias(dataNasc);
  const igpmPreview = diasCalc !== null && igSem
    ? Math.floor(((parseInt(igSem) || 0) * 7 + (parseInt(igDias) || 0) + diasCalc) / 7)
    : null;

  function gerar() {
    setErro('');
    if (!pesoG || !pesornG || !igSem || !volKg || !tipoDieta || !dataNasc || !tomadas) {
      setErro('Preencha todos os campos obrigatórios (*).');
      return;
    }
    if (diasCalc === null) {
      setErro('Data de nascimento inválida ou no futuro.');
      return;
    }
    if (tipoDieta === 'lm_fm85' && fm85Modo === 'manual' && !(parseFld(sachets) > 0)) {
      setErro('Informe os sachês de FM85 por dia ou escolha a fortificação Plena/Meia.');
      return;
    }
    const r = calcular({
      pesoG, pesornG, igSemStr: igSem, igDiasStr: igDias,
      diasVidaStr: String(diasCalc),
      tipoDieta, volKgStr: volKg, tomadasStr: tomadas,
      fm85Modo, sachetStr: sachets, formula,
      ferroMarca, znMarca, polivitMarca,
    });
    if (!r) { setErro('Dados inválidos. Verifique os campos.'); return; }
    setFerroManual('');
    setZnManual('');
    setResultado(r);
  }

  function limpar() {
    setNome(''); setPesoG(''); setPesornG('');
    setIgSem(''); setIgDias(''); setDataNasc('');
    setTipoDieta(''); setVolKg(''); setTomadas('');
    setFm85Modo('plena'); setSachets(''); setFormula('aptamil');
    setFerroMarca('sulfato'); setZnMarca('padrao'); setPolivitMarca('growvit');
    setFerroManual(''); setZnManual('');
    setResultado(null); setErro('');
  }

  return (
    <div style={{ padding: '16px 16px 0' }}>
      <Card>
        <CardHead Icon={Scale}>Dados do paciente</CardHead>
        <Fld label="Nome / Leito (opcional)">
          <Inp value={nome} onChange={setNome} placeholder="Ex: Baby Silva — Leito 3" />
        </Fld>
        <Grid2>
          <Fld label="Peso atual (g) *">
            <Inp value={pesoG} onChange={setPesoG} placeholder="1450" mode="decimal" />
            <OrigemPeso ativo={pesoDaBarra} />
            <AvisoSanidade msg={avisoPesoG(parseFloat(String(pesoG).replace(',', '.')))} />
          </Fld>
          <Fld label="Peso nasc. (g) *">
            <Inp value={pesornG} onChange={setPesornG} placeholder="1200" mode="decimal" />
          </Fld>
        </Grid2>
        <Grid2>
          <Fld label="IG nasc. (sem.) *">
            <Inp value={igSem} onChange={setIgSem} placeholder="28" mode="numeric" />
          </Fld>
          <Fld label="IG nasc. (dias)">
            <Inp value={igDias} onChange={setIgDias} placeholder="3" mode="numeric" />
          </Fld>
        </Grid2>
        <OrigemPeso ativo={igDaBarra} texto="IG da barra do paciente — altere aqui para usar outra" />
        <Fld label="Data de nascimento *">
          <DateInp value={dataNasc} onChange={setDataNasc} />
          <OrigemPeso ativo={dnDaBarra} texto="Data da barra do paciente — altere aqui para usar outra" />
          {diasCalc !== null && (
            <IdadeBadge dias={diasCalc} igpm={igpmPreview} />
          )}
        </Fld>
      </Card>

      <Card>
        <CardHead Icon={Droplets}>Dieta prescrita</CardHead>
        <Fld label="Tipo de dieta *">
          <div style={{ display: 'flex', gap: 6 }}>
            {[['lm','LM puro'],['lm_fm85','LM + FM85'],['formula','Fórmula']].map(([v, l]) => (
              <BtnSel key={v} active={tipoDieta === v} onClick={() => setTipoDieta(v)}>{l}</BtnSel>
            ))}
          </div>
        </Fld>
        <Grid2>
          <Fld label="Volume (mL/kg/dia) *">
            <Inp value={volKg} onChange={setVolKg} placeholder="150" mode="decimal" />
          </Fld>
          <Fld label="Tomadas/dia *">
            <Inp value={tomadas} onChange={setTomadas} placeholder="8" mode="numeric" />
          </Fld>
        </Grid2>
        {tipoDieta === 'lm_fm85' && (
          <Fm85Campo
            modo={fm85Modo} setModo={setFm85Modo}
            sachets={sachets} setSachets={setSachets}
            pesoG={pesoG} volKg={volKg}
          />
        )}
        {tipoDieta === 'formula' && (
          <Fld label="Fórmula"><SelectFm value={formula} onChange={setFormula} /></Fld>
        )}
      </Card>

      <Card>
        <CardHead Icon={Pill}>Suplementação — apresentações</CardHead>
        <Fld label="Ferro">
          <div style={{ display: 'flex', gap: 6 }}>
            {Object.values(FERRO_PRODUTOS).map(p => (
              <BtnSel key={p.key} active={ferroMarca === p.key}
                onClick={() => { setFerroMarca(p.key); setFerroManual(''); }}>
                {p.btn}
              </BtnSel>
            ))}
          </div>
          <div style={{ fontSize: 11, color: COR.muted, marginTop: 5 }}>
            {FERRO_PRODUTOS[ferroMarca].sal} — {fmtBR(FERRO_PRODUTOS[ferroMarca].mgGota)} mg Fe/gota
            {FERRO_PRODUTOS[ferroMarca].alternativa ? ' (alternativa ao sulfato ferroso)' : ''}
          </div>
        </Fld>
        <Fld label="Zinco">
          <div style={{ display: 'flex', gap: 6 }}>
            {Object.values(ZINCO_PRODUTOS).map(p => (
              <BtnSel key={p.key} active={znMarca === p.key}
                onClick={() => { setZnMarca(p.key); setZnManual(''); }}>
                {p.btn}
              </BtnSel>
            ))}
          </div>
          <div style={{ fontSize: 11, color: COR.muted, marginTop: 5 }}>
            {ZINCO_PRODUTOS[znMarca].sal}
          </div>
        </Fld>
        <Fld label="Polivitamínico">
          <div style={{ display: 'flex', gap: 6 }}>
            {Object.values(POLIVIT_PRODUTOS).map(p => (
              <BtnSel key={p.key} active={polivitMarca === p.key}
                onClick={() => setPolivitMarca(p.key)}>
                {p.btn}
              </BtnSel>
            ))}
          </div>
          <div style={{ fontSize: 11, color: COR.muted, marginTop: 5 }}>
            {POLIVIT_PRODUTOS[polivitMarca].sal} — {fmtBR(POLIVIT_PRODUTOS[polivitMarca].uiGota.toFixed(1))} UI Vit.D/gota
            (regime padrão 6 gotas 12/12h)
          </div>
        </Fld>
      </Card>

      {erro && <ErrBox msg={erro} />}
      <BtnRow onGerar={gerar} onLimpar={limpar} labelGerar="Gerar Prescrição" />
      {resultado && (
        <ResultPrescricao
          res={resultado} nome={nome}
          ferroManual={ferroManual} setFerroManual={setFerroManual}
          znManual={znManual} setZnManual={setZnManual}
        />
      )}
    </div>
  );
}

/* ════════════════════════════════════════════
   ABA 2 — RECEITUÁRIO
════════════════════════════════════════════ */
function TabReceituario() {
  const [nomePac,   setNomePac]   = useState('');
  const [nrSES,     setNrSES]     = useState('');
  const [pesoG, setPesoG, pesoDaBarra] = useCampoPeso("g");
  const [pesornG,   setPesornG]   = useState('');
  // IG ao nascer e DN nascem com a barra do paciente (editáveis aqui)
  const [igSem, setIgSem, igDias, setIgDias, igDaBarra] = useCampoIG();
  const [dataNasc, setDataNasc, dnDaBarra] = useCampoDaBarra(dnIsoDaBarra);
  const [tipoDieta, setTipoDieta] = useState('');
  const [volKg,     setVolKg]     = useState('');
  const [fm85Modo,  setFm85Modo]  = useState('plena');
  const [sachets,   setSachets]   = useState('');
  const [formula,   setFormula]   = useState('aptamil');
  const [ferroMarca, setFerroMarca] = useState('sulfato');
  const [znMarca,    setZnMarca]    = useState('padrao');
  const [polivitMarca, setPolivitMarca] = useState('growvit');
  const [ferroManual, setFerroManual] = useState('');
  const [znManual,    setZnManual]    = useState('');
  const [resultado, setResultado] = useState(null);
  const [erro,      setErro]      = useState('');

  const diasCalc = calcDias(dataNasc);
  const igpmPreview = diasCalc !== null && igSem
    ? Math.floor(((parseInt(igSem) || 0) * 7 + (parseInt(igDias) || 0) + diasCalc) / 7)
    : null;

  function gerar() {
    setErro('');
    if (!pesoG || !pesornG || !igSem || !volKg || !tipoDieta || !dataNasc) {
      setErro('Preencha todos os campos obrigatórios (*).');
      return;
    }
    if (diasCalc === null) {
      setErro('Data de nascimento inválida ou no futuro.');
      return;
    }
    if (tipoDieta === 'lm_fm85' && fm85Modo === 'manual' && !(parseFld(sachets) > 0)) {
      setErro('Informe os sachês de FM85 por dia ou escolha a fortificação Plena/Meia.');
      return;
    }
    const r = calcular({
      pesoG, pesornG, igSemStr: igSem, igDiasStr: igDias,
      diasVidaStr: String(diasCalc),
      tipoDieta, volKgStr: volKg, tomadasStr: '8',
      fm85Modo, sachetStr: sachets, formula,
      ferroMarca, znMarca, polivitMarca,
    });
    if (!r) { setErro('Dados inválidos. Verifique os campos.'); return; }
    setFerroManual('');
    setZnManual('');
    setResultado(r);
  }

  function limpar() {
    setNomePac(''); setNrSES(''); setPesoG(''); setPesornG('');
    setIgSem(''); setIgDias(''); setDataNasc('');
    setTipoDieta(''); setVolKg(''); setFm85Modo('plena'); setSachets(''); setFormula('aptamil');
    setFerroMarca('sulfato'); setZnMarca('padrao'); setPolivitMarca('growvit');
    setFerroManual(''); setZnManual('');
    setResultado(null); setErro('');
  }

  return (
    <div style={{ padding: '16px 16px 0' }}>
      <Card>
        <CardHead Icon={ClipboardList}>Identificação</CardHead>
        <Fld label="Nome do paciente *">
          <Inp value={nomePac} onChange={setNomePac} placeholder="Nome completo" />
        </Fld>
        <Fld label="Nº SES">
          <Inp value={nrSES} onChange={setNrSES} placeholder="Ex: 12345678" mode="numeric" />
        </Fld>
      </Card>

      <Card>
        <CardHead Icon={Scale}>Dados clínicos</CardHead>
        <Grid2>
          <Fld label="Peso atual (g) *">
            <Inp value={pesoG} onChange={setPesoG} placeholder="1450" mode="decimal" />
            <OrigemPeso ativo={pesoDaBarra} />
          </Fld>
          <Fld label="Peso nasc. (g) *">
            <Inp value={pesornG} onChange={setPesornG} placeholder="1200" mode="decimal" />
          </Fld>
        </Grid2>
        <Grid2>
          <Fld label="IG nasc. (sem.) *">
            <Inp value={igSem} onChange={setIgSem} placeholder="28" mode="numeric" />
          </Fld>
          <Fld label="IG nasc. (dias)">
            <Inp value={igDias} onChange={setIgDias} placeholder="3" mode="numeric" />
          </Fld>
        </Grid2>
        <OrigemPeso ativo={igDaBarra} texto="IG da barra do paciente — altere aqui para usar outra" />
        <Fld label="Data de nascimento *">
          <DateInp value={dataNasc} onChange={setDataNasc} />
          <OrigemPeso ativo={dnDaBarra} texto="Data da barra do paciente — altere aqui para usar outra" />
          {diasCalc !== null && (
            <IdadeBadge dias={diasCalc} igpm={igpmPreview} />
          )}
        </Fld>
      </Card>

      <Card>
        <CardHead Icon={Droplets}>Dieta (desconto de nutrientes)</CardHead>
        <Fld label="Tipo de dieta *">
          <div style={{ display: 'flex', gap: 6 }}>
            {[['lm','LM puro'],['lm_fm85','LM + FM85'],['formula','Fórmula']].map(([v, l]) => (
              <BtnSel key={v} active={tipoDieta === v} onClick={() => setTipoDieta(v)}>{l}</BtnSel>
            ))}
          </div>
        </Fld>
        <Fld label="Volume (mL/kg/dia) *">
          <Inp value={volKg} onChange={setVolKg} placeholder="150" mode="decimal" />
        </Fld>
        {tipoDieta === 'lm_fm85' && (
          <Fm85Campo
            modo={fm85Modo} setModo={setFm85Modo}
            sachets={sachets} setSachets={setSachets}
            pesoG={pesoG} volKg={volKg}
          />
        )}
        {tipoDieta === 'formula' && (
          <Fld label="Fórmula"><SelectFm value={formula} onChange={setFormula} /></Fld>
        )}
      </Card>

      <Card>
        <CardHead Icon={Pill}>Suplementação — apresentações</CardHead>
        <Fld label="Ferro">
          <div style={{ display: 'flex', gap: 6 }}>
            {Object.values(FERRO_PRODUTOS).map(p => (
              <BtnSel key={p.key} active={ferroMarca === p.key}
                onClick={() => { setFerroMarca(p.key); setFerroManual(''); }}>
                {p.btn}
              </BtnSel>
            ))}
          </div>
          <div style={{ fontSize: 11, color: COR.muted, marginTop: 5 }}>
            {FERRO_PRODUTOS[ferroMarca].sal} — {fmtBR(FERRO_PRODUTOS[ferroMarca].mgGota)} mg Fe/gota
            {FERRO_PRODUTOS[ferroMarca].alternativa ? ' (alternativa ao sulfato ferroso)' : ''}
          </div>
        </Fld>
        <Fld label="Zinco">
          <div style={{ display: 'flex', gap: 6 }}>
            {Object.values(ZINCO_PRODUTOS).map(p => (
              <BtnSel key={p.key} active={znMarca === p.key}
                onClick={() => { setZnMarca(p.key); setZnManual(''); }}>
                {p.btn}
              </BtnSel>
            ))}
          </div>
          <div style={{ fontSize: 11, color: COR.muted, marginTop: 5 }}>
            {ZINCO_PRODUTOS[znMarca].sal}
          </div>
        </Fld>
        <Fld label="Polivitamínico">
          <div style={{ display: 'flex', gap: 6 }}>
            {Object.values(POLIVIT_PRODUTOS).map(p => (
              <BtnSel key={p.key} active={polivitMarca === p.key}
                onClick={() => setPolivitMarca(p.key)}>
                {p.btn}
              </BtnSel>
            ))}
          </div>
          <div style={{ fontSize: 11, color: COR.muted, marginTop: 5 }}>
            {POLIVIT_PRODUTOS[polivitMarca].sal} — {fmtBR(POLIVIT_PRODUTOS[polivitMarca].uiGota.toFixed(1))} UI Vit.D/gota
            (regime padrão 6 gotas 12/12h)
          </div>
        </Fld>
      </Card>

      {erro && <ErrBox msg={erro} />}
      <BtnRow onGerar={gerar} onLimpar={limpar} labelGerar="Gerar Receituário" />
      {resultado && (
        <ResultReceituario
          res={resultado} nomePac={nomePac} nrSES={nrSES}
          ferroManual={ferroManual} setFerroManual={setFerroManual}
          znManual={znManual} setZnManual={setZnManual}
        />
      )}
    </div>
  );
}

/* ════════════════════════════════════════════
   RESULTADO — PRESCRIÇÃO
════════════════════════════════════════════ */
function ResultPrescricao({ res, nome, ferroManual, setFerroManual, znManual, setZnManual }) {
  const ferroLabel = res.ferroProd.key === 'sulfato'
    ? 'Sulfato ferroso gotas'
    : `${res.ferroProd.nome} (${res.ferroProd.sal}) — alt. sulfato ferroso`;
  const znLabel = res.znProd.key === 'padrao'
    ? 'Zinco sol. 5 mg/mL'
    : `${res.znProd.nome} (${res.znProd.sal})`;

  const ferroFinal   = res.ferroAtivo ? finalDose(ferroManual, res.ferroGotas) : 0;
  const znDoseAtiva  = res.znIndicado && !res.znSuspenso && res.znAtivo && res.znVol >= 0.05;
  const znFinal      = znDoseAtiva ? finalDose(znManual, res.znVol) : 0;
  const fmtFerro = n => (Number.isInteger(n) ? String(n) : fmtBR(n.toFixed(1)));

  // Conduta em texto plano para copiar. Espelha os mesmos campos de `res` do
  // render (fonte única — sem novo cálculo) e, por privacidade (T6), NÃO
  // inclui o nome/identificador do RN — só parâmetros clínicos e a conduta.
  const montarTexto = () => {
    const linhaFerro = () =>
      (!res.ferroAtivo && res.preT)
        ? `Ferro (${res.ferroProd.sal}): iniciar no 30.º dia de vida (faltam ${res.ferroDiasRest} dia${res.ferroDiasRest !== 1 ? 's' : ''})`
        : `${ferroLabel}: ${fmtFerro(ferroFinal)} ${unGota(ferroFinal)} VO 1×/dia (${fmtBR(res.ferroDose.toFixed(2))} mg Fe/dia · ${res.ferroRate} mg/kg/dia · 1 gota = ${fmtBR(res.ferroProd.mgGota)} mg Fe)`;
    const linhaFos = () => {
      if (!res.fosIndicado) return "Fosfato tricálcico 12,9%: não indicado (IG ≥ 32s e PN ≥ 1500 g)";
      if (res.fosSuspenso) return "Fosfato tricálcico 12,9%: suspenso (IGPM ≥ 40 sem)";
      if (res.pSuficDieta) return "Fosfato tricálcico 12,9%: não necessário — dieta supre ≥ 75 mg P/kg/dia";
      return `Fosfato tricálcico 12,9% (${fmtBR(res.pDoseMgKg.toFixed(1))} mg P/kg/dia): ${fmtBR(res.pVol.toFixed(2))} mL/dia VO — 4 tomadas de ${fmtBR(res.pTom.toFixed(2))} mL a cada 6h · acompanha ≈ ${fmtBR(res.pCaMgKg.toFixed(1))} mg Ca/kg/dia`;
    };
    const linhaZn = () => {
      if (!res.znIndicado) return "Zinco: não indicado (IG ≥ 37 sem)";
      if (res.znSuspenso) return "Zinco: suspenso — idade corrigida ≥ 6 meses";
      if (!res.znAtivo) return `Zinco: iniciar com IGPM ≥ 36 sem (faltam ${res.znSemRest} sem)`;
      if (res.znVol < 0.05) return `Zinco: não necessário — dieta supre alvo (${res.znRate} mg/kg/dia)`;
      return `${znLabel}: ${fmtBR(znFinal.toFixed(2))} mL/dia VO 1×/dia (${detalheZinco(res)})`;
    };
    const linhaVitD = () =>
      res.vitDNec <= 0
        ? `Vitamina D: não necessário — dieta (${res.vitDDieta.toFixed(0)} UI) + polivit (${res.polivitVD.toFixed(0)} UI) = alvo ${res.vitDAlvo} UI`
        : `Vitamina D (colecalciferol): ${res.vitDG200} ${unGota(res.vitDG200)} VO 1×/dia (200 UI/gota) — complemento; alvo ${res.vitDAlvo} UI, faltam ${res.vitDNec.toFixed(0)} UI`;

    const dieta = [
      `Volume total: ${fmtBR(res.volTotal.toFixed(1))} mL/dia`,
      `Por tomada: ${fmtBR(res.volTom.toFixed(1))} mL · ${res.tom}× ao dia`,
      `Calorias: ${fmtBR(res.kcalKg.toFixed(1))} kcal/kg/dia`,
      `Proteína: ${fmtBR(res.protKg.toFixed(2))} g/kg/dia`,
      `Fósforo: ${fmtBR((res.dP / res.pk).toFixed(1))} mg/kg/dia`,
      `Zinco: ${fmtBR((res.dZn / res.pk).toFixed(2))} mg/kg/dia`,
    ];
    if (res.tipoDieta === 'lm_fm85') dieta.push(`FM85: ${textoFm85(res)}`);
    if (res.tipoDieta === 'formula') dieta.push(`Fórmula: ${res.formulaNome}`);

    return montarTextoConduta({
      titulo: "Prescrição UCIN Canguru",
      contexto: [
        { rotulo: "IG nasc.", valor: `${res.ig}s${res.igd > 0 ? `+${res.igd}d` : ''}` },
        { rotulo: "PN", valor: `${(res.pnk * 1000).toFixed(0)} g` },
        { rotulo: "Peso atual", valor: `${(res.pk * 1000).toFixed(0)} g` },
        { rotulo: "Dias de vida", valor: `${res.dias}` },
        { rotulo: "IGPM", valor: `${res.igCorrSem}s${res.igCorrResto > 0 ? `+${res.igCorrResto}d` : ''}` },
      ],
      blocos: [
        { titulo: "Dieta enteral", itens: dieta },
        { titulo: "Suplementação", itens: [
          linhaFerro(), linhaFos(), linhaZn(),
          `Polivitamínico (${res.polivitProd.nome}): 6 gotas VO 12/12h (${res.polivitVD.toFixed(0)} UI Vit.D/dia)`,
          linhaVitD(),
          "Vitamina A: sem indicação de rotina em RNPT (ESPGHAN/SBP)",
        ] },
        { titulo: "Não farmacológico", itens: [
          "Seguimento com Fonoaudiologia e Fisioterapia",
          "Posição Canguru — tão logo clinicamente estável",
        ] },
      ],
    });
  };

  return (
    <>
      {/* ── área imprimível (sem o botão) ── */}
      <div id="ph-print-presc">
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 }}>
            <div>
              {nome && <div style={{ fontWeight: 700, fontSize: 14 }}>{nome}</div>}
              <div style={{ fontSize: 12, color: COR.muted, marginTop: 2 }}>
                IG nasc. {res.ig}s{res.igd > 0 ? `+${res.igd}d` : ''} · PN {(res.pnk * 1000).toFixed(0)} g · Peso atual {(res.pk * 1000).toFixed(0)} g
              </div>
            </div>
            <div style={{
              background: COR.liteBg, borderRadius: 8, padding: '5px 12px',
              fontSize: 12, fontWeight: 700, color: COR.txVerde,
            }}>
              {res.dias} dias · IGPM {res.igCorrSem}s{res.igCorrResto > 0 ? `+${res.igCorrResto}d` : ''}
            </div>
          </div>
        </Card>

        <Card className="print-hide">
          <CardHead Icon={Droplets}>Dieta enteral</CardHead>
          <RxRow label="Volume total">{fmtBR(res.volTotal.toFixed(1))} mL/dia</RxRow>
          <RxRow label="Por tomada">{fmtBR(res.volTom.toFixed(1))} mL · {res.tom}× ao dia</RxRow>
          <RxRow label="Calorias">
            {fmtBR(res.kcalKg.toFixed(1))} kcal/kg/dia<FaixaTag sit={res.kcalSit} />
          </RxRow>
          <RxRow label="Proteína">
            {fmtBR(res.protKg.toFixed(2))} g/kg/dia<FaixaTag sit={res.protSit} />
          </RxRow>
          <RxRow label="Fósforo">{fmtBR((res.dP / res.pk).toFixed(1))} mg/kg/dia</RxRow>
          <RxRow label="Zinco">{fmtBR((res.dZn / res.pk).toFixed(2))} mg/kg/dia</RxRow>
          {res.tipoDieta === 'lm_fm85' && (
            <RxRow label="FM85">{textoFm85(res)}</RxRow>
          )}
          {res.tipoDieta === 'formula' && (
            <RxRow label="Fórmula">{res.formulaNome}</RxRow>
          )}
          {res.fm85Acima && (
            <div style={{ marginTop: 8 }}>
              <Alerta cor={COR.warn} bg={COR.warnL}>
                <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>
                  FM85 a {fmtBR(res.fm85G100.toFixed(1))} g/100 mL — acima de {FM85_G100_MAX} g/100 mL, a
                  concentração padrão máxima do rótulo (1 g/25 mL). Confira os sachês/dia e o volume.
                </span>
              </Alerta>
            </div>
          )}
          <NotaFaixa aplica={res.refAplica} leiteMaterno={res.tipoDieta !== 'formula'} />
        </Card>

        <Card>
          <CardHead Icon={Pill}>Suplementação</CardHead>

          <RxItem n="1" label={ferroLabel} status={res.ferroAtivo ? 'ativo' : 'aguardo'}>
            {!res.ferroAtivo && res.preT ? (
              <AguardoBadge>
                Iniciar no 30.º dia de vida
                <span className="print-hide" style={{ color: COR.muted, fontSize: 11 }}>
                  {' '}(faltam {res.ferroDiasRest} dia{res.ferroDiasRest !== 1 ? 's' : ''})
                </span>
              </AguardoBadge>
            ) : (
              <>
                <strong>{fmtFerro(ferroFinal)} {unGota(ferroFinal)}</strong> VO 1×/dia
                <span className="print-hide" style={{ color: COR.muted, fontSize: 11 }}>
                  {' '}({fmtBR(res.ferroDose.toFixed(2))} mg Fe/dia · {res.ferroRate} mg/kg/dia por PN ·
                  1 gota = {fmtBR(res.ferroProd.mgGota)} mg Fe — {res.ferroProd.sal})
                </span>
                <DoseEditor
                  suggested={res.ferroGotas} value={ferroManual}
                  onChange={setFerroManual} onReset={() => setFerroManual('')}
                  unit="gotas/dia" decimals={0}
                />
              </>
            )}
          </RxItem>

          <div className={res.fosSuspenso ? 'print-hide' : undefined}>
            <RxItem n="2"
              label={`Fosfato tricálcico 12,9%${res.fosAtivo && !res.pSuficDieta ? ` (${fmtBR(res.pDoseMgKg.toFixed(1))} mg P/kg/dia)` : ''}`}
              status={!res.fosIndicado ? 'nao-indicado' : res.fosSuspenso ? 'suspenso' : res.pSuficDieta ? 'dieta-ok' : 'ativo'}>
              {!res.fosIndicado ? (
                <NaoIndicadoBadge>Não indicado — IG ≥ 32s e PN ≥ 1500 g</NaoIndicadoBadge>
              ) : res.fosSuspenso ? (
                <SuspensoBadge>
                  Suspenso — IGPM ≥ 40 semanas
                  <span style={{ color: COR.muted, fontSize: 11 }}>
                    {' '}(atual {res.igCorrSem}s{res.igCorrResto > 0 ? `+${res.igCorrResto}d` : ''})
                  </span>
                </SuspensoBadge>
              ) : res.pSuficDieta ? (
                <OkBadge>Não necessário — dieta supre ≥ 75 mg P/kg/dia</OkBadge>
              ) : (
                <>
                  <strong>{fmtBR(res.pVol.toFixed(2))} mL/dia</strong> VO — 4 tomadas de{' '}
                  <strong>{fmtBR(res.pTom.toFixed(2))} mL</strong> a cada 6h (6/6h)
                  <div style={{ fontSize: 11, color: COR.warn, marginTop: 3 }}>
                    Distribuição 6/6h fixa — independente do horário das refeições
                  </div>
                  <div className="print-hide" style={{ fontSize: 11, color: COR.muted, marginTop: 3 }}>
                    Acompanha ≈ {fmtBR(res.pCaMgKg.toFixed(1))} mg de cálcio/kg/dia (1 mL = 50 mg Ca + 25 mg P)
                  </div>
                </>
              )}
            </RxItem>
          </div>

          <div className={res.znSuspenso ? 'print-hide' : undefined}>
            <RxItem n="3" label={znLabel}
              status={!res.znIndicado ? 'nao-indicado' : res.znSuspenso ? 'suspenso' : !res.znAtivo ? 'aguardo' : res.znVol < 0.05 ? 'dieta-ok' : 'ativo'}>
              {!res.znIndicado ? (
                <NaoIndicadoBadge>Não indicado — IG ≥ 37 semanas</NaoIndicadoBadge>
              ) : res.znSuspenso ? (
                <SuspensoBadge>Suspenso — idade corrigida ≥ 6 meses</SuspensoBadge>
              ) : !res.znAtivo ? (
                <AguardoBadge>
                  Iniciar com IGPM ≥ 36 semanas
                  <span className="print-hide" style={{ color: COR.muted, fontSize: 11 }}>
                    {' '}(atual {res.igCorrSem}s, faltam {res.znSemRest} sem.)
                  </span>
                </AguardoBadge>
              ) : res.znVol < 0.05 ? (
                <OkBadge>Não necessário — dieta supre alvo ({res.znRate} mg/kg/dia)</OkBadge>
              ) : (
                <>
                  <strong>{fmtBR(znFinal.toFixed(2))} mL/dia</strong> VO 1×/dia
                  <span className="print-hide" style={{ color: COR.muted, fontSize: 11 }}>
                    {' '}({detalheZinco(res)})
                  </span>
                  <DoseEditor
                    suggested={res.znVol} value={znManual}
                    onChange={setZnManual} onReset={() => setZnManual('')}
                    unit="mL/dia" decimals={2}
                  />
                  <ZnTetoAviso mgDia={znFinal * res.znProd.mgMl} />
                </>
              )}
            </RxItem>
          </div>

          <RxItem n="4" label={`Polivitamínico — ${res.polivitProd.nome}`} status="ativo">
            <strong>6 gotas</strong> VO 12/12h
            <span className="print-hide" style={{ color: COR.muted, fontSize: 11 }}>
              {' '}({res.polivitVD.toFixed(0)} UI Vit.D/dia · {res.polivitProd.sal})
            </span>
          </RxItem>

          <RxItem n="5" label="Vitamina D (colecalciferol)" status={res.vitDNec > 0 ? 'ativo' : 'dieta-ok'}>
            {res.vitDNec <= 0 ? (
              <OkBadge>
                Não necessário
                <span className="print-hide" style={{ color: COR.muted, fontSize: 11 }}>
                  {' '}— dieta ({res.vitDDieta.toFixed(0)} UI) + polivit ({res.polivitVD.toFixed(0)} UI) = alvo {res.vitDAlvo} UI
                </span>
              </OkBadge>
            ) : (
              <>
                <div>
                  <strong>{res.vitDG200} {unGota(res.vitDG200)}</strong> VO 1×/dia
                  <span style={{ color: COR.muted, fontSize: 11 }}> (200 UI/gota)</span>
                </div>
                <div className="print-hide" style={{ fontSize: 11, color: COR.muted, marginTop: 3 }}>
                  Complemento à dieta + polivitamínico · Alvo: {res.vitDAlvo} UI ({res.ig < 32 ? '<32s' : res.ig < 37 ? '32–36s' : '≥37s'}) − dieta: {res.vitDDieta.toFixed(0)} UI − polivit: {res.polivitVD.toFixed(0)} UI
                  {' '}= {res.vitDNec.toFixed(0)} UI adicionais
                </div>
              </>
            )}
          </RxItem>

          <RxItem n="6" label="Vitamina A" status="nao-indicado">
            <NaoIndicadoBadge>
              Sem indicação de suplementação de rotina em RNPT — evidência insuficiente para benefício clínico
              consistente (ESPGHAN/SBP). Considerar apenas em contexto de protocolo de pesquisa ou deficiência
              documentada, a critério médico.
            </NaoIndicadoBadge>
          </RxItem>

          <div style={{ borderTop: `1px solid ${COR.lite}`, paddingTop: 10, marginTop: 10 }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.07em', textTransform: 'uppercase', color: COR.muted, marginBottom: 8 }}>
              Não farmacológico
            </div>
            {['Seguimento com Fonoaudiologia e Fisioterapia',
              'Posição Canguru — tão logo clinicamente estável'].map((item, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 7, marginBottom: 5, fontSize: 12.5, color: COR.det }}>
                <CheckCircle size={13} color={COR.prim} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="print-hide">
          <CardHead Icon={AlertTriangle}>Alertas de rastreio</CardHead>
          {res.alertUSG && (
            <Alerta cor={COR.warn} bg={COR.warnL}>
              <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>USG transfontanelar — janela 1–7 dias de vida (dia {res.dias})</span>
            </Alerta>
          )}
          {res.alertEco && (
            <Alerta cor={COR.warn} bg={COR.warnL}>
              <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>Ecocardiograma — IG nascimento &lt;34 semanas (1× se não realizado)</span>
            </Alerta>
          )}
          {res.labHoje ? (
            <Alerta cor={COR.roxo} bg={COR.roxoL}>
              <Info size={13} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>Laboratório hoje — dia {res.dias} (múltiplo de 21)</span>
            </Alerta>
          ) : (
            <Alerta cor={COR.slate} bg={COR.slateL}>
              <Calendar size={13} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>Próximo laboratório: dia {res.proxLab} de vida</span>
            </Alerta>
          )}
          {res.alerta28apx && (
            <Alerta cor={COR.warn} bg={COR.warnL}>
              <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>Aproximando 28 dias de IC — preparar avaliação de alta</span>
            </Alerta>
          )}
          {res.alerta28ating && (
            <Alerta cor={COR.ok} bg={COR.okL}>
              <CheckCircle size={13} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>≥ 28 dias de IC atingido — avaliar critérios de alta</span>
            </Alerta>
          )}
          {res.alert44 && (
            <Alerta cor={COR.ok} bg={COR.okL}>
              <CheckCircle size={13} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>IGPM ≥ 44 semanas — consulta de rotina pós-alta</span>
            </Alerta>
          )}
          <div style={{ fontSize: 11, color: COR.muted, marginTop: 10, padding: '8px 10px', background: COR.fundo, borderRadius: RS, lineHeight: 1.6 }}>
            <strong>Painel (a cada 21 dias):</strong> Hemograma · Ferro sérico · Ferritina ·
            Reticulócitos · 25-OH Vit D · Ca · P · FAL · Ureia · Creatinina
          </div>
        </Card>
      </div>
      {/* ── botões fora da área imprimível ── */}
      <PrintBtn targetId="ph-print-presc" />
      <div style={{ marginTop: 6 }}>
        <BotaoCopiar montar={montarTexto} cor={COR.prim} rotulo="Copiar prescrição (texto)" />
      </div>
    </>
  );
}

/* ════════════════════════════════════════════
   RESULTADO — RECEITUÁRIO
════════════════════════════════════════════ */
function ResultReceituario({ res, nomePac, nrSES, ferroManual, setFerroManual, znManual, setZnManual }) {
  const hoje = new Date().toLocaleDateString('pt-BR');

  const ferroLabel = res.ferroProd.key === 'sulfato'
    ? 'Sulfato ferroso gotas'
    : `${res.ferroProd.nome} (${res.ferroProd.sal}) — alt. sulfato ferroso`;
  const znLabel = res.znProd.key === 'padrao'
    ? 'Zinco solução 5 mg/mL'
    : `${res.znProd.nome} (${res.znProd.sal})`;

  const ferroFinal  = res.ferroAtivo ? finalDose(ferroManual, res.ferroGotas) : 0;
  const znDoseAtiva = res.znIndicado && !res.znSuspenso && res.znAtivo && res.znVol >= 0.05;
  const znFinal     = znDoseAtiva ? finalDose(znManual, res.znVol) : 0;
  const fmtFerro = n => (Number.isInteger(n) ? String(n) : fmtBR(n.toFixed(1)));

  return (
    <>
      {/* ── área imprimível (sem o botão) ── */}
      <div id="ph-print-receit" style={{
        background: "var(--tint-amber)",
        border: `1px solid ${COR.borda}`,
        borderTop: `3px solid ${COR.dark}`,
        borderRadius: R, overflow: 'hidden', marginBottom: 12,
      }}>
        <div style={{
          background: `linear-gradient(135deg,${COR.dark},${COR.mid})`,
          padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 20, fontWeight: 800, fontStyle: 'italic', color: '#fff' }}>Rx</span>
            <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.1em', textTransform: 'uppercase', color: 'rgba(255,255,255,.85)' }}>
              Receituário
            </span>
          </div>
          <span style={{ fontSize: 11, fontWeight: 600, color: 'rgba(255,255,255,.75)', background: 'rgba(255,255,255,.15)', padding: '3px 11px', borderRadius: 999 }}>
            UCIN Canguru
          </span>
        </div>

        <div style={{ padding: '14px 16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px', marginBottom: 14, paddingBottom: 12, borderBottom: `1px solid ${COR.lite}` }}>
            <InfoCell label="Paciente" value={nomePac || '—'} />
            {nrSES && <InfoCell label="Nº SES" value={nrSES} />}
            <InfoCell label="Data" value={hoje} />
            <InfoCell
              label="IG / Idade"
              value={`${res.ig}s${res.igd > 0 ? `+${res.igd}d` : ''} · ${res.dias}d · IGPM ${res.igCorrSem}s`}
            />
            <InfoCell label="Peso nasc." value={`${(res.pnk * 1000).toFixed(0)} g`} />
            <InfoCell label="Peso atual" value={`${(res.pk * 1000).toFixed(0)} g`} />
          </div>

          <RxDocItem n="1" titulo={ferroLabel}>
            {!res.ferroAtivo && res.preT ? (
              <span style={{ color: COR.warn }}>
                Aguardar 30.º dia de vida
                <span className="print-hide" style={{ color: COR.muted, fontSize: 11 }}>
                  {' '}(faltam {res.ferroDiasRest} dia{res.ferroDiasRest !== 1 ? 's' : ''})
                </span>
              </span>
            ) : (
              <>
                <strong>{fmtFerro(ferroFinal)} {unGota(ferroFinal)}</strong> VO 1×/dia
                <span className="print-hide" style={{ color: COR.muted, fontSize: 11 }}>
                  {' '}({fmtBR(res.ferroDose.toFixed(2))} mg Fe/dia · {res.ferroRate} mg/kg/dia ·
                  1 gota = {fmtBR(res.ferroProd.mgGota)} mg Fe — {res.ferroProd.sal})
                </span>
                <DoseEditor
                  suggested={res.ferroGotas} value={ferroManual}
                  onChange={setFerroManual} onReset={() => setFerroManual('')}
                  unit="gotas/dia" decimals={0}
                />
              </>
            )}
          </RxDocItem>

          <div className={res.fosSuspenso ? 'print-hide' : undefined}>
            <RxDocItem n="2" titulo={`Fosfato tricálcico 12,9%${res.fosAtivo && !res.pSuficDieta ? ` (${fmtBR(res.pDoseMgKg.toFixed(1))} mg P/kg/dia)` : ''}`}>
              {!res.fosIndicado ? (
                <span style={{ color: COR.slate }}>Não indicado — IG ≥ 32s e PN ≥ 1500 g</span>
              ) : res.fosSuspenso ? (
                <span style={{ color: COR.slate }}>
                  Suspenso — IGPM ≥ 40 semanas
                  <span style={{ color: COR.muted, fontSize: 11 }}>
                    {' '}(atual {res.igCorrSem}s{res.igCorrResto > 0 ? `+${res.igCorrResto}d` : ''})
                  </span>
                </span>
              ) : res.pSuficDieta ? (
                <span style={{ color: COR.ok }}>Não necessário — dieta supre ≥ 75 mg P/kg/dia</span>
              ) : (
                <>
                  <strong>{fmtBR(res.pVol.toFixed(2))} mL/dia</strong> VO em 4 tomadas de{' '}
                  <strong>{fmtBR(res.pTom.toFixed(2))} mL</strong> a cada 6h (6/6h)
                </>
              )}
            </RxDocItem>
          </div>

          <div className={res.znSuspenso ? 'print-hide' : undefined}>
            <RxDocItem n="3" titulo={znLabel}>
              {!res.znIndicado ? (
                <span style={{ color: COR.slate }}>Não indicado — IG ≥ 37 semanas</span>
              ) : res.znSuspenso ? (
                <span style={{ color: COR.slate }}>Suspenso — idade corrigida ≥ 6 meses</span>
              ) : !res.znAtivo ? (
                <span style={{ color: COR.warn }}>
                  Aguardar IGPM ≥ 36 semanas
                  <span className="print-hide" style={{ color: COR.muted, fontSize: 11 }}>
                    {' '}(atual {res.igCorrSem}s, faltam {res.znSemRest} sem.)
                  </span>
                </span>
              ) : res.znVol < 0.05 ? (
                <span style={{ color: COR.ok }}>Não necessário — dieta supre alvo ({res.znRate} mg/kg/dia)</span>
              ) : (
                <>
                  <strong>{fmtBR(znFinal.toFixed(2))} mL/dia</strong> VO 1×/dia
                  <span className="print-hide" style={{ color: COR.muted, fontSize: 11 }}>
                    {' '}({detalheZinco(res)})
                  </span>
                  <DoseEditor
                    suggested={res.znVol} value={znManual}
                    onChange={setZnManual} onReset={() => setZnManual('')}
                    unit="mL/dia" decimals={2}
                  />
                  <ZnTetoAviso mgDia={znFinal * res.znProd.mgMl} />
                </>
              )}
            </RxDocItem>
          </div>

          <RxDocItem n="4" titulo={`Polivitamínico — ${res.polivitProd.nome}`}>
            <strong>6 gotas</strong> VO 12/12h
          </RxDocItem>

          <RxDocItem n="5" titulo="Vitamina D (colecalciferol)">
            {res.vitDNec <= 0 ? (
              <span style={{ color: COR.ok }}>
                Não necessário — alvo {res.vitDAlvo} UI coberto
                <span className="print-hide" style={{ color: COR.muted, fontSize: 11 }}>
                  {' '}(dieta {res.vitDDieta.toFixed(0)} UI + polivit {res.polivitVD.toFixed(0)} UI)
                </span>
              </span>
            ) : (
              <>
                <div>
                  <strong>{res.vitDG200} {unGota(res.vitDG200)}</strong> VO 1×/dia
                  <span style={{ color: COR.muted, fontSize: 11 }}> — 200 UI/gota</span>
                </div>
                <div className="print-hide" style={{ fontSize: 11, color: COR.muted, marginTop: 3 }}>
                  Complemento à dieta + polivitamínico · Alvo: {res.vitDAlvo} UI − dieta: {res.vitDDieta.toFixed(0)} UI − polivit: {res.polivitVD.toFixed(0)} UI
                  {' '}= {res.vitDNec.toFixed(0)} UI adicionais
                </div>
              </>
            )}
          </RxDocItem>

          <div style={{ borderTop: `1px solid ${COR.lite}`, paddingTop: 16, marginTop: 16 }}>
            <div style={{ height: 44, borderBottom: `1.5px solid ${COR.borda}`, marginBottom: 6 }} />
            <div style={{ fontSize: 11, color: COR.muted }}>
              Assinatura e carimbo do médico responsável
            </div>
          </div>
        </div>
      </div>
      {/* ── botão fora da área imprimível ── */}
      <div style={{ padding: '0 0 14px' }}>
        <PrintBtn targetId="ph-print-receit" />
      </div>
    </>
  );
}

/* ════════════════════════════════════════════
   SUB-COMPONENTES
════════════════════════════════════════════ */

function Card({ children, className }) {
  return (
    <div className={className} style={{ background: COR.card, border: `1px solid ${COR.borda}`, borderRadius: R, padding: 16, marginBottom: 12, boxShadow: '0 1px 3px rgba(6,95,70,.07)' }}>
      {children}
    </div>
  );
}

function CardHead({ Icon, children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, fontWeight: 700, letterSpacing: '.09em', textTransform: 'uppercase', color: COR.muted, marginBottom: 14 }}>
      <div style={{ width: 22, height: 22, background: COR.liteBg, borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={13} color={COR.txVerde} />
      </div>
      {children}
    </div>
  );
}

function Fld({ label, children }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: COR.texto, marginBottom: 5 }}>
        {label}
      </label>
      {children}
    </div>
  );
}

function Inp({ value, onChange, placeholder, mode }) {
  return (
    <input
      type="text"
      inputMode={mode || 'text'}
      value={value}
      onChange={e => onChange(mode === 'numeric' ? e.target.value.replace(/\D/g, '') : e.target.value)}
      placeholder={placeholder}
      style={{ width: '100%', padding: '11px 12px', borderRadius: RS, border: `1.5px solid ${COR.borda}`, fontSize: 14, background: "var(--surface)", color: "var(--text)", outline: 'none', boxSizing: 'border-box' }}
    />
  );
}

function DateInp({ value, onChange }) {
  return (
    <input
      type="date"
      value={value}
      onChange={e => onChange(e.target.value)}
      max={HOJE_ISO}
      style={{ width: '100%', padding: '11px 12px', borderRadius: RS, border: `1.5px solid ${COR.borda}`, fontSize: 14, background: "var(--surface)", color: "var(--text)", outline: 'none', boxSizing: 'border-box' }}
    />
  );
}

function IdadeBadge({ dias, igpm }) {
  return (
    <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: COR.txVerde }}>
      <CheckCircle size={13} />
      {dias} dias de vida
      {igpm !== null && (
        <span style={{ fontWeight: 400, color: COR.muted }}>· IGPM ~{igpm}s</span>
      )}
    </div>
  );
}

function Grid2({ children }) {
  return <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>{children}</div>;
}

function BtnSel({ active, onClick, children }) {
  return (
    <button onClick={onClick} style={{ flex: 1, padding: '9px 4px', fontSize: 12, fontWeight: active ? 700 : 500, borderRadius: RS, border: 'none', cursor: 'pointer', background: active ? COR.prim : "var(--surface-2)", color: active ? '#fff' : COR.det, transition: 'all .14s' }}>
      {children}
    </button>
  );
}

function SelectFm({ value, onChange }) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)} style={{ width: '100%', padding: '11px 12px', borderRadius: RS, border: `1.5px solid ${COR.borda}`, fontSize: 14, background: "var(--surface)", color: "var(--text)", outline: 'none' }}>
      {Object.entries(FORMULAS).map(([k, f]) => (
        <option key={k} value={k}>{f.nome}</option>
      ))}
    </select>
  );
}

/* Fortificação com FM85 — a quantidade diária sai do volume de leite
   (peso × mL/kg) e da concentração escolhida. No modo manual o médico informa
   os sachês/dia e vê a concentração que isso representa. Aqui é só prévia:
   o número que vai para a prescrição é sempre o de calcular(). */
function Fm85Campo({ modo, setModo, sachets, setSachets, pesoG, volKg }) {
  const pk       = parseFld(pesoG) / 1000;
  const vol      = parseFld(volKg);
  const volTotal = pk > 0 && vol > 0 ? vol * pk : 0;
  const cfg      = FM85_MODOS[modo] || FM85_MODOS.plena;
  const manual   = cfg.key === 'manual';
  const sNum     = parseFld(sachets);
  const gDia     = manual ? (sNum > 0 ? sNum : 0) : volTotal * cfg.g100 / 100;
  const g100     = volTotal > 0 && gDia > 0 ? gDia / volTotal * 100 : 0;
  const acima    = g100 > FM85_G100_MAX + FM85_TOL;

  let previa;
  if (manual && !gDia) {
    previa = 'Informe os sachês por dia (1 sachê = 1 g).';
  } else if (!volTotal) {
    previa = 'Preencha peso atual e volume para ver a quantidade diária.';
  } else if (manual) {
    previa = `${fmtBR(g100.toFixed(1))} g/100 mL · 1 sachê para cada ${fmt1(volTotal / gDia)} mL de LM (${fmtBR(volTotal.toFixed(1))} mL/dia)`;
  } else {
    previa = `≈ ${fmtBR(gDia.toFixed(1))} g/dia (1 sachê = 1 g) para ${fmtBR(volTotal.toFixed(1))} mL/dia · ${cfg.g100} g/100 mL`;
  }

  return (
    <Fld label="Fortificação com FM85 *">
      <div style={{ display: 'flex', gap: 6 }}>
        {Object.values(FM85_MODOS).map(m => (
          <BtnSel key={m.key} active={modo === m.key} onClick={() => setModo(m.key)}>
            {m.btn}
            <span style={{ display: 'block', fontSize: 11, fontWeight: 500, opacity: 0.9 }}>{m.det}</span>
          </BtnSel>
        ))}
      </div>
      {manual && (
        <input
          type="text"
          inputMode="decimal"
          value={sachets}
          onChange={e => setSachets(limparDecimal(e.target.value))}
          placeholder="Sachês de FM85 por dia — ex.: 6"
          aria-label="Sachês de FM85 por dia"
          style={{ width: '100%', marginTop: 8, padding: '11px 12px', borderRadius: RS, border: `1.5px solid ${COR.borda}`, fontSize: 14, background: "var(--surface)", color: "var(--text)", outline: 'none', boxSizing: 'border-box' }}
        />
      )}
      <div style={{ fontSize: 11, color: COR.muted, marginTop: 5, lineHeight: 1.5 }}>{previa}</div>
      {acima && (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 5, marginTop: 4, fontSize: 11, color: COR.warn, lineHeight: 1.5 }}>
          <AlertTriangle size={12} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>Acima de {FM85_G100_MAX} g/100 mL — concentração padrão máxima do rótulo (1 g/25 mL).</span>
        </div>
      )}
      <div style={{ fontSize: 11, color: COR.muted, marginTop: 4, lineHeight: 1.5 }}>
        Padrão do fabricante: 1 g para cada 25 mL de leite materno, atingido de forma gradual.
      </div>
    </Fld>
  );
}

/* Selo que situa o aporte calculado na faixa de referência (só compara). */
const FAIXA_COR = {
  'abaixo':     { cor: '#D97706', bg: "var(--tint-amber)" },
  'na-faixa':   { cor: '#16A34A', bg: "var(--tint-green)" },
  'acima':      { cor: '#D97706', bg: "var(--tint-amber)" },
  'acima-teto': { cor: '#DC2626', bg: "var(--tint-red)" },
};

function FaixaTag({ sit }) {
  const c = FAIXA_COR[sit];
  if (!c) return null;
  return (
    <span style={{ display: 'inline-block', marginLeft: 6, padding: '1px 7px', borderRadius: 999, fontSize: 11, fontWeight: 700, color: c.cor, background: c.bg, whiteSpace: 'nowrap' }}>
      {ROTULO_FAIXA[sit]}
    </span>
  );
}

function NotaFaixa({ aplica, leiteMaterno }) {
  return (
    <div style={{ fontSize: 11, color: COR.muted, marginTop: 10, padding: '8px 10px', background: COR.fundo, borderRadius: RS, lineHeight: 1.6 }}>
      {aplica ? (
        <>
          <strong>Referência — ESPGHAN 2022 (pré-termo em crescimento):</strong> energia 115–140 kcal/kg/dia
          (acima de 140 só se o crescimento estiver abaixo do esperado, até 160) · proteína 3,5–4,0 g/kg/dia
          (até 4,5 se o crescimento for lento). Os selos apenas comparam o aporte calculado com a faixa.
        </>
      ) : (
        <>
          Faixas de energia e proteína da ESPGHAN 2022 não comparadas aqui: valem para pré-termo com
          PN {'<'} 1.800 g em fase de crescimento (comparação exibida até 40 semanas de IGPM).
        </>
      )}
      {leiteMaterno && (
        <> Leite materno calculado com 1,2 g de proteína e 67 kcal por 100 mL (valor médio — varia com a fase da lactação).</>
      )}
    </div>
  );
}

function ZnTetoAviso({ mgDia }) {
  if (!(mgDia > ZN_TETO_MG_DIA + 0.005)) return null;
  return (
    <div className="print-hide" style={{ display: 'flex', alignItems: 'flex-start', gap: 5, marginTop: 5, fontSize: 11, color: COR.warn, lineHeight: 1.5 }}>
      <AlertTriangle size={12} style={{ flexShrink: 0, marginTop: 2 }} />
      <span>
        {fmtBR(mgDia.toFixed(1))} mg de zinco/dia — acima do teto de {ZN_TETO_MG_DIA} mg/dia do Manual SBP 2024
        (0,5–1 mg/kg/dia). Confira a dose.
      </span>
    </div>
  );
}

function ErrBox({ msg }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: COR.errL, border: `1px solid ${COR.err}`, borderRadius: RS, padding: '10px 14px', marginBottom: 12, fontSize: 13, color: "var(--tx-red)" }}>
      <AlertTriangle size={15} style={{ flexShrink: 0 }} />
      {msg}
    </div>
  );
}

function BtnRow({ onGerar, onLimpar, labelGerar }) {
  return (
    <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
      <button onClick={onGerar} style={{ flex: 2, padding: '14px 0', border: 'none', borderRadius: R, background: COR.prim, color: '#fff', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>
        {labelGerar}
      </button>
      <button onClick={onLimpar} style={{ flex: 1, padding: '14px 0', border: `1.5px solid ${COR.borda}`, borderRadius: R, background: "var(--surface)", color: COR.muted, fontSize: 13, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
        <RefreshCw size={14} /> Limpar
      </button>
    </div>
  );
}

function RxRow({ label, children }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '7px 0', borderBottom: `1px dotted ${COR.borda}`, fontSize: 12.5 }}>
      <span style={{ color: COR.muted, flexShrink: 0, marginRight: 10 }}>{label}</span>
      <span style={{ fontWeight: 600, color: COR.texto, textAlign: 'right' }}>{children}</span>
    </div>
  );
}

const STATUS_BORDER = {
  ativo: COR.prim,
  aguardo: COR.warn,
  'nao-indicado': COR.slate,
  'dieta-ok': COR.ok,
  suspenso: COR.slate,
};

function RxItem({ n, label, status, children }) {
  const borderColor = STATUS_BORDER[status] || COR.borda;
  return (
    <div style={{ borderLeft: `3px solid ${borderColor}`, marginBottom: 10, paddingLeft: 10 }}>
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase', color: borderColor, marginBottom: 3 }}>
        {n}. {label}
      </div>
      <div style={{ fontSize: 13, color: COR.texto, lineHeight: 1.5 }}>{children}</div>
    </div>
  );
}

/* Campo editável de dose — pré-preenchido com o valor sugerido pelo cálculo
   automático, mas livre para o médico ajustar. Visível apenas na tela
   (print-hide) — a impressão mostra sempre o valor final em texto (acima). */
function DoseEditor({ suggested, value, onChange, onReset, unit, decimals = 2 }) {
  const sugStr  = fmtBR(suggested.toFixed(decimals));
  const num     = parseFld(value);
  const isValid = value !== '' && !Number.isNaN(num) && num >= 0;
  const current = isValid ? num : suggested;
  const edited  = isValid && Math.abs(num - suggested) > 0.01;
  const bigDiff = edited && suggested > 0 && Math.abs(current - suggested) / suggested > 0.3;

  return (
    <div className="print-hide" style={{ marginTop: 7 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <input
          type="text"
          inputMode="decimal"
          value={value !== '' ? value : sugStr}
          onChange={e => onChange(e.target.value)}
          style={{
            width: 74, padding: '7px 9px', borderRadius: RS,
            border: `1.5px solid ${edited ? COR.warn : COR.borda}`,
            fontSize: 13, fontWeight: 700, color: "var(--text)", background: "var(--surface)",
            outline: 'none', boxSizing: 'border-box',
          }}
        />
        <span style={{ fontSize: 11.5, color: COR.muted }}>{unit}</span>
        <button
          type="button"
          onClick={onReset}
          title="Usar valor sugerido"
          style={{
            display: 'flex', alignItems: 'center', gap: 4,
            border: 'none', background: 'transparent', color: COR.txVerde,
            fontSize: 11, fontWeight: 600, cursor: 'pointer', padding: '4px 2px',
          }}
        >
          <RefreshCw size={12} /> sugerido: {sugStr}
        </button>
      </div>
      {edited && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: COR.warn, background: COR.warnL, padding: '2px 7px', borderRadius: 999 }}>
            editado manualmente
          </span>
          {bigDiff && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 11, color: COR.err }}>
              <AlertTriangle size={11} /> valor bem diferente do sugerido — confira
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function AguardoBadge({ children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, color: COR.warn }}>
      <Clock size={13} style={{ flexShrink: 0, marginTop: 2 }} />
      <span>{children}</span>
    </div>
  );
}

function NaoIndicadoBadge({ children }) {
  return <span style={{ color: COR.slate }}>{children}</span>;
}

function SuspensoBadge({ children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, color: COR.slate }}>
      <Info size={13} style={{ flexShrink: 0, marginTop: 2 }} />
      <span>{children}</span>
    </div>
  );
}

function OkBadge({ children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, color: COR.ok }}>
      <CheckCircle size={13} style={{ flexShrink: 0, marginTop: 2 }} />
      <span>{children}</span>
    </div>
  );
}

function RxDocItem({ n, titulo, children }) {
  return (
    <div style={{ paddingBottom: 11, marginBottom: 11, borderBottom: `1px dotted ${COR.borda}` }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: COR.txVerde, marginBottom: 4 }}>
        {n}. {titulo}
      </div>
      <div style={{ fontSize: 13, color: COR.texto, lineHeight: 1.55 }}>{children}</div>
    </div>
  );
}

function Alerta({ cor, bg, children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 7, background: bg, borderRadius: RS, padding: '8px 10px', marginBottom: 6, fontSize: 12.5, color: cor, lineHeight: 1.5 }}>
      {children}
    </div>
  );
}

function InfoCell({ label, value }) {
  return (
    <div>
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase', color: COR.muted, marginBottom: 2 }}>{label}</div>
      <div style={{ fontWeight: 600, color: COR.texto, fontSize: 13 }}>{value}</div>
    </div>
  );
}

function PrintBtn({ targetId }) {
  return (
    <button
      onClick={() => printById(targetId)}
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        width: '100%', padding: '12px 0',
        border: `1.5px solid ${COR.borda}`, borderRadius: R,
        background: "var(--surface)", color: COR.txVerde,
        fontSize: 14, fontWeight: 600, cursor: 'pointer', marginBottom: 4,
      }}
    >
      <Printer size={15} /> Imprimir / PDF
    </button>
  );
}
