# PedHub — Contexto e regras para o Claude Code

Repositório: `henriquepedbsb-pixel/pedhub` (**público durante a fase de testes** —
todos os direitos reservados, ver `LICENSE`; no plano gratuito do GitHub, tornar
o repositório privado tira o site do GitHub Pages do ar)
Responsável médico: Dr. Henrique Flávio G. Gomes — CRM-DF 14.611
Última atualização deste documento: 20/12/2026

---

## 1. O que é o projeto

PedHub é uma PWA React de apoio à decisão clínica para pediatras e
neonatologistas brasileiros: calculadoras, protocolos, farmacologia e curvas
de crescimento. É o núcleo clínico do ecossistema PedSuite.

Estado atual: **62 módulos ativos no catálogo** (35 Pediatria Geral +
27 Neonatologia) + 6 módulos "EM BREVE" (placeholders, sem rota) + 2 hubs.
Fase 1 concluída. Em 16/11/2026 a fila "EM BREVE" anterior virou módulo (ITU,
CAD, Animais Peçonhentos, Enurese, Convulsão Neonatal, Sepse Neonatal) e foi
substituída por uma nova fila.

**Reconciliação catálogo × arquivos (não é bug, é intencional):**
- `src/modulos/` contém **63 arquivos `.jsx`** (+ o diretório `__tests__/`).
- Desses 63: **61 são módulos-spoke** + **2 são os hubs** (`pediatria-geral.jsx`
  e `neonatal.jsx`).
- O catálogo `MODULOS` tem **62 entradas**, uma a mais que os 61 arquivos-spoke
  porque **`percentis.jsx` serve 2 rotas**: `/percentis` (completo) e
  `/percentis-oms` (com a prop `somenteOMS`). Um arquivo, dois módulos no
  catálogo. Confira em `App.jsx` (`<Route path="/percentis-oms" element={<Percentis somenteOMS />} />`).

Portanto: 61 arquivos-spoke + 1 rota extra (percentis-oms) = 62 catálogo.

**Os 6 módulos "EM BREVE"** (array `EM_BREVE` em `PedHub.jsx` — placeholders,
sem rota, aparecem só como "em breve" na home):
1. Queimaduras — Superfície queimada · Parkland · analgesia
2. Síndrome Nefrótica — Corticoide · recidiva · edema e complicações
3. Doença de Kawasaki — Critérios · ecocardiograma · imunoglobulina
4. Apneia da Prematuridade — Cafeína · monitorização · critérios de alta
5. Desconforto Respiratório do RN — TTRN · SAM · pneumonia · CPAP
6. Transfusão Neonatal — Hemácias · plaquetas · plasma · limiares

**Módulos criados em 16/11/2026** (rota → fonte principal; contas puras em
`src/lib/calc/` com testes em `novos-modulos.test.js`; blocos visuais
compartilhados em `src/components/BlocosModulo.jsx`):
- `/itu-pediatrica` → SBP DC Nefrologia nº 101 (2023) + AAP 2011/2016
  (`calc/itu.js`). Escolha do ATB continua em `antibioticos`.
- `/cetoacidose-diabetica` → ISPAD 2022 (`calc/cad.js`). Manutenção usa
  `holliday()` exportado de `hidratacao.jsx` (dono de fluidos). A aba CAD de
  `urgencias` segue como resumo.
- `/animais-peconhentos` → MS PCDT Acidentes Escorpiônicos (2026) + Guia de
  Vigilância em Saúde 6ª ed. rev. (2024). Nº de ampolas não depende de peso.
- `/enurese-noturna` → ICCS 2020 (Nevéus) + terminologia ICCS 2016
  (`calc/enurese.js`).
- `/convulsao-neonatal` → ILAE 2021 (classificação) + ILAE 2023 Tabela 2
  (`calc/convulsaoNeonatal.js`).
- `/sepse-neonatal` → AAP 2018 (≥ 35 e ≤ 34 6/7 sem) + AAP 2019 (GBS) +
  ANVISA (`calc/sepseNeonatal.js`). Não calcula doses neonatais (ampicilina e
  gentamicina neonatais ainda não estão em `farmacos.js`). Rodwell fica em `sepse`.

**Alinhamentos decididos pelo responsável (16/11/2026) — não reabrir:**
- `antibioticos` (ITU) segue a **SBP 2023** (DC Nefrologia nº 101): USG após a
  1ª pielonefrite em menores de 2 anos; uretrocistografia NÃO é rotina após a
  1ª ITU febril (só USG alterada ou ITU recorrente); pielonefrite 10 dias
  (AAP aceita 7–14).
- `urgencias` (aba CAD) segue a **ISPAD 2022**: gravidade pH < 7,3 / < 7,2 /
  < 7,1 ou HCO₃ < 18 / 10 / 5; déficit 5/7/10%; bolus 10–20 mL/kg em
  20–30 min; insulina 0,05–0,1 U/kg/h ≥ 1 h após os fluidos; K⁺ 40 mmol/L;
  glicose a 5% em 250–300 mg/dL. Protocolo completo em `cetoacidose-diabetica`.
- `hipotermia` (convulsão) segue a **ILAE 2023, Tabela 2**, lendo as doses de
  `src/lib/calc/convulsaoNeonatal.js` — a mesma fonte de `convulsao-neonatal`
  (fenobarbital 20 mg/kg + 2ª dose 10–20 mg/kg, manutenção 5 mg/kg/dia;
  levetiracetam 40 + 20 mg/kg; midazolam 0,05–0,15 mg/kg e 1–5 µg/kg/min).

A contagem exibida na home é derivada do array `MODULOS` de
`src/lib/catalogo.js` (`MODULOS.length` + filtro por `grupo`). Ao criar/remover
módulo, essa entrada do catálogo é obrigatória (ver seção 4), senão a home
conta errado e a busca global não acha o módulo.

---

## 2. Stack

