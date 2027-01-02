import { createContext } from 'react'
import type { RefCallback } from 'react'

// Public pages mount their own navbar. Only the open menu hosts the shared controls.
export const SettingsHost = createContext<RefCallback<HTMLDivElement> | null>(null)
