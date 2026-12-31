<script setup lang="ts">
import { Body, Button, Card, Title } from '../styled'
</script>

<template>
  <Body data-testid="page-about">
    <Title data-testid="title">About</Title>
    <Card :wide="true" data-testid="wide-card">About the app</Card>
    <Button type="button" data-testid="about-button">A button</Button>
  </Body>
</template>
