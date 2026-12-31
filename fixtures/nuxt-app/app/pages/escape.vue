<script setup lang="ts">
import { Global, globalStyles } from '@umber-style/vue'
import { Body, Title } from '../styled'

// Text that would close the style element of the page, if the head did not escape it.
const closing = globalStyles({
  '.closing::after': { content: '"<\/style><script>window.__escaped = true<\/script>"' },
})
</script>

<template>
  <Body data-testid="page-escape">
    <Global :styles="closing" />
    <Title class="closing" data-testid="title">Escape</Title>
  </Body>
</template>
