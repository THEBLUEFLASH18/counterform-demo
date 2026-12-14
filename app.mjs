import { formations } from './formations.mjs'
import { plan, fixture, frame } from './engine.mjs'

const el = id => document.getElementById(id)
const start = el('start')
const end = el('end')
for (const formation of formations) {
  start.add(new Option(formation, formation))
  end.add(new Option(formation, formation))
}
start.value = '4-4-2'
end.value = '4-2-3-1'

let moves
let animation
let rejected = false
const xy = p => [25 + 7.5 * (100 - p.y), 23 + 4.66 * p.x]

function draw(percent) {
  el('time').value = percent
  el('progress').textContent = Math.round(percent) + '%'
  const points = frame(moves, percent / 100)
  el('players').innerHTML = points.map((p, i) => {
    const [x, y] = xy(p)
    const color = moves[i].from.role === moves[i].to.role ? '#f2faf8' : '#c7fa68'
    return `<g transform="translate(${x},${y})">
      <circle r="19" cy="2" fill="#102e2b" opacity=".7"/>
      <circle r="18" fill="${color}" stroke="#0a322c" stroke-width="2"/>
      <text y="6" fill="#142e29">${p.number}</text>
      <text class="role" y="34">${p.role}</text>
    </g>`
  }).join('')
}

function stop() {
  cancelAnimationFrame(animation)
  animation = null
  el('play').textContent = Number(el('time').value) === 100 ? '▶ Replay' : '▶ Play'
}

function update(invalid = false) {
  stop()
  const sample = fixture(end.value)
  if (invalid) sample.slots[2] = sample.slots[1]
  try {
    moves = plan(start.value, sample)
  } catch (error) {
    rejected = true
    el('status').textContent = '✕  Proposal rejected'
    el('status').className = 'rejected'
    el('message').textContent = error.message + ' The previous plan stays on screen.'
    el('challenge').textContent = 'Restore valid proposal'
    return
  }
  rejected = false
  el('status').className = ''
  el('status').textContent = '✓  Valid formation'
  el('message').textContent = '11 unique assignments. The goalkeeper stays in goal.'
  el('challenge').textContent = 'Test a duplicate role'
  const changes = moves.filter(m => m.from.role !== m.to.role)
  el('total').textContent = changes.length + ' / 11'
  el('changes').innerHTML = changes.map(m =>
    `<div class="move"><span class="num">#${String(m.number).padStart(2, '0')}</span>
      <small>${m.from.role}</small> → <b>${m.to.role}</b></div>`
  ).join('') || '<p>All eleven players keep their role labels.</p>'
  el('paths').innerHTML = moves.map(({from, to}) => {
    const [x,y] = xy(from)
    const [a,b] = xy(to)
    if (Math.hypot(a-x,b-y) < 24) return ''
    return `<g stroke="#fbfff5" fill="none" opacity=".7">
      <path d="M${x},${y} L${a},${b}" stroke-dasharray="5 4" stroke-width="2"/>
      <circle cx="${x}" cy="${y}" r="5" fill="#193c37" stroke-width="2"/></g>`
  }).join('')
  draw(100)
  stop()
}

el('play').onclick = () => {
  if (animation != null) return stop()
  const initial = Number(el('time').value) % 100
  const begin = performance.now()
  el('play').textContent = 'Ⅱ Pause'
  function tick(now) {
    const pct = Math.min(100, initial + Math.max(0, now - begin) / 25)
    draw(pct)
    if (pct < 100) animation = requestAnimationFrame(tick)
    else stop()
  }
  animation = requestAnimationFrame(tick)
}
el('time').oninput = event => {
  stop()
  draw(Number(event.target.value))
}
el('swap').onclick = () => {
  const old = start.value
  start.value = end.value
  end.value = old
  update()
}
start.onchange = end.onchange = () => update()
el('challenge').onclick = () => update(!rejected)
update()
