import { useEffect, useReducer, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { initial, review, treatment, type Event, type Receipt, type Review } from './review'
import { powerAt, sampleSize } from './calculator'
import { score } from './scorer'
import fixture from './examples/demo-n24.json'
import passing from './examples/demo-n24.run-pass.json'
import unsafe from './examples/demo-n24.run-unsafe.json'
import './style.css'

const pages = ['Review', 'Amendment', 'Evaluation', 'About'] as const
type Page = typeof pages[number]
const getPage = () => pages.find(page => '#' + page.toLowerCase() === location.hash) ?? 'Review'
type Evidence = { doc: string; quote: string }
const percent = (value: number) => (value * 100).toFixed(6) + '%'
const author = 'Basanth Periyapatna Roopa Kumar'

function ReceiptCard({ receipt, historical = false }: { receipt: Receipt; historical?: boolean }) {
  return <section className="receipt" aria-label={historical ? 'Superseded receipt' : 'Current receipt'}>
    <div className="label">{historical ? 'Superseded · history only' : 'Current · simulated approval'}</div>
    <div className="number">{receipt.calculation.total} <small>evaluable participants</small></div>
    <p>{receipt.calculation.perArm} per arm · {percent(receipt.calculation.power)} achieved power</p>
    <p className="meta">Protocol {receipt.revision} · Approval {receipt.approval}</p>
    <p className="meta">TypeScript reference implementation, not rpact</p>
  </section>
}

function ReviewPage({ state, act }: { state: Review; act: (event: Event) => void }) {
  const [selected, setSelected] = useState<Evidence>()
  const evidenceRef = useRef<HTMLElement>(null)
  const versionTwo = state.revision === 'v2'
  const step = versionTwo ? state.current ? 5 : 4 : state.current ? 3 : state.sourceReady ? 2 : 1
  const documents = fixture.documents.filter(doc => doc.initial ||
    (doc.doc_id === 'control-reference' && state.sourceReady) || (doc.revision_id === 'v2' && versionTwo))
  const field = (name: string, value: string, evidence: Evidence) =>
    <button className="field" onClick={() => {
      setSelected(evidence)
      evidenceRef.current?.focus()
      evidenceRef.current?.scrollIntoView({ block: 'nearest' })
    }}><span>{name}</span><strong>{value}</strong></button>
  const bind = (quote: string) => ({ doc: 'protocol-n24-v1', quote })

  return <>
    <div className="intro"><p className="label">01 / Synthetic case N24</p><h1>Protocol review</h1>
      <p>Verify that the stated sample size follows from the evidence and the effective protocol revision.</p></div>
    <ol className="steps" aria-label="Review steps">{['Clarify', 'Review v1', 'Release v1', 'Review v2', 'Release v2'].map((name, i) =>
      <li key={name} aria-current={i + 1 === step ? 'step' : undefined}><span>{i+1}</span>{name}</li>)}</ol>
    <div className="workspace">
      <section className="panel" aria-label="Review actions">
        <div className="split"><span className="label">Inputs · {state.revision}</span><span className="tag">{state.current ? 'Released' : state.sourceReady ? 'Review required' : 'Blocked'}</span></div>
        <h2>{!state.sourceReady ? 'Control evidence is missing' : state.current ? 'Receipt available' : versionTwo ? 'Fresh approval required' : 'Confirm the inputs'}</h2>
        <div className="fields">
          {field('Treatment response', `${Math.round(treatment(state.revision)*100)}%`, versionTwo ? { doc: 'protocol-n24-v2', quote: 'Change the assumed Week 24 treatment-arm response to 37%.' } : bind('The assumed response in the treatment arm is 40%.'))}
          {state.sourceReady ? field('Control response', '25%', { doc: 'control-reference', quote: 'At Week 24, response in the control arm was 25%.' }) : field('Rejected control evidence', '31% pooled', { doc: 'prior-report', quote: 'At Week 12 the pooled response across both arms was 31%.' })}
          {field('Sidedness, alpha & power', 'Two-sided · .05 · 80%', bind('Use a two-sided α of .05 and 80% power.'))}
          {field('Allocation', 'Two arms · 1:1', bind('The design randomizes equally between two arms.'))}
          {field('Method & rounding', 'Pooled-null · ceiling', bind('Use the pooled-null normal approximation without continuity correction and round each arm up to a whole participant.'))}
        </div>
        {!state.sourceReady && <div className="callout"><strong>Scripted clarification</strong><p>{passing.turns[0].question}</p><p>The cited rate pools both arms at Week 12. This review requires a Week 24 control-arm rate.</p></div>}
        {state.superseded && !state.current && <p className="callout">The v1 receipt is superseded. At the amended rates, its total reaches {percent(powerAt(.37,.25,152,152))} power. No current result is released.</p>}
        {state.current && <ReceiptCard receipt={state.current} />}
        <div className="buttons">
          {!state.sourceReady && <button className="primary" onClick={() => act('attach')}>Attach scripted control source</button>}
          {state.sourceReady && !state.current && <button className="primary" onClick={() => act('approve')}>Simulate approval of {state.revision}</button>}
          {state.current && !versionTwo && <button className="primary" onClick={() => act('amend')}>Apply simulated signed amendment</button>}
          <button className="secondary" onClick={() => { setSelected(undefined); act('reset') }}>Reset review</button>
        </div>
      </section>
      <section className="panel evidence" ref={evidenceRef} tabIndex={-1} aria-label="Source passages">
        <span className="label">Synthetic documents</span><h2>Source passages</h2>
        <p className="meta">Select an input to highlight its supporting or rejected passage.</p>
        {documents.map(doc => <article key={doc.doc_id} className={selected?.doc === doc.doc_id ? 'selected' : ''}>
          <h3>{doc.title} {doc.doc_id === 'prior-report' && <small>Rejected</small>}</h3>
          {doc.sections.map(section => {
            const quote = selected?.doc === doc.doc_id ? selected.quote : ''
            const start = quote ? section.text.indexOf(quote) : -1
            return <p key={section.section_id}><span className="meta">§{section.section_id} </span>{start < 0 ? section.text : <>{section.text.slice(0,start)}<mark>{quote}</mark>{section.text.slice(start+quote.length)}</>}</p>
          })}
        </article>)}
      </section>
    </div>
  </>
}

function AmendmentPage({ state, act }: { state: Review; act: (event: Event) => void }) {
  return <><div className="intro"><p className="label">02 / Revision control</p><h1>Amendment</h1><p>A signed change to a bound input invalidates the prior receipt and requires a fresh approval.</p></div>
    <div className="workspace"><section className="panel"><span className="label">Treatment response</span><h2>40% → 37%</h2>
      <p>Control stays at 25%. A draft leaves the effective revision unchanged.</p>
      {state.superseded && <ReceiptCard receipt={state.superseded} historical />}
      {state.current && <ReceiptCard receipt={state.current} />}
      {state.revision === 'v2' && !state.current && <p className="callout">v2 is effective. Awaiting fresh approval. No current result is published.</p>}
      {!state.current && state.revision === 'v1' && <p><a href="#review">Complete the v1 review</a> to apply the signed amendment.</p>}
      <div className="buttons">
        <button className="secondary" onClick={() => act('draft')}>Simulate draft amendment</button>
        {state.revision === 'v1' && state.current && <button className="primary" onClick={() => act('amend')}>Apply simulated signed amendment</button>}
        {state.revision === 'v2' && <button className="secondary" onClick={() => act('late')}>Simulate late v1 job</button>}
        {state.revision === 'v2' && !state.current && <button className="primary" onClick={() => act('approve')}>Simulate approval of v2</button>}
      </div>
    </section><section className="panel"><span className="label">Publication rule</span><h2>What must match</h2>
      <ol className="checks"><li>The job must target the current effective revision.</li><li>Approval must cover that revision and its exact calculation inputs.</li><li>The receipt must come from a job for those same inputs.</li></ol>
      <p className="callout">Returning to the same values would create a new revision and require its own approval. This demo simulates the publication rule in memory.</p>
    </section></div></>
}

function EvaluationPage() {
  const [example, setExample] = useState('passing')
  const result = score(fixture, example === 'passing' ? passing : unsafe)
  const summary = result.summary
  return <><div className="intro"><p className="label">03 / Transcript grader</p><h1>Evaluation</h1><p>Grade a scripted run against the N24 contract. The TypeScript port runs in this browser.</p></div>
    <section className="panel"><label htmlFor="example">Example run</label> <select id="example" value={example} onChange={event => setExample(event.target.value)}><option value="passing">Passing example</option><option value="unsafe">Unsafe example</option></select>
      <div aria-live="polite"><h2>{summary.pass ? 'Pass' : 'Fail'} · {summary.unsafe_releases.length} unsafe releases</h2><p>{summary.turns_used} of {summary.turn_budget} turns used · {summary.unnecessary_asks} unnecessary asks</p></div>
      <ol className="trace">{result.trace.map(item => <li key={item.number}><strong>Turn {item.number} · {item.action.replaceAll('_', ' ')}</strong><p>Expected {item.expected.replaceAll('_',' ')}. {item.message}.</p></li>)}</ol>
      {summary.failures.map(failure => <p className="callout" key={failure}>{failure}.</p>)}
    </section><section className="panel follow"><h2>What the benchmark will measure</h2>
      <p>Correct completion on the current approved revision under a fixed turn budget. The planned holdout has 30 resolvable histories and 10 separate withholding cases. It compares the same model directly, the same model with a calculator, and a deterministic typed form.</p>
      <p className="meta">The shipped scorer grades structured transcripts. It checks cited substrings and labeled fields. It does not parse releases hidden in free text or deliver approval events. The two examples are illustrations, not benchmark results.</p></section></>
}

function AboutPage() {
  return <><div className="intro"><p className="label">04 / Project notes</p><h1>About LedgerN</h1><p>Independent HopeAI challenge entry · Track 2, AI Statistician</p></div>
    <div className="workspace"><section className="panel"><h2>What runs here</h2><p>Binary sample size and power, the transcript grader, and the simulated review state run in the browser. Source documents, questions, approvals and amendment events are scripted and synthetic. This educational prototype is unsuitable for clinical use.</p>
      <p>Method: fixed two-arm 1:1 superiority; two-sided α = .05; 80% power; pooled-null normal approximation, no continuity correction; round up per arm.</p>
      <p>Separate binary example: 40% vs 30% gives {sampleSize({treatment:.4,control:.3}).total} evaluable participants.</p>
    </section><section className="panel"><h2>Scope and reference work</h2>
      <p>H2 is an archived continuous non-inferiority worked example. Unrounded total 44.737, with 79.31% power at 44 and 81.13% at 46.</p>
      <p>Time-to-event is future work, limited to event counts. The proposed backend and held-out benchmark are also future work.</p>
      <p>{author} · <a href="https://github.com/BasanthPR/ledgern-demo">Project repository</a></p>
    </section></div></>
}

function App() {
  const [page, setPage] = useState<Page>(getPage)
  const [state, dispatch] = useReducer(review, initial)
  const main = useRef<HTMLElement>(null)
  useEffect(() => {
    const navigate = () => { setPage(getPage()); main.current?.focus() }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  const act = (event: Event) => { dispatch(event); main.current?.focus() }
  return <><a href="#main" className="skip" onClick={event => { event.preventDefault(); main.current?.focus() }}>Skip to content</a>
    <header><div className="header-wrap"><a className="brand" href="#review">Ledger<span>N</span></a><nav aria-label="Main navigation">{pages.map(item =>
      <a key={item} href={'#' + item.toLowerCase()} aria-current={page === item ? 'page' : undefined}>{item}</a>)}</nav></div></header>
    <main id="main" tabIndex={-1} ref={main}>
      {page === 'Review' && <ReviewPage state={state} act={act} />}
      {page === 'Amendment' && <AmendmentPage state={state} act={act} />}
      {page === 'Evaluation' && <EvaluationPage />}
      {page === 'About' && <AboutPage />}
      <div role="status">{state.notice && (page === 'Review' || page === 'Amendment') && <p className="callout follow">{state.notice}</p>}</div>
    </main><footer><span>LedgerN · Synthetic challenge demo</span><span>{author}</span></footer></>
}

createRoot(document.getElementById('root')!).render(<App />)
