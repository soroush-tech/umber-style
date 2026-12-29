<script setup lang="ts">
import { Global, ThemeProvider, useStyle } from '@umber-style/vue'
import { ref } from 'vue'
import LiveValue from './LiveValue.vue'
import {
  base,
  Button,
  Caption,
  Card,
  Chip,
  Dot,
  Heading,
  Main,
  Row,
  sheet,
  type SizeName,
  Title,
  Variant,
  type VariantName,
  Wide,
} from './styles'
import { themes } from './theme'
import ThemePicker from './ThemePicker.vue'

const variants: VariantName[] = ['solid', 'outline', 'ghost']
const sizes: SizeName[] = ['sm', 'md', 'lg']
const sizing = ref<SizeName>('md')

const styles = useStyle(sheet)
const todos = ['theme', 'style', 'ship']
const done = ref<string[]>(['theme'])

function toggle(todo: string) {
  done.value = done.value.includes(todo)
    ? done.value.filter((item) => item !== todo)
    : [...done.value, todo]
}
</script>

<template>
  <ThemeProvider :themes="themes" default-theme="system">
    <Global :styles="base" />
    <Main>
      <header>
        <Heading>UmberStyle with Vue</Heading>
        <p>Styled components, sheets and themes, with no CSS files.</p>
        <ThemePicker />
      </header>

      <Card>
        <Title>Variants</Title>
        <Caption>Attributes choose the style.</Caption>
        <Row>
          <Button
            v-for="name in sizes"
            :key="name"
            :aria-pressed="sizing === name"
            @click="sizing = name"
          >
            {{ name }}
          </Button>
        </Row>
        <Row>
          <Variant v-for="name in variants" :key="name" :variant="name" :sizing="sizing">
            {{ name }}
          </Variant>
        </Row>
      </Card>

      <Card>
        <Title>Extending and as</Title>
        <Caption>styled(Button) adds styles; as changes the element.</Caption>
        <Wide>styled(Button)</Wide>
        <Wide as="a" href="https://github.com/soroush-tech/umber-style">the same, as a link</Wide>
      </Card>

      <Card>
        <Title>StyleSheet</Title>
        <Caption>useStyle reads named entries; :style merges them into the class.</Caption>
        <Row>
          <Chip
            v-for="todo in todos"
            :key="todo"
            :aria-pressed="done.includes(todo)"
            :style="done.includes(todo) && styles.done"
            @click="toggle(todo)"
          >
            {{ todo }}
          </Chip>
        </Row>
      </Card>

      <LiveValue />

      <Card>
        <Title>Keyframes and hover</Title>
        <Caption>The dot runs a keyframes animation; the buttons lift on hover.</Caption>
        <Row><Dot /> <Button>hover me</Button></Row>
      </Card>
    </Main>
  </ThemeProvider>
</template>
