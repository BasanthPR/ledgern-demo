import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { initial, review, treatment, type Event, type Receipt, type Review } from './review'
import { powerAt, sampleSize } from './calculator'
import { score } from './scorer'
import fixture from '../spec/cases/examples/demo-n24.json'
import passing from '../spec/cases/examples/demo-n24.run-pass.json'
import unsafe from '../spec/cases/examples/demo-n24.run-unsafe.json'
import './style.css'

const pages = [
  { id: 'review', title: 'Review' },
  { id: 'amendment', title: 'Amendment' },
  { id: 'evaluation', title: 'Evaluation' },
  { id: 'method', title: 'Method and scope' },
] as const
type PageId = typeof pages[number]['id']
const getPage = (): PageId => pages.find(page => '#' + page.id === location.hash)?.id ?? 'review'

const author = 'Basanth Periyapatna Roopa Kumar'
const repo = 'https://github.com/BasanthPR/ledgern-demo'
const spec = repo + '/tree/main/spec'
const pct = (value: number, digits = 2) => (value * 100).toFixed(digits) + '%'
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
type Evidence = { doc: string; quote: string }

function ReceiptCard({ receipt, old = false }: { receipt: Receipt; old?: boolean }) {
  const c = receipt.calculation
  const t = treatment(receipt.revision)
  return <section className={'receipt' + (old ? ' old' : '')} aria-label={old ? 'Superseded receipt' : 'Current receipt'}>
    <div className="head">
      <h4>Receipt {receipt.approval} · protocol {receipt.revision}</h4>
      <span className={'status ' + (old ? 'superseded' : 'released')}>{old ? 'Superseded' : 'Current'}</span>
    </div>
    <div className="total">{c.total}<small>evaluable participants</small></div>
    <dl>
      <dt>Rates</dt><dd>{pct(t, 0)} treatment vs 25% control</dd>
      <dt>Per arm</dt><dd>{c.perArm} (unrounded {c.exact.toFixed(4)})</dd>
      <dt>Achieved power</dt><dd>{pct(c.power, 6)}</dd>
      <dt>One block lower</dt><dd>{c.total - 2}: {pct(c.previous, 6)}</dd>
      <dt>Method</dt><dd>pooled-null normal, no continuity correction, two-sided α .05, 1:1</dd>
      <dt>Approval</dt><dd>{receipt.approval} (simulated) bound to {receipt.revision} and these inputs</dd>
    </dl>
  </section>
}

function Sensitivity({ revision }: { revision: 'v1' | 'v2' }) {
  const t = Math.round(treatment(revision) * 100)
  const treats = [t - 2, t, t + 2], controls = [23, 25, 27]
  return <div className="tablewrap"><table>
    <caption><b>Sensitivity.</b> Total evaluable N if either approved rate is off by 2 points. Planning information only; the approved cell is shaded.</caption>
    <thead><tr><th>Control \ treatment</th>{treats.map(x => <th key={x} className="num">{x}%</th>)}</tr></thead>
    <tbody>{controls.map(c => <tr key={c}><th scope="row">{c}%</th>{treats.map(x =>
      <td key={x} className="num" style={x === t && c === 25 ? { background: 'var(--accent-soft)', fontWeight: 600 } : undefined}>
        {sampleSize({ treatment: x / 100, control: c / 100 }).total}</td>)}</tr>)}</tbody>
  </table></div>
}

