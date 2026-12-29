import {
  StyleSheet,
  styled,
  ThemeProvider,
  useSelectTheme,
  useStyle,
  useTheme,
} from '@umber-style/react-native'
import { StatusBar } from 'expo-status-bar'
import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { themes } from './theme'
import {
  AccentCard,
  Bar,
  Button,
  Caption,
  Card,
  Input,
  Label,
  Row,
  type SizeName,
  sizeNames,
  Title,
  variantNames,
  Wide,
} from './ui'

const Screen = styled(SafeAreaView)(({ theme }) => ({
  flex: 1,
  backgroundColor: theme.palette.bg,
}))

const Column = styled(View)(({ theme }) => ({
  width: '100%',
  maxWidth: 520,
  alignSelf: 'center',
  padding: theme.space[4],
  gap: theme.space[4],
}))

const Heading = styled(Title)(({ theme }) => ({ fontSize: theme.fontSizes.xl }))

const swatches = ['primary', 'accent', 'muted', 'sunken'] as const

// A sheet of the theme: it is made again for each theme, and useStyle gives its entries.
const sheet = StyleSheet.create((theme) => {
  const fill = (name: (typeof swatches)[number]) => ({ backgroundColor: theme.palette[name] })
  return {
    row: { flexDirection: 'row', gap: theme.space[2] },
    swatch: { flex: 1, height: 44, borderRadius: theme.radii.md },
    primary: fill('primary'),
    accent: fill('accent'),
    muted: fill('muted'),
    sunken: fill('sunken'),
  }
})

function Demo() {
  const [current, setTheme, names] = useSelectTheme<typeof themes>()
  const { mode } = useTheme()
  const styles = useStyle(sheet)
  const [sizing, setSizing] = useState<SizeName>('md')
  const [count, setCount] = useState(0)
  const [width, setWidth] = useState('160')

  return (
    <Screen>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <ScrollView keyboardShouldPersistTaps="handled">
        <Column>
          <Heading>UmberStyle</Heading>
          <Caption>One source for a device and the web.</Caption>

          <Card>
            <Title>Theme</Title>
            <Row>
              {names.map((name) => (
                <Button
                  key={name}
                  sizing="sm"
                  variant={current === name ? 'solid' : 'outline'}
                  aria-selected={current === name}
                  onPress={() => setTheme(name)}
                >
                  <Label>{name}</Label>
                </Button>
              ))}
            </Row>
          </Card>

          <Card>
            <Title>Variants</Title>
            <Row>
              {sizeNames.map((name) => (
                <Button
                  key={name}
                  sizing="sm"
                  variant={sizing === name ? 'solid' : 'ghost'}
                  aria-selected={sizing === name}
                  onPress={() => setSizing(name)}
                >
                  <Label>{name}</Label>
                </Button>
              ))}
            </Row>
            <Row>
              {variantNames.map((name) => (
                <Button key={name} variant={name} sizing={sizing}>
                  <Label>{name}</Label>
                </Button>
              ))}
              <Button sizing={sizing} disabled>
                <Label>disabled</Label>
              </Button>
            </Row>
          </Card>

          <AccentCard>
            <Title>Pressed and extended</Title>
            <Caption>Hold the button to see the pressed state. Presses: {count}</Caption>
            <Wide sizing="lg" onPress={() => setCount(count + 1)}>
              <Label>Press me</Label>
            </Wide>
          </AccentCard>

          <Card>
            <Title>StyleSheet and useStyle</Title>
            <View style={styles.row}>
              {swatches.map((name) => (
                <View key={name} style={[styles.swatch, styles[name]]} />
              ))}
            </View>
          </Card>

          <Card>
            <Title>A width from a prop</Title>
            <Input
              aria-label="width"
              inputMode="numeric"
              value={width}
              onChangeText={(text) => setWidth(text.replace(/\D/g, ''))}
            />
            <Bar testID="bar" size={Number(width)} />
          </Card>
        </Column>
      </ScrollView>
    </Screen>
  )
}

// A default export: Expo's online editor looks for it.
export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider themes={themes} defaultTheme="system">
        <Demo />
      </ThemeProvider>
    </SafeAreaProvider>
  )
}