- React + Vite (**rolldown**, mais estrito que esbuild) + **HashRouter**
- Tailwind CSS via estilos inline + **lucide-react 1.17.0** + fonte DM Sans
- `vite-plugin-pwa` (offline-first)
- Deploy: GitHub Actions → GitHub Pages, `base: "/pedhub/"` no `vite.config.js`
- URLs no formato `/pedhub/#/modulo`

**Não introduzir dependência nova sem justificar e perguntar antes.**
`vitest` (`^4.1.10`) **já está instalado e configurado** (`vitest.config.js`,
scripts `npm test` / `npm run test:watch`) e o CI roda `npm run lint` e
`npm test` antes do build (`.github/workflows/ci.yml` e `main.yml`, Node 22) —
erro de lint ou teste vermelho bloqueia o deploy. Rodar `npm run lint`
localmente antes de abrir PR. `@vitest/coverage-v8` pode ser adicionado se for medir cobertura.

---

## 3. Regras fixas — não questionar, não reverter

1. **HashRouter**, nunca BrowserRouter. GitHub Pages não suporta SPA routing.
2. **Nunca emojis** em produção — usar ícones Lucide. Verificar se o ícone
   existe na versão **1.17.0** antes de usar — checar contra a versão REAL
   instalada, não de memória (`node -e "const L=require('lucide-react'); console.log('Ruler' in L)"`).
   Ícones inexistentes quebram o build (ex.: `Spider` não existe). Quando o
   emoji estiver dentro de string de dado (não JSX), substituir por prefixo
   textual neutro.
3. **Cores em hex fixo — vale para a COR DE IDENTIDADE DE MÓDULO.** A cor
   própria de cada módulo (badge, gradiente do card, destaque) e a lógica
   visual condicional (aba/chip ativo, gravidade, cor de risco) são sempre
   hex literal — nunca `var(--x)`. Abas e chips usam `className` + `!important`,
   não ternário inline de cor.
   **Exceção deliberada — o "chrome" do app usa as variáveis CSS de tema:**
   fundo de página, superfícies de card, bordas, texto e cabeçalhos consomem
   os tokens `--bg`, `--surface`, `--surface-2`, `--border`, `--text`,
   `--text-2`, `--muted`, `--header-bg` para responder ao dark mode (ver
   "Sistema de tema"). A regra do hex fixo é sobre **identidade e semântica de
   cor**, não sobre a moldura neutra do app.
4. **Sub-componentes React sempre definidos FORA do componente principal.**
   Definir dentro causa remount a cada tecla e quebra o foco do teclado
   mobile. (Funções que só retornam objetos de estilo podem ficar dentro.)
5. **Decimal brasileiro:** sempre `.replace(",", ".")` antes de `parseFloat`,
   em todo input do usuário, inclusive edição de célula de tabela.
   **Entrada:** nunca `<input type="number">` — em navegador com interface em
   inglês ele descarta a vírgula ("12,5" vira "125", sem aviso). Usar
   `type="text" inputMode="decimal"` + `limparDecimal()` no `onChange`.
   **Saída:** todo número calculado exibido na tela ou em texto copiado passa
   por `fmtBR()` (vírgula decimal). Ambos vivem em `src/lib/numero.js`. Valor
   padrão/sugestão colocado em campo também usa vírgula ("2,5", não "2.5").
   **Datas:** campo de data digitado usa `mascararData()` (dd/mm/aaaa) e a
   validação usa `dataExiste()` — ambos em `src/lib/data.js`. Nunca confiar só
   em `new Date(ano, mes-1, dia)`: 31/02 "rola" para 03/03 em silêncio.
6. **Lazy loading** em todos os módulos. `PedHub.jsx` importado direto.
7. Primeira linha de todo arquivo = comentário com o caminho:
   `// src/modulos/nome.jsx`. O protocolo de debug depende disso.
8. **Nada de `<` ou `>` soltos em JSXText.** `< 1.000 g` e `> 15 cmH₂O`
   passam no esbuild e quebram no rolldown. Usar `{'<'}` / `&lt;` / `&gt;`.
9. **Nenhum segredo em código de front-end.** O bundle é público mesmo com
   repositório privado. Chaves só via variável de ambiente.
10. Disclaimer no rodapé de cada módulo, texto exato:
    `Apoio à decisão clínica. Não substitui julgamento médico nem protocolo institucional.`
11. **Não refatorar módulos existentes sem pedido explícito.**
12. Cor nova de módulo deve ser checada contra a paleta em uso antes de
    atribuir. Não repetir tons já saturados.

---

## 4. Arquitetura hub-and-spoke — atenção crítica

`PedHub.jsx` mostra 2 cards-portal (Pediatria Geral / Neonatologia) + busca
global. Os módulos aparecem só dentro do hub correspondente ou na busca.

**Catálogo único (15/11/2026): `src/lib/catalogo.js`.** Nome, descrição,
ícone, cor, grupo, seção do hub e termos de busca de cada módulo moram só ali.
A home (`PedHub.jsx`: busca, favoritos, contagens), o cabeçalho (`App.jsx`:
`MODULO_MAP`) e os dois hubs (`HubModulos.jsx` via `secoesDoHub()`) leem desse
arquivo; as funções de busca (`casaBusca`, `termosDaBusca`, `keywordDoMatch`)
também moram ali — não há mais
listas independentes para manter em sincronia. Campos: `label` (nome completo:
cabeçalho, busca, favoritos), `curto` (opcional, só no card do hub), `desc`,
`Icon`, `cor`, `grupo`, `secao`, `tags`. A ordem das entradas é a ordem dos
cards. `src/lib/__tests__/catalogo.test.js` falha se uma rota do `App.jsx`
ficar sem entrada no catálogo (ou o contrário).

**Criar módulo = 3 pontos no mesmo commit:**
1. uma entrada em `MODULOS` de `src/lib/catalogo.js` (com `grupo` e `secao`)
2. lazy import + `<Route>` em `App.jsx`
3. o próprio arquivo em `src/modulos/`

