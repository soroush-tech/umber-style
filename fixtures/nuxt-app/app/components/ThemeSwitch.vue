<script setup lang="ts">
import { useSwitchTheme } from '@umber-style/vue'
import { Button } from '../styled'
import type { themes } from '../themes'

const [name, setTheme] = useSwitchTheme<typeof themes>()
const toggle = () => setTheme(name.value === 'dark' ? 'light' : 'dark')
</script>

<template>
  <Button type="button" data-testid="theme-switch" @click="toggle">{{ name ?? 'theme' }}</Button>
</template>
