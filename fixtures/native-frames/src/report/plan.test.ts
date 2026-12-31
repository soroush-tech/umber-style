import { createPlan } from './plan'

const order = (scenarios: string[], rounds: number) =>
  createPlan(scenarios, rounds).map(({ scenario, arm, round }) => `${round} ${scenario} ${arm}`)

it('plays a warm-up round and then the measured rounds, changing which arm goes first', () => {
  expect(order(['a', 'b'], 2)).toEqual([
    '0 a engine',
    '0 a alone',
    '0 b engine',
    '0 b alone',
    '1 a alone',
    '1 a engine',
    '1 b alone',
    '1 b engine',
    '2 a engine',
    '2 a alone',
    '2 b engine',
    '2 b alone',
  ])
})

it('puts each arm first in half of an even number of rounds', () => {
  const first = createPlan(['a'], 6).filter((step, index) => step.round > 0 && index % 2 === 0)
  expect(first.filter(({ arm }) => arm === 'alone')).toHaveLength(3)
  expect(first.filter(({ arm }) => arm === 'engine')).toHaveLength(3)
})