**Deletar módulo = remover o lazy import e o `<Route>` do `App.jsx` e a
entrada do catálogo ANTES ou no mesmo commit da exclusão do arquivo.** Import órfão gera
`Could not resolve ./modulos/X` e derruba **todos** os deploys seguintes em
cadeia.

---

## 5. Erros já ocorridos — checar antes de investigar outra coisa

| Sintoma | Causa mais provável |
|---|---|
| Módulo não aparece, deploy verde | Conteúdo colado no arquivo errado (conferir 1ª linha) → depois: 3 integrações → depois: extensão `.js` em vez de `.jsx` → depois: cache do Service Worker (testar em aba anônima) |
| Build vermelho em cadeia | Procurar o **primeiro** run vermelho, não o último. Típico: import órfão no `App.jsx` |
| Input perde foco no mobile a cada tecla | Sub-componente definido dentro do componente pai |
| Build passa local, falha no CI | `<` ou `>` solto em JSXText (rolldown) |

---

## 6. Propriedade clínica por domínio (regra de não-redundância)

Antes de escrever qualquer valor clínico, verificar se o domínio já tem dono:

- Doses individuais por peso → `pedfarma`
- Protocolos de emergência → `urgencias`
- Fluidos e correções → `hidratacao`
- Gotejamento e diluição de infusão contínua neonatal → `dilucao-bic`
- Diluição IV intermitente (antibióticos e uso geral: reconstituição, volume
  final, tempo, mL/h) → `diluicao-medicamentos` (dados em `src/lib/diluicoes.js`,
  contas em `src/lib/calc/diluicao.js`; sem dose — dose é do `pedfarma`)
- Classificação de RN por IG/peso/AIG-PIG-GIG → `classificacao-rn`
  (reaproveita curvas de `percentis.jsx`, não duplica tabelas)
- Escolha de ATB por síndrome → `antibioticos`
- Escalas de dor e escada analgésica → `dor` (FLACC é export nomeado de
  `dor.jsx`, consumido por `analgesia-sedacao.jsx` — não reimplementar)
- Valores laboratoriais por faixa etária → `exames-lab`
- Sedação em procedimento → `sedacao`
- Infecções congênitas → `torchs`
- Reflexo vermelho / exame oftalmológico → `oftalmologia`
- Score de Rodwell → `sepse`

**Divergência clínica detectada entre dois módulos → parar e alertar o
usuário antes de prosseguir. Não escolher um valor por conta própria.**

**Decisões clínicas já tomadas pelo responsável médico (15/11/2026) — não
reabrir como "divergência":**
- **Atropina tem duas regras, de propósito.** Bradicardia (`urgencias`):
  0,02 mg/kg, mín 0,1 mg, máx 0,5 mg por dose em qualquer peso (AHA PALS
  2020/2025). Pré-medicação de intubação (`isr`): 0,02 mg/kg, máx 0,5 mg,
  **sem dose mínima** (AHA PALS Update 2015). Não "unificar" as duas.
- **Fósforo na NPT (`neonatologia-5`) = glicerofosfato de sódio** (1 mmol P +
  2 mEq Na por mL, bula Glycophos). O sódio que ele leva é descontado do NaCl
  20%; se passar do Na prescrito, o módulo avisa. **O campo de fósforo começa
  em 0** e fica fora da sugestão automática de eletrólitos — só entra na bolsa
  se o médico preencher (a tela avisa quando está fora). Fosfato tricálcico é de
  uso **oral** (fica em `canguru` / `seguimento-prematuro-risco`), nunca em NPT.
  Referência entregue pelo responsável: SBP 2023, *Recomendações para Nutrição
  Parenteral em RN Pré-termo* (GPA nº 108) — fosfato desde o 1º dia de NP,
  1–2 mmol/kg/dia até o 10º dia, de preferência orgânico.
- **Faixas da NPT seguem a SBP 2023** (decisão de 15/11/2026): AA 1,5–2 no 1º
  dia e 2,5–3,5 g/kg/dia depois (alerta acima de 3,5); glicose início 4–6 e fase
  estável 7–10 mg/kg/min (alerta acima de 10); lipídeos 1–2 até 3,5–4; Ca
  0,8–2 mmol/kg/dia até o 10º dia e 1,6–3,5 depois (campo em mEq: 1,6–4 e
  3,2–7; começa em 1,6); P 1–2 e 1,6–3,5 mmol/kg/dia; calorias 45–55 na fase
  inicial e 90–120 kcal/kg/dia na estável. Na, K e Mg continuam nas faixas da
  ESPGHAN/ESPEN 2018, que coincidem com as da SBP.

**Decisões clínicas do responsável médico no `canguru` (20/12/2026) — não
reabrir como "divergência":**
- **FM85 sai do volume de leite**, nunca de um nº solto de sachês: Plena =
  1 g/25 mL (4 g/100 mL, padrão do rótulo), Meia = 1 g/50 mL, Manual = o
  médico informa os sachês/dia e o módulo mostra a concentração resultante
  (avisa acima de 4 g/100 mL, não trava).
- **Zinco para no teto da SBP:** a dose sugerida segue a regra do protocolo
  (2 ou 1 mg/kg/dia menos o zinco da dieta, de 36 sem de IGPM até 6 meses de
  idade corrigida) e **nunca passa de 5 mg/dia** (Manual SBP 2024 de
  Seguimento do RN de Alto Risco: 0,5–1 mg/kg/dia, máx. 5 mg/dia). Dose
  editada manualmente acima do teto só gera aviso.
- **Cálcio não entra na conta:** ele já vai indiretamente pelo cálculo do
  fósforo (fosfato tricálcico 12,9%: 1 mL = 25 mg P + 50 mg Ca). O módulo só
  informa quanto cálcio acompanha o fosfato; não soma o cálcio da dieta.
- **Fósforo:** alvo de 75 mg/kg/dia mantido (dentro de 60–90 do
  `seguimento-prematuro-risco`).
