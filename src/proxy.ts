import { auth } from '@/auth'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { RATE_LIMITS, rateLimit, rateLimitHeaders, rateLimitRequest } from '@/lib/rate-limit'
import { isTrustedMutationOrigin } from '@/lib/origin'

// Role yang boleh mengakses area /admin/*
const STAFF_ROLES = ['admin', 'aslab', 'kaprodi', 'pembina_lab']
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])
const CUSTOM_AUTH_MUTATIONS = new Set([
  '/api/auth/register',
  '/api/auth/request-password-reset',
  '/api/auth/reset-password',
])

function rateLimitedAuthResponse(request: NextRequest, result: ReturnType<typeof rateLimit>) {
  const loginUrl = new URL('/auth/login?error=RateLimited', request.url)
  return NextResponse.json(
    { url: loginUrl.toString() },
    { status: 429, headers: rateLimitHeaders(result) },
  )
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname
  const isApiRequest = pathname.startsWith('/api/')
  const isAuthJsEndpoint = pathname.startsWith('/api/auth/') && !CUSTOM_AUTH_MUTATIONS.has(pathname)
  const isMutation = MUTATING_METHODS.has(request.method)

  // Auth.js validates its own callback/sign-in CSRF token. Custom API
  // mutations additionally require a same-origin Origin or Referer.
  if (isApiRequest && isMutation && !isAuthJsEndpoint && !isTrustedMutationOrigin(request)) {
    return NextResponse.json(
      { error: 'Permintaan lintas-origin ditolak.', code: 'ORIGIN_FORBIDDEN' },
      { status: 403 },
    )
  }

  // Credentials sign-in is handled by Auth.js, so the proxy is the place
  // where a real HTTP 429 can be returned before password verification.
  if (pathname === '/api/auth/callback/credentials' && request.method === 'POST') {
    const result = rateLimitRequest(request, 'login', RATE_LIMITS.login)
    if (!result.allowed) return rateLimitedAuthResponse(request, result)
  }

  const session = await auth()

  const isAuthRoute   = pathname.startsWith('/auth/')
  const isPublicRoot  = pathname === '/'
  const isApiAuth     = pathname.startsWith('/api/auth')
  const isAdminRoute  = pathname.startsWith('/admin') || pathname.startsWith('/api/admin')

  // 1. Belum login → redirect ke login (kecuali halaman publik)
  if (!session && !isAuthRoute && !isPublicRoot && !isApiAuth) {
    const loginUrl = new URL('/auth/login', request.url)
    loginUrl.searchParams.set('callbackUrl', pathname)
    return NextResponse.redirect(loginUrl)
  }

  // 2. Sudah login tapi coba akses /auth/* → redirect ke dashboard
  if (session && (pathname === '/auth/login' || pathname === '/auth/register')) {
    return NextResponse.redirect(new URL('/dashboard', request.url))
  }

  // 3. User biasa (mahasiswa/dosen) coba akses /admin/* → redirect ke dashboard
  if (session && isAdminRoute && !STAFF_ROLES.includes(session.user.role)) {
    return NextResponse.redirect(new URL('/dashboard', request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
