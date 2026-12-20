// src/modulos/__tests__/canguru.test.js
// Esperados calculados à mão a partir das constantes do próprio módulo
// (LM 67 kcal · 1,2 g prot · 14 mg P · 0,15 mg Zn · 2 UI vit D por 100 mL;
//  FM85 por grama = 1 sachê: 4,3 kcal · 0,36 g · 11 mg P · 0,24 mg Zn · 35 UI;
//  fosfato tricálcico 12,9%: 1 mL = 25 mg P + 50 mg Ca).
// O FM85/dia sai do volume: plena = 1 g/25 mL (4 g/100 mL), meia = 1 g/50 mL;
// no modo manual o médico informa os sachês/dia.
import { describe, it, expect } from 'vitest';
import { calcular, finalDose, situarNaFaixa, textoFm85, detalheZinco, REF_ENTERAL } from '../canguru.jsx';

const base = {
  pesoG: '1450', pesornG: '1180', igSemStr: '29', igDiasStr: '3', diasVidaStr: '39',
  tipoDieta: 'lm', volKgStr: '155', tomadasStr: '8', fm85Modo: 'plena', sachetStr: '', formula: '',
};

describe('calcular — RNPT 29+3 sem, PN 1.180 g, 1.450 g aos 39 dias, LM puro 155 mL/kg', () => {
  const r = calcular(base);
  it('volume: 155 × 1,45 = 224,75 mL/dia, 28,09 mL por tomada (8×)', () => {
    expect(r.volTotal).toBeCloseTo(224.75, 6);
    expect(r.volTom).toBeCloseTo(28.09375, 6);
  });
  it('aporte: 103,85 kcal/kg e 1,86 g/kg de proteína', () => {
    expect(r.kcalKg).toBeCloseTo(103.85, 2);
    expect(r.protKg).toBeCloseTo(1.86, 2);
  });
  it('IGPM: 29+3 + 39 dias = 35 semanas e 0 dias', () => {
    expect(r.igCorrSem).toBe(35);
    expect(r.igCorrResto).toBe(0);
  });
  it('ferro: 3 mg/kg/dia (PN 1.000–1.499 g) × 1,45 kg = 4,35 mg → 4 gotas de sulfato ferroso', () => {
    expect(r.ferroAtivo).toBe(true);
    expect(r.ferroRate).toBe(3);
    expect(r.ferroDose).toBeCloseTo(4.35, 6);
    expect(r.ferroGotas).toBe(4);
  });
  it('fósforo: alvo 75 mg/kg − 31,47 mg da dieta = 77,29 mg → 3,09 mL/dia (4 × 0,77 mL)', () => {
    expect(r.fosAtivo).toBe(true);
    expect(r.dP).toBeCloseTo(31.465, 3);
    expect(r.pVol).toBeCloseTo(3.0914, 3);
    expect(r.pTom).toBeCloseTo(0.77285, 4);
    expect(r.pDoseMgKg).toBeCloseTo(53.3, 1);
  });
  it('cálcio que acompanha o fosfato: 3,09 mL × 50 mg/mL ÷ 1,45 kg = 106,6 mg/kg/dia', () => {
    expect(r.pCaMgKg).toBeCloseTo(106.6, 1);
  });
  it('LM puro não leva FM85 (mesmo com modo/sachês preenchidos por engano)', () => {
    expect(r.fm85G).toBe(0);
    expect(r.fm85Modo).toBeNull();
    expect(calcular({ ...base, fm85Modo: 'manual', sachetStr: '' }).fm85G).toBe(0);
  });
  it('faixa ESPGHAN 2022: 103,9 kcal/kg e 1,86 g/kg ficam abaixo (PN < 1.800 g, IGPM 35 sem)', () => {
    expect(r.refAplica).toBe(true);
    expect(r.kcalSit).toBe('abaixo');
    expect(r.protSit).toBe('abaixo');
  });
  it('zinco: indicado, mas só inicia com IGPM ≥ 36 sem (falta 1 semana)', () => {
    expect(r.znIndicado).toBe(true);
    expect(r.znAtivo).toBe(false);
    expect(r.znSemRest).toBe(1);
    expect(r.znVol).toBe(0);
  });
  it('vitamina D: alvo 800 UI (IG < 32) − dieta 4,5 − polivit 400 = 395,5 UI → 2 gotas de 200 UI', () => {
    expect(r.vitDAlvo).toBe(800);
    expect(r.polivitVD).toBeCloseTo(400, 6);
    expect(r.vitDNec).toBeCloseTo(395.505, 3);
    expect(r.vitDG200).toBe(2);
  });
});

