export function isTrustedMutationOrigin(request: Request) {
  const trustedHosts = new Set<string>()
  for (const value of [request.headers.get('host'), request.headers.get('x-forwarded-host')]) {
    if (!value) continue
    for (const host of value.split(',')) {
      const normalized = host.trim().toLowerCase()
      if (normalized) trustedHosts.add(normalized)
    }
  }

  const source = request.headers.get('origin') || request.headers.get('referer')
  if (!source || source === 'null') return false
  try {
    return trustedHosts.has(new URL(source).host.toLowerCase())
  } catch {
    return false
  }
}
