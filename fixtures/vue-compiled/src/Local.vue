<script setup lang="ts">
import { styled } from '@umber-style/vue'

defineProps<{ isChanged: boolean }>()

// Made for each instance, so the build leaves it: its styles are written when it renders.
const Label = styled('p', { name: 'Label' })(
  ({ theme }) => ({ color: theme.palette.primary, textTransform: 'uppercase' }),
  ({ gap }) => ({ padding: gap as number })
)
</script>

<template>
  <Label :gap="isChanged ? 15 : 4">Local</Label>
</template>
