// src/lib/calc/__tests__/diluicao.test.js
import { describe, it, expect } from "vitest";
import {
  parseNum, arredondaVolumeAcima, porDose, taxaMaxPorMin, tempoMinimo,
  tempoPadrao, volumePadrao, calcularPreparo, avaliarPreparo, fmtNum,
} from "../diluicao.js";
import { DILUICOES, GRUPOS_DILUICAO } from "../../diluicoes.js";

const droga = (id) => DILUICOES.find((d) => d.id === id);
const preparo = (id, pid) => droga(id).preparos.find((p) => p.id === pid);

describe("parseNum", () => {
  it("aceita vírgula e ponto", () => {
    expect(parseNum("12,5")).toBe(12.5);
    expect(parseNum("12.5")).toBe(12.5);
  });
  it("inválido → null (nunca NaN)", () => {
    for (const v of ["", "abc", "0", "-3", null, undefined]) expect(parseNum(v)).toBeNull();
  });
});

describe("arredondaVolumeAcima", () => {
  it("1 casa abaixo de 10 mL, múltiplo de 0,5 acima", () => {
    expect(arredondaVolumeAcima(2.34)).toBe(2.4);
    expect(arredondaVolumeAcima(2.3)).toBe(2.3);
    expect(arredondaVolumeAcima(12.01)).toBe(12.5);
    expect(arredondaVolumeAcima(12.6)).toBe(13);
    expect(arredondaVolumeAcima(25)).toBe(25);
  });
  it("inválido → null", () => {
    expect(arredondaVolumeAcima(0)).toBeNull();
    expect(arredondaVolumeAcima(NaN)).toBeNull();
  });
});

describe("porDose / taxaMaxPorMin", () => {
  const f = [{ ateDose: 500, min: 3 }, { min: 10 }];
  it("escolhe a faixa", () => {
    expect(porDose(f, 250)).toBe(3);
    expect(porDose(f, 500)).toBe(3);
    expect(porDose(f, 1000)).toBe(10);
    expect(porDose(null, 100)).toBeNull();
  });
  it("teto mais restritivo vence; mg/kg/min só com peso", () => {
    expect(taxaMaxPorMin({ mgKgMin: 0.5, mgMin: 4 }, 4)).toBe(2);
    expect(taxaMaxPorMin({ mgKgMin: 0.5, mgMin: 4 }, 20)).toBe(4);
    expect(taxaMaxPorMin({ mgKgMin: 0.5, mgMin: 4 }, null)).toBe(4);
    expect(taxaMaxPorMin({ mgH: 200 })).toBeCloseTo(200 / 60, 6);
    expect(taxaMaxPorMin(null)).toBeNull();
  });
});

