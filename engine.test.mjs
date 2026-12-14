import test from 'node:test'
import assert from 'node:assert/strict'
import { formations, positions } from './formations.mjs'
import { assign, cost, fixture, frame, plan } from './engine.mjs'

const lineup = id => positions(id).map((p, i) => ({ ...p, number: i + 1 }))

test('all 400 ordered pairs preserve identity, coverage, keeper and pitch bounds', () => {
  assert.equal(formations.length, 20)
  assert.equal(new Set(formations).size, 20)
  for (const initial of formations) {
    for (const target of formations) {
      const moves = plan(initial, fixture(target))
      assert.deepEqual(moves.map(m => m.from), lineup(initial))
      assert.deepEqual(new Set(moves.map(m => m.to.role)), new Set(fixture(target).slots))
      assert.equal(moves.find(m => m.from.role === 'GK').to.role, 'GK')
      for (const t of [0, 0.5, 1]) {
        for (const [index, point] of frame(moves, t).entries()) {
          assert.equal(point.number, index + 1)
          for (const axis of ['x','y']) {
            assert.ok(point[axis] >= 0 && point[axis] <= 100)
            const expected = moves[index][t === 0 ? 'from' : 'to'][axis]
            if (t !== 0.5) assert.ok(Math.abs(point[axis] - expected) < 1e-9)
          }
        }
      }
    }
  }
})

test('default move changes six labels, with deterministic slot order', () => {
  const input = fixture('4-2-3-1')
  const moves = plan('4-4-2', input)
  assert.equal(moves.filter(m => m.from.role !== m.to.role).length, 6)
  assert.deepEqual(moves, plan('4-4-2', { ...input, slots: input.slots.reverse() }))
})

test('an unchanged formation incurs zero cost', () => {
  for (const id of formations) {
    assert.ok(plan(id, fixture(id)).every(m => cost(m.from, m.to) === 0))
  }
})

test('the assignment considers remaining players before choosing the first slot', () => {
  const initial = lineup('4-4-2')
  const targets = positions('4-4-2')
  // Two central midfielders. #7 is closer to the first target, but only #7
  // can reach the second one without a long trip.
  Object.assign(initial[6], { role: 'A', x: 0, y: 20 })
  Object.assign(initial[7], { role: 'B', x: 10, y: 20 })
  Object.assign(targets[6], { role: 'C', x: 4, y: 20 })
  Object.assign(targets[7], { role: 'D', x: 0, y: 21 })
  assert.ok(cost(initial[6], targets[6]) < cost(initial[7], targets[6]))
  const moves = assign(initial, targets)
  assert.equal(moves[6].to.role, 'D')
  assert.equal(moves[7].to.role, 'C')
})

test('missing, duplicate, unexpected and invented roles all fail before planning', () => {
  const sample = fixture('4-3-3')
  const rest = sample.slots.slice(1)
  for (const slots of [rest, [...rest, rest[0]], [...rest, 'SPECTATOR'], [...sample.slots, 'CB']]) {
    assert.throws(() => plan('4-4-2', { ...sample, slots }), RangeError)
  }
  assert.throws(() => plan('4-4-2', { ...sample, coordinates: [] }), TypeError)
  assert.throws(() => plan('unknown', sample), /Unknown formation/)
  assert.throws(() => plan('4-4-2', { ...sample, formation: 'toString' }), /Unknown formation/)
})

test('invalid source or target data is rejected', () => {
  const players = lineup('4-4-2')
  for (const patch of [{ role: 'GK' }, { number: 1 }, { x: 101 }, { y: NaN }]) {
    const changed = players.map(p => ({ ...p }))
    Object.assign(changed[2], patch)
    assert.throws(() => assign(changed, positions('3-4-3')), RangeError)
  }
  const duplicate = positions('3-4-3')
  const {x, y} = duplicate[1]
  Object.assign(duplicate[2], {x, y})
  assert.throws(() => assign(players, duplicate), /share a position/)
})

test('scrubbing clamps out-of-range values and handles an invalid time', () => {
  const moves = plan('5-3-2', fixture('3-4-3'))
  assert.deepEqual(frame(moves, -1), frame(moves, 0))
  assert.deepEqual(frame(moves, NaN), frame(moves, 0))
  assert.deepEqual(frame(moves, 5), frame(moves, 1))
})
