<script setup lang="ts">
import { ThemeProvider } from '@umber-style/vue'
import { computed, defineAsyncComponent, onMounted, ref } from 'vue'
import {
  Button,
  Chip,
  Counted,
  LargeTitle,
  Panel,
  Pulse,
  Title,
  VariantButton,
  WidthBox,
} from './components'
import Local from './Local.vue'
import { mark } from './marks'

const LazyCard = defineAsyncComponent(() => import('./LazyCard.vue'))
const Extra = defineAsyncComponent(() => import('./Extra.vue'))

const isChanged = ref(false)
const isOpen = ref(false)
const isUmber = ref(false)
const width = ref('200')
const tone = computed(() => (isChanged.value ? '#fbdcdc' : '#d7f5dd'))
onMounted(() => mark('app'))
</script>

<template>
  <ThemeProvider :theme="{}">
    <main>
      <button @click="isChanged = true">Change</button>
      <button @click="isOpen = true">Open</button>
      <Title>Page</Title>
      <Button data-hover>Base</Button>
      <Button data-hover :tone="tone">Props</Button>
      <Button data-hover :style="{ padding: 20, '&:hover': { opacity: 0.5 } }">Style</Button>
      <Chip data-hover :tone="tone">Chip</Chip>
      <VariantButton :variant="isUmber" @click="isUmber = !isUmber">Variant</VariantButton>
      <label>Width <input v-model="width" type="number" min="0" /></label>
      <WidthBox :width="Number(width)">Box</WidthBox>
      <LargeTitle :size="isChanged ? 40 : 36">Large</LargeTitle>
      <Pulse>Pulse</Pulse>
      <Counted>Counted</Counted>
      <Local :is-changed="isChanged" />
      <Panel>Root theme</Panel>
      <Extra v-if="isOpen" />
      <ThemeProvider :theme="{ palette: { primary: '#b3261e', accent: '#0b7a3b' } }">
        <Panel :gap="isChanged ? 13 : 6">Another token</Panel>
        <Button data-hover>Another token</Button>
        <Extra v-if="isOpen" />
        <ThemeProvider :theme="{ breakpoints: { md: '500px' } }">
          <Panel>Another breakpoint</Panel>
        </ThemeProvider>
      </ThemeProvider>
      <LazyCard :is-changed="isChanged" />
    </main>
  </ThemeProvider>
</template>
