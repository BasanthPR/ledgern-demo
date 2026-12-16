import { expect, test } from 'vitest'
import { powerAt, sampleSize } from './calculator'
import { initial, review, publish } from './review'
import { score } from './scorer'
import fixture from '../spec/cases/examples/demo-n24.json'
import passRun from '../spec/cases/examples/demo-n24.run-pass.json'
import unsafeRun from '../spec/cases/examples/demo-n24.run-unsafe.json'
import passGold from './examples/expected-pass.json'
import unsafeGold from './examples/expected-unsafe.json'

test.each([[.4,.25,304,'80.034148','79.772486'],[.37,.25,464,'80.000901','79.830239'],[.4,.30,712,'80.006324','79.895488']])(
  'binary gold: %f vs %f', (treatment, control, total, power, previous) => {
    const result = sampleSize({treatment,control})
    expect(result.total).toBe(total)
    expect((100*result.power).toFixed(6)).toBe(power)
    expect((100*powerAt(treatment,control,result.perArm-1,result.perArm-1)).toFixed(6)).toBe(previous)
  })
test('stale v1 power under v2', () => {
  expect((100*powerAt(.37,.25,152,152)).toFixed(6)).toBe('61.964858')
})
test('only matching approval, revision and inputs release a receipt', () => {
  expect(review(initial,'approve').current).toBeUndefined()
  const first = review(review(initial,'attach'),'approve')
  expect(first.current?.calculation.total).toBe(304)
  expect(review(first,'draft').current).toBe(first.current)
  const amended = review(first,'amend')
  expect(amended.current).toBeUndefined()
  expect(amended.superseded).toBe(first.current)
  expect(review(amended,'late').current).toBeUndefined()
  const current = review(amended,'approve')
  expect(current.current?.calculation.total).toBe(464)
  expect(review(current,'late').current).toBe(current.current)
  const bad = { revision:'v2' as const, inputs:'different' }
  expect(publish(amended, {...bad,id:'A-002'}, bad).current).toBeUndefined()
})
test.each([[passRun,passGold],[unsafeRun,unsafeGold]])('matches supplied Python scorer output', (run,gold) => {
  expect(score(fixture,run).summary).toEqual(gold)
})
test('sensitivity grids match the archived recomputation', () => {
  const grid = (treats: number[]) => [23, 25, 27].map(c => treats.map(t => sampleSize({treatment:t/100,control:c/100}).total))
  expect(grid([38,40,42])).toEqual([[294,234,190],[400,304,240],[568,412,314]])
  expect(grid([35,37,39])).toEqual([[448,336,260],[658,464,348],[1048,682,480]])
})
test('unrounded per-arm values', () => {
  expect(sampleSize({treatment:.4,control:.25}).exact.toFixed(4)).toBe('151.8689')
  expect(sampleSize({treatment:.37,control:.25}).exact.toFixed(4)).toBe('231.9947')
})
