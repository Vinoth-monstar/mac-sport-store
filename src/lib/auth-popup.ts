// SERVER-ONLY. Google sign-in from inside a frame (the MonstarX preview), used by ./auth.ts.
//
// Google refuses to open inside a frame, so a framed app signs in in a pop-up (./auth-client.ts opens it): Better
// Auth's oauthPopup plugin runs the whole sign-in there. Its own hand-back posts the session to the window that
// opened the pop-up, which Google's pages can cut off, and the frame keeps its cookies apart from the pop-up's. So
// the frame collects the result itself: when the pop-up's sign-in ends, its outcome is kept for two minutes under
// the frame's random nonce, and the frame claims it here, which sets the session cookie in the frame.
import { APIError, createAuthEndpoint, createAuthMiddleware } from 'better-auth/api'
import { setSessionCookie, splitSetCookieHeader } from 'better-auth/cookies'
import { POPUP_MARKER_COOKIE } from 'better-auth/plugins'

const KEEP_MS = 2 * 60_000
const identifierFor = (nonce: string) => `monstarx-popup:${nonce}`
const NONCE_RE = /^[a-f0-9]{32,128}$/

interface Outcome {
  token?: string
  redirectTo?: string
  error?: string
}

export function framedSignIn() {
  return {
    id: 'monstarx-framed-sign-in',
    endpoints: {
      claimFramedSignIn: createAuthEndpoint('/monstarx/framed-sign-in', { method: 'GET' }, async (c) => {
        const nonce = new URL(c.request?.url ?? 'http://x').searchParams.get('nonce') ?? ''
        if (!NONCE_RE.test(nonce)) return c.json({ done: false })
        const kept = await c.context.internalAdapter.findVerificationValue(identifierFor(nonce))
        if (!kept || new Date(kept.expiresAt).getTime() < Date.now()) return c.json({ done: false })
        await c.context.internalAdapter.deleteVerificationByIdentifier(identifierFor(nonce))
        const outcome = JSON.parse(kept.value) as Outcome
        if (!outcome.token) return c.json({ done: true, error: outcome.error ?? 'sign_in_failed' })
        const found = await c.context.internalAdapter.findSession(outcome.token)
        if (!found) return c.json({ done: true, error: 'sign_in_failed' })
        await setSessionCookie(c, { session: found.session, user: found.user })
        return c.json({ done: true, redirectTo: outcome.redirectTo ?? '/' })
      }),
    },
    hooks: {
      after: [
        {
          matcher: (context: { path?: string }) => Boolean(context.path?.startsWith('/callback/')),
          handler: createAuthMiddleware(async (c) => {
            const marker = await c.getSignedCookie(c.context.createAuthCookie(POPUP_MARKER_COOKIE).name, c.context.secret)
            if (!marker) return
            let nonce = ''
            try {
              nonce = (JSON.parse(marker) as { popupNonce?: string }).popupNonce ?? ''
            } catch {
              return
            }
            if (!NONCE_RE.test(nonce)) return
            const location = c.context.responseHeaders?.get('location') ?? null
            const token = c.context.newSession?.session.token
            const error = location ? new URL(location, c.context.baseURL).searchParams.get('error') : null
            if (!token && !error) return
            const outcome: Outcome = token ? { token, redirectTo: location ?? '/' } : { error: error ?? 'sign_in_failed' }
            await c.context.internalAdapter.createVerificationValue({ identifier: identifierFor(nonce), value: JSON.stringify(outcome), expiresAt: new Date(Date.now() + KEEP_MS) })
          }),
        },
      ],
    },
  }
}

// A custom URL scheme is public. Return only a short-lived code tied to a verifier that stays on the phone.
const proofPattern = /^[a-f0-9]{64}$/
async function challengeOf(verifier: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('')
}

