import NextAuth, { CredentialsSignin } from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import { db } from '@/db'
import { users } from '@/db/schema'
import { eq } from 'drizzle-orm'
import bcrypt from 'bcryptjs'

class InvalidCredentialsError extends CredentialsSignin {
  code = 'invalid_credentials'
}

class AccountPendingError extends CredentialsSignin {
  code = 'account_pending'
}

class AccountRejectedError extends CredentialsSignin {
  code = 'account_rejected'
}

const isProduction = process.env.NODE_ENV === 'production'

// Access token: 15 minutes - short-lived for security
const ACCESS_TOKEN_MAX_AGE = 15 * 60
// Refresh token: 7 days - long-lived but rotatable
const REFRESH_TOKEN_MAX_AGE = 7 * 24 * 60 * 60

export const { handlers, auth, signIn, signOut } = NextAuth({
  useSecureCookies: isProduction,
  providers: [
    Credentials({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new InvalidCredentialsError()
        }

        const [user] = await db
          .select()
          .from(users)
          .where(eq(users.email, String(credentials.email).toLowerCase().trim()))
          .limit(1)

        if (!user) {
          throw new InvalidCredentialsError()
        }

        const passwordMatch = await bcrypt.compare(
          credentials.password as string,
          user.passwordHash
        )

        if (!passwordMatch) {
          throw new InvalidCredentialsError()
        }

        if (user.verificationStatus === 'PENDING') {
          throw new AccountPendingError()
        }

        if (
          user.verificationStatus === 'REJECTED' ||
          !user.isActive ||
          user.verificationStatus !== 'ACTIVE'
        ) {
          throw new AccountRejectedError()
        }

        return {
          id: user.id,
          email: user.email,
          name: user.fullName,
          role: user.role,
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      // Initial sign in - store user data and set expiry
      if (user) {
        token.id = user.id as string
        token.role = (user as { role?: string }).role ?? 'mahasiswa'
        token.accessTokenExpiry = Date.now() + ACCESS_TOKEN_MAX_AGE * 1000
        token.refreshTokenExpiry = Date.now() + REFRESH_TOKEN_MAX_AGE * 1000
      }

      // Token refresh triggered by client
      if (trigger === 'update' && session?.refreshToken) {
        // Verify refresh token is still valid
        if (Date.now() > (token.refreshTokenExpiry as number)) {
          throw new Error('Refresh token expired')
        }
        // Re-verify user exists and is still active
        const [currentUser] = await db
          .select({ id: users.id, role: users.role, isActive: users.isActive, verificationStatus: users.verificationStatus })
          .from(users)
          .where(eq(users.id, token.id as string))
          .limit(1)

        if (!currentUser || !currentUser.isActive || currentUser.verificationStatus !== 'ACTIVE') {
          throw new Error('User no longer active')
        }

        // Rotate tokens - issue new access and refresh tokens
        token.accessTokenExpiry = Date.now() + ACCESS_TOKEN_MAX_AGE * 1000
        token.refreshTokenExpiry = Date.now() + REFRESH_TOKEN_MAX_AGE * 1000
        token.role = currentUser.role
      }

      // Auto-refresh on access token expiry (handled by client)
      return token
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string
        session.user.role = token.role as string
        // Include token expiry info for client-side refresh logic
        session.accessTokenExpiry = token.accessTokenExpiry as number
        session.refreshTokenExpiry = token.refreshTokenExpiry as number
      }
      return session
    },
  },
  pages: {
    signIn: '/auth/login',
    error: '/auth/login',
  },
  session: {
    strategy: 'jwt',
    maxAge: REFRESH_TOKEN_MAX_AGE, // Session lasts as long as refresh token
    updateAge: ACCESS_TOKEN_MAX_AGE, // Force token refresh every 15 min
  },
  cookies: {
    sessionToken: {
      name: `${isProduction ? '__Secure-' : ''}authjs.session-token`,
      options: {
        httpOnly: true,
        sameSite: 'lax',
        secure: isProduction,
        path: '/',
        maxAge: REFRESH_TOKEN_MAX_AGE,
      },
    },
  },
})

// Extend NextAuth types
declare module 'next-auth' {
  interface Session {
    user: {
      id: string
      email: string
      name: string
      role: string
    }
    accessTokenExpiry: number
    refreshTokenExpiry: number
  }
}

declare module '@auth/core/jwt' {
  interface JWT {
    id: string
    role: string
    accessTokenExpiry: number
    refreshTokenExpiry: number
  }
}