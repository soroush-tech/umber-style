import { Badge, Card, Note, ThemeProbe } from './parts'

// Prerendered by the build, rendered on demand by the development server: both with the configuration
// that +onCreateGlobalContext.ts made.
export default function ConfigPage() {
  return (
    <Card data-testid="cfg-card">
      <Note data-testid="cfg-note">Page</Note>
      <Badge data-testid="cfg-badge">Badge</Badge>
      <ThemeProbe />
    </Card>
  )
}