export function mobileSignIn(scheme: string | undefined, google: boolean, bundle: string | undefined) {
  return {
    id: 'monstarx-mobile-sign-in',
    endpoints: {
      mobileProviders: createAuthEndpoint('/monstarx/mobile-providers', { method: 'GET' }, async c => {
        c.setHeader('cache-control', 'no-store')
        return c.json({ google: google && !!scheme, scheme, appleBundle: bundle })
      }),
      appleChallenge: createAuthEndpoint('/monstarx/apple-challenge', { method: 'POST' }, async c => {
        if (!bundle) throw new APIError('NOT_FOUND')
        const nonce = crypto.randomUUID()
        await c.context.internalAdapter.createVerificationValue({
          identifier: 'mobile-apple:' + nonce,
          value: bundle,
          expiresAt: new Date(Date.now() + 5 * 60_000),
        })
        c.setHeader('cache-control', 'no-store')
        return c.json({ nonce })
      }),
      exchangeMobileGoogle: createAuthEndpoint('/monstarx/mobile-google', { method: 'POST' }, async c => {
        const { code, verifier } = c.body ?? {}
        if (!scheme || !google || typeof code !== 'string' || typeof verifier !== 'string' || !proofPattern.test(code) || !proofPattern.test(verifier)) {
          throw new APIError('BAD_REQUEST')
        }
        const identifier = 'mobile-google:' + code + ':' + await challengeOf(verifier)
        const adapter = c.context.internalAdapter
        const kept = await adapter.consumeVerificationValue(identifier)
        const found = kept && kept.expiresAt.getTime() > Date.now() ? await adapter.findSession(kept.value) : null
        if (!found || found.session.expiresAt.getTime() <= Date.now()) throw new APIError('UNAUTHORIZED')
        await setSessionCookie(c, found)
        c.setHeader('cache-control', 'no-store')
        const { id, email, name, image } = found.user
        return c.json({ user: { id, email, name, image } })
      }),
    },
    hooks: {
      before: [{
        matcher: (ctx: { path?: string }) => ctx.path === '/sign-in/social',
        handler: createAuthMiddleware(async c => {
          if (c.body?.provider !== 'apple') return
          const nonce = c.body.idToken?.nonce
          if (!bundle || typeof nonce !== 'string' || !/^[a-f0-9-]{36}$/.test(nonce)) throw new APIError('BAD_REQUEST')
          const challenge = await c.context.internalAdapter.consumeVerificationValue('mobile-apple:' + nonce)
          if (challenge?.value !== bundle || challenge.expiresAt.getTime() <= Date.now()) throw new APIError('UNAUTHORIZED')
        }),
      }],
      after: [{
        matcher: (ctx: { path?: string }) => ctx.path === '/callback/:id' || ctx.path === '/callback/google',
        handler: createAuthMiddleware(async c => {
          if (!scheme || !google || !c.request || !new URL(c.request.url).pathname.endsWith('/callback/google')) return
          const marker = await c.getSignedCookie(c.context.createAuthCookie(POPUP_MARKER_COOKIE).name, c.context.secret)
          if (!marker) return
          const nonce = JSON.parse(marker).popupNonce
          if (typeof nonce !== 'string' || !nonce.startsWith('mobile-')) return
          const challenge = nonce.slice(7)
          if (!proofPattern.test(challenge)) return
          const target = new URL(scheme + '://sign-in')
          const token = c.context.newSession?.session.token
          // The OAuth state and the signed browser marker must belong to the same login attempt.
          const location = c.context.responseHeaders?.get('location')
          if (token && location === '/?mobile=' + challenge) {
            const code = (crypto.randomUUID() + crypto.randomUUID()).replaceAll('-', '')
            await c.context.internalAdapter.createVerificationValue({
              identifier: 'mobile-google:' + code + ':' + challenge,
              value: token,
              expiresAt: new Date(Date.now() + KEEP_MS),
            })
            target.searchParams.set('code', code)
          } else {
            target.searchParams.set('error', 'sign_in_failed')
          }
          // Leave the browser's existing member signed in. Only the phone should receive the new session.
          const headers = c.context.responseHeaders
          if (headers) {
            const cookies = headers.getSetCookie?.() ?? splitSetCookieHeader(headers.get('set-cookie') ?? '')
            headers.delete('set-cookie')
            for (const cookie of cookies) {
              if (!cookie.startsWith(c.context.authCookies.sessionToken.name + '=')) headers.append('set-cookie', cookie)
            }
          }
          c.setHeader('location', target.href)
          c.setHeader('cache-control', 'no-store')
          c.context.returned = new Response(null, { status: 302 })
        }),
      }],
    },
  }
}