describe('calcular — mesmo RN com LM + FM85 pleno (1 g/25 mL)', () => {
  const r = calcular({ ...base, tipoDieta: 'lm_fm85' });
  it('FM85 sai do volume: 224,75 mL ÷ 25 = 8,99 g/dia, 4 g/100 mL', () => {
    expect(r.fm85Modo).toBe('plena');
    expect(r.fm85G).toBeCloseTo(8.99, 6);
    expect(r.fm85G100).toBeCloseTo(4, 6);
    expect(r.fm85MlPorG).toBeCloseTo(25, 6);
    expect(r.fm85Acima).toBe(false);
    expect(textoFm85(r)).toBe('1 sachê (1 g) para cada 25 mL de LM · 4,0 g/100 mL · ≈ 9,0 g/dia');
  });
  it('aporte: 130,51 kcal/kg (na faixa) e 4,09 g/kg (acima de 4,0, dentro do teto de 4,5)', () => {
    expect(r.kcalKg).toBeCloseTo(130.51, 2);   // (150,5825 + 8,99 × 4,3) ÷ 1,45
    expect(r.protKg).toBeCloseTo(4.092, 3);    // (2,697 + 8,99 × 0,36) ÷ 1,45
    expect(r.kcalSit).toBe('na-faixa');
    expect(r.protSit).toBe('acima');
  });
  it('fósforo da dieta 130,36 mg (89,9 mg/kg) já cobre o alvo de 75 mg/kg — sem fosfato', () => {
    expect(r.dP).toBeCloseTo(130.355, 3);
    expect(r.pSuficDieta).toBe(true);
    expect(r.pVol).toBe(0);
    expect(r.pCaMgKg).toBe(0);
  });
  it('vitamina D: 800 − 400 (polivit) − 319,1 (dieta) = 80,9 UI → 1 gota', () => {
    expect(r.vitDNec).toBeCloseTo(80.855, 3);
    expect(r.vitDG200).toBe(1);
  });
});

describe('calcular — FM85 em meia fortificação (1 g/50 mL)', () => {
  const r = calcular({ ...base, tipoDieta: 'lm_fm85', fm85Modo: 'meia' });
  it('4,495 g/dia, 2 g/100 mL; 117,18 kcal/kg (na faixa) e 2,98 g/kg (abaixo)', () => {
    expect(r.fm85G).toBeCloseTo(4.495, 6);
    expect(r.fm85G100).toBeCloseTo(2, 6);
    expect(r.kcalKg).toBeCloseTo(117.18, 2);
    expect(r.protKg).toBeCloseTo(2.976, 3);
    expect(r.kcalSit).toBe('na-faixa');
    expect(r.protSit).toBe('abaixo');
  });
  it('fósforo da dieta 80,91 mg → faltam 27,84 mg → 1,11 mL/dia de fosfato', () => {
    expect(r.dP).toBeCloseTo(80.91, 3);
    expect(r.pVol).toBeCloseTo(1.1136, 4);
  });
});

