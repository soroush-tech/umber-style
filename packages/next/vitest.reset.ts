import { resetForTests } from '@umber-style/core/testing'

// Every test starts with no configuration and no bound default style: `configure` is once per program,
// and its options are shared by every default style the test file makes.
beforeEach(() => {
  resetForTests()
})