describe("Exemplos de bancada", () => {
  it("Ceftriaxona 500 mg (frasco 1 g/10 mL): 5 mL aspirados, 12,5 mL finais, 25 mL/h em 30 min", () => {
    const p = preparo("ceftriaxona", "infusao");
    const vf = volumePadrao(p, 500, 100);
    expect(vf).toBe(12.5);
    const r = calcularPreparo({ dose: 500, concEstoque: 100, volFinal: vf, tempo: 30 });
    expect(r.volAspirar).toBe(5);
    expect(r.volDiluente).toBe(7.5);
    expect(r.concFinal).toBe(40);
    expect(r.vazao).toBe(25);
    expect(avaliarPreparo({ droga: droga("ceftriaxona"), preparo: p, dose: 500, resultado: r, tempo: 30 })).toEqual([]);
  });

  it("Vancomicina 150 mg: 30 mL a 5 mg/mL, 60 min → 30 mL/h", () => {
    const p = preparo("vancomicina", "infusao");
    const vf = volumePadrao(p, 150, 50);
    expect(vf).toBe(30);
    expect(tempoPadrao(p, 150)).toBe(60);
    const r = calcularPreparo({ dose: 150, concEstoque: 50, volFinal: vf, tempo: 60 });
    expect(r.vazao).toBe(30);
  });

  it("Vancomicina 1 g: teto de 10 mg/min impõe 100 min", () => {
    const p = preparo("vancomicina", "infusao");
    expect(tempoMinimo(p, 1000)).toBe(100);
    expect(tempoPadrao(p, 1000)).toBe(100);
  });

  it("Clindamicina 600 mg: 30 mg/min → mínimo 20 min (bula)", () => {
    const p = preparo("clindamicina", "infusao");
    expect(tempoMinimo(p, 600)).toBe(20);
    expect(tempoPadrao(p, 600)).toBe(20);
    expect(tempoPadrao(p, 150)).toBe(10);
  });

  it("SMX-TMP 80 mg TMP: 5 mL + 125 mL = 130 mL", () => {
    const p = preparo("smx-tmp", "padrao");
    const vf = volumePadrao(p, 80, 16);
    expect(vf).toBe(130);
    const r = calcularPreparo({ dose: 80, concEstoque: 16, volFinal: vf, tempo: 90 });
    expect(r.volAspirar).toBe(5);
    expect(r.volDiluente).toBe(125);
  });

  it("SMX-TMP restrição: 5 mL + 75 mL = 80 mL", () => {
    const vf = volumePadrao(preparo("smx-tmp", "restricao"), 80, 16);
    expect(vf).toBe(80);
  });

  it("Ampicilina direta: 1 g exige ≥ 10 min; 500 mg ≥ 3 min", () => {
    const p = preparo("ampicilina", "direta");
    expect(tempoMinimo(p, 1000)).toBe(10);
    expect(tempoMinimo(p, 500)).toBe(3);
    expect(tempoPadrao(p, 1000)).toBe(15);
    expect(volumePadrao(p, 1000, 100)).toBe(10);
  });

  it("Furosemida 10 mg em 4 kg: 2 mg/min → 5 min", () => {
    const p = preparo("furosemida", "lenta");
    expect(tempoMinimo(p, 10, 4)).toBe(5);
    expect(tempoPadrao(p, 10, 4)).toBe(5);
    // sem peso, só o teto de 4 mg/min
    expect(tempoMinimo(p, 10, null)).toBe(2.5);
  });

  it("Dipirona 250 mg: 500 mg/min → tempo sugerido 1 min, sem diluir", () => {
    const p = preparo("dipirona", "direta");
    expect(tempoPadrao(p, 250)).toBe(1);
    expect(volumePadrao(p, 250, 500)).toBe(0.5);
  });

  it("Ondansetrona: 10 mL até 10 kg, 50 mL acima", () => {
    const p = preparo("ondansetrona", "infusao");
    expect(volumePadrao(p, 1.5, 2, 9)).toBe(10);
    expect(volumePadrao(p, 4, 2, 30)).toBe(50);
    expect(volumePadrao(p, 4, 2, null)).toBe(50);
  });

  it("Penicilina G (UI): 250.000 UI → 0,5 mL aspirados e 2,5 mL finais", () => {
    const p = preparo("penicilina-g", "infusao");
    const vf = volumePadrao(p, 250000, 500000);
    expect(vf).toBe(2.5);
    const r = calcularPreparo({ dose: 250000, concEstoque: 500000, volFinal: vf, tempo: 30 });
    expect(r.volAspirar).toBe(0.5);
  });
});

describe("avaliarPreparo — alertas", () => {
  it("concentração acima do máximo → erro", () => {
    const p = preparo("vancomicina", "infusao");
    const r = calcularPreparo({ dose: 500, concEstoque: 50, volFinal: 40, tempo: 60 });
    const a = avaliarPreparo({ droga: droga("vancomicina"), preparo: p, dose: 500, resultado: r, tempo: 60 });
    expect(a.some((x) => x.nivel === "erro" && /máximo/.test(x.texto))).toBe(true);
  });
  it("entre referência e máximo → alerta âmbar com a nota", () => {
    const p = preparo("vancomicina", "infusao");
    const r = calcularPreparo({ dose: 500, concEstoque: 50, volFinal: 70, tempo: 60 });
    const a = avaliarPreparo({ droga: droga("vancomicina"), preparo: p, dose: 500, resultado: r, tempo: 60 });
    expect(a.find((x) => x.nivel === "alerta").texto).toMatch(/restrição hídrica/);
    expect(a.some((x) => x.nivel === "erro")).toBe(false);
  });
  it("tempo abaixo do mínimo → erro", () => {
    const p = preparo("vancomicina", "infusao");
    const r = calcularPreparo({ dose: 500, concEstoque: 50, volFinal: 100, tempo: 30 });
    const a = avaliarPreparo({ droga: droga("vancomicina"), preparo: p, dose: 500, resultado: r, tempo: 30 });
    expect(a.some((x) => x.nivel === "erro" && /Tempo/.test(x.texto))).toBe(true);
  });
  it("volume final menor que o aspirado → erro", () => {
    const p = preparo("ceftriaxona", "infusao");
    const r = calcularPreparo({ dose: 1000, concEstoque: 100, volFinal: 5, tempo: 30 });
    expect(r.volumeInsuficiente).toBe(true);
    const a = avaliarPreparo({ droga: droga("ceftriaxona"), preparo: p, dose: 1000, resultado: r, tempo: 30 });
    expect(a.some((x) => /menor que o volume aspirado/.test(x.texto))).toBe(true);
  });
  it("dipirona em < 9 kg → erro de via", () => {
    const p = preparo("dipirona", "direta");
    const r = calcularPreparo({ dose: 100, concEstoque: 500, volFinal: 0.2, tempo: 1 });
    const a = avaliarPreparo({ droga: droga("dipirona"), preparo: p, dose: 100, pesoKg: 7, resultado: r, tempo: 1 });
    expect(a.some((x) => x.nivel === "erro" && /9 kg/.test(x.texto))).toBe(true);
  });
  it("volume a aspirar < 0,1 mL → alerta", () => {
    const p = preparo("gentamicina", "infusao");
    const r = calcularPreparo({ dose: 3, concEstoque: 40, volFinal: 3, tempo: 30 });
    const a = avaliarPreparo({ droga: droga("gentamicina"), preparo: p, dose: 3, resultado: r, tempo: 30 });
    expect(a.some((x) => /difícil de medir/.test(x.texto))).toBe(true);
  });
  it("furosemida sem peso → pede o peso", () => {
    const p = preparo("furosemida", "lenta");
    const r = calcularPreparo({ dose: 10, concEstoque: 10, volFinal: 1, tempo: 3 });
    const a = avaliarPreparo({ droga: droga("furosemida"), preparo: p, dose: 10, resultado: r, tempo: 3 });
    expect(a.some((x) => /Informe o peso/.test(x.texto))).toBe(true);
  });
});