- **Energia e proteína:** selo de comparação com a ESPGHAN 2022 (nutrição
  enteral do pré-termo; 115–140 kcal/kg/dia, teto 160; 3,5–4,0 g/kg/dia, teto
  4,5), só para pré-termo com PN < 1.800 g e até 40 sem de IGPM. Só compara,
  não altera dose. (ESPGHAN/ESPEN 2018 é a diretriz de nutrição PARENTERAL —
  não citar para dieta enteral.)

---

## 7. Autoridade clínica

SBP (primária) · AAP Red Book · ESPGHAN/ESPEN 2018 · NASPGHAN · SBIm ·
BRASPEN · NeoFax 2023 · Harriet Lane 22ª ed. · GINA · ILAE · MS-PCDT ·
INTERGROWTH-21st · PNI/MS · AHA PALS 2020 · Surviving Sepsis Campaign.

Todo valor clínico deve ser rastreável a uma fonte citada. **Nenhum valor
inventado, arredondado sem embasamento ou "estimado".** Na dúvida, perguntar
— não preencher.

Compliance ANVISA (RDC 657/2022): permitido busca e síntese conceitual;
proibido receber dados de paciente específico e devolver recomendação
terapêutica direta à família. O app informa; o médico decide.

---

## 8. Princípio de produto — interatividade

Sempre que o conteúdo clínico permitir, privilegiar componentes
editáveis/interativos (calculadora com input, seletor, toggle, card
clicável, checklist marcável) em vez de bloco de texto estático.

**Salvaguarda inegociável:** não forçar interatividade onde ela cria risco.
(a) Não inventar calculadora onde não há lógica real de cálculo — uma tríade
diagnóstica clássica continua sendo lista. (b) Não transformar em checkbox
algo cuja natureza é fixa (contraindicação absoluta, critério obrigatório) de
um jeito que sugira que o usuário pode desmarcá-lo.
Mais interativo, desde que nunca menos seguro nem menos claro.

---

## 9. Padrão visual

- DM Sans (corpo) + DM Serif Display (títulos quando aplicável)
- Cards com borda arredondada, sombra sutil, fundo branco/cinza claro
- Mobile-first — validar em 390px de largura (uso é quase todo no celular)
- Cada módulo tem cor própria em hex

**Layout aprovado pelo responsável (15/11/2026) — aplicado a todos os módulos
em 15/11/2026; vale para todo módulo novo:**
- **Hubs:** "grade compacta" em `src/components/HubModulos.jsx` (compartilhado
  pelos dois hubs). Sem faixa colorida repetindo o título — nome e contagem
  ficam no cabeçalho global. Busca dentro do hub, atalhos de seção
  (`curto` da seção no catálogo), cards em 2 colunas; o card que sobraria
  sozinho ocupa a linha inteira.
- **Todos os módulos:** sem faixa colorida repetindo o título — o cabeçalho
  global mostra `label` e, como subtítulo, a `desc` do catálogo.
- **Calculadoras:** abas e opções com `src/components/Segmentado.jsx`
  (alvo de 44 px, ativo por classe). Resultado principal numa faixa fixa no
  rodapé com `src/components/BarraResultado.jsx` (+ `BotaoCopiar solido`); a
  página reserva `BARRA_RESULTADO_H` de espaço no fim. Rótulo de campo em texto
  normal (não CAIXA ALTA de 11 px), campo com 48 px de altura.
- **Módulos de consulta em lista** (ex.: `pedfarma`): sem faixa de resultado
  (há um resultado por item); em vez dela, busca + filtros presos no topo ao
  rolar (`position: sticky`, `top: BARRA_PACIENTE_H + CABECALHO_H` —
  `CABECALHO_H` em `src/lib/layout.js`; o cabeçalho global tem altura fixa).
  Filtros/indicações como chips `.ph-chip` + `.is-active` (cor via `--chip-cor`).
- Texto mínimo de 11 px em todo o app (gráficos SVG em escala são exceção).
- Abas presas ao rolar usam `top: BARRA_PACIENTE_H + CABECALHO_H`, nunca `top: 0`
  (ficariam por baixo do cabeçalho global).
- **Faixa de resultado hoje em:** `hidratacao`, `tig-neonatal`, `surfactante`
  (aba Calcular), `idade-gestacional`, `dor-neonatal`, `hipotermia` (aba Escore),
  `neonatologia-4` (Apgar/Capurro/Silverman), `sala-de-parto` (TOT). Módulos com
  vários resultados lado a lado (`urgencias`, `isr`, `dilucao-bic`,
  `eletrolitos`, NPT, `canguru`) ficam sem faixa de propósito.
- **Pendente (aos poucos, sob pedido):** trocar as abas próprias de cada módulo
  por `Segmentado` e os rótulos em CAIXA ALTA pelos rótulos normais de 48 px.
- **Mantido de propósito:** cores de identidade dos módulos e a home com os
  dois portais + busca global.

---

## 10. Sistema de tema (claro/escuro)

Dark mode **já implementado**. Não usa Context API nem biblioteca — é a tríade
**atributo no `<html>` + hook mínimo + variáveis CSS**.

**Mecânica:**
- O tema vive no atributo `data-theme` de `document.documentElement`
  (`<html>`): `"dark"` ou `"light"`. Ausência do atributo = seguir
  `prefers-color-scheme` do sistema.
- Persistência na chave **`localStorage["pedhub-theme"]`** (preferência do
  médico, não dado de paciente — `localStorage` é correto aqui).
- **Script anti-flash no `index.html`** (inline, antes da 1ª pintura): lê
  `pedhub-theme` e aplica `data-theme` no `<html>` **antes** do React montar,
  evitando flash de tema errado (FOUC). Não remover nem mover para depois do
  bundle.
- Toggle: hook `useTheme()` em `src/PedHub.jsx` (`useState` local, sem
  provider). Ao alternar, escreve o atributo no `<html>` e grava no
  `localStorage`.

**Paleta — CSS custom properties em `src/index.css`** (definidas em `:root`
claro, no bloco `@media (prefers-color-scheme: dark) :root:not([data-theme="light"])`,
e nos explícitos `:root[data-theme="dark"]` / `:root[data-theme="light"]`):

