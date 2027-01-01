import { isolateBrowser } from './isolate'
import { installRuntime } from './runtime'

// Isolation has to be in place before any app module reads storage or the network.
isolateBrowser()
installRuntime()
void import('./app')
