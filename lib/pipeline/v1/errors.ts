export class PipelineError extends Error {
  constructor(public status: number, public code: string, message: string, public field?: string) {
    super(message)
  }
}

/** Every route answers errors through this. Anything unexpected (database down, write conflict) is retryable. */
export function errorResponse(e: unknown): Response {
  if (e instanceof PipelineError) {
    const error = { code: e.code, message: e.message, ...(e.field ? { field: e.field } : {}) }
    return Response.json({ error }, { status: e.status })
  }
  console.error('[pipeline] temporary failure:', e instanceof Error ? e.name : 'unknown')
  return Response.json(
    { error: { code: 'TEMPORARY', message: 'Temporary problem. Please retry.' } },
    { status: 503, headers: { 'Retry-After': '30' } },
  )
}