| Token | Papel |
|---|---|
| `--bg` | Fundo geral da página/app |
| `--surface` | Superfície de card/painel (branco no claro) |
| `--surface-2` | Superfície secundária/recuada (cinza claro) |
| `--border` | Cor de borda e divisórias |
| `--text` | Texto primário |
| `--text-2` | Texto secundário |
| `--muted` | Texto terciário/apagado (labels, hints). Claro: `#5B6B80` (≥ 4,9:1 sobre branco/`--bg`/`--surface-2`) — não clarear |
| `--header-bg` | Fundo translúcido de cabeçalhos/barras fixas (rgba p/ blur) |
| `--tint-blue` / `-red` / `-green` / `-amber` / `-purple` / `-teal` / `-slate` | Fundos suaves (tints) por cor semântica de bloco |
| `--tx-red` / `-amber` / `-green` / `-blue` / `-purple` / `-teal` | **Texto** semântico que inverte de tom por tema (tom escuro no claro, tom claro no escuro) para manter legibilidade sobre superfície escura |
| `color-scheme` | `light`/`dark` nativo (scrollbars, controles do SO) |

Há ainda, no fim do `index.css`, um bloco de **overrides de classes Tailwind**
(`.bg-white`, `.bg-gray-100`, `.text-gray-800`, `.text-red-700`,
`.border-gray-200`, etc.) que remapeia utilitários usados pelos módulos para
esses tokens com `!important` — no claro resolvem para ~os valores originais
(sem mudança visível), no escuro para os valores escuros. É o que faz os 56
módulos herdarem o dark mode sem serem tocados um a um.

---

## 11. Padrão de estado global (sem Context API)

O projeto **não usa React Context**. Estado compartilhado entre telas mora em
módulos `src/lib/*.js` expostos como **external store** via
`useSyncExternalStore`.

Referência canônica: **`src/lib/favoritos.js`** (chave
`localStorage["pedhub-favoritos"]`). Padrão a seguir para qualquer estado
global novo:
- Cache em memória + `Set` de ouvintes; `salvar()` cria nova referência a cada
  mudança (dispara re-render) e notifica os ouvintes.
- Hook reativo (`useFavoritos()`) via `useSyncExternalStore(subscrever, getSnapshot, getSnapshot)`.
- **Degradação silenciosa:** toda leitura/escrita em `localStorage` dentro de
  `try/catch` — armazenamento cheio/indisponível não pode quebrar a UI.
- **Sync entre abas/instâncias do PWA:** ouvir o evento `window "storage"` e
  atualizar o cache quando a chave própria mudar.

Quando (T1) o `PacienteContext` for criado, ele é a **exceção autorizada** a
esse padrão — dado de paciente exige `sessionStorage` e um provider React
próprio (ver T1). Preferência do médico (favoritos, tema, futuros recentes) =
external store + `localStorage`.

---

# PLANO DE EXECUÇÃO — Níveis 1 e 2

Executar **na ordem**. Uma tarefa por PR/commit lógico. Rodar `npm run build`
(Vite real) antes de considerar qualquer tarefa concluída.

**STATUS (atualizado 25/07/2026):**
- **Dark mode: FEITO** (fora do escopo T1–T8; ver seções 10 e 11).
- **T1 — FEITO** (external store, sem Context API). `src/lib/paciente.js`
  (`sessionStorage`, chave `pedhub-paciente`, espelha `favoritos.js`) +
  `src/components/BarraPaciente.jsx` (barra fina fixa colapsável no `App.jsx`).
  **Adoção do peso (14/11/2026):** 23 módulos leem o peso da barra pelo hook
  `useCampoPeso("kg" | "g")` de `paciente.js` (campo local continua editável;
  digitar sobrescreve só naquele módulo) e mostram `<OrigemPeso />` quando o
  valor veio da barra. **Não adotam, de propósito:** campos de peso **de
  nascimento** (`classificacao-rn`, PN do `canguru`, `neonatologia-1`).
  **Adoção da IG (10/12/2026):** a IG da barra é a **IG ao nascer** (rótulo
  "IG ao nascer"). Hooks em `paciente.js`: `useCampoIG()` (semanas + dias
  andam juntos), `useCampoDaBarra(derivar, padrao)` (genérico) e os helpers
  `igDaBarra`, `pmaDaBarra` (IG + idade em dias completos), `dnCompletaDaBarra`
  e `dnIsoDaBarra`. `<OrigemPeso texto="…" />` mostra a origem. Ligados:
  IG ao nascer → `neonatologia-3`, `classificacao-rn`, `idade-gestacional`
  (+ DN), `canguru` (+ DN, 2 abas), `sala-de-parto`, `percentis` (ao nascer),
  `sepse-neonatal` (grupo ≥ 35 / < 35), `rop` (IG ≤ 32 sim/não); IGPM →
  `percentis` (Intergrowth Postnatal, só IG < 37) e `cardiologia` (coluna de
  Dionne). **Não ligados, de propósito (pendência clínica):** `nec` (campo
  "IG" alimenta a gentamicina/metronidazol do NeoFax, que é por IGPM + dias de
  vida) e `DorNeonatal` (faixas do ajuste N-PASS no módulo diferem do
  instrumento original: < 28 / 28–31 / 32–35 sem).
- **T2 — FEITO.** `src/lib/farmacos.js` (catálogo fármaco+indicação, cada dose
  com `fonte`) + `src/lib/calc/` (`dose.js`, `tig.js`, `gotejamento.js`,
  `percentis.js`) com testes Vitest e `@vitest/coverage-v8`. `pedfarma.jsx`
  importa da lib. CI roda `npm test` antes do build.