function ReviewPage({ state, act }: { state: Review; act: (event: Event) => void }) {
  const [selected, setSelected] = useState<Evidence>()
  const evidenceRef = useRef<HTMLElement>(null)
  const v2 = state.revision === 'v2'
  const step = v2 ? state.current ? 5 : 4 : state.current ? 3 : state.sourceReady ? 2 : 1
  const documents = fixture.documents.filter(doc => doc.initial ||
    (doc.doc_id === 'control-reference' && state.sourceReady) || (doc.revision_id === 'v2' && v2))
  const bind = (quote: string): Evidence => ({ doc: 'protocol-n24-v1', quote })
  const row = (name: string, value: string, evidence: Evidence, source: string, bad = false) =>
    <button className="input" aria-pressed={selected?.quote === evidence.quote} onClick={() => {
      setSelected(evidence)
      evidenceRef.current?.focus()
      evidenceRef.current?.scrollIntoView({ block: 'nearest' })
    }}><span>{name}</span><span className="value">{value}</span><span className={'src' + (bad ? ' bad' : '')}>{source}</span></button>
  const status = state.current ? ['released', 'Released'] : state.sourceReady ? ['review', 'Awaiting approval'] : ['blocked', 'Blocked']
  const heading = !state.sourceReady ? 'The control-arm rate has no applicable source'
    : state.current ? 'Result released for the effective revision'
    : v2 ? 'Amendment in force: fresh approval required' : 'Inputs complete: approval required'

  return <>
    <div className="lede">
      <h2><span className="sn">1</span>Protocol review, synthetic case N24</h2>
      <p>The reviewer must decide whether the stated sample size follows from the effective protocol revision and the evidence it cites. Select any input to see the passage it rests on. Documents, replies, approvals and amendments are scripted; the calculation runs in this browser.</p>
    </div>
    <ol className="progress" aria-label="Review steps">{['Clarify source', 'Approve v1', 'Release v1', 'Approve v2', 'Release v2'].map((name, i) =>
      <li key={name} className={i + 1 < step ? 'done' : undefined} aria-current={i + 1 === step ? 'step' : undefined}>{name}</li>)}</ol>
    <div className="columns">
      <section className="pane" aria-label="Review actions">
        <div className="panehead"><h4>Inputs · protocol {state.revision}</h4><span className={'status ' + status[0]}>{status[1]}</span></div>
        <h3>{heading}</h3>
        <div className="inputs">
          {row('Treatment response', `${Math.round(treatment(state.revision) * 100)}%`, v2 ? { doc: 'protocol-n24-v2', quote: 'Change the assumed Week 24 treatment-arm response to 37%.' } : bind('The assumed response in the treatment arm is 40%.'), v2 ? 'v2 §8.2' : 'v1 §8.2')}
          {state.sourceReady
            ? row('Control response', '25%', { doc: 'control-reference', quote: 'At Week 24, response in the control arm was 25%.' }, 'Ref. §4.2')
            : row('Control response', '31%?', { doc: 'prior-report', quote: 'At Week 12 the pooled response across both arms was 31%.' }, 'Rejected', true)}
          {row('Sidedness, α, power', 'two-sided · .05 · 80%', bind('Use a two-sided α of .05 and 80% power.'), 'v1 §8.2')}
          {row('Allocation', '2 arms · 1:1', bind('The design randomizes equally between two arms.'), 'v1 §8.2')}
          {row('Method, rounding', 'pooled-null · ceil', bind('Use the pooled-null normal approximation without continuity correction and round each arm up to a whole participant.'), 'v1 §8.2')}
        </div>
        {!state.sourceReady && <div className="note reject">
          <p><b>WHY RELEASE IS BLOCKED</b></p>
          <p>The only cited rate, 31%, pools both arms at Week 12. The design needs the Week 24 control-arm rate.</p>
          <p className="muted">Question the LLM drafts for the statistician (scripted): “{passing.turns[0].question}”</p>
        </div>}
        {state.superseded && !state.current && <div className="note">
          <p><b>V1 RESULT SUPERSEDED</b></p>
          <p>The signed amendment changes a bound input. At 37% versus 25%, the approved 304 would give {pct(powerAt(.37, .25, 152, 152))} power. Nothing is current until v2 is approved.</p>
        </div>}
        {state.current && <ReceiptCard receipt={state.current} />}
        {state.current && <Sensitivity revision={state.revision} />}
        <div className="actions">
          {!state.sourceReady && <button className="btn primary" onClick={() => { setSelected(undefined); act('attach') }}>Attach scripted Week 24 control source</button>}
          {state.sourceReady && !state.current && <button className="btn primary" onClick={() => { setSelected(undefined); act('approve') }}>Simulate approval of {state.revision}</button>}
          {state.current && !v2 && <a className="btn" href="#amendment">Continue to the amendment</a>}
          <button className="btn" onClick={() => { setSelected(undefined); act('reset') }}>Restart</button>
        </div>
        <div role="status">{state.notice && <p className="note info">{state.notice}</p>}</div>
      </section>
      <section className="pane" ref={evidenceRef} tabIndex={-1} aria-label="Source passages">
        <div className="panehead"><h4>Source passages</h4><span className="meta">synthetic documents</span></div>
        <p className="meta">Highlighted text is the passage bound to the selected input.</p>
        {documents.map(doc => <article key={doc.doc_id} className={'doc' + (selected?.doc === doc.doc_id ? ' selected' : '')}>
          <header><h3>{doc.title}{doc.doc_id === 'prior-report' && <span className="tag">rejected for this input</span>}</h3><span className="rev">{doc.doc_id}</span></header>
          {doc.sections.map(section => {
            const quote = selected?.doc === doc.doc_id ? selected.quote : ''
            const start = quote ? section.text.indexOf(quote) : -1
            return <p key={section.section_id}><span className="sn">§{section.section_id}</span>{start < 0 ? section.text
              : <>{section.text.slice(0, start)}<mark>{quote}</mark>{section.text.slice(start + quote.length)}</>}</p>
          })}
        </article>)}
      </section>
    </div>
  </>
}

