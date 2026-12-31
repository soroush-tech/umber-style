<script setup lang="ts">
import { Global } from '@umber-style/vue'
import { useState } from 'nuxt/app'
import { Aside } from '../lazyStyled'
import { Body, Card, pageGlobals, Title } from '../styled'

// Set by a press of the tests: a lazy component that only the browser renders.
const isMore = useState('more', () => false)
</script>

<template>
  <Body data-testid="page-home">
    <Global :styles="pageGlobals" />
    <Title data-testid="title">Home</Title>
    <Card data-testid="card">A card</Card>
    <Card :wide="true" data-testid="wide-card">A wide card</Card>
    <LazyAccentNote />
    <Teleport to="#teleports">
      <Aside data-testid="teleported">Teleported</Aside>
    </Teleport>
    <div data-testid="spacer" class="spacer" />
    <LazyLateNote hydrate-on-visible />
    <button type="button" data-testid="more" @click="isMore = true">More</button>
    <LazyMoreNote v-if="isMore" />
  </Body>
</template>

<style>
.spacer {
  height: 1500px;
}
</style>
