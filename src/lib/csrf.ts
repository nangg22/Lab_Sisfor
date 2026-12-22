import { NextResponse } from 'next/server'
import { isTrustedMutationOrigin } from './origin'

const MUTATING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE'])

export function withCsrfProtection<T extends Request>(
  handler: (request: T) => Promise<NextResponse>
): (request: T) => Promise<NextResponse> {
  return async (request: T) => {
    if (!MUTATING_METHODS.has(request.method)) {
      return handler(request)
    }

    if (!isTrustedMutationOrigin(request)) {
      return NextResponse.json(
        { error: 'Permintaan lintas origin tidak diizinkan.', code: 'CSRF_REJECTED' },
        { status: 403 }
      )
    }

    return handler(request)
  }
}

/**
 * Convenience helper for direct inline usage in route handlers
 */
export function assertTrustedOrigin(request: Request): NextResponse | null {
  if (!MUTATING_METHODS.has(request.method)) return null
  if (!isTrustedMutationOrigin(request)) {
    return NextResponse.json(
      { error: 'Permintaan lintas origin tidak diizinkan.', code: 'CSRF_REJECTED' },
      { status: 403 }
    )
  }
  return null
}