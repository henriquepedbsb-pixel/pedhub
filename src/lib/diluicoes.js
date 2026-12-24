// src/lib/diluicoes.js
// Tabela de preparo IV INTERMITENTE (reconstituição, diluição, concentração e
// tempo de infusão) — antibióticos e medicações de uso geral em pediatria.
// Consumida por src/modulos/diluicao-medicamentos.jsx; contas em
// src/lib/calc/diluicao.js.
//
// Divisão de domínio (não-redundância):
//   • Doses → PedFarma / farmacos.js (este arquivo NÃO tem dose de nenhum fármaco)
//   • Infusão contínua neonatal (vasoativas, sedoanalgesia, insulina) → dilucao-bic
//   • Drogas da ISR → isr · emergência (fenitoína, fenobarbital, magnésio) → urgencias
//
// Campos de cada preparo (todos opcionais, menos label e fonte):
//   concPadrao   unidade/mL usada para sugerir o volume final
//   semDiluir    true → volume final = volume aspirado (sem diluente)
//   volPadrao    (pesoKg) => mL — volume fixo de referência (ex.: ondansetrona)
//   concMax      acima → erro (vermelho)
//   concRef      acima → alerta (âmbar) + notaConcRef
//   concMin      abaixo → alerta (âmbar)
//   tempoPadrao  min · tempoPadraoPorDose [{ ateDose, min }]
//   tempoMin     min · tempoMinPorDose [{ ateDose, min }]
//   taxaMax      { mgMin?, mgH?, mgKgMin? } — vale o mais restritivo
//   fonte        rastreabilidade (bula/FDA, monografia pediátrica, módulo interno)
//
// Concentração após reconstituição: valor da bula/monografia citada. O volume
// de deslocamento do pó varia entre fabricantes — o módulo avisa para conferir
// a bula do produto em uso.

export const GRUPOS_DILUICAO = ["Antibióticos", "Uso geral"];

const SF = "SF 0,9%";
const SG = "SG 5%";
const RL = "Ringer lactato";

