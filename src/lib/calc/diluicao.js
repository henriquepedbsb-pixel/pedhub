// src/lib/calc/diluicao.js
// Contas puras do módulo Diluição de Medicamentos (diluicao-medicamentos.jsx).
// Não guarda nenhum valor clínico: limites, concentrações e tempos vêm de
// src/lib/diluicoes.js (cada preparo com `fonte`). Aqui só a aritmética:
//   volume a aspirar = dose ÷ concentração do frasco/ampola
//   volume final     = dose ÷ concentração-alvo (arredondado para CIMA, para a
//                      concentração final nunca passar do alvo)
//   vazão (mL/h)     = volume final × 60 ÷ tempo (min)
// O módulo não calcula dose — a dose vem do médico (PedFarma é o dono das doses).

/* Número positivo a partir do texto digitado (vírgula ou ponto). Vazio,
   texto, zero ou negativo → null (nunca NaN). */
export function parseNum(s) {
  if (s === null || s === undefined) return null;
  const v = parseFloat(String(s).replace(",", "."));
  return Number.isFinite(v) && v > 0 ? v : null;
}

/* Arredonda um volume para cima: 1 casa abaixo de 10 mL, múltiplo de 0,5 mL a
   partir de 10 mL. Para cima de propósito — a concentração final fica ≤ ao alvo. */
export function arredondaVolumeAcima(v) {
  if (!Number.isFinite(v) || v <= 0) return null;
  const eps = 1e-9;
  return v < 10 ? Math.ceil(v * 10 - eps) / 10 : Math.ceil(v * 2 - eps) / 2;
}

/* Escolhe o valor de uma tabela por faixa de dose:
   faixas = [{ ateDose: 500, min: 3 }, { min: 10 }] → primeira faixa cuja
   `ateDose` cobre a dose; a última (sem ateDose) vale para o resto. */
export function porDose(faixas, dose) {
  if (!Array.isArray(faixas) || !faixas.length || !Number.isFinite(dose)) return null;
  const f = faixas.find((x) => x.ateDose == null || dose <= x.ateDose);
  return f && f.min != null ? f.min : null;
}

/* Maior velocidade permitida em unidade/min, combinando os tetos do preparo:
   taxaMax = { mgMin?, mgH?, mgKgMin? } — vale o MENOR (o mais restritivo).
   mgKgMin só entra quando há peso. Sem teto aplicável → null. */
export function taxaMaxPorMin(taxaMax, pesoKg) {
  if (!taxaMax) return null;
  const c = [];
  if (taxaMax.mgMin != null) c.push(taxaMax.mgMin);
  if (taxaMax.mgH != null) c.push(taxaMax.mgH / 60);
  if (taxaMax.mgKgMin != null && Number.isFinite(pesoKg) && pesoKg > 0) c.push(taxaMax.mgKgMin * pesoKg);
  return c.length ? Math.min(...c) : null;
}

/* Tempo mínimo (min) para a dose: o maior entre o tempo mínimo fixo, o tempo
   mínimo por faixa de dose e o tempo imposto pela velocidade máxima. */
export function tempoMinimo(preparo, dose, pesoKg) {
  if (!preparo || !Number.isFinite(dose) || dose <= 0) return null;
  const c = [];
  if (preparo.tempoMin != null) c.push(preparo.tempoMin);
  const pd = porDose(preparo.tempoMinPorDose, dose);
  if (pd != null) c.push(pd);
  const cap = taxaMaxPorMin(preparo.taxaMax, pesoKg);
  if (cap) c.push(dose / cap);
  return c.length ? Math.max(...c) : null;
}

/* Tempo sugerido (min): o padrão do preparo, nunca abaixo do mínimo. Quando o
   mínimo manda (ou não há padrão), arredonda para o minuto inteiro acima. */
export function tempoPadrao(preparo, dose, pesoKg) {
  if (!preparo || !Number.isFinite(dose) || dose <= 0) return null;
  const base = preparo.tempoPadraoPorDose ? porDose(preparo.tempoPadraoPorDose, dose) : preparo.tempoPadrao;
  const min = tempoMinimo(preparo, dose, pesoKg);
  if (base == null && min == null) return null;
  if (base != null && (min == null || base >= min)) return base;
  return Math.max(1, Math.ceil(min - 1e-9));
}

/* Volume final sugerido (mL):
   - semDiluir → o próprio volume aspirado (sem diluente);
   - volPadrao(pesoKg) → volume fixo de referência (ex.: ondansetrona 50 mL);
   - concPadrao → dose ÷ concentração-alvo, arredondado para cima.
   Nunca menor que o volume aspirado. */
