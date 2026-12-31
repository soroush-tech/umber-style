<script setup lang="ts">
import { readThemeChoices } from '@umber-style/server/cookie'
import { themeAttributes, themeScript, ThemeProvider, type ThemeChoices } from '@umber-style/vue'
import { useHead, useRequestEvent, useRequestHeaders, useState } from 'nuxt/app'
import { onMounted } from 'vue'
import { Nav } from './styled'
import { DEFAULT_THEME, THEME_NAMES, themes } from './themes'

// The choices that the server read from the cookie go to the browser in the payload, so both render the
// same names. A prerendered page has none.
const choices = useState<ThemeChoices>('theme-choices', () =>
  import.meta.server ? readThemeChoices(useRequestHeaders(['cookie']).cookie) : {}
)

// Server only: an entry that the browser's head holds too would write the attribute of <html> again,
// over the stored choice that the theme script put there.
if (import.meta.server) {
  const nonce = useRequestEvent()?.context.nonce as string | undefined
  const options = { names: THEME_NAMES, defaultTheme: DEFAULT_THEME, choices: choices.value }
  useHead({
    htmlAttrs: { lang: 'en', ...themeAttributes(options) },
    script: [{ innerHTML: themeScript(options), nonce, tagPriority: 'critical' }],
  })
}

// The tests read it to know that the page has hydrated.
onMounted(() => (document.documentElement.dataset.hydrated = 'true'))
</script>

<template>
  <ThemeProvider :themes="themes" :default-theme="DEFAULT_THEME" :choices="choices">
    <div data-testid="app-root">
      <Nav>
        <NuxtLink to="/" data-testid="link-home">Home</NuxtLink>
        <NuxtLink to="/about" data-testid="link-about">About</NuxtLink>
        <NuxtLink to="/island" data-testid="link-island">Island</NuxtLink>
        <ThemeSwitch />
      </Nav>
      <NuxtPage />
    </div>
  </ThemeProvider>
</template>
