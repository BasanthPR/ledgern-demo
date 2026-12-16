export type Binary = { treatment: number; control: number; alpha?: number; target?: number }

function cdf(z: number): number {
  if (z <= -8) return 0
  if (z >= 8) return 1
  let term = z
  let sum = term
  for (let k = 3; Math.abs(term) > 1e-16; k += 2) {
    term *= z * z / k
    sum += term
  }
  return 0.5 + sum * Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI)
}

function quantile(p: number): number {
  let low = -8
  let high = 8
  for (let i = 0; i < 55; i++) {
    const mid = (low + high) / 2
    if (cdf(mid) < p) low = mid
    else high = mid
  }
  return (low + high) / 2
}

export function powerAt(treatment: number, control: number, n1: number, n2: number, alpha = .05, sided = 2) {
  const pooled = (n1 * treatment + n2 * control) / (n1 + n2)
  const nullSE = Math.sqrt(pooled * (1 - pooled) * (1 / n1 + 1 / n2))
  const altSE = Math.sqrt(treatment * (1 - treatment) / n1 + control * (1 - control) / n2)
  return cdf((Math.abs(treatment - control) - quantile(1 - alpha / sided) * nullSE) / altSE)
}

// Matches the single rejection tail convention of power.prop.test(strict = FALSE).
export function sampleSize({ treatment, control, alpha = .05, target = .8 }: Binary) {
  if (![treatment, control, alpha, target].every(x => x > 0 && x < 1) || treatment === control) throw new RangeError('Invalid binary design')
  const pooled = (treatment + control) / 2
  const numerator = quantile(1 - alpha / 2) * Math.sqrt(2 * pooled * (1 - pooled))
    + quantile(target) * Math.sqrt(treatment * (1 - treatment) + control * (1 - control))
  const exact = (numerator / Math.abs(treatment - control)) ** 2
  const perArm = Math.ceil(exact)
  return {
    exact, perArm, total: 2 * perArm,
    power: powerAt(treatment, control, perArm, perArm, alpha),
    previous: powerAt(treatment, control, perArm - 1, perArm - 1, alpha),
  }
}
