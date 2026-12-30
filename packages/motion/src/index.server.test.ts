import * as browser from './index'
import * as server from './index.server'
import { InViewStarter } from './InViewStarter'

describe('the root entry of server components', () => {
  it('exports what the root entry exports', () => {
    expect(Object.keys(server).sort()).toEqual(Object.keys(browser).sort())
  })

  it('gives an enter value the component that starts the observer', () => {
    const value = server.on('enter', server.animation({ keyframes: 'x', duration: 100 }))
    expect(value).toHaveProperty('animationTrigger.handler.browserEffect', InViewStarter)
  })
})