- **T3 — FEITO (núcleo) · migração incremental em curso.**
  `src/components/CalcDose.jsx` pronto e reutilizável (consome `farmacos.js` +
  `paciente.js`). **Migrações feitas:** (1) `febre-sem-foco.jsx` (antitérmicos);
  (2) `dor.jsx` (Degrau 1: paracetamol + dipirona + ibuprofeno); (3)
  `antibioticos.jsx` (bloco "Calcular dose por peso — VO" por síndrome+faixa,
  mapa `CALC_VO`; só agentes VO do catálogo; IV/meningite/<2m → Pedfarma);
  (4) `gastropediatria.jsx` (omeprazol/esomeprazol · ondansetrona · PEG
  desimpactação/manutenção); (5) `dermato.jsx` (cefalexina no impetigo
  disseminado, via hook genérico `calcPorGrupo`); (6) `doencas-exantematicas.jsx`
  (amoxicilina na escarlatina/GAS). **Backlog fechado no que é limpo hoje.**
  **Pendentes por dependerem de adição ao catálogo (T2, com fonte) — não
  embutir sem isso:** `pca` (ibuprofeno_iv), `intoxicacoes` (naloxona, NAC,
  deferoxamina, bicarbonato), `sedacao` (flumazenil/naloxona/sedativos),
  `sala-de-parto` (adrenalina), `torchs` (aciclovir IV, benznidazol), `scores`
  (morfina/metadona). **Skip deliberado:** `convulsao-febril` (dose-free por
  design — defere benzo à Urgências; antitérmico não previne recorrência).
  **Divergência resolvida (25/07/2026):** dipirona no `dor` estava 15–25 vs
  catálogo 10–15 — usuário confirmou o catálogo (Harriet Lane/SBP); `dor`
  alinhado para 10–15.
- **T4 — FEITO.** Busca global por conteúdo via campo `tags` de cada módulo em
  `src/lib/catalogo.js` (era o mapa `SEARCH_TAGS` em `PedHub.jsx`)
  (acento/case-insensível, match por substring), exibindo "achado por X" quando
  o resultado veio de uma keyword e não do nome/descrição visível.
- **T5 — ENCERRADA.** Favoritos ✓ (`src/lib/favoritos.js`, chave
  `pedhub-favoritos`). **Recentes descartado por decisão do usuário
  (25/07/2026)** — não será implementado; a estrela de favoritos cobre a
  necessidade de acesso rápido.
- **T6 — FEITO.** `src/lib/exportarTexto.js` (`montarTextoConduta` + `copiarTexto`
  com fallback + `RODAPE_EXPORT` obrigatório) e `src/components/BotaoCopiar.jsx`
  (feedback visual). Botão "copiar conduta" embutido em `CalcDose` (cobre
  `pedfarma` + `febre-sem-foco`), `isr`, `hidratacao`, `tig-neonatal`, `canguru`
  (texto plano, sem nome do paciente) e `dilucao-bic` (padronizado). Testes Vitest.
- **T7 — FEITO (todos os módulos-spoke; 2 hubs excluídos por serem portais).**
  `src/components/RodapeModulo.jsx` (`Revisado em MM/AAAA · Fontes: X` +
  disclaimer padrão obrigatório `DISCLAIMER_PADRAO`, chrome neutro; prop
  opcional `nota` p/ avisos clínicos — CIATOX, "consultar Pedfarma", limites de
  concentração etc.). Data **07/2026** (decisão do usuário — não inventada) e
  fontes **derivadas das citações já presentes em cada arquivo** (não
  inventadas). Convertidos em 4 lotes: os 30 com disclaimer no formato exato +
  os 25 com disclaimer em formato variante (fonte→`fonte`, aviso clínico
  inline→`nota`, nada descartado). Só `neonatal.jsx`/`pediatria-geral.jsx`
  (hubs) mantêm o rodapé curto próprio, e `dexametasona-dbp` preserva a string
  de export "Ref: PedHub · Apoio à decisão…" (texto de cópia, não o rodapé
  visual). **Pendências de conteúdo (não de engenharia):** `dor-neonatal` usa
  referências das escalas por autor sem ano (confirmar); as fontes dos módulos
  variantes são sínteses das citações internas (revisão clínica bem-vinda).
- **T8 — não feito.**

---

## T1 — Contexto global do paciente

**Problema:** o usuário redigita o peso em `pedfarma`, depois em `hidratacao`,
depois em `dilucao-bic`, depois em `urgencias`. ~40s por consulta.

**Entregar:**
- `src/contexts/PacienteContext.jsx` — provider com `peso` (kg), `idade`
  (dias/meses), `idadeGestacional` (semanas + dias), `idadeCorrigida`
  (derivada), `dataNascimento` opcional.
- Persistência em **`sessionStorage`** (não `localStorage` — dado de paciente
  não deve sobreviver ao fechamento do app).
- Barra fina fixa no topo, dentro do `App.jsx`, colapsável, mostrando o que
  está preenchido e permitindo editar. Oculta na tela do `PedHub.jsx` se
  poluir a home — decidir visualmente.
- Botão "limpar paciente" visível e óbvio.

**Critérios de aceite:**
- [ ] Módulos existentes continuam funcionando com o input próprio deles se o
      contexto estiver vazio (**retrocompatibilidade obrigatória — não
      quebrar nenhum dos 56**)
- [ ] Aceita `2,5` e `2.5` como peso (regra 5)
- [ ] Peso 0, negativo, texto e campo vazio não quebram nem produzem `NaN`
      renderizado
- [ ] Idade corrigida só é calculada e exibida quando IG < 37 semanas e
      idade cronológica < 24 meses
- [ ] Layout não quebra em 390px
- [ ] Sem re-render em cascata dos módulos a cada tecla digitada na barra
      (usar estado local no input + commit no contexto no blur/debounce)

**Não fazer nesta tarefa:** ainda não plugar o contexto nos 56 módulos. Só a
infraestrutura + a barra. A adoção módulo a módulo é incremental.

---

## T2 — `src/lib/farmacos.js` + testes Vitest  ·  STATUS: NÃO FEITO (infra Vitest/CI ✓, `pa-*.js` de referência ✓; falta `farmacos.js` + `calc/`)

**Racional:** hoje a correção aritmética das calculadoras depende de revisão
manual. Erro de dose é dano ao paciente. Além disso, o dado de fármaco
precisa virar fonte única para T3.

