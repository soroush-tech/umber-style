<script setup lang="ts">
import { BigChip, Note } from './extraComponents'
</script>

<template>
  <div>
    <Note>Note</Note>
    <Note :gap="11">Note with a gap</Note>
    <BigChip data-hover tone="#fff3c4">Big chip</BigChip>
  </div>
</template>
