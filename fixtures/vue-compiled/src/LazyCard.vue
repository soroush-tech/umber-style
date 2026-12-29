<script setup lang="ts">
import { onMounted } from 'vue'
import { Card, WideButton } from './lazyComponents'
import { mark } from './marks'

defineProps<{ isChanged: boolean }>()
onMounted(() => mark('lazy'))
</script>

<template>
  <div>
    <Card data-hover>Card</Card>
    <Card data-hover :depth="isChanged ? 3 : 2" :accent="isChanged ? '#0b7a3b' : '#1b5fd1'">
      Card with props
    </Card>
    <WideButton data-hover tone="#fbdcdc">Wide</WideButton>
    <WideButton data-hover :wide="isChanged ? 300 : 280">Wider</WideButton>
  </div>
</template>
