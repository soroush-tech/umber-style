<script setup lang="ts">
import { ThemeProvider } from '@umber-style/vue'
import { onMounted } from 'vue'
import { Nav } from './styled'
import { DEFAULT_THEME, themes } from './themes'

const choices = useThemeChoices()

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
