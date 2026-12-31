<script setup lang="ts">
import { Body, Card, Title } from '../styled'
</script>

<template>
  <Body data-testid="page-static">
    <Title data-testid="title">Static</Title>
    <Card :wide="true" data-testid="wide-card">Prerendered by the build</Card>
    <LazyAccentNote />
  </Body>
</template>
