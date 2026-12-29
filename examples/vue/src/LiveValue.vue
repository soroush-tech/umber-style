<script setup lang="ts">
import { useStyleValue } from '@umber-style/vue'
import { Caption, Card, Fill, Range, Title, Track } from './styles'

// The slider writes a CSS variable: nothing renders again.
const width = useStyleValue(40, '%')

function move(event: Event) {
  width.value = Number((event.target as HTMLInputElement).value)
}
</script>

<template>
  <Card>
    <Title>Live value</Title>
    <Caption>useStyleValue changes a CSS variable, with no render and no new class.</Caption>
    <Track><Fill :style="{ width }" /></Track>
    <Range type="range" aria-label="width" min="0" max="100" value="40" @input="move" />
  </Card>
</template>