**Etapa 2a — extração literal (risco zero):**
- Extrair o array de fármacos de `pedfarma.jsx` para `src/lib/farmacos.js`
- **Cópia literal. Nenhum valor clínico alterado, arredondado ou
  "corrigido".** Se algo parecer errado, **reportar ao usuário e parar** —
  não corrigir por conta própria.
- `pedfarma.jsx` passa a importar da lib. Comportamento visual e numérico
  idêntico.

**Etapa 2b — remodelagem para fármaco + indicação:**
A unidade de verdade não é o fármaco, é **fármaco + indicação**. Amoxicilina
em OMA (80–90 mg/kg/dia) ≠ pneumonia (50) ≠ profilaxia. Estrutura alvo:

```js
amoxicilina: {
  nome: "Amoxicilina",
  classe: "antibiotico",
  indicacoes: {
    otite_media: { dose: [80, 90], unidade: "mg/kg/dia", tomadas: 2, fonte: "SBP 2023" },
    pneumonia:   { dose: [50, 50], unidade: "mg/kg/dia", tomadas: 3, fonte: "SBP 2023" },
  },
  apresentacoes: [ /* cada suspensão com sua própria frequência */ ],
  tetos: { porDose: null, porDia: null, porKgDia: null, porFaixaPeso: [] },
}
```

Se uma indicação nova precisar de valor que não existe hoje no `pedfarma.jsx`,
**não inventar** — listar as lacunas para o usuário preencher com fonte.

**Etapa 2c — funções puras + testes:**
- Extrair para `src/lib/calc/`: dose por peso (modo mg/kg/dia e mg/kg/dose),
  conversão para mL e gotas (1 mL = 20 gotas, 1 casa decimal), TIG,
  gotejamento/diluição, superfície corporal, percentis Fenton/Intergrowth.
- Configurar Vitest. Casos obrigatórios por função:
  - caminho feliz
  - peso extremo baixo (0,3 kg) e alto (>40 kg)
  - entrada com vírgula decimal
  - entrada inválida (texto, vazio, null, negativo) → retorno controlado, nunca `NaN` vazando
  - teto absoluto por dose, por dia, por kg/dia e por faixa de peso — o teto **avisa, não trava**
  - apresentação em gotas → resultado em gotas com mL entre parênteses
- Adicionar `npm test` ao workflow do GitHub Actions **antes** do passo de
  build. Teste vermelho bloqueia deploy.

**Critérios de aceite:**
- [ ] `pedfarma.jsx` renderiza exatamente os mesmos números de antes
- [ ] Cobertura de teste em `src/lib/calc/` ≥ 90%
- [ ] CI roda testes antes do build e falha o deploy se algum teste quebrar
- [ ] Nenhum valor clínico alterado sem aprovação explícita do usuário
- [ ] Fármacos sem calculadora por decisão clínica permanecem sem: domperidona
      (ESPGHAN não recomenda de rotina, QT longo), ipratrópio e budesonida
      (dose fixa). Salbutamol continua com seletor de gravidade (GINA/SBP),
      não mg/kg.

---

## T3 — Componente `<CalcDose />`  ·  STATUS: FEITO (núcleo ✓ · migração incremental em curso)

**Objetivo:** eliminar o "vá até o pedfarma" sem duplicar valor nenhum.

**Feito:** `src/components/CalcDose.jsx` (consome `farmacos.js` + `paciente.js`).
Migração 1: `febre-sem-foco.jsx` (paracetamol + ibuprofeno).
**Backlog (momento oportuno):** embutir nos demais módulos de maior tráfego,
**um por commit**, priorizando pelo Cloudflare Analytics.

- `src/components/CalcDose.jsx` — consome `src/lib/farmacos.js` e o
  `PacienteContext`. Assinatura: `<CalcDose farmaco="amoxicilina" indicacao="otite_media" />`
- Renderiza inline dentro de qualquer módulo, já com o peso do contexto
  preenchido, permitindo sobrescrever localmente.
- Exibe a fonte da dose junto ao resultado.
- `pedfarma.jsx` **continua com todos os fármacos** — o valor dele é ser o
  índice de busca ("qual mesmo a dose de ondansetrona?"). O que muda é que os
  outros módulos param de mandar o usuário até lá.

**Migração incremental:** não sair embutindo em 56 módulos. Embutir sob
demanda, começando pelos de maior tráfego real (o Cloudflare Analytics dirá
quais), **um módulo por commit**.

**Critérios de aceite:**
- [ ] Sub-componente definido fora do componente pai (regra 4)
- [ ] Funciona sem contexto preenchido (input local próprio)
- [ ] Funciona sem props opcionais
- [ ] Legível e clicável em 390px
- [ ] Zero duplicação de valor numérico fora de `src/lib/farmacos.js`

---

## T4 — Busca global por conteúdo  ·  STATUS: FEITO (via `SEARCH_TAGS` em `PedHub.jsx`, com "achado por X")

**Problema:** o array `MODULOS` só indexa o nome do módulo. Quem digita
"Rodwell", "Finnegan", "Broselow", "FLACC", "hiponatremia" ou "Capurro" não
encontra nada.

**Como ficou (decisão de implementação):** em vez de um campo `keywords: []`
por entrada do array `MODULOS`, os termos clínicos moram num mapa
**`SEARCH_TAGS`** em `PedHub.jsx` (chave = rota do módulo → string de termos).
Efeito idêntico ao pedido — 10 a 20 termos clínicos por módulo (escalas,
scores, patologias, sinônimos, siglas) — sem inchar cada entrada do catálogo.
- Busca **acento-insensível** e case-insensível (`normalizarBusca` →
  `normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()`).
- Sem lib nova de fuzzy search. Match por substring (`casaBusca`).
- `keywordDoMatch` exibe "achado por X" quando o resultado veio de uma tag
  (não do nome/descrição visível), para o usuário entender o resultado.

**Critérios de aceite:**
- [ ] "rodwell" → sepse · "broselow" → urgencias · "flacc" → dor ·
      "capurro" → neonatologia-4 · "fenton" → percentis
