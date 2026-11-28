import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '../api/client'

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  return new ApiError(0, error instanceof Error ? error.message : 'Request failed.')
}

interface Result<T> {
  key: string | null
  data: T | null
  error: ApiError | null
}

/**
 * Loads data from the backend when the page opens, again whenever one of
 * the `deps` values changes, and when reload() is called.
 *   const { data, loading, error, reload } = useApi(() => api.get('/products'), [])
 * `deps` should be simple values (strings, numbers, booleans).
 */
export function useApi<T>(load: () => Promise<T>, deps: unknown[]) {
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState<Result<T>>({
    key: null,
    data: null,
    error: null,
  })
  const key = JSON.stringify([...deps, version])

  useEffect(() => {
    let active = true
    load()
      .then((data) => active && setResult({ key, data, error: null }))
      .catch(
        (err: unknown) =>
          active && setResult((prev) => ({ key, data: prev.data, error: toApiError(err) })),
      )
    return () => {
      active = false
    }
    // `load` is a new function on every render; `key` tracks what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const reload = useCallback(() => setVersion((v) => v + 1), [])

  return {
    data: result.data,
    error: result.error,
    /** True until the latest request has finished. */
    loading: result.key !== key,
    reload,
  }
}