export function volumePadrao(preparo, dose, concEstoque, pesoKg) {
  if (!preparo || !(dose > 0) || !(concEstoque > 0)) return null;
  const vAsp = dose / concEstoque;
  if (preparo.semDiluir) return vAsp;
  let v = null;
  if (typeof preparo.volPadrao === "function") v = preparo.volPadrao(pesoKg);
  else if (preparo.concPadrao > 0) v = arredondaVolumeAcima(dose / preparo.concPadrao);
  if (v == null) return vAsp;
  return Math.max(vAsp, v);
}

/* Conta do preparo. Entrada inválida → null (a tela não mostra resultado). */
export function calcularPreparo({ dose, concEstoque, volFinal, tempo }) {
  if (!(dose > 0) || !(concEstoque > 0) || !(volFinal > 0) || !(tempo > 0)) return null;
  const volAspirar = dose / concEstoque;
  return {
    volAspirar,
    volDiluente: Math.max(0, volFinal - volAspirar),
    volFinal,
    concFinal: dose / volFinal,
    vazao: (volFinal * 60) / tempo,       // mL/h (= microgotas/min)
    taxaPorMin: dose / tempo,             // unidade (mg ou UI) por minuto
    volumeInsuficiente: volFinal < volAspirar - 1e-9,
  };
}

/* Formata número para texto de alerta/tela (vírgula decimal, milhar com ponto). */
export function fmtNum(n, casas = 1) {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("pt-BR", { maximumFractionDigits: casas });
}

/* Alertas do preparo calculado. nivel: "erro" (vermelho) | "alerta" (âmbar).
   Os limites vêm do preparo/droga; esta função só compara. */
export function avaliarPreparo({ droga, preparo, dose, pesoKg, resultado, tempo }) {
  const out = [];
  if (!droga || !preparo || !resultado) return out;
  const u = droga.unidade || "mg";
  const { concFinal, volAspirar, volumeInsuficiente } = resultado;
  const tol = 1e-6;

  if (volumeInsuficiente) {
    out.push({ nivel: "erro", texto: `Volume final menor que o volume aspirado (${fmtNum(volAspirar, 2)} mL). Aumente o volume final.` });
  }
  if (preparo.concMax != null && concFinal > preparo.concMax * (1 + tol)) {
    out.push({ nivel: "erro", texto: `Concentração final ${fmtNum(concFinal, 2)} ${u}/mL acima do máximo de ${fmtNum(preparo.concMax, 2)} ${u}/mL. Aumente o volume final.` });
  } else if (preparo.concRef != null && concFinal > preparo.concRef * (1 + tol)) {
    out.push({ nivel: "alerta", texto: `Concentração final ${fmtNum(concFinal, 2)} ${u}/mL acima da referência de ${fmtNum(preparo.concRef, 2)} ${u}/mL.${preparo.notaConcRef ? " " + preparo.notaConcRef : ""}` });
  }
  if (preparo.concMin != null && concFinal < preparo.concMin * (1 - tol)) {
    out.push({ nivel: "alerta", texto: `Concentração final ${fmtNum(concFinal, 2)} ${u}/mL abaixo da faixa de referência (mínimo ${fmtNum(preparo.concMin, 2)} ${u}/mL).` });
  }
  const tMin = tempoMinimo(preparo, dose, pesoKg);
  if (tMin != null && tempo < tMin - 1e-9) {
    out.push({ nivel: "erro", texto: `Tempo de ${fmtNum(tempo, 1)} min abaixo do mínimo para esta dose (${fmtNum(Math.ceil(tMin * 10) / 10, 1)} min).` });
  }
  if (preparo.taxaMax && preparo.taxaMax.mgKgMin != null && !(pesoKg > 0)) {
    out.push({ nivel: "alerta", texto: `Informe o peso para conferir o limite de ${fmtNum(preparo.taxaMax.mgKgMin, 2)} ${u}/kg/min.` });
  }
  if (volAspirar > 0 && volAspirar < 0.1) {
    out.push({ nivel: "alerta", texto: `Volume a aspirar de ${fmtNum(volAspirar, 3)} mL — difícil de medir. Considere apresentação menos concentrada ou diluição intermediária.` });
  }
  if (droga.pesoMinIV && pesoKg > 0 && pesoKg < droga.pesoMinIV.kg) {
    out.push({ nivel: "erro", texto: droga.pesoMinIV.texto });
  }
  return out;
}
