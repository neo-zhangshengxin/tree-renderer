import { createContext } from 'react'

export interface TreeContextValue {
  maxDuration: number
  totalNodes: number
  onToggle: (id: string) => void
  onSelect: (id: string) => void
}

export const TreeContext = createContext<TreeContextValue>({
  maxDuration: 0,
  totalNodes: 0,
  onToggle: () => {},
  onSelect: () => {},
})