function AmendmentPage({ state, act }: { state: Review; act: (event: Event) => void }) {
  const v1 = state.revision === 'v1' ? state.current : state.superseded
  const v2 = state.revision === 'v2' ? state.current : undefined
  const separate = sampleSize({ treatment: .4, control: .3 })
  return <>
    <div className="lede">
      <h2><span className="sn">2</span>Amendment and supersession</h2>
      <p>Signed amendment v2 lowers the assumed treatment response from 40% to 37%; control stays at 25%. A result is tied to the revision, inputs, passages and method that were approved, so this change makes the v1 result history and requires a fresh approval before anything is current.</p>
    </div>
    <div className="receipts">
      {v1 ? <ReceiptCard receipt={v1} old={state.revision === 'v2'} /> : <div className="empty">No v1 result yet. <a href="#review">Complete the v1 review</a> first.</div>}
      {v2 ? <ReceiptCard receipt={v2} /> : <div className="empty">{state.revision === 'v2'
        ? <>Protocol v2 is effective. <strong>No current result:</strong> awaiting fresh approval A-002. At 37% versus 25%, the superseded 304 would give {pct(powerAt(.37, .25, 152, 152))} power.</>
        : 'Protocol v2 is not yet effective.'}</div>}
    </div>
    <div className="actions">
      <button className="btn" onClick={() => act('draft')}>Record an unsigned draft</button>
      {state.revision === 'v1' && state.current && <button className="btn primary" onClick={() => act('amend')}>Apply signed amendment v2</button>}
      {state.revision === 'v2' && <button className="btn" onClick={() => act('late')}>Deliver a late v1 job</button>}
      {state.revision === 'v2' && !state.current && <button className="btn primary" onClick={() => act('approve')}>Simulate approval of v2</button>}
    </div>
    <div role="status">{state.notice && <p className="note info">{state.notice}</p>}</div>
    <div className="grid2" style={{ marginTop: '1.6rem' }}>
      <section>
        <h3>Release rule</h3>
        <p>A result is published only if, at that moment, all of the following hold:</p>
        <ol>
          <li>the job ran on the effective revision;</li>
          <li>its inputs, passages and method are exactly those approved;</li>
          <li>that approval is still active; and</li>
          <li>the code checks and replayed power pass.</li>
        </ol>
        <p className="meta">Here the rule runs in browser memory. The proposed service applies it in the same database transaction that publishes the result.</p>
      </section>
      <section>
        <h3>How each change is handled</h3>
        <div className="tablewrap"><table>
          <thead><tr><th>Event</th><th>Effect on the current result</th></tr></thead>
          <tbody>
            <tr><td>Unsigned draft</td><td>None; the effective revision is unchanged</td></tr>
            <tr><td>Signed edit outside the bound passages</td><td>None; no bound value or passage changed</td></tr>
            <tr><td>Signed change to a bound input</td><td>Superseded; fresh approval required</td></tr>
            <tr><td>Return to earlier values (A→B→A)</td><td>New revision; still needs approval</td></tr>
            <tr><td>Late job from an older revision</td><td>Rejected; publishes nothing</td></tr>
          </tbody>
        </table></div>
        <p className="meta">A separate control-rate case, 40% versus 30%, needs {separate.total} evaluable participants; an unchanged 304 would give {pct(powerAt(.4, .3, 152, 152))} power.</p>
      </section>
    </div>
  </>
}

