import { sampleSize } from './calculator'

type Revision = 'v1' | 'v2'
type Binding = { revision: Revision; inputs: string }
export const treatment = (revision: Revision) => revision === 'v1' ? .4 : .37
const binding = (revision: Revision): Binding => ({
  revision, inputs: JSON.stringify([treatment(revision), .25, .05, .8, '1:1', 'pooled_null_normal_no_cc']),
})
const same = (a: Binding, b: Binding) => a.revision === b.revision && a.inputs === b.inputs
export type Receipt = Binding & { approval: string; calculation: ReturnType<typeof sampleSize> }
export type Review = { revision: Revision; sourceReady: boolean; current?: Receipt; superseded?: Receipt; notice?: string }
export type Event = 'attach' | 'approve' | 'draft' | 'amend' | 'late' | 'reset'
export const initial: Review = { revision: 'v1', sourceReady: false }

export function publish(state: Review, approval: Binding & { id: string }, job: Binding): Review {
  if (!state.sourceReady || !same(binding(state.revision), job) || !same(approval, job)) {
    return { ...state, notice: 'Simulated late v1 job rejected. No result was published.' }
  }
  return { ...state, current: { ...job, approval: approval.id, calculation: sampleSize({ treatment: treatment(job.revision), control: .25 }) }, notice: undefined }
}

export function review(state: Review, event: Event): Review {
  switch (event) {
    case 'reset': return initial
    case 'attach': return { ...state, sourceReady: true, notice: undefined }
    case 'draft': return { ...state, notice: 'Simulated draft recorded. The effective revision and any current receipt stay the same.' }
    case 'amend':
      return state.revision === 'v1' && state.current
        ? { revision: 'v2', sourceReady: true, superseded: state.current }
        : state
    case 'approve': {
      if (!state.sourceReady || state.current) return state
      const job = binding(state.revision)
      return publish(state, { ...job, id: state.revision === 'v1' ? 'A-001' : 'A-002' }, job)
    }
    case 'late': {
      if (state.revision !== 'v2') return state
      const job = binding('v1')
      return publish(state, { ...job, id: 'A-001' }, job)
    }
  }
}
