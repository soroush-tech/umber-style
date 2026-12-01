import { Direction } from '@umber-style/rtl/react'
import { ClientPanel, DirectionSwitch } from './client-panels'
import { Frame, ServerBox } from './panels'

/** The page: the switch of direction, a server box and a client box under the page, and both again in an area that stays left to right. */
export function RtlBody({ route }: { route: string }) {
  return (
    <main data-testid="rtl-page" data-route={route}>
      <DirectionSwitch />
      <Frame data-testid="server-frame">
        <ServerBox data-testid="server-box" />
      </Frame>
      <Frame data-testid="client-frame">
        <ClientPanel id="client-box" />
      </Frame>
      <Direction dir="ltr">
        <Frame data-testid="nested-server-frame">
          <ServerBox data-testid="nested-server-box" />
        </Frame>
        <Frame data-testid="nested-client-frame">
          <ClientPanel id="nested-client-box" />
        </Frame>
      </Direction>
    </main>
  )
}