describe('calcular — FM85 em modo manual (sachês/dia informados)', () => {
  const r = calcular({ ...base, tipoDieta: 'lm_fm85', fm85Modo: 'manual', sachetStr: '6' });
  it('6 sachês em 224,75 mL = 2,67 g/100 mL (1 sachê para cada 37,5 mL)', () => {
    expect(r.fm85G).toBe(6);
    expect(r.fm85G100).toBeCloseTo(2.6696, 4);
    expect(r.fm85MlPorG).toBeCloseTo(37.4583, 4);
    expect(r.fm85Acima).toBe(false);
    expect(textoFm85(r)).toBe('6 sachês/dia (1 g cada) · 2,7 g/100 mL · 1 sachê para cada 37,5 mL de LM');
  });
  it('aporte sobe para 121,64 kcal/kg e 3,35 g/kg (proteína ainda abaixo de 3,5)', () => {
    expect(r.kcalKg).toBeCloseTo(121.64, 2);
    expect(r.protKg).toBeCloseTo(3.35, 2);
    expect(r.kcalSit).toBe('na-faixa');
    expect(r.protSit).toBe('abaixo');
  });
  it('fósforo da dieta 97,47 mg → falta 11,29 mg → 0,45 mL/dia', () => {
    expect(r.dP).toBeCloseTo(97.465, 3);
    expect(r.pVol).toBeCloseTo(0.4514, 3);
  });
  it('vitamina D: faltam 185,5 UI → 1 gota', () => {
    expect(r.vitDNec).toBeCloseTo(185.505, 3);
    expect(r.vitDG200).toBe(1);
  });
  it('aceita vírgula decimal e avisa acima de 4 g/100 mL (12 sachês = 5,34 g/100 mL)', () => {
    expect(calcular({ ...base, tipoDieta: 'lm_fm85', fm85Modo: 'manual', sachetStr: '6,5' }).fm85G).toBe(6.5);
    const alto = calcular({ ...base, tipoDieta: 'lm_fm85', fm85Modo: 'manual', sachetStr: '12' });
    expect(alto.fm85G100).toBeCloseTo(5.339, 3);
    expect(alto.fm85Acima).toBe(true);
  });
  it('sem sachês válidos (vazio, zero, negativo, texto) ou modo desconhecido não gera prescrição', () => {
    const m = { ...base, tipoDieta: 'lm_fm85', fm85Modo: 'manual' };
    expect(calcular({ ...m, sachetStr: '' })).toBeNull();
    expect(calcular({ ...m, sachetStr: '0' })).toBeNull();
    expect(calcular({ ...m, sachetStr: '-2' })).toBeNull();
    expect(calcular({ ...m, sachetStr: 'abc' })).toBeNull();
    expect(calcular({ ...base, tipoDieta: 'lm_fm85', fm85Modo: 'dobro' })).toBeNull();
  });
});

describe('faixa de referência ESPGHAN 2022 — energia 115–140 (teto 160) · proteína 3,5–4,0 (teto 4,5)', () => {
  it('limites de energia', () => {
    expect(situarNaFaixa(114.9, REF_ENTERAL.kcal)).toBe('abaixo');
    expect(situarNaFaixa(115, REF_ENTERAL.kcal)).toBe('na-faixa');
    expect(situarNaFaixa(140, REF_ENTERAL.kcal)).toBe('na-faixa');
    expect(situarNaFaixa(140.1, REF_ENTERAL.kcal)).toBe('acima');
    expect(situarNaFaixa(160, REF_ENTERAL.kcal)).toBe('acima');
    expect(situarNaFaixa(160.1, REF_ENTERAL.kcal)).toBe('acima-teto');
  });
  it('limites de proteína', () => {
    expect(situarNaFaixa(3.49, REF_ENTERAL.prot)).toBe('abaixo');
    expect(situarNaFaixa(3.5, REF_ENTERAL.prot)).toBe('na-faixa');
    expect(situarNaFaixa(4, REF_ENTERAL.prot)).toBe('na-faixa');
    expect(situarNaFaixa(4.01, REF_ENTERAL.prot)).toBe('acima');
    expect(situarNaFaixa(4.5, REF_ENTERAL.prot)).toBe('acima');
    expect(situarNaFaixa(4.51, REF_ENTERAL.prot)).toBe('acima-teto');
  });
  it('só compara em pré-termo com PN < 1.800 g e IGPM < 40 semanas', () => {
    const pn1800 = calcular({ ...base, pesornG: '1800', igSemStr: '33', igDiasStr: '0', diasVidaStr: '14' });
    expect(pn1800.refAplica).toBe(false);
    expect(pn1800.kcalSit).toBeNull();
    const igpm40 = calcular({ ...base, igSemStr: '30', igDiasStr: '0', diasVidaStr: '70' });
    expect(igpm40.igCorrSem).toBe(40);
    expect(igpm40.refAplica).toBe(false);
    const termo = calcular({ ...base, pesoG: '3400', pesornG: '3200', igSemStr: '39', igDiasStr: '0', diasVidaStr: '10' });
    expect(termo.refAplica).toBe(false);
    expect(termo.protSit).toBeNull();
  });
});

