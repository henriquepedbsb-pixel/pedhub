// src/modulos/diluicao-medicamentos.jsx
/**
 * Diluição de Medicamentos — PedHub
 * Preparo IV intermitente de antibióticos e medicações de uso geral:
 * reconstituição → volume a aspirar → diluente até o volume final →
 * tempo de infusão → vazão na bomba (mL/h).
 *
 * Dados (com fonte por preparo): src/lib/diluicoes.js
 * Contas puras + testes:         src/lib/calc/diluicao.js
 * Não calcula dose — a dose prescrita vem do médico (PedFarma é o dono das doses).
 * Infusão contínua neonatal fica em dilucao-bic.
 */
import { useState, useMemo } from "react";
import { Info, AlertTriangle, AlertOctagon, Search, RotateCcw, FlaskRound } from "lucide-react";
import RodapeModulo from "../components/RodapeModulo";
import Segmentado from "../components/Segmentado";
import BarraResultado, { BARRA_RESULTADO_H } from "../components/BarraResultado";
import BotaoCopiar from "../components/BotaoCopiar";
import AvisoSanidade from "../components/AvisoSanidade";
import OrigemPeso from "../components/OrigemPeso";
import { avisoPesoKg } from "../lib/sanity";
import { limparDecimal } from "../lib/numero";
import { useCampoPeso } from "../lib/paciente";
import { montarTextoConduta } from "../lib/exportarTexto";
import { DILUICOES, GRUPOS_DILUICAO, FONTES_DILUICAO } from "../lib/diluicoes";
import {
  parseNum, volumePadrao, tempoPadrao, tempoMinimo, calcularPreparo, avaliarPreparo, fmtNum,
} from "../lib/calc/diluicao";

/* Cor de identidade do módulo (hex fixo — regra 3) e cores semânticas. */
const COR = "#A21CAF";
const VERMELHO = "#DC2626";
const AMBAR = "#D97706";

/* ── Formatação só de exibição ─────────────────────────────────────────── */
const fmtVol = (v) => fmtNum(v, v < 1 ? 2 : 1);
const fmtConc = (c) => fmtNum(c, c >= 1000 ? 0 : c < 1 ? 3 : 2);
const fmtMin = (t) => (t < 1 ? `${fmtNum(t * 60, 0)} s` : `${fmtNum(t, 1)} min`);
const normaliza = (s) => String(s ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

const estiloCampo = {
  width: "100%", height: 48, padding: "0 14px", borderRadius: 12, fontSize: 17, fontWeight: 600,
  color: "var(--text)", border: "1.5px solid var(--border)", outline: "none",
  background: "var(--surface)", boxSizing: "border-box", fontFamily: "inherit",
};

/* ── Sub-componentes (FORA do componente principal — regra 4) ─────────── */
function Cartao({ titulo, children, extra }) {
  return (
    <section style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, padding: "12px 14px", marginBottom: 12, boxShadow: "0 1px 2px rgba(15,23,42,0.04)" }}>
      {titulo && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: "var(--text)" }}>{titulo}</h2>
          {extra}
        </div>
      )}
      {children}
    </section>
  );
}

function Campo({ id, rotulo, valor, onChange, placeholder, sufixo, dica, acao }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, marginBottom: 6 }}>
        <label htmlFor={id} style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-2)" }}>{rotulo}</label>
        {acao}
      </div>
      <div style={{ position: "relative" }}>
        <input
          id={id} type="text" inputMode="decimal" autoComplete="off"
          value={valor} placeholder={placeholder}
          onChange={(e) => onChange(limparDecimal(e.target.value))}
          style={{ ...estiloCampo, paddingRight: sufixo ? 64 : 14 }}
        />
        {sufixo && (
          <span style={{ position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)", fontSize: 13, color: "var(--muted)", fontWeight: 600, pointerEvents: "none" }}>
            {sufixo}
          </span>
        )}
      </div>
      {dica && <p style={{ margin: "5px 0 0", fontSize: 11.5, color: "var(--muted)", lineHeight: 1.4 }}>{dica}</p>}
    </div>
  );
}

function BotaoPadrao({ onClick }) {
  return (
    <button
      type="button" onClick={onClick}
      style={{ display: "flex", alignItems: "center", gap: 4, border: "none", background: "transparent", color: COR, fontSize: 12, fontWeight: 700, cursor: "pointer", padding: "2px 0", fontFamily: "inherit" }}
    >
      <RotateCcw size={12} /> Voltar ao padrão
    </button>
  );
}

