import type { DemoRuntime } from './runtime'

declare global {
  var __memohDemo: DemoRuntime | undefined
}
