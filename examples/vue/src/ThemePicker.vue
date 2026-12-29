<script setup lang="ts">
import { useSelectTheme } from '@umber-style/vue'
import type { themes } from './theme'
import { Button, Row } from './styles'

const [current, setTheme, names] = useSelectTheme<typeof themes>()
</script>

<template>
  <Row role="group" aria-label="theme">
    <Button
      v-for="name in names"
      :key="name"
      :aria-pressed="current === name"
      @click="setTheme(name)"
    >
      {{ name }}
    </Button>
  </Row>
</template>
