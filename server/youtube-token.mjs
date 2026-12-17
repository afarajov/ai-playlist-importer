const tokenUrl = 'https://oauth2.googleapis.com/token'

export async function requestYouTubeToken(input, env = process.env, fetchImpl = fetch) {
  const clientId = env.VITE_YOUTUBE_CLIENT_ID?.trim()
  const redirectUri = env.VITE_YOUTUBE_REDIRECT_URI?.trim()
  const clientSecret = env.YOUTUBE_CLIENT_SECRET?.trim()
  if (!clientId || !redirectUri || !clientSecret) {
    return failure(503, 'youtube_oauth_not_configured')
  }

  const params = new URLSearchParams({ client_id: clientId, client_secret: clientSecret })
  if (input?.grant_type === 'authorization_code' && isNonEmptyString(input.code)
    && typeof input.code_verifier === 'string' && /^[A-Za-z0-9._~-]{43,128}$/.test(input.code_verifier)) {
    params.set('grant_type', 'authorization_code')
    params.set('code', input.code)
    params.set('code_verifier', input.code_verifier)
    params.set('redirect_uri', redirectUri)
  } else if (input?.grant_type === 'refresh_token' && isNonEmptyString(input.refresh_token)) {
    params.set('grant_type', 'refresh_token')
    params.set('refresh_token', input.refresh_token)
  } else {
    return failure(400, 'invalid_request')
  }

  try {
    const response = await fetchImpl(tokenUrl, {
      method: 'POST',
      body: params,
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    })
    const body = await response.json()
    if (!response.ok) {
      if (body?.error === 'invalid_grant') {
        return failure(400, 'invalid_grant')
      }
      if (body?.error === 'invalid_client') {
        return failure(502, 'invalid_client')
      }
      return failure(502, 'google_token_request_failed')
    }

    const { access_token, expires_in, refresh_token, scope, token_type } = body
    return { status: 200, body: { access_token, expires_in, refresh_token, scope, token_type } }
  } catch {
    return failure(502, 'google_token_request_failed')
  }
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.length > 0
}

function failure(status, error) {
  return { status, body: { error } }
}
