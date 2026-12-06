import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const [wasmDir, out] = process.argv.slice(2)
const mod = await import(pathToFileURL(wasmDir + '/studio_core.js').href)
mod.initSync({ module: readFileSync(wasmDir + '/studio_core_bg.wasm') })
const presets = JSON.parse(mod.easingPresets())
const cases = []
const add = (name, easing) =>
  cases.push({ name, easing, css: mod.easingToCss(JSON.stringify(easing)) })
for (const [group, list] of Object.entries(presets))
  for (const p of list) add(`${group}/${p.name}`, p.easing)
for (const stiffness of [50, 100, 300, 700])
  for (const damping of [5, 15, 30])
    for (const mass of [0.5, 1, 3])
      add(`spring/${stiffness}-${damping}-${mass}`, { kind: 'spring', stiffness, damping, mass })
for (const bounces of [1, 3, 6])
  for (const damping of [5, 20])
    add(`bounce/${bounces}-${damping}`, { kind: 'bounce', bounces, damping, mass: 1 })
for (const wiggles of [2, 5])
  for (const damping of [5, 20])
    add(`wiggle/${wiggles}-${damping}`, { kind: 'wiggle', wiggles, damping, mass: 1 })
for (const damping of [5, 10, 20])
  for (const mass of [0.5, 1, 2])
    add(`overshoot/${damping}-${mass}`, { kind: 'overshoot', damping, mass })
add('bezier/ease', { kind: 'bezier', x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 })
add('bezier/back', { kind: 'bezier', x1: 0.34, y1: 1.56, x2: 0.64, y2: 1 })
for (const position of ['jump-start', 'jump-end', 'jump-none', 'jump-both'])
  add(`steps/4-${position}`, { kind: 'steps', count: 4, position })
add('linear/points', {
  kind: 'linear',
  points: [
    { value: 0, at: 0 },
    { value: 1.2, at: 0.6 },
    { value: 1, at: 1 },
  ],
})
writeFileSync(
  out,
  JSON.stringify(
    { source: 'design-studio crates/animate via studio-wasm easingToCss', cases },
    null,
    2
  ) + '\n'
)
console.log(cases.length, 'cases')