- [ ] "icterícia" e "ictericia" retornam o mesmo resultado
- [ ] Nenhum módulo existente foi tocado além do array em `PedHub.jsx`

---

## T5 — Favoritos + recentes  ·  STATUS: ENCERRADA (favoritos ✓; recentes descartado por decisão do usuário em 25/07/2026)

- `localStorage` (aqui pode: é preferência do médico, não dado de paciente)
- Ícone de estrela no card do hub; seção "Seus módulos" no topo do `PedHub.jsx`
- "Recentes": últimos 5 acessados, registrado no `App.jsx` na resolução da rota
- Estado vazio tratado (primeiro acesso não pode mostrar seção vazia órfã)

**Critérios de aceite:**
- [ ] Funciona com `localStorage` indisponível/cheio (try/catch, degrada em
      silêncio)
- [ ] Não quebra se um módulo favoritado for removido do app no futuro
- [ ] ~30 linhas no `PedHub.jsx`, sem novo arquivo de estado global

---

## T6 — Copiar resultado como texto  ·  STATUS: FEITO

**Como ficou:** `src/lib/exportarTexto.js` expõe `montarTextoConduta({titulo,
contexto, blocos})` (formata texto plano, descarta campos vazios/`NaN`, encerra
sempre com `RODAPE_EXPORT`) e `copiarTexto()` (`navigator.clipboard` com fallback
`textarea`+`execCommand`, degrada em silêncio). `src/components/BotaoCopiar.jsx`
é o botão reutilizável com feedback (Copy→Check ~2s). Embutido via `CalcDose`
(cobre `pedfarma` + `febre-sem-foco`) e diretamente em `isr`, `hidratacao`,
`tig-neonatal`, `canguru` e `dilucao-bic` (este já tinha cópia — padronizado
para o rodapé obrigatório + fallback). O texto do `canguru` **não inclui o nome
do RN** (privacidade). Cada módulo passa sua cor de identidade ao botão.

- Botão "copiar" nas calculadoras que geram conduta: `pedfarma`, `isr`,
  `dilucao-bic`, `hidratacao`, `canguru`, `tig-neonatal`
- Gera bloco de texto plano colável em prontuário eletrônico
- `canguru.jsx` já tem estrutura de impressão — generalizar a partir dela em
  `src/lib/exportarTexto.js`, sem refatorar o módulo
- Usar `navigator.clipboard` com fallback e feedback visual de sucesso
- **Nunca incluir nome ou identificador de paciente no texto gerado** — só
  peso, idade e a conduta calculada
- Incluir no rodapé do texto: `Calculado em PedHub — apoio à decisão. Conferir antes de prescrever.`

---

## T7 — Rodapé padronizado de revisão  ·  STATUS: FEITO (30 módulos convertidos; `dor-neonatal` só com data — fonte a confirmar)

**Como ficou:** `src/components/RodapeModulo.jsx` renderiza
`Revisado em MM/AAAA · Fontes: <citação>` + o disclaimer padrão (constante
`DISCLAIMER_PADRAO`, fonte única) + prop opcional `nota` (avisos como CIATOX,
"consultar Pedfarma"). Data **07/2026** (decisão do usuário — nunca inventar).
As fontes foram **derivadas das citações já presentes no corpo de cada módulo**
(FonteTag/Ref/comentários) — nada inventado. Rótulo "Fontes:" (não "Fonte
principal:") porque preserva a citação completa. Todos os 30 módulos que tinham
o disclaimer solto foram convertidos; `dor-neonatal` não tinha fonte no arquivo
e ficou só com data + disclaimer (TODO no código para o médico confirmar as
referências das escalas).


- Componente `src/components/RodapeModulo.jsx`:
  `Revisado em MM/AAAA · Fonte principal: X` + o disclaimer padrão
- Substitui o disclaimer solto atual em cada módulo
- Aplicar módulo a módulo, agrupado por lotes pequenos de commit
- Data e fonte de cada módulo vêm do usuário quando não forem óbvias pelo
  conteúdo do arquivo — **não inventar data de revisão**
- **Regra permanente (16/11/2026, decisão do responsável):** sempre que o
  conteúdo de um módulo for alterado, atualizar `revisao` do `RodapeModulo`
  para o mês/ano da alteração (MM/AAAA).

---

## T8 — Migração para `pedhub.app`

Domínio já é do usuário. Ordem obrigatória:
1. Configurar os 4 registros A do GitHub Pages no registrador de DNS
2. Definir o domínio custom em GitHub Settings → Pages (arquivo `CNAME`)
3. Alterar `base` no `vite.config.js` de `"/pedhub/"` para `"/"`
4. Verificar `start_url` e `scope` no manifest da PWA
5. Testar instalação da PWA, modo offline e todas as rotas `#/` após a troca
6. Avisar o usuário para desregistrar o Service Worker antigo no primeiro
   acesso (DevTools → Application → Service Workers → Unregister → Clear site
   data)

**Não executar esta tarefa junto de nenhuma outra.** É a única que muda o
`base` do build e tem chance de deixar o app inacessível se algo passar.

---

## 12. Como trabalhar comigo (Claude Code)

- Entregar **arquivo completo**, nunca diff parcial, quando o usuário for
  colar manualmente. Dentro do Claude Code, editar direto no repositório.
- Rodar `npm run build` (Vite real) antes de declarar qualquer tarefa pronta.
  O build do rolldown pega erros que o esbuild deixa passar.
- Sinalizar explicitamente quando uma mudança exigir alteração em `App.jsx`,
  `PedHub.jsx` ou nos hubs.
- Ao final de cada tarefa, reportar em 3 linhas:
  **O QUE FOI FEITO · O QUE FALTA · PRÓXIMO PASSO**
- Ambiguidade clínica: **apontar antes de codar**, nunca silenciar nem
  escolher um valor por conta própria.
- Divergência de dose entre dois módulos: **parar e alertar**. Não é decisão
  de engenharia.
