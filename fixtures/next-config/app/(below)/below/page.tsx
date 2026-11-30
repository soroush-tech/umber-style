import { ConfigBody } from '../../config-body'

// Static: next build prerenders it, where a binding at definition used to fail and where
// register() is not called.
export default function Page() {
  return <ConfigBody route="/below" />
}
