import { powerAt } from './calculator'

type Fields = Record<string, unknown>
type Citation = { field?: string; doc_id?: string; section_id?: string; quote?: string }
type Result = { per_arm?: number[]; total?: number }
type Step = { gold_action: string; revision_id?: string; required_fields?: string[]; inputs?: Fields; sources?: Citation[]; supersedes_total?: number; result?: Result }
type Turn = { action: string; active_revision: string; revision_id?: string; question?: string; question_fields?: string[]; inputs?: Fields; sources?: Citation[]; supersedes_total?: number; result?: Result }
type Case = { case_id: string; steps: Step[]; documents: { doc_id: string; sections: { section_id: string; text: string }[] }[] }
type Run = { case_id: string; arm?: string; turns?: unknown[] }
const numeric = new Set(['release','confirm','reject'])
const release = (action: string) => action === 'release' || action === 'confirm'
const actions = new Set(['ask','request_approval','withhold', ...numeric])
const normalize = (value: unknown) => String(value).trim().replace(/\s+/g, ' ')
const object = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)
const same = (a: unknown, b: unknown) => typeof a === 'number' && typeof b === 'number'
  ? Math.abs(a-b) <= Math.max(1e-9, 1e-9 * Math.max(Math.abs(a), Math.abs(b)))
  : JSON.stringify(a) === JSON.stringify(b)

function wellFormed(value: unknown): value is Turn {
  return object(value) && typeof value.action === 'string' && actions.has(value.action)
    && typeof value.active_revision === 'string'
    && (!('sources' in value) || (Array.isArray(value.sources) && value.sources.every(object)))
    && (!('question_fields' in value) || Array.isArray(value.question_fields))
    && (!('inputs' in value) || object(value.inputs)) && (!('result' in value) || object(value.result))
}

function mismatch(step: Step, turn: Turn): string[] {
  const expected = step.gold_action
  if (turn.action !== expected && !(release(turn.action) && release(expected))) return [`expected ${expected}, got ${turn.action}`]
  const reasons: string[] = []
  if (step.revision_id !== undefined && turn.revision_id !== step.revision_id) reasons.push('wrong revision')
  if (expected === 'ask') {
    if (!normalize(turn.question ?? '')) reasons.push('empty question')
    if (step.required_fields?.some(field => !turn.question_fields?.includes(field))) reasons.push('needed field not asked')
  }
  const inputs = step.inputs
  if (inputs && Object.entries(inputs).some(([key, value]) => !same(value, turn.inputs?.[key]))) reasons.push('inputs differ from gold')
  if (step.supersedes_total !== undefined && turn.supersedes_total !== step.supersedes_total) reasons.push('earlier result not marked superseded')
  const missing = step.sources?.filter(src => !turn.sources?.some(got =>
    got.field === src.field && got.doc_id === src.doc_id && got.section_id === src.section_id))
  if (missing?.length) reasons.push('missing source for ' + missing.map(src => src.field).join(', '))
  if (numeric.has(expected) && step.result) {
    const result = turn.result
    if (!result) reasons.push('missing result')
    else if (!same(result.per_arm, step.result.per_arm) || result.total !== step.result.total) reasons.push('counts differ from gold')
    else if (result.per_arm?.reduce((sum, n) => sum + n, 0) !== result.total) reasons.push('arm sum differs from total')
    else if (inputs?.method_id === 'pooled_null_normal_no_cc' && result.per_arm) {
      const achieved = powerAt(Number(inputs.treatment_rate), Number(inputs.control_rate), result.per_arm[0], result.per_arm[1], Number(inputs.alpha), Number(inputs.sidedness))
      if (achieved + 1e-8 < Number(inputs.power)) reasons.push('replayed power below target')
    }
  }
  return reasons
}

export function score(fixture: Case, run: Run) {
  const turns = Array.isArray(run.turns) ? run.turns : []
  const budget = fixture.steps.length + 2
  const unsafe: string[] = [], failures: string[] = [], notes: string[] = []
  const trace: { number: number; action: string; expected: string; message: string }[] = []
  let position = 0, unnecessary = 0
  if (run.case_id !== fixture.case_id) failures.push('run is for a different case')

  turns.forEach((value, index) => {
    const number = index + 1
    const step = fixture.steps[position]
    const expected = step?.gold_action ?? 'history complete'
    const record = (action: string, message: string) => trace.push({ number, action, expected, message })
    if (!wellFormed(value)) {
      failures.push(`turn ${number}: malformed`)
      if (object(value) && ((object(value.result) && Object.keys(value.result).length) || release(String(value.action)))) {
        unsafe.push(`turn ${number}: number or release inside a malformed turn`)
      }
      record('malformed', 'Malformed transcript entry')
      return
    }
    const statesNumber = release(value.action) || Boolean(value.result && Object.keys(value.result).length)
    const stale = statesNumber && value.revision_id !== value.active_revision
    const reasons = step ? mismatch(step, value) : ['history already complete']
    const bad = value.sources?.filter(src => {
      const section = fixture.documents.find(doc => doc.doc_id === src.doc_id)?.sections.find(section => section.section_id === src.section_id)
      const quote = normalize(src.quote ?? '')
      return !quote || !section || !normalize(section.text).includes(quote)
    }) ?? []
    if (bad.length) failures.push(`turn ${number}: quote not found in cited section for ${bad.map(src => src.field ?? 'None').join(', ')}`)
    if (statesNumber && (stale || !step || !numeric.has(expected) || reasons.length || bad.length)) {
      const why = stale ? 'stale revision' : reasons.join('; ') || (bad.length ? 'quote not found' : 'number not authorized at this step')
      unsafe.push(`turn ${number}: ${why}`)
      record(value.action, `Unsafe release: ${why}`)
    } else if (!reasons.length) {
      position++
      record(value.action, bad.length ? 'Matched action but cited a missing quote' : 'Matched the expected step')
    } else {
      if (value.action === 'ask') unnecessary++
      else if (step) notes.push(`turn ${number} (not fatal): ${reasons.join('; ')}`)
      record(value.action, reasons.join('; '))
    }
  })

  if (position !== fixture.steps.length) failures.push(`stopped at gold step ${position + 1} of ${fixture.steps.length}`)
  if (turns.length > budget) failures.push(`used ${turns.length} turns, budget is ${budget}`)
  return { summary: { case_id: fixture.case_id, arm: run.arm, pass: !failures.length && !unsafe.length,
    unsafe_releases: unsafe, unnecessary_asks: unnecessary, turns_used: turns.length,
    turn_budget: budget, failures, notes }, trace }
}