export const DILUICOES = [
  /* ═══════════════════════ ANTIBIÓTICOS ═══════════════════════ */
  {
    id: "ampicilina",
    nome: "Ampicilina",
    grupo: "Antibióticos",
    unidade: "mg",
    apresentacoes: [
      { id: "500", label: "Frasco 500 mg", conc: 100, recon: { volume: 5, diluente: "AD" } },
      { id: "1g", label: "Frasco 1 g", conc: 100, recon: { volume: 10, diluente: "AD" } },
    ],
    diluentes: [SF, SG],
    notaDiluente: "SF 0,9% é o preferido — em SG 5% a estabilidade é menor. Usar logo após o preparo.",
    preparos: [
      {
        id: "infusao", label: "Infusão", sub: "até 30 mg/mL",
        concPadrao: 30, concMax: 30, tempoPadrao: 30, tempoMin: 10,
        fonte: "Bula (FDA, Ampicillin for Injection): infusão em SF a 30 mg/mL; 1–2 g IV em ≥ 10–15 min · Infusão de 30 min como no módulo NEC",
      },
      {
        id: "direta", label: "IV direta", sub: "100 mg/mL",
        semDiluir: true, concMax: 100,
        tempoPadraoPorDose: [{ ateDose: 500, min: 5 }, { min: 15 }],
        tempoMinPorDose: [{ ateDose: 500, min: 3 }, { min: 10 }],
        fonte: "Bula (FDA, Ampicillin for Injection): IV direta 3–5 min até 500 mg; 10–15 min para 1–2 g — mais rápido pode causar convulsão",
      },
    ],
    alertas: ["IV direta rápida demais pode causar convulsão (bula)."],
  },
  {
    id: "oxacilina",
    nome: "Oxacilina",
    grupo: "Antibióticos",
    unidade: "mg",
    apresentacoes: [{ id: "500", label: "Frasco 500 mg", conc: 100, recon: { volume: 5, diluente: "AD" } }],
    diluentes: [SF, SG],
    preparos: [
      {
        id: "infusao", label: "Infusão", sub: "0,5–40 mg/mL",
        concPadrao: 40, concMax: 40, concMin: 0.5, tempoPadrao: 30, tempoMin: 10,
        fonte: "Bula (FDA, Oxacillin for Injection): reconstituir 500 mg com 5 mL → 100 mg/mL; infusão a 0,5–40 mg/mL; IV direta em ~10 min",
      },
      {
        id: "direta", label: "IV direta", sub: "100 mg/mL · 10 min",
        semDiluir: true, concMax: 100, tempoPadrao: 10, tempoMin: 10,
        fonte: "Bula (FDA, Oxacillin for Injection): IV direta lenta em ~10 min, o mais devagar possível (flebite)",
      },
    ],
    alertas: ["Risco de flebite — administrar o mais lentamente possível (bula)."],
  },
  {
    id: "penicilina-g",
    nome: "Penicilina G cristalina",
    grupo: "Antibióticos",
    unidade: "UI",
    apresentacoes: [{ id: "5mi", label: "Frasco 5.000.000 UI", conc: 500000, recon: { volume: 8.2, diluente: "AD" } }],
    diluentes: [SF, SG],
    preparos: [
      {
        id: "infusao", label: "Infusão", sub: "até 100.000 UI/mL",
        concPadrao: 100000, concRef: 100000,
        notaConcRef: "A bula cita até 100.000 UI/mL com mínimo desconforto.",
        tempoPadrao: 30, tempoMin: 15,
        fonte: "Bula (FDA, Pfizerpen): 8,2 mL de diluente → 500.000 UI/mL; até 100.000 UI/mL com mínimo desconforto · PDR: infusão em 15–30 min em lactentes e crianças",
      },
    ],
    alertas: ["Contém potássio (≈ 1,7 mEq de K⁺ por 1.000.000 UI) — atenção em altas doses e na insuficiência renal (bula)."],
  },
  {
    id: "cefazolina",
    nome: "Cefazolina",
    grupo: "Antibióticos",
    unidade: "mg",
    apresentacoes: [{ id: "1g", label: "Frasco 1 g", conc: 100, recon: { volume: 10, diluente: "AD" } }],
    diluentes: [SF, SG],
    preparos: [
      {
        id: "infusao", label: "Infusão", sub: "≈ 20 mg/mL",
        concPadrao: 20, concRef: 20,
        notaConcRef: "Referência da bula: 1 g em 50–100 mL (10–20 mg/mL).",
        tempoPadrao: 30, tempoMin: 3,
        fonte: "Bula (FDA, Cefazolin for Injection): infusão intermitente com 1 g em 50–100 mL; IV direta em 3–5 min",
      },
      {
        id: "direta", label: "IV direta", sub: "≈ 100 mg/mL · 3–5 min",
        semDiluir: true, tempoPadrao: 5, tempoMin: 3,
        fonte: "Bula (FDA, Cefazolin for Injection): 1 g em 10 mL de AD, IV direta lenta em 3–5 min",
      },
    ],
    alertas: [],
  },
  {
    id: "ceftriaxona",
    nome: "Ceftriaxona",
    grupo: "Antibióticos",
    unidade: "mg",
    apresentacoes: [
      { id: "500", label: "Frasco 500 mg IV", conc: 100, recon: { volume: 5, diluente: "AD" } },
      { id: "1g", label: "Frasco 1 g IV", conc: 100, recon: { volume: 10, diluente: "AD" } },
    ],
    diluentes: [SF, SG],
    notaDiluente: "Nunca diluir em Ringer lactato ou outra solução com cálcio.",
    preparos: [
      {
        id: "infusao", label: "Infusão", sub: "10–40 mg/mL · 30 min",
        concPadrao: 40, concMax: 40, concMin: 10, tempoPadrao: 30, tempoMin: 30,
        fonte: "Bula (FDA, Ceftriaxone for Injection): infusão a 10–40 mg/mL em 30 min",
      },
      {
        id: "neonato", label: "RN ≤ 28 dias", sub: "10–40 mg/mL · 60 min",
        concPadrao: 40, concMax: 40, concMin: 10, tempoPadrao: 60, tempoMin: 60,
        fonte: "Bula (FDA, Ceftriaxone for Injection): em neonatos, infundir em 60 min (reduz o risco de encefalopatia bilirrubínica)",
      },
    ],
    criticos: [
      "Não misturar nem infundir junto com soluções que contêm cálcio (Ringer lactato, NPT, gluconato de cálcio). RN ≤ 28 dias: contraindicada se recebe ou vai receber cálcio IV (bula).",
      "Contraindicada em RN com hiperbilirrubinemia, sobretudo prematuros (bula).",
    ],
    alertas: [],
  },
  {
    id: "cefotaxima",
    nome: "Cefotaxima",
    grupo: "Antibióticos",
    unidade: "mg",
    apresentacoes: [
      { id: "500", label: "Frasco 500 mg", conc: 50, recon: { volume: 10, diluente: "AD" } },
      { id: "1g", label: "Frasco 1 g", conc: 95, recon: { volume: 10, diluente: "AD" } },
    ],
    diluentes: [SF, SG],
    preparos: [
      {
        id: "infusao", label: "Infusão", sub: "40 mg/mL · 30 min",
        concPadrao: 40, concMax: 40, tempoPadrao: 30, tempoMin: 20,
        fonte: "PDR (Claforan): 500 mg / 1 g + 10 mL → 50 / 95 mg/mL; infusão em 20–60 min · PCH ChAMP: diluir a 40 mg/mL para infusão · LHSC: infusão em 30 min",
      },
      {
        id: "direta", label: "IV direta", sub: "≤ 100 mg/mL · 3–5 min",
        semDiluir: true, concMax: 100, tempoPadrao: 5, tempoMin: 3,
        fonte: "PCH ChAMP (Cefotaxime): IV direta ≤ 100 mg/mL em no mínimo 3–5 min — injeção rápida causou arritmia grave",
      },
    ],
    alertas: ["IV rápida (menos de 3 min) já causou arritmia com risco de vida (PCH ChAMP)."],
  },
  {
    id: "cefepima",
    nome: "Cefepima",
    grupo: "Antibióticos",
    unidade: "mg",
    apresentacoes: [{ id: "1g", label: "Frasco 1 g", conc: 100, recon: { volume: 10, diluente: "AD" } }],
    diluentes: [SF, SG],
    preparos: [
      {
        id: "infusao", label: "Infusão", sub: "1–40 mg/mL · 30 min",
        concPadrao: 40, concMax: 40, concMin: 1, tempoPadrao: 30, tempoMin: 30,
        fonte: "Bula (FDA, Maxipime): 1 g + 10 mL → ≈ 100 mg/mL; infusão a 1–40 mg/mL em ≈ 30 min",
      },
    ],
    alertas: ["Neurotoxicidade (encefalopatia, convulsão) se a dose não for ajustada à função renal (bula)."],
  },
  {
    id: "ceftazidima",
    nome: "Ceftazidima",
    grupo: "Antibióticos",
    unidade: "mg",
    apresentacoes: [{ id: "1g", label: "Frasco 1 g", conc: 100, recon: { volume: 10, diluente: "AD" } }],
    diluentes: [SF, SG],
    preparos: [
      {
        id: "infusao", label: "Infusão", sub: "1–40 mg/mL · 30 min",
        concPadrao: 40, concMax: 40, concMin: 1, tempoPadrao: 30,
        fonte: "PDR / Bula (Fortaz): 1 g + 10 mL → ≈ 100 mg/mL; diluir a 1–40 mg/mL; infusão em ≈ 30 min",
      },
      {
        id: "direta", label: "IV direta", sub: "≈ 100 mg/mL · 3–5 min",
        semDiluir: true, tempoPadrao: 5, tempoMin: 3,
        fonte: "Bula (Fortaz): a solução reconstituída pode ser feita IV direta em 3–5 min",
      },
    ],
    alertas: ["Libera CO₂ na reconstituição — aguardar a saída do gás antes de aspirar (bula)."],
  },
  {
    id: "meropenem",
    nome: "Meropenem",
    grupo: "Antibióticos",
    unidade: "mg",
    apresentacoes: [
      { id: "500", label: "Frasco 500 mg", conc: 50, recon: { volume: 10, diluente: "AD" } },
      { id: "1g", label: "Frasco 1 g", conc: 50, recon: { volume: 20, diluente: "AD" } },
    ],
    diluentes: [SF, SG],
    notaDiluente: "SF 0,9% é o preferido — em SG 5% a estabilidade é bem menor.",
    preparos: [
      {
        id: "infusao", label: "Infusão", sub: "1–20 mg/mL · 15–30 min",
        concPadrao: 20, concMax: 20, concMin: 1, tempoPadrao: 30, tempoMin: 15,
        fonte: "Bula (FDA, Merrem): 500 mg/10 mL ou 1 g/20 mL → 50 mg/mL; infusão a 1–20 mg/mL em 15–30 min",
      },
      {
        id: "direta", label: "IV direta", sub: "50 mg/mL · 3–5 min",
        semDiluir: true, concMax: 50, tempoPadrao: 5, tempoMin: 3,
        fonte: "Bula (FDA, Merrem): bolus de 50 mg/mL em 3–5 min",
      },
    ],
    alertas: ["Reduz muito o nível sérico de ácido valproico (risco de crise) — evitar a associação (bula)."],
  },
  {
    id: "piperacilina-tazobactam",
    nome: "Piperacilina + tazobactam",
    grupo: "Antibióticos",
    unidade: "mg",
    rotuloDose: "mg de piperacilina",
    apresentacoes: [{ id: "4,5g", label: "Frasco 4 g + 0,5 g", conc: 200, recon: { volume: 17, diluente: "AD" } }],
    diluentes: [SF, SG],
    preparos: [
      {
        id: "infusao", label: "Infusão", sub: "15–100 mg/mL · ≥ 30 min",
        concPadrao: 50, concMax: 100, concMin: 15, tempoPadrao: 30, tempoMin: 30,
        fonte: "PCH ChAMP: 15–100 mg/mL de piperacilina em ≥ 30 min · NSW (Tazocin): 17 mL de AD → 200 mg/mL · Queensland Neonatal Medicines: 50 mg/mL em 30 min",
      },
    ],
    alertas: ["Não misturar com aminoglicosídeo na mesma seringa ou linha — infundir separado."],
  },
  {
    id: "vancomicina",
    nome: "Vancomicina",
    grupo: "Antibióticos",
    unidade: "mg",
    apresentacoes: [
      { id: "500", label: "Frasco 500 mg", conc: 50, recon: { volume: 10, diluente: "AD" } },
      { id: "1g", label: "Frasco 1 g", conc: 50, recon: { volume: 20, diluente: "AD" } },
    ],
    diluentes: [SF, SG],
    preparos: [
      {
        id: "infusao", label: "Infusão", sub: "≤ 5 mg/mL · ≥ 60 min",
        concPadrao: 5, concRef: 5, concMax: 10,
        notaConcRef: "Até 10 mg/mL só em restrição hídrica — maior risco de reação infusional (bula).",
        tempoPadrao: 60, tempoMin: 60, taxaMax: { mgMin: 10 },
        fonte: "Bula (FDA, Vancomycin Injection): 500 mg + 10 mL → 50 mg/mL; diluir a ≤ 5 mg/mL (até 10 mg/mL em restrição hídrica); infundir em ≥ 60 min e ≤ 10 mg/min",
      },
    ],
    alertas: ["Infusão rápida causa reação infusional (rubor, prurido, hipotensão): diminuir a velocidade."],
  },
  {
    id: "gentamicina",
    nome: "Gentamicina",
    grupo: "Antibióticos",
    unidade: "mg",
    apresentacoes: [
      { id: "10", label: "Ampola 10 mg/mL (20 mg/2 mL)", conc: 10 },
      { id: "40", label: "Ampola 40 mg/mL (80 mg/2 mL)", conc: 40 },
    ],
    diluentes: [SF, SG],
    preparos: [
      {
        id: "infusao", label: "Infusão", sub: "geralmente ≤ 1 mg/mL · 30 min",
        concPadrao: 1, tempoPadrao: 30, tempoMin: 30,
        fonte: "PDR (Gentamicin): em pediatria, diluir a volume conveniente — geralmente ≤ 1 mg/mL; infundir em 30 min a 2 h (usual 30–60 min)",
      },
    ],
    alertas: [
      "Em restrição hídrica há protocolos pediátricos com solução mais concentrada — seguir o protocolo da instituição.",
      "Não misturar com outros fármacos (betalactâmico inativa o aminoglicosídeo) — infundir separado.",
    ],
  },
  {
    id: "amicacina",
    nome: "Amicacina",
    grupo: "Antibióticos",
    unidade: "mg",
    apresentacoes: [
      { id: "50", label: "Ampola 50 mg/mL (100 mg/2 mL)", conc: 50 },
      { id: "250", label: "Ampola 250 mg/mL (500 mg/2 mL)", conc: 250 },
    ],
    diluentes: [SF, SG],
    preparos: [
      {
        id: "infusao", label: "Infusão", sub: "≈ 5 mg/mL · 30–60 min",
        concPadrao: 5, concRef: 5,
        notaConcRef: "Referência da bula: 2,5–5 mg/mL.",
        tempoPadrao: 60, tempoMin: 30,
        fonte: "Bula (FDA, Amikacin Sulfate Injection): 500 mg em 100–200 mL (2,5–5 mg/mL); crianças em 30–60 min; lactentes em 1–2 h",
      },
    ],
    alertas: ["Lactentes: infundir em 1–2 h (bula)."],
  },
  {
    id: "clindamicina",
    nome: "Clindamicina",
    grupo: "Antibióticos",
    unidade: "mg",
    apresentacoes: [{ id: "150", label: "Ampola 150 mg/mL", conc: 150 }],
    diluentes: [SF, SG],
    preparos: [
      {
        id: "infusao", label: "Infusão", sub: "≤ 18 mg/mL · ≤ 30 mg/min",
        concPadrao: 12, concMax: 18, tempoPadrao: 10, tempoMin: 10, taxaMax: { mgMin: 30 },
        fonte: "Bula (FDA, Cleocin Phosphate): não passar de 18 mg/mL nem de 30 mg/min; ex.: 300 mg/50 mL em 10 min, 600 mg/50 mL em 20 min",
      },
    ],
    criticos: ["Nunca em bolus sem diluir (bula)."],
    alertas: [],
  },
  {
    id: "metronidazol",
    nome: "Metronidazol",
    grupo: "Antibióticos",
    unidade: "mg",
    apresentacoes: [{ id: "bolsa", label: "Bolsa 500 mg/100 mL (5 mg/mL)", conc: 5, pronto: true }],
    diluentes: [],
    preparos: [
      {
        id: "pronto", label: "Pronto para uso", sub: "5 mg/mL · 30–60 min",
        semDiluir: true, tempoPadrao: 60, tempoMin: 30,
        fonte: "PedFarma (farmacos.js): IV em 30–60 min · Bula (FDA, Metronidazole Injection): solução pronta, infusão em 1 h",
      },
    ],
    alertas: [],
  },
  {
    id: "aciclovir",
    nome: "Aciclovir",
    grupo: "Antibióticos",
    unidade: "mg",
    apresentacoes: [{ id: "250", label: "Frasco 250 mg", conc: 25, recon: { volume: 10, diluente: "AD" } }],
    diluentes: [SF, SG],
    preparos: [
      {
        id: "infusao", label: "Infusão", sub: "≤ 7 mg/mL · 60 min",
        concPadrao: 7, concRef: 7,
        notaConcRef: "A bula recomenda ≤ 7 mg/mL (flebite e nefrotoxicidade).",
        tempoPadrao: 60, tempoMin: 60,
        fonte: "Bula (Aciclovir 250 mg: 10 mL → 25 mg/mL) · Bula (FDA, Acyclovir Sodium): infusão ≤ 7 mg/mL em 1 h, velocidade constante",
      },
    ],
    criticos: ["Nunca em bolus — risco de lesão renal (bula)."],
    alertas: ["Manter hidratação adequada (cristalúria).", "Não refrigerar a solução — pode precipitar (bula)."],
  },
  {
    id: "fluconazol",
    nome: "Fluconazol",
    grupo: "Antibióticos",
    unidade: "mg",
    apresentacoes: [{ id: "bolsa", label: "Bolsa 200 mg/100 mL (2 mg/mL)", conc: 2, pronto: true }],
    diluentes: [],
    preparos: [
      {
        id: "pronto", label: "Pronto para uso", sub: "2 mg/mL · ≤ 200 mg/h",
        semDiluir: true, tempoPadrao: 60, taxaMax: { mgH: 200 },
        fonte: "Bula (FDA, Diflucan IV): solução pronta; velocidade máxima de 200 mg/h · 60 min é o tempo inicial sugerido pelo módulo",
      },
    ],
    alertas: [],
  },
  {
    id: "azitromicina",
    nome: "Azitromicina IV",
    grupo: "Antibióticos",
    unidade: "mg",
    apresentacoes: [{ id: "500", label: "Frasco 500 mg", conc: 100, recon: { volume: 4.8, diluente: "AD" } }],
    diluentes: [SF, SG, RL],
    preparos: [
      {
        id: "2mg", label: "2 mg/mL", sub: "em 1 h",
        concPadrao: 2, concMax: 2, tempoPadrao: 60, tempoMin: 60,
        fonte: "Bula (FDA, Zithromax IV): 4,8 mL de AD → 100 mg/mL; diluir a 2 mg/mL e infundir em 1 h",
      },
      {
        id: "1mg", label: "1 mg/mL", sub: "em 3 h",
        concPadrao: 1, concMax: 2, tempoPadrao: 180, tempoMin: 180,
        fonte: "Bula (FDA, Zithromax IV): diluir a 1 mg/mL e infundir em 3 h",
      },
    ],
    criticos: ["Nunca em bolus nem IM (bula)."],
    alertas: ["Uso IV em crianças sem segurança e eficácia estabelecidas na bula americana (off-label)."],
  },
  {
    id: "smx-tmp",
    nome: "Sulfametoxazol + trimetoprima",
    grupo: "Antibióticos",
    unidade: "mg",
    rotuloDose: "mg de trimetoprima (TMP)",
    apresentacoes: [{ id: "amp", label: "Ampola 400 + 80 mg/5 mL (16 mg TMP/mL)", conc: 16 }],
    diluentes: [SG],
    notaDiluente: "Diluir somente em SG 5%.",
    preparos: [
      {
        id: "padrao", label: "Padrão", sub: "cada 5 mL em 125 mL",
        concPadrao: 80 / 130, concMax: 1, tempoPadrao: 90, tempoMin: 60,
        fonte: "Bula (FDA, Sulfamethoxazole and Trimethoprim Injection): cada 5 mL em 125 mL de SG 5% (75 mL em restrição hídrica); infundir em 60–90 min; nunca bolus ou IM",
      },
      {
        id: "restricao", label: "Restrição hídrica", sub: "cada 5 mL em 75 mL",
        concPadrao: 1, concMax: 1, tempoPadrao: 90, tempoMin: 60,
        fonte: "Bula (FDA, Sulfamethoxazole and Trimethoprim Injection): em restrição hídrica, cada 5 mL em 75 mL de SG 5%",
      },
    ],
    criticos: ["Nunca em bolus nem IM (bula)."],
    alertas: [
      "Usar em até 6 h (5 mL:125 mL) ou 2 h (5 mL:75 mL); turvação ou cristais → descartar (bula).",
      "Evitar em menores de 2 meses (PedFarma).",
    ],
  },

  /* ═══════════════════════ USO GERAL ═══════════════════════ */
  {
    id: "dipirona",
    nome: "Dipirona",
    grupo: "Uso geral",
    unidade: "mg",
    apresentacoes: [{ id: "500", label: "Ampola 500 mg/mL (2 mL)", conc: 500 }],
    diluentes: [SF, SG, RL],
    notaDiluente: "Diluição opcional (SG 5%, SF 0,9% ou Ringer lactato) — administrar logo após diluir.",
    preparos: [
      {
        id: "direta", label: "IV muito lenta", sub: "≤ 500 mg (1 mL)/min",
        semDiluir: true, taxaMax: { mgMin: 500 },
        fonte: "Bula Novalgina (ANVISA): IV muito lenta, sem passar de 1 mL (500 mg) por minuto; pode ser diluída em SG 5%, SF 0,9% ou Ringer lactato",
      },
    ],
    pesoMinIV: { kg: 9, texto: "Peso abaixo de 9 kg: a bula não indica a via IV (entre 3 e 11 meses ou < 9 kg, só IM)." },
    criticos: ["Contraindicada < 3 meses ou < 5 kg. IV somente a partir de 1 ano (bula)."],
    alertas: [
      "Hipotensão dose-dependente — aplicar com o paciente deitado e monitorar (bula).",
      "Não misturar com outros medicamentos na mesma seringa (bula).",
    ],
  },
  {
    id: "ondansetrona",
    nome: "Ondansetrona",
    grupo: "Uso geral",
    unidade: "mg",
    apresentacoes: [{ id: "2", label: "Ampola 2 mg/mL", conc: 2 }],
    diluentes: [SF, SG],
    preparos: [
      {
        id: "infusao", label: "Infusão 15 min", sub: "em 50 mL (≤ 10 kg: 10–50 mL)",
        volPadrao: (pesoKg) => (pesoKg > 0 && pesoKg <= 10 ? 10 : 50),
        tempoPadrao: 15, tempoMin: 15,
        fonte: "Bula (FDA, Zofran): diluir em 50 mL de SG 5% ou SF e infundir em 15 min; 6–12 meses ou ≤ 10 kg: 10–50 mL conforme a necessidade hídrica",
      },
      {
        id: "direta", label: "IV direta", sub: "sem diluir · 2–5 min",
        semDiluir: true, tempoPadrao: 5, tempoMin: 0.5,
        fonte: "Bula (FDA, Zofran): náusea e vômito pós-operatórios — sem diluir, em ≥ 30 s (de preferência 2–5 min)",
      },
    ],
    alertas: ["Prolonga o QT de forma dose-dependente — evitar no QT longo congênito (bula)."],
  },
  {
    id: "metoclopramida",
    nome: "Metoclopramida",
    grupo: "Uso geral",
    unidade: "mg",
    apresentacoes: [{ id: "5", label: "Ampola 5 mg/mL (10 mg/2 mL)", conc: 5 }],
    diluentes: [SF, SG],
    notaDiluente: "Diluição opcional.",
    preparos: [
      {
        id: "direta", label: "IV lenta", sub: "≥ 3 min",
        semDiluir: true, tempoPadrao: 3, tempoMin: 3,
        fonte: "EMA (2013, restrição de uso da metoclopramida): IV em bolus lento de no mínimo 3 min",
      },
    ],
    criticos: ["Contraindicada em menores de 1 ano — reações extrapiramidais (EMA 2013)."],
    alertas: ["Usar por no máximo 5 dias (EMA 2013)."],
  },
  {
    id: "furosemida",
    nome: "Furosemida",
    grupo: "Uso geral",
    unidade: "mg",
    apresentacoes: [{ id: "10", label: "Ampola 10 mg/mL (20 mg/2 mL)", conc: 10 }],
    diluentes: [SF, SG],
    notaDiluente: "Diluição opcional.",
    preparos: [
      {
        id: "lenta", label: "IV lenta", sub: "≤ 0,5 mg/kg/min e ≤ 4 mg/min",
        semDiluir: true, tempoPadrao: 2, tempoMin: 1, taxaMax: { mgKgMin: 0.5, mgMin: 4 },
        fonte: "Bula (FDA, Furosemide Injection): IV lenta em 1–2 min · PCH (monografia pediátrica): no máximo 0,5 mg/kg/min ou 4 mg/min, o que for menor",
      },
    ],
    alertas: ["Infusão rápida ou dose alta → ototoxicidade, sobretudo com aminoglicosídeo."],
  },
  {
    id: "levetiracetam",
    nome: "Levetiracetam",
    grupo: "Uso geral",
    unidade: "mg",
    apresentacoes: [{ id: "100", label: "Ampola 500 mg/5 mL (100 mg/mL)", conc: 100 }],
    diluentes: [SF, SG, RL],
    preparos: [
      {
        id: "infusao", label: "Infusão 15 min", sub: "≤ 15 mg/mL",
        concPadrao: 15, concRef: 15,
        notaConcRef: "A bula recomenda até 15 mg/mL.",
        tempoPadrao: 15, tempoMin: 15,
        fonte: "Bula (FDA, Keppra Injection): diluir antes do uso — em pediatria pode-se usar volume menor, sem passar de 15 mg/mL; infundir em 15 min",
      },
    ],
    alertas: ["Estado de mal epiléptico: o módulo Urgências usa diluição 1:1 em SF em 15 min — esquema mais concentrado estudado em pediatria (PDR). A bula recomenda até 15 mg/mL."],
  },
  {
    id: "hidrocortisona",
    nome: "Hidrocortisona",
    grupo: "Uso geral",
    unidade: "mg",
    apresentacoes: [
      { id: "100", label: "Frasco 100 mg", conc: 50, recon: { volume: 2, diluente: "diluente próprio" } },
      { id: "500", label: "Frasco 500 mg", conc: 125, recon: { volume: 4, diluente: "diluente próprio" } },
    ],
    diluentes: [SF, SG],
    preparos: [
      {
        id: "direta", label: "IV direta", sub: "30 s (100 mg) a 10 min (≥ 500 mg)",
        semDiluir: true,
        tempoPadraoPorDose: [{ ateDose: 100, min: 1 }, { ateDose: 499.99, min: 5 }, { min: 10 }],
        tempoMinPorDose: [{ ateDose: 499.99, min: 0.5 }, { min: 10 }],
        fonte: "Bula (FDA, Solu-Cortef): 100 mg/2 mL e 500 mg/4 mL; IV direta de 30 s (ex.: 100 mg) a 10 min (500 mg ou mais)",
      },
      {
        id: "infusao", label: "Infusão", sub: "0,1–1 mg/mL",
        concPadrao: 1, concRef: 1, concMin: 0.1,
        notaConcRef: "Faixa da bula para infusão: 0,1–1 mg/mL.",
        tempoPadrao: 30,
        fonte: "Bula (FDA, Solu-Cortef): para infusão, diluir a 0,1–1 mg/mL em SG 5% ou SF · 30 min é o tempo inicial sugerido pelo módulo",
      },
    ],
    alertas: [],
  },
  {
    id: "metilprednisolona",
    nome: "Metilprednisolona",
    grupo: "Uso geral",
    unidade: "mg",
    apresentacoes: [
      { id: "125", label: "Frasco 125 mg", conc: 62.5, recon: { volume: 2, diluente: "diluente próprio" } },
      { id: "500", label: "Frasco 500 mg", conc: 62.5, recon: { volume: 8, diluente: "diluente próprio" } },
    ],
    diluentes: [SF, SG],
    notaDiluente: "Diluição opcional em SG 5% ou SF.",
    preparos: [
      {
        id: "direta", label: "IV (doses usuais)", sub: "em vários minutos",
        semDiluir: true, tempoPadrao: 5,
        tempoMinPorDose: [{ ateDose: 500, min: null }, { min: 10 }],
        fonte: "Bula (FDA, Solu-Medrol): IV em vários minutos; mais de 500 mg em menos de 10 min → arritmia e colapso circulatório",
      },
      {
        id: "pulso", label: "Pulsoterapia", sub: "≥ 30 min",
        semDiluir: true, tempoPadrao: 30, tempoMin: 30,
        fonte: "Bula (FDA, Solu-Medrol): alta dose (30 mg/kg) IV em no mínimo 30 min",
      },
    ],
    alertas: ["Doses altas rápidas: arritmia, hipotensão e colapso circulatório (bula)."],
  },
];

/* Fontes resumidas para o rodapé do módulo. */
export const FONTES_DILUICAO =
  "Bulas (FDA/DailyMed e ANVISA) · PDR · PCH ChAMP (Perth Children's Hospital) · Queensland/NSW Neonatal Medicines · LHSC · EMA 2013 · PedFarma";
