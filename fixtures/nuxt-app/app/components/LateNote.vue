<script setup lang="ts">
import { styled } from '@umber-style/vue'
import { ref } from 'vue'
import { Late } from '../lazyStyled'

// Made inside <script setup>: it works at run time and is not compiled.
const Local = styled('em', { name: 'Local' })(({ theme }) => ({
  color: theme.palette.primary,
  letterSpacing: '2px',
}))

const count = ref(0)
</script>

<template>
  <Late data-testid="late" :data-count="count" @click="count++">
    <Local data-testid="local">Hydrates when it is visible</Local>
  </Late>
</template>
