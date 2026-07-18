import { useEffect, useActionState, startTransition } from 'react'
import * as Comlink from 'comlink'
import TreeWorker from '../workers/treeWorker.ts?worker'
import type { TreeWorkerAPI } from '../workers/treeWorker'
import type { LoadTreeResult } from '../types/tree'

export interface UseStackTreeDataResult {
  loading: boolean
  error: string | null
  data: LoadTreeResult | null
}

interface LoadTreeState {
  error: string | null
  data: LoadTreeResult | null
}

const initialState: LoadTreeState = {
  error: null,
  data: null,
}

export function useStackTreeData(url: string): UseStackTreeDataResult {
  const [state, loadTree, isPending] = useActionState(
    async (_prevState: LoadTreeState, targetUrl: string): Promise<LoadTreeState> => {
      const worker = new TreeWorker()
      const api = Comlink.wrap<TreeWorkerAPI>(worker)

      try {
        const jsonString = await api.loadTree(targetUrl)
        const result = JSON.parse(jsonString) as LoadTreeResult
        return { error: null, data: result }
      } catch (err) {
        const message = err instanceof Error ? err.message : '加载失败'
        return { error: message, data: null }
      } finally {
        worker.terminate()
      }
    },
    initialState,
  )

  useEffect(() => {
    startTransition(() => {
      loadTree(url)
    })
  }, [url, loadTree])

  return {
    loading: isPending,
    error: state.error,
    data: state.data,
  }
}