describe('calcular — critérios de início e suspensão', () => {
  it('ferro só inicia aos 30 dias de vida no pré-termo', () => {
    const r = calcular({ ...base, diasVidaStr: '20' });
    expect(r.ferroAtivo).toBe(false);
    expect(r.ferroGotas).toBe(0);
    expect(r.ferroDiasRest).toBe(10);
  });
  it('dose de ferro por peso de nascimento: 4 / 3 / 2 / 1 mg/kg/dia', () => {
    expect(calcular({ ...base, pesornG: '900' }).ferroRate).toBe(4);
    expect(calcular({ ...base, pesornG: '1200' }).ferroRate).toBe(3);
    expect(calcular({ ...base, pesornG: '2000' }).ferroRate).toBe(2);
    expect(calcular({ ...base, igSemStr: '36', pesornG: '2600' }).ferroRate).toBe(1);
  });
  it('gotas de ferro conforme a apresentação (1,25 / 2,5 / 5 mg Fe por gota)', () => {
    expect(calcular({ ...base, ferroMarca: 'sulfato' }).ferroGotas).toBe(4);
    expect(calcular({ ...base, ferroMarca: 'neutrofer' }).ferroGotas).toBe(2);
    expect(calcular({ ...base, ferroMarca: 'myrafer' }).ferroGotas).toBe(1);
  });
  it('zinco ativo com IGPM ≥ 36 sem: 2 mg/kg − dieta, em mL conforme a concentração', () => {
    const e = { ...base, pesoG: '1900', pesornG: '1300', igSemStr: '30', igDiasStr: '0', diasVidaStr: '50', volKgStr: '160' };
    const r = calcular(e);
    expect(r.igCorrSem).toBe(37);
    expect(r.znAtivo).toBe(true);
    expect(r.znRate).toBe(2);
    expect(r.znNec).toBeCloseTo(3.344, 3);          // 2 × 1,9 − 0,456
    expect(r.znVol).toBeCloseTo(0.6688, 4);         // 5 mg/mL
    expect(calcular({ ...e, znMarca: 'biozinc' }).znVol).toBeCloseTo(0.836, 3); // 4 mg/mL
    expect(r.znTetoAplicado).toBe(false);
    expect(r.znNecRegra).toBeCloseTo(3.344, 3);
    expect(detalheZinco(r)).toBe('2 mg/kg/dia · <32s ou PN<1500g · sulfato de zinco 5 mg/mL');
  });
  it('zinco para no teto de 5 mg/dia (SBP 2024) quando a regra passaria disso', () => {
    // 3.200 g, LM 150 mL/kg: 2 × 3,2 − 0,72 (dieta) = 5,68 mg/dia → fica em 5 mg/dia
    const e = { ...base, pesoG: '3200', pesornG: '1300', igSemStr: '30', igDiasStr: '0', diasVidaStr: '100', volKgStr: '150' };
    const r = calcular(e);
    expect(r.znAtivo).toBe(true);
    expect(r.znNecRegra).toBeCloseTo(5.68, 3);
    expect(r.znTetoAplicado).toBe(true);
    expect(r.znNec).toBe(5);
    expect(r.znVol).toBe(1);                                         // 5 mg ÷ 5 mg/mL
    expect(calcular({ ...e, znMarca: 'biozinc' }).znVol).toBe(1.25); // 5 mg ÷ 4 mg/mL
    expect(detalheZinco(r)).toBe('teto de 5 mg/dia — SBP 2024 · pela regra de 2 mg/kg/dia seriam 5,7 mg/dia · sulfato de zinco 5 mg/mL');
  });
  it('zinco no limite: a dose sugerida nunca passa de 5 mg/dia', () => {
    // 1 mg/kg × 5,72 kg − 0,72 mg da dieta (480 mL de LM) = 5,00 mg/dia
    const r = calcular({ ...base, pesoG: '5720', pesornG: '2000', igSemStr: '34', igDiasStr: '0', diasVidaStr: '100', volKgStr: String(480 / 5.72) });
    expect(r.znNecRegra).toBeCloseTo(5, 6);
    expect(r.znNec).toBeLessThanOrEqual(5);
  });
  it('fósforo é suspenso ao atingir IGPM de 40 semanas', () => {
    const r = calcular({ ...base, igSemStr: '30', igDiasStr: '0', diasVidaStr: '75' });
    expect(r.igCorrSem).toBe(40);
    expect(r.fosSuspenso).toBe(true);
    expect(r.fosAtivo).toBe(false);
    expect(r.pVol).toBe(0);
  });
  it('RN a termo: sem fósforo nem zinco; vitamina D coberta pelo polivitamínico', () => {
    const r = calcular({ ...base, pesoG: '3400', pesornG: '3200', igSemStr: '39', igDiasStr: '0', diasVidaStr: '10', volKgStr: '150' });
    expect(r.preT).toBe(false);
    expect(r.fosIndicado).toBe(false);
    expect(r.znIndicado).toBe(false);
    expect(r.vitDAlvo).toBe(400);
    expect(r.vitDNec).toBe(0);
    expect(r.vitDG200).toBe(0);
  });
});