describe("Entradas inválidas e extremas", () => {
  it("calcularPreparo devolve null com zero/NaN", () => {
    expect(calcularPreparo({ dose: 0, concEstoque: 100, volFinal: 10, tempo: 30 })).toBeNull();
    expect(calcularPreparo({ dose: 100, concEstoque: 100, volFinal: NaN, tempo: 30 })).toBeNull();
    expect(calcularPreparo({ dose: 100, concEstoque: 100, volFinal: 10, tempo: 0 })).toBeNull();
  });
  it("dose minúscula (RN 0,3 kg) e dose grande não geram NaN", () => {
    for (const d of DILUICOES) {
      for (const p of d.preparos) {
        for (const a of d.apresentacoes) {
          for (const dose of [0.5, 5000]) {
            const vf = volumePadrao(p, dose, a.conc, 0.3);
            const t = tempoPadrao(p, dose, 0.3) ?? 30;
            const r = calcularPreparo({ dose, concEstoque: a.conc, volFinal: vf, tempo: t });
            expect(Number.isFinite(r.vazao)).toBe(true);
            expect(Number.isFinite(r.concFinal)).toBe(true);
          }
        }
      }
    }
  });
  it("fmtNum nunca devolve NaN", () => {
    expect(fmtNum(NaN)).toBe("—");
    expect(fmtNum(2.5)).toBe("2,5");
  });
});

describe("Sanidade do catálogo DILUICOES", () => {
  it("ids únicos e grupo válido", () => {
    const ids = DILUICOES.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const d of DILUICOES) expect(GRUPOS_DILUICAO).toContain(d.grupo);
  });
  it("todo preparo tem label e fonte; toda apresentação tem concentração > 0", () => {
    for (const d of DILUICOES) {
      expect(d.apresentacoes.length).toBeGreaterThan(0);
      for (const a of d.apresentacoes) expect(a.conc).toBeGreaterThan(0);
      for (const p of d.preparos) {
        expect(p.label).toBeTruthy();
        expect(String(p.fonte || "").length).toBeGreaterThan(10);
      }
    }
  });
  it("concentração-padrão nunca acima do máximo do próprio preparo", () => {
    for (const d of DILUICOES) for (const p of d.preparos) {
      if (p.concPadrao != null && p.concMax != null) expect(p.concPadrao).toBeLessThanOrEqual(p.concMax);
      if (p.concPadrao != null && p.concMin != null) expect(p.concPadrao).toBeGreaterThanOrEqual(p.concMin);
    }
  });
  it("tempo padrão nunca abaixo do mínimo fixo", () => {
    for (const d of DILUICOES) for (const p of d.preparos) {
      if (p.tempoPadrao != null && p.tempoMin != null) expect(p.tempoPadrao).toBeGreaterThanOrEqual(p.tempoMin);
    }
  });
  it("o volume padrão sempre respeita o máximo de concentração", () => {
    for (const d of DILUICOES) for (const p of d.preparos) for (const a of d.apresentacoes) {
      for (const dose of [10, 75, 333, 1000]) {
        const vf = volumePadrao(p, dose, a.conc, 15);
        const r = calcularPreparo({ dose, concEstoque: a.conc, volFinal: vf, tempo: 30 });
        if (p.concMax != null && !p.semDiluir) expect(r.concFinal).toBeLessThanOrEqual(p.concMax + 1e-9);
      }
    }
  });
  it("nenhum dado de dose no catálogo (dono: PedFarma)", () => {
    for (const d of DILUICOES) {
      expect(d.dose).toBeUndefined();
      expect(d.indicacoes).toBeUndefined();
    }
  });
});
