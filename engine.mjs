import { positions } from './formations.mjs'

const roles = [
  ['GK'], ['CB','LCB','RCB'], ['LB','LWB'], ['RB','RWB'],
  ['ST','LS','RS'], ['LM','LW','LAM'], ['RM','RW','RAM']
]

const family = role => roles.find(group => group.includes(role))?.[0] ?? 'central'

// Hard constraints take precedence over the soft movement preferences.
export function cost(a, b) {
  if ((a.role === 'GK') !== (b.role === 'GK')) return Infinity
  const distance = Math.hypot(a.x - b.x, a.y - b.y) / 10
  if (a.role === b.role) return distance * 0.1
  const from = family(a.role)
  const to = family(b.role)
  let score = distance + (from === to ? 1 : a.unit === b.unit ? 3 : 8)
  if (to === 'CB' && a.unit !== 'def') score += from === 'central' ? 10 : 15
  if ((a.unit === 'atk' && b.unit === 'def') || (a.unit === 'def' && b.unit === 'atk')) score += 15
  return score
}

function checkShape(slots) {
  if (slots.length !== 11 || slots.filter(s => s.role === 'GK').length !== 1)
    throw new RangeError('Expected eleven roles including one goalkeeper.')
  if (new Set(slots.map(s => s.role)).size !== 11)
    throw new RangeError('A role occurs more than once.')
  if (!slots.every(s => [s.x,s.y].every(n => Number.isFinite(n) && n >= 0 && n <= 100)))
    throw new RangeError('A coordinate is outside the pitch.')
  if (new Set(slots.map(s => [s.x,s.y].join(','))).size !== 11)
    throw new RangeError('Two players share a position.')
}

// The mask records players already assigned. The number of set bits
// determines which target comes next, so each subset needs one result.
export function assign(source, targets) {
  checkShape(source)
  checkShape(targets)
  if (new Set(source.map(s => s.number)).size !== 11 ||
      source.some(s => !Number.isInteger(s.number) || s.number < 1))
    throw new RangeError('Player numbers must be distinct positive integers.')

  const weights = targets.map(t => source.map(s => cost(s, t)))
  const memo = new Map()
  const choice = new Map()
  function best(mask, slot) {
    if (slot === targets.length) return 0
    if (memo.has(mask)) return memo.get(mask)
    let minimum = Infinity
    weights[slot].forEach((weight, id) => {
      if (mask & (1 << id) || !Number.isFinite(weight)) return
      const total = weight + best(mask | (1 << id), slot + 1)
      // In a tie keep the first player in lineup order.
      if (total < minimum - 1e-8) {
        minimum = total
        choice.set(mask, id)
      }
    })
    memo.set(mask, minimum)
    return minimum
  }

  if (!Number.isFinite(best(0, 0))) throw new RangeError('No valid assignment.')
  let taken = 0
  return targets.map(to => {
    const index = choice.get(taken)
    taken |= 1 << index
    const from = source[index]
    return { number: from.number, from: { ...from }, to: { ...to } }
  }).sort((a, b) => a.number - b.number)
}

// Only an allowlisted formation and its complete slot list may enter the
// solver. External input never supplies coordinates or player assignments.
export function plan(current, proposal) {
  if (!proposal || typeof proposal !== 'object' || Array.isArray(proposal) ||
      Object.keys(proposal).length !== 2 || !Object.hasOwn(proposal, 'formation') ||
      !Array.isArray(proposal.slots) || !Object.hasOwn(proposal, 'slots'))
    throw new TypeError('Expected just a formation and a list of roles.')
  const target = positions(proposal.formation)
  const slots = new Set(proposal.slots)
  if (proposal.slots.length !== 11 || slots.size !== 11)
    throw new RangeError('Expected 11 distinct roles. Received ' + slots.size + ' distinct roles in ' + proposal.slots.length + ' entries.')
  if (target.some(t => !slots.has(t.role)))
    throw new RangeError('A role does not belong to the proposed formation.')
  const source = positions(current).map((p, i) => ({ ...p, number: i + 1 }))
  return assign(source, target)
}

export function fixture(formation) {
  return { formation, slots: positions(formation).map(p => p.role) }
}

export function frame(moves, fraction) {
  const t = Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) : 0
  return moves.map(({ number, from, to }) => ({
    number,
    x: from.x + t * (to.x - from.x),
    y: from.y + t * (to.y - from.y),
    role: t < 1 ? from.role : to.role
  }))
}