function Chips({ itens, ativo, onSelect, rotulo }) {
  return (
    <div role="group" aria-label={rotulo} style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {itens.map((it) => (
        <button
          key={it.valor} type="button"
          className={"ph-chip" + (it.valor === ativo ? " is-active" : "")}
          aria-pressed={it.valor === ativo}
          onClick={() => onSelect(it.valor)}
          style={{ "--chip-cor": COR }}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

function Aviso({ nivel, children }) {
  const cor = nivel === "erro" ? VERMELHO : AMBAR;
  const Icone = nivel === "erro" ? AlertOctagon : AlertTriangle;
  return (
    <div role={nivel === "erro" ? "alert" : undefined} style={{ display: "flex", gap: 8, background: nivel === "erro" ? "var(--tint-red)" : "var(--tint-amber)", border: `1px solid ${cor}55`, borderRadius: 10, padding: "8px 12px", marginBottom: 8 }}>
      <Icone size={15} color={cor} style={{ flexShrink: 0, marginTop: 1 }} />
      <span style={{ fontSize: 12.5, color: "var(--text)", lineHeight: 1.45 }}>{children}</span>
    </div>
  );
}

function Passo({ n, titulo, children }) {
  return (
    <div style={{ display: "flex", gap: 10, padding: "9px 0", borderBottom: "1px dashed var(--border)" }}>
      <span style={{ flexShrink: 0, width: 24, height: 24, borderRadius: 12, background: COR, color: "#fff", fontSize: 12, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{n}</span>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".04em" }}>{titulo}</div>
        <div style={{ fontSize: 14, color: "var(--text)", lineHeight: 1.45, marginTop: 2 }}>{children}</div>
      </div>
    </div>
  );
}

function SeletorMedicamento({ grupo, setGrupo, busca, setBusca, drogaId, onSelect }) {
  const lista = useMemo(() => {
    const q = normaliza(busca.trim());
    return DILUICOES.filter((d) => (q ? normaliza(d.nome).includes(q) : d.grupo === grupo));
  }, [grupo, busca]);
  return (
    <Cartao titulo="Medicamento">
      <Segmentado
        rotulo="Grupo de medicamentos"
        opcoes={GRUPOS_DILUICAO.map((g) => ({ valor: g, label: g, sub: `${DILUICOES.filter((d) => d.grupo === g).length} itens`, cor: COR }))}
        valor={grupo}
        onChange={(g) => { setGrupo(g); setBusca(""); }}
      />
      <div style={{ position: "relative", margin: "10px 0" }}>
        <Search size={16} color="var(--muted)" style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)" }} />
        <input
          type="search" value={busca} onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar em todos (ex.: vanco)" aria-label="Buscar medicamento"
          style={{ ...estiloCampo, height: 44, fontSize: 15, fontWeight: 500, paddingLeft: 36 }}
        />
      </div>
      {lista.length ? (
        <Chips rotulo="Medicamentos" itens={lista.map((d) => ({ valor: d.id, label: d.nome }))} ativo={drogaId} onSelect={onSelect} />
      ) : (
        <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>Nenhum medicamento com esse nome nesta versão.</p>
      )}
    </Cartao>
  );
}

/* ── Componente principal ──────────────────────────────────────────────── */
export default function DiluicaoMedicamentos() {
  const [grupo, setGrupo] = useState(GRUPOS_DILUICAO[0]);
  const [busca, setBusca] = useState("");
  const [drogaId, setDrogaId] = useState(null);
  const [apresId, setApresId] = useState(null);
  const [preparoId, setPreparoId] = useState(null);
  const [diluente, setDiluente] = useState(null);
  const [pesoRaw, setPesoRaw, pesoDaBarra] = useCampoPeso("kg");
  const [modoDose, setModoDose] = useState("total");
  const [doseRaw, setDoseRaw] = useState("");
  const [porKgRaw, setPorKgRaw] = useState("");
  const [volRaw, setVolRaw] = useState(null);     // null = volume padrão
  const [tempoRaw, setTempoRaw] = useState(null); // null = tempo padrão

  const droga = DILUICOES.find((d) => d.id === drogaId) || null;
  const apres = droga ? droga.apresentacoes.find((a) => a.id === apresId) || droga.apresentacoes[0] : null;
  const preparo = droga ? droga.preparos.find((p) => p.id === preparoId) || droga.preparos[0] : null;
  const dil = droga && droga.diluentes.length ? (droga.diluentes.includes(diluente) ? diluente : droga.diluentes[0]) : null;
  const u = droga ? droga.unidade : "mg";
  const rotuloDose = droga ? droga.rotuloDose || u : "mg";

  const peso = (() => { const v = parseNum(pesoRaw); return v && v <= 200 ? v : null; })();
  const dosePorKg = parseNum(porKgRaw);
  const dose = modoDose === "total" ? parseNum(doseRaw) : dosePorKg && peso ? dosePorKg * peso : null;

  const volSug = droga && dose ? volumePadrao(preparo, dose, apres.conc, peso) : null;
  const tempoSug = droga && dose ? tempoPadrao(preparo, dose, peso) : null;
  const volFinal = volRaw !== null ? parseNum(volRaw) : volSug;
  const tempo = tempoRaw !== null ? parseNum(tempoRaw) : tempoSug;
  const res = droga && dose ? calcularPreparo({ dose, concEstoque: apres.conc, volFinal, tempo }) : null;
  const avisos = res ? avaliarPreparo({ droga, preparo, dose, pesoKg: peso, resultado: res, tempo }) : [];
  const tMin = droga && dose ? tempoMinimo(preparo, dose, peso) : null;

  function selDroga(id) {
    setDrogaId(id); setApresId(null); setPreparoId(null); setDiluente(null);
    setVolRaw(null); setTempoRaw(null);
  }
  function selApres(id) { setApresId(id); setVolRaw(null); }
  function selPreparo(id) { setPreparoId(id); setVolRaw(null); setTempoRaw(null); }

  /* Linhas do preparo — usadas na tela e no texto copiado (mesma fonte). */
  const linhas = res ? (() => {
    const l = {};
    if (apres.pronto) l.recon = `Solução pronta para uso: ${apres.label}.`;
    else if (apres.recon) l.recon = `${apres.label} + ${fmtNum(apres.recon.volume, 1)} mL de ${apres.recon.diluente === "AD" ? "água destilada" : apres.recon.diluente} → ≈ ${fmtConc(apres.conc)} ${u}/mL.`;
    else l.recon = `${apres.label} — sem reconstituição.`;
    l.aspirar = `Aspirar ${fmtVol(res.volAspirar)} mL (= ${fmtNum(dose, u === "UI" ? 0 : 2)} ${rotuloDose}).`;
    l.diluir = res.volDiluente > 0.005 && dil
      ? `Acrescentar ${fmtVol(res.volDiluente)} mL de ${dil} → volume final ${fmtVol(res.volFinal)} mL (${fmtConc(res.concFinal)} ${u}/mL).`
      : `Sem diluição adicional — volume final ${fmtVol(res.volFinal)} mL (${fmtConc(res.concFinal)} ${u}/mL).`;
    l.infundir = `Infundir em ${fmtMin(tempo)} → ${fmtNum(res.vazao, 1)} mL/h na bomba (${fmtNum(res.vazao, 1)} microgotas/min)${tempo <= 10 ? ` · ≈ ${fmtNum(res.volFinal / tempo, 2)} mL/min` : ""}.`;
    return l;
  })() : null;

  const montarTexto = () => montarTextoConduta({
    titulo: `Diluição — ${droga.nome}`,
    contexto: [
      { rotulo: "Peso", valor: peso ? `${fmtNum(peso, 2)} kg` : "" },
      { rotulo: "Dose", valor: `${fmtNum(dose, u === "UI" ? 0 : 2)} ${rotuloDose}${modoDose === "kg" && dosePorKg ? ` (${fmtNum(dosePorKg, 2)} ${u}/kg)` : ""}` },
      { rotulo: "Preparo", valor: preparo.label },
    ],
    blocos: [
      { titulo: "Preparo", itens: [linhas.recon, linhas.aspirar, linhas.diluir, linhas.infundir] },
      { titulo: "Atenção", itens: [...(droga.criticos || []), ...avisos.map((a) => a.texto)] },
      { titulo: "Fonte", itens: [preparo.fonte] },
    ],
  });

  const temBarra = !!res;

  return (
    <div style={{ fontFamily: "'DM Sans', sans-serif", maxWidth: 480, margin: "0 auto", minHeight: "100vh", background: "var(--bg)", boxSizing: "border-box", paddingBottom: temBarra ? BARRA_RESULTADO_H : 0 }}>
      <div style={{ padding: 16 }}>
        <div style={{ display: "flex", gap: 10, background: COR + "12", border: `1px solid ${COR}33`, borderRadius: 12, padding: "10px 12px", marginBottom: 12 }}>
          <Info size={16} color={COR} style={{ flexShrink: 0, marginTop: 1 }} />
          <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.5 }}>
            Preparo IV intermitente: reconstituição, volume final e vazão. A <strong>dose</strong> é a prescrita por você
            (referência em PedFarma e Antibioticoterapia). Infusão contínua neonatal: módulo Diluição e BIC.
          </p>
        </div>

        <SeletorMedicamento grupo={grupo} setGrupo={setGrupo} busca={busca} setBusca={setBusca} drogaId={drogaId} onSelect={selDroga} />

        {!droga && (
          <div style={{ textAlign: "center", padding: "28px 16px", color: "var(--muted)" }}>
            <FlaskRound size={40} color="var(--border)" style={{ display: "block", margin: "0 auto 8px" }} />
            <p style={{ margin: 0, fontSize: 14 }}>Escolha um medicamento para montar o preparo.</p>
          </div>
        )}

        {droga && (
          <>
            {(droga.criticos || []).map((t, i) => <Aviso key={"c" + i} nivel="erro">{t}</Aviso>)}

            <Cartao titulo="Apresentação e preparo">
              {droga.apresentacoes.length > 1 && (
                <div style={{ marginBottom: 10 }}>
                  <Segmentado
                    rotulo="Apresentação"
                    opcoes={droga.apresentacoes.map((a) => ({ valor: a.id, label: a.label, sub: a.recon ? `${fmtNum(a.recon.volume, 1)} mL → ${fmtConc(a.conc)} ${u}/mL` : `${fmtConc(a.conc)} ${u}/mL`, cor: COR }))}
                    valor={apres.id} onChange={selApres}
                  />
                </div>
              )}
              {droga.apresentacoes.length === 1 && (
                <p style={{ margin: "0 0 10px", fontSize: 13, color: "var(--text-2)" }}>
                  <strong>{apres.label}</strong>{apres.recon ? ` · reconstituir com ${fmtNum(apres.recon.volume, 1)} mL → ≈ ${fmtConc(apres.conc)} ${u}/mL` : ` · ${fmtConc(apres.conc)} ${u}/mL`}
                </p>
              )}
              {droga.preparos.length > 1 && (
                <div style={{ marginBottom: 10 }}>
                  <Segmentado
                    rotulo="Modo de preparo"
                    opcoes={droga.preparos.map((p) => ({ valor: p.id, label: p.label, sub: p.sub, cor: COR }))}
                    valor={preparo.id} onChange={selPreparo}
                  />
                </div>
              )}
              {droga.preparos.length === 1 && (
                <p style={{ margin: "0 0 10px", fontSize: 13, color: "var(--text-2)" }}><strong>{preparo.label}</strong>{preparo.sub ? ` · ${preparo.sub}` : ""}</p>
              )}
              {droga.diluentes.length > 0 ? (
                <>
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-2)", marginBottom: 6 }}>Diluente</div>
                  <Chips rotulo="Diluente" itens={droga.diluentes.map((d) => ({ valor: d, label: d }))} ativo={dil} onSelect={setDiluente} />
                  {droga.notaDiluente && <p style={{ margin: "8px 0 0", fontSize: 11.5, color: "var(--muted)", lineHeight: 1.4 }}>{droga.notaDiluente}</p>}
                </>
              ) : (
                <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted)" }}>Pronto para uso — não diluir.</p>
              )}
            </Cartao>

            <Cartao titulo="Dose prescrita">
              <div style={{ marginBottom: 10 }}>
                <Segmentado
                  rotulo="Como informar a dose"
                  opcoes={[
                    { valor: "total", label: `Dose em ${u}`, cor: COR },
                    { valor: "kg", label: `${u}/kg × peso`, cor: COR },
                  ]}
                  valor={modoDose} onChange={setModoDose}
                />
              </div>
              <Campo id="dil-peso" rotulo={modoDose === "kg" ? "Peso" : "Peso (opcional)"} valor={pesoRaw} onChange={setPesoRaw} placeholder="Ex: 12,5" sufixo="kg" />
              <div style={{ marginTop: -6, marginBottom: 10 }}>
                <OrigemPeso ativo={pesoDaBarra} />
                <AvisoSanidade msg={avisoPesoKg(parseFloat(String(pesoRaw).replace(",", ".")))} />
              </div>
              {modoDose === "total" ? (
                <Campo id="dil-dose" rotulo={`Dose (${rotuloDose})`} valor={doseRaw} onChange={setDoseRaw} placeholder={u === "UI" ? "Ex: 250000" : "Ex: 500"} sufixo={u} />
              ) : (
                <Campo
                  id="dil-dosekg" rotulo={`Dose por kg (${u}/kg)`} valor={porKgRaw} onChange={setPorKgRaw} placeholder="Ex: 50" sufixo={`${u}/kg`}
                  dica={!peso ? "Informe o peso para calcular a dose." : dosePorKg ? `Dose = ${fmtNum(dose, u === "UI" ? 0 : 2)} ${rotuloDose}` : null}
                />
              )}
            </Cartao>

            {dose && (
              <Cartao titulo="Volume e tempo">
                <Campo
                  id="dil-vol" rotulo="Volume final (mL)" valor={volRaw !== null ? volRaw : volSug != null ? fmtNum(volSug, 2).replace(/\./g, "") : ""}
                  onChange={setVolRaw} sufixo="mL"
                  acao={volRaw !== null ? <BotaoPadrao onClick={() => setVolRaw(null)} /> : null}
                  dica={volSug != null ? `Padrão: ${fmtVol(volSug)} mL${preparo.semDiluir ? " (sem diluir)" : preparo.concPadrao ? ` (alvo ${fmtConc(preparo.concPadrao)} ${u}/mL)` : ""}. Edite se quiser outro volume.` : null}
                />
                <Campo
                  id="dil-tempo" rotulo="Tempo de infusão (min)" valor={tempoRaw !== null ? tempoRaw : tempoSug != null ? fmtNum(tempoSug, 1).replace(/\./g, "") : ""}
                  onChange={setTempoRaw} sufixo="min"
                  acao={tempoRaw !== null ? <BotaoPadrao onClick={() => setTempoRaw(null)} /> : null}
                  dica={tMin != null ? `Mínimo para esta dose: ${fmtMin(Math.ceil(tMin * 10) / 10)}.` : null}
                />
              </Cartao>
            )}

            {res && (
              <>
                {avisos.map((a, i) => <Aviso key={"a" + i} nivel={a.nivel}>{a.texto}</Aviso>)}
                <Cartao titulo="Preparo">
                  <Passo n={1} titulo="Frasco / ampola">{linhas.recon}</Passo>
                  <Passo n={2} titulo="Aspirar">{linhas.aspirar}</Passo>
                  <Passo n={3} titulo="Diluir">{linhas.diluir}</Passo>
                  <Passo n={4} titulo="Infundir">{linhas.infundir}</Passo>
                  <div style={{ marginTop: 12 }}>
                    <BotaoCopiar montar={montarTexto} cor={COR} rotulo="Copiar preparo" />
                  </div>
                </Cartao>
              </>
            )}

            {droga.alertas.length > 0 && (
              <Cartao titulo="Atenção">
                {droga.alertas.map((t, i) => (
                  <div key={i} style={{ display: "flex", gap: 8, marginBottom: 6 }}>
                    <AlertTriangle size={13} color={AMBAR} style={{ flexShrink: 0, marginTop: 3 }} />
                    <span style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.45 }}>{t}</span>
                  </div>
                ))}
              </Cartao>
            )}

            <Cartao titulo="Fonte deste preparo">
              <p style={{ margin: 0, fontSize: 12, color: "var(--text-2)", lineHeight: 1.5 }}>{preparo.fonte}</p>
              <p style={{ margin: "8px 0 0", fontSize: 11.5, color: "var(--muted)", lineHeight: 1.45 }}>
                A concentração após reconstituir varia com o fabricante (volume do pó) — confira a bula do produto em uso.
                Volumes não incluem o espaço morto do equipo.
              </p>
            </Cartao>
          </>
        )}

        <RodapeModulo
          revisao="12/2026"
          fonte={FONTES_DILUICAO}
          nota="Conferir com a bula do produto disponível e o protocolo da farmácia da instituição."
        />
      </div>

      {temBarra && (
        <BarraResultado rotulo={`${droga.nome} · ${fmtNum(dose, u === "UI" ? 0 : 2)} ${u} em ${fmtMin(tempo)}`} valor={`${fmtNum(res.vazao, 1)} mL/h · ${fmtVol(res.volFinal)} mL`}>
          <BotaoCopiar montar={montarTexto} cor={COR} solido larguraTotal={false} rotulo="Copiar" ariaLabel="Copiar preparo" />
        </BarraResultado>
      )}
    </div>
  );
}