describe('calcular — entradas inválidas não geram prescrição', () => {
  it('IG fora de 22–45 semanas', () => {
    expect(calcular({ ...base, igSemStr: '21' })).toBeNull();
    expect(calcular({ ...base, igSemStr: '46' })).toBeNull();
  });
  it('peso atual, peso de nascimento ou volume ausentes', () => {
    expect(calcular({ ...base, pesoG: '' })).toBeNull();
    expect(calcular({ ...base, pesornG: '' })).toBeNull();
    expect(calcular({ ...base, volKgStr: '' })).toBeNull();
  });
  it('peso ou volume zerados/negativos', () => {
    expect(calcular({ ...base, pesoG: '0' })).toBeNull();
    expect(calcular({ ...base, pesoG: '-1450' })).toBeNull();
    expect(calcular({ ...base, volKgStr: '-150' })).toBeNull();
  });
  it('aceita vírgula decimal no volume', () => {
    expect(calcular({ ...base, volKgStr: '155,5' }).volTotal).toBeCloseTo(225.475, 3);
  });
});

describe('finalDose — dose editada manualmente x sugerida', () => {
  it('usa a sugerida quando o campo está vazio ou inválido', () => {
    expect(finalDose('', 4)).toBe(4);
    expect(finalDose('abc', 4)).toBe(4);
    expect(finalDose('-1', 4)).toBe(4);
  });
  it('usa a manual quando válida (vírgula ou ponto)', () => {
    expect(finalDose('3', 4)).toBe(3);
    expect(finalDose('2,5', 4)).toBe(2.5);
    expect(finalDose('2.5', 4)).toBe(2.5);
    expect(finalDose('0', 4)).toBe(0);
  });
});