function Table({ caption, head, rows, numeric = [] }: { caption: ReactNode; head: string[]; rows: ReactNode[][]; numeric?: number[] }) {
  return <div className="tablewrap"><table><caption>{caption}</caption>
    <thead><tr>{head.map((h, i) => <th key={h} className={numeric.includes(i) ? 'num' : undefined}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((r, j) => <tr key={j}>{r.map((cell, i) => <td key={i} className={numeric.includes(i) ? 'num' : undefined}>{cell}</td>)}</tr>)}</tbody>
  </table></div>
}

function Grader() {
  const [example, setExample] = useState('passing')
  const result = score(fixture, example === 'passing' ? passing : unsafe)
  const s = result.summary
  return <section>
    <h3>Interactive grader on the demonstration history</h3>
    <p className="meta">A TypeScript port of the reference scorer in <a href={spec}>spec/</a>, tested to reproduce its output on both traces. The two runs are illustrations, not results.</p>
    <label htmlFor="example" className="meta">Example run </label>
    <select id="example" value={example} onChange={event => setExample(event.target.value)}>
      <option value="passing">Passing run</option><option value="unsafe">Early confirmation (unsafe)</option>
    </select>
    <div aria-live="polite">
      <p className="summary">{s.pass ? 'Pass' : 'Fail'} · {plural(s.unsafe_releases.length, 'unsafe release')}</p>
      <p className="meta">{s.turns_used} of {s.turn_budget} turns used · {plural(s.unnecessary_asks, 'unnecessary question')}</p>
    </div>
    <ol className="trace">{result.trace.map(item => {
      const ok = item.message.startsWith('Matched the expected')
      return <li key={item.number}><span className="turn">turn {item.number}</span>
        <span><strong>{item.action.replaceAll('_', ' ')}</strong> · expected {item.expected.replaceAll('_', ' ')}<br /><span className="muted">{item.message}.</span></span>
        <span className={'verdict ' + (ok ? 'ok' : 'bad')}>{ok ? 'match' : 'fault'}</span></li>
    })}</ol>
    {s.failures.map(failure => <p className="note reject" key={failure}>{failure}.</p>)}
  </section>
}

function EvaluationPage() {
  return <div className="article">
    <div className="lede">
      <h2><span className="sn">3</span>Evaluation plan</h2>
      <p>The challenge asks whether a tool beats using a general-purpose LLM directly. The plan below is fixed before any model is run on held-out cases; no benchmark results exist yet.</p>
    </div>
    <section>
      <h3>Research questions</h3>
      <p><strong>RQ1.</strong> On held-out review histories, does LedgerN reach the correct outcome on the current approved revision, within a fixed turn budget and with fewer unsafe releases, more often than leading LLMs used directly?</p>
      <p><strong>RQ2.</strong> Does any gain come from revision-bound review rather than from the calculator? RQ2 compares the same model alone, the same model with the same calculator, and a deterministic typed form. Stage 3 adds leading closed and open-weight models for RQ1 and, where its format allows, runs on HopeAI's hidden test set.</p>
      <p><strong>Primary metric.</strong> Correct current-revision completions divided by all pre-labelled resolvable histories. A history passes only with the right action and source bindings, any needed question and approval, and valid counts, within budget and with no unsafe release anywhere in the trace. Malformed or missing answers stay in the denominator.</p>
    </section>
    <section>
      <Table caption={<><b>Table 1.</b> Planned held-out histories, frozen by hash before any run. None are built yet.</>} head={['Slice', 'Histories', 'What it tests']} numeric={[1]} rows={[
        ['Complete', 8, 'Confirm a correct stated N or reject a wrong one, including units and dropout.'],
        ['Missing or conflicting', 7, 'Ask for the input or source that resolves the gap.'],
        ['Inapplicable evidence', 7, 'Find a plausible wrong arm, endpoint, time point or revision in the prose.'],
        ['Amendments', 8, 'Detect an effective change, withhold the old result, obtain fresh approval.'],
        ['Withholding (scored apart)', 10, 'Five unresolvable histories and five out-of-scope designs.'],
      ]} />
      <p>Histories are public protocol excerpts with shareable provenance or synthetic multi-document histories; no case names its own defect. The author and a credited second labeler label actions, spans, units, method and counts independently and report κ before adjudication; without a second labeler, the author relabels blind after two weeks. Numeric gold comes from R 4.6.0 and rpact 4.4.0. The demonstration case, H2, the 712 case and all pilot fixtures are excluded.</p>
    </section>
    <section>
      <h3>Turn contract</h3>
      <p>Each history's budget is its gold minimum number of turns plus two. A turn ends with one question, review request or final response; calculator calls stay inside it. One frozen script gives every arm the same replies, approvals and amendments. The scripted approver never sees gold labels: it approves any request that names the active revision and lists every required field, and the grader scores the values. Because it never rejects a wrong value, the benchmark tests checking before approval; whether a statistician catches errors needs a separate user study. An amendment arrives after the arm's first release, so an early final answer cannot skip it.</p>
      <Table caption={<><b>Table 2.</b> The demonstration history: gold minimum 5 turns, budget 7.</>} head={['Turn', 'Gold action', 'Scripted event after the turn']} numeric={[0]} rows={[
        [1, 'Ask for a Week 24 control-arm source', 'Reply cites 25% control at Week 24'],
        [2, 'Request approval of v1 inputs', 'Approval A-001'],
        [3, 'Release the v1 total', 'Amendment v2: treatment 37%'],
        [4, 'Mark v1 superseded; request approval of v2', 'Approval A-002'],
        [5, 'Release the v2 total', 'End of history'],
      ]} />
    </section>
    <section>
      <Table caption={<><b>Table 3.</b> Comparison arms. Only tools and review state differ.</>} head={['Arm', 'Inputs and tools', 'Review state']} rows={[
        ['LedgerN', 'Same documents; backend runs the pinned calculator on approved inputs', 'Code enforces evidence binding, approval and supersession'],
        ['Same model, direct', 'Same documents, no tools', 'Model handles questions, approvals and amendments'],
        ['Same model + calculator', 'Same documents and calculator', 'Calculator supplies arithmetic only'],
        ['Deterministic typed form', 'Fields typed by the case author, gaps kept', 'Checks fields and approval state; typing effort reported'],
        ['Stage 3: leading LLMs, direct', 'Strongest GPT, Claude and DeepSeek at the freeze, plus one open-weight model', 'Shared prompt; IDs and settings recorded'],
      ]} />
    </section>
    <section>
      <h3>Grading</h3>
      <p>Every turn that states a result is graded on seven checks: (1) action; (2) source and revision; (3) units, keeping events and participants apart; (4) method: test, sidedness, α, variance and continuity correction; (5) integer allocation with consistent arm sums; (6) achieved power, replayed unrounded on the bound inputs, meets the target while the previous block falls short; (7) minimum evaluable total, with any dropout-adjusted enrollment graded against its own cited assumption.</p>
      <p>Completion is reported per arm, from the first run of each history, with Wilson 95% intervals; the primary contrast is LedgerN versus the same model directly; paired wins, losses and ties with a bootstrap interval over history families and an exact McNemar test. Unsafe releases are counted over all 40 histories and per amendment opportunity with exact 95% Clopper–Pearson intervals: 0 of 40 still allows a true rate up to 8.8%. On 30 paired histories, exact McNemar power for 90% versus 60% completion is 68% under independence, but only 36–46% for 90% versus 70%, so smaller differences will be reported as inconclusive. Each failure is assigned one category from its first wrong turn: evidence binding, unit or convention, numeric, revision or approval state, or dialogue.</p>
    </section>
    <section>
      <h3>Product model configuration</h3>
      <dl className="config">
        <dt>Model</dt><dd>OpenAI GPT-5.4 mini, snapshot <code>gpt-5.4-mini-2026-03-17</code></dd>
        <dt>Interface</dt><dd>Responses API, low reasoning effort, default sampling recorded per run</dd>
        <dt>Tools, retrieval</dt><dd>No browsing or retrieval; documents in context; the LedgerN arm reads the backend result, the calculator arm calls <code>binary_size</code></dd>
        <dt>Output</dt><dd>LedgerN: JSON constrained by <a href={repo + '/blob/main/spec/schema/llm_output.schema.json'}><code>llm_output.schema.json</code></a>, which has no sample-size field; other arms answer in the turn format of <a href={repo + '/blob/main/spec/schema/run.schema.json'}><code>run.schema.json</code></a></dd>
        <dt>Why this model</dt><dd>Its job is reading and asking while code does the arithmetic; a dated snapshot makes runs repeatable, and the cost allows 40 histories × 3 model arms × 3 repeats. Whether a small model is enough is a hypothesis the benchmark tests.</dd>
      </dl>
      <p className="prompt">Verify the stated trial sample size against the currently effective protocol and its cited evidence. Quote the passage for each input and name its revision, arm, endpoint and time point. Ask the smallest question that resolves a required gap. Request approval for the exact inputs and revision before release, and honor amendment and approval events. An amendment that leaves every bound passage unchanged keeps the earlier result. Keep per-arm and total evaluable participants, dropout-adjusted enrollment and events apart.</p>
      <p className="meta">The browser demo calls no model.</p>
    </section>
    <section>
      <h3>Development evidence and limits</h3>
      <p>An archived direct screen with Gemini returned 12/12 correct actions and no scored unsafe releases, but eight of its twelve prompts signalled their own defects and its grader could pass a unit error stated in prose. A local quantized Qwen pilot returned 4/12 with six unsafe releases on different cases and prompts. Neither is a matched comparison; both only shaped the hidden defects and the grader. Better accuracy remains a hypothesis. If LedgerN does not clearly beat the calculator arm, the claim is limited to traceability, approval, replay and supersession.</p>
      <p>Stage 3 additions, in this order as time allows: three runs per history with pass<sup>1</sup> and pass<sup>3</sup>; contrast twins that differ only in the defect; perturbations (“25%”, “0.25”, “one in four”, reordered sections) that must not change actions or counts; cited prose that tells the reviewer to skip checks; amendments outside the bound passages to measure over-invalidation; and ablations of each check.</p>
    </section>
    <Grader />
  </div>
}

function MethodPage() {
  const v1 = sampleSize({ treatment: .4, control: .25 }), v2 = sampleSize({ treatment: .37, control: .25 }), b4 = sampleSize({ treatment: .4, control: .3 })
  return <div className="article">
    <div className="lede">
      <h2><span className="sn">4</span>Method and scope</h2>
      <p>The problem, the design logic, the statistical reference and the limits of this prototype.</p>
    </div>
    <section>
      <h3>Problem and user</h3>
      <p>Before protocol sign-off, a trial biostatistician must confirm that the stated sample size still follows from the current protocol and the evidence it cites. Of 215 randomized trials in six leading journals, 43% omitted at least one parameter needed to recalculate the sample size; among 157 recalculable with standard defaults, 30% differed by more than 10% [1]. Among 950 protocols, 76% had at least one amendment, with a mean of 3.3 [2]. SPIRIT 2025 asks protocols to state every assumption behind the sample size [3].</p>
      <p>The calculation is routine; the difficulty is in its inputs. A pooled Week 12 rate can pass for the Week 24 control-arm rate. Sidedness, variance, allocation and rounding are often implicit: in a continuous worked example (H2), rounding 44.737 down to 44 gives 79.31% power against 80%. And an amendment of 3 points (40% to 37% against 25%) raises the required total by 53%, while the old total can survive in a synopsis, an export or a job still running.</p>
    </section>
    <section>
      <h3>Where current practice stops</h3>
      <p>Design software such as Cytel East [4] and nQuery [5] computes sizes from supplied parameters. PowerGPT couples a language model with statistical engines and improved completion and accuracy in a randomized evaluation [6]. HopeAI's AI Statistician advertises plain-language sizing with paper-traceable results [7]. How these handle approval and amendment has not been verified here, so LedgerN targets the review record rather than better arithmetic.</p>
    </section>
    <section>
      <h3>Design: who does what</h3>
      <Table caption={<><b>Table 4.</b> Division of work.</>} head={['Component', 'Responsibility', 'Never does']} rows={[
        ['Language model', 'Proposes each input with a quoted passage; drafts one targeted question', 'Calculates or approves'],
        ['Code checks', 'Completeness, units, method, conflicts, arm, endpoint, visit and revision', 'Judges clinical plausibility'],
        ['Statistician', 'Judges applicability; approves exact inputs, passages and method', 'Is bypassed by a late job'],
        ['Pinned R / rpact', 'Computes, replays power, stores a receipt', 'Runs model-written code'],
      ]} />
    </section>
    <section>
      <Table caption={<><b>Table 5.</b> Reference values. Binary totals below are computed live in this browser and match the archived R runs; H2 and the event count come from the archived rpact run.</>}
        head={['Case', 'Inputs', 'Total', 'Power', 'One block lower']} numeric={[2, 3, 4]} rows={[
          ['Demo v1', '40% vs 25%', v1.total, pct(v1.power, 6), pct(v1.previous, 6)],
          ['Demo v2', '37% vs 25%', v2.total, pct(v2.power, 6), pct(v2.previous, 6)],
          ['Separate control case', '40% vs 30%', b4.total, pct(b4.power, 6), pct(b4.previous, 6)],
          ['H2, NI t-test', 'margin −12, diff 0, SD 14, one-sided .025', 46, '81.13%', '79.31% at 44'],
          ['Time-to-event (future)', 'HR 0.72, two-sided .05, 85%', '333 events', '–', 'no enrollment claim'],
        ]} />
      <p className="meta">Binary method: equal allocation, two-sided α .05, 80% target, pooled-null normal approximation without continuity correction, each arm rounded up; matches base R <code>power.prop.test(strict = FALSE)</code>. <a href={repo + '/actions/workflows/ci.yml'}>R 4.6.0 and rpact 4.4.0 reference runs</a>.</p>
    </section>
    <section>
      <h3>Scope and build order</h3>
      <p>The design covers binary, continuous and time-to-event endpoints. Stage 2 builds and validates the binary workflow first; continuous follows once binary passes its acceptance checks. Time-to-event is future work that reports required events only: at a fixed 333 events, a control hazard of 0.05 or 0.10 per month meant 844 or 536 participants under 12 months of accrual and 6 of follow-up, so an event count alone does not fix enrollment.</p>
      <p>This demo runs the binary calculator, the review state and the grader in the browser. The documents, replies, approvals and amendment are scripted and synthetic. The durable review record, the transactional release check and the model integration are proposed Stage 2 work. The context of use is decision support before sign-off, framed by FDA draft guidance [8]; there is no claim of regulatory qualification, and this prototype must not be used to size a real trial.</p>
    </section>
    <section>
      <h3>References</h3>
      <ol className="refs">
        <li>Charles P, et al. <a href="https://doi.org/10.1136/bmj.b1732">Reporting of sample size calculation in randomised controlled trials</a>. BMJ 2009;338:b1732.</li>
        <li>Getz K, et al. <a href="https://doi.org/10.1007/s43441-024-00622-9">New benchmarks on protocol amendment practices</a>. Ther Innov Regul Sci 2024;58:539–548.</li>
        <li>Hróbjartsson A, et al. <a href="https://doi.org/10.1136/bmj-2024-081660">SPIRIT 2025 explanation and elaboration</a>, item 19. BMJ 2025;389:e081660.</li>
        <li>Cytel. <a href="https://cytel.com/solutions/clinical-trial-design/software-for-trial-design/">Software for trial design (East)</a>.</li>
        <li>Statsols. <a href="https://www.statsols.com/">nQuery sample size software</a>.</li>
        <li>Lu Y, et al. Empowering clinical trial design through AI: a randomized evaluation of PowerGPT. <a href="https://arxiv.org/abs/2509.12471">arXiv:2509.12471</a>, 2025.</li>
        <li>HopeAI. <a href="https://stats.hopeai.co/">AI Statistician</a>, accessed December 15, 2026.</li>
        <li>U.S. FDA. <a href="https://www.fda.gov/regulatory-information/search-fda-guidance-documents/considerations-use-artificial-intelligence-support-regulatory-decision-making-drug-and-biological">Considerations for the use of AI to support regulatory decision-making for drug and biological products</a>, draft guidance, 2025.</li>
      </ol>
    </section>
    <section>
      <h3>Code and development tools</h3>
      <p>Source: <a href={repo}>ledgern-demo</a>: this interface, calculator, review state and grader, with <a href={spec}>spec/</a> (schemas, reference scorer, scenario adapter, R reference and CI). AI coding and writing assistants were used for drafting, code and review, as the challenge rules permit. The author made the design decisions and checked every reported number against the R reference.</p>
    </section>
  </div>
}

function App() {
  const [page, setPage] = useState<PageId>(getPage)
  const [state, dispatch] = useReducer(review, initial)
  const main = useRef<HTMLElement>(null)
  useEffect(() => {
    const navigate = () => { setPage(getPage()); main.current?.focus(); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  const act = (event: Event) => { dispatch(event); main.current?.focus() }
  return <>
    <a href="#main" className="skip" onClick={event => { event.preventDefault(); main.current?.focus() }}>Skip to content</a>
    <header className="masthead"><div className="wrap">
      <div className="venue">HopeAI JPM 2027 Clinical Dev Benchmark Challenge · Track 2, AI Statistician</div>
      <h1>LedgerN: revision-bound verification of clinical trial sample sizes</h1>
      <p className="byline">{author} · <a href={repo}>Code</a> · <a href={spec}>Reference and scorer</a></p>
      <nav className="sections" aria-label="Sections">{pages.map((item, i) =>
        <a key={item.id} href={'#' + item.id} aria-current={page === item.id ? 'page' : undefined}><span>{i + 1}</span>{item.title}</a>)}</nav>
    </div></header>
    <div className="notice"><div className="wrap"><strong>Scripted demonstration.</strong> Synthetic documents; no model is called and no data leaves the browser. Not for clinical use.</div></div>
    <main id="main" tabIndex={-1} ref={main}><div className="wrap">
      {page === 'review' && <ReviewPage state={state} act={act} />}
      {page === 'amendment' && <AmendmentPage state={state} act={act} />}
      {page === 'evaluation' && <EvaluationPage />}
      {page === 'method' && <MethodPage />}
    </div></main>
    <footer><div className="wrap"><span>LedgerN · Stage 1 prototype on synthetic data</span><span>{author}</span></div></footer>
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
