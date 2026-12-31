<script setup lang="ts">
import { Body, Card, Title } from '../styled'
</script>

<template>
  <Body data-testid="page-streamed">
    <Title data-testid="title">Streamed</Title>
    <Card :wide="true" data-testid="wide-card">A streamed page</Card>
  </Body>
</template>
