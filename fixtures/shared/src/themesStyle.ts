import { createStyle } from '@umber-style/react'
import { lightTheme } from './themes'

// The style of the page of the four cases (`themesPage.tsx`) and of nothing else. The page has its own
// outermost provider, given `themes`, which declares a set on `:root`. An engine has one root theme, so on
// a server that renders several pages with one engine (the prerender of the Vike fixture) the set would
// follow the page into the HTML of every page that renders after it. A style of its own keeps it there.
export const themesStyle = createStyle(lightTheme, { prefix: 'umber-themes' })
