import { defineNextThemeCookieTests } from '../helpers/nextThemeCookie'
import { defineThemeCookieTests } from '../helpers/themeCookie'

// Theme choices in a cookie (#330) on an App Router fixture, whose layout of `/themes-cookie` reads them
// with `@umber-style/next/cookie`: see helpers/themeCookie.ts and helpers/nextThemeCookie.ts.
defineThemeCookieTests()
defineNextThemeCookieTests()
