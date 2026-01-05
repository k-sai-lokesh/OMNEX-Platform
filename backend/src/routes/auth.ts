import express, { Request, Response, NextFunction } from 'express';
import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { Strategy as GitHubStrategy } from 'passport-github2';
import { Strategy as LinkedInStrategy } from 'passport-linkedin-oauth2';
import { Strategy as TwitterStrategy } from 'passport-twitter';
import jwt from 'jsonwebtoken';
import { PrismaClient, AuthProvider, UserRole } from '@prisma/client';

const prisma = new PrismaClient();
const router = express.Router();

// ============================================
// JWT Configuration
// ============================================

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'your-refresh-secret';
const JWT_EXPIRY = '15m'; // Short-lived access token
const REFRESH_EXPIRY = '7d'; // Longer-lived refresh token

interface JWTPayload {
  userId: string;
  email: string;
  role: UserRole;
}

// ============================================
// Token Generation
// ============================================

export function generateAccessToken(payload: JWTPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRY });
}

export function generateRefreshToken(payload: JWTPayload): string {
  return jwt.sign(payload, JWT_REFRESH_SECRET, { expiresIn: REFRESH_EXPIRY });
}

export function verifyAccessToken(token: string): JWTPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as JWTPayload;
  } catch {
    return null;
  }
}

export function verifyRefreshToken(token: string): JWTPayload | null {
  try {
    return jwt.verify(token, JWT_REFRESH_SECRET) as JWTPayload;
  } catch {
    return null;
  }
}

// ============================================
// OAuth Strategy Configuration
// ============================================

// Google OAuth
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      callbackURL: '/api/auth/google/callback',
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value;
        if (!email) return done(new Error('No email found'), undefined);

        let user = await prisma.user.findUnique({ where: { email } });

        if (!user) {
          user = await prisma.user.create({
            data: {
              email,
              name: profile.displayName,
              avatar: profile.photos?.[0]?.value,
              emailVerified: new Date(),
              accounts: {
                create: {
                  provider: AuthProvider.GOOGLE,
                  providerAccountId: profile.id,
                  accessToken,
                  refreshToken,
                },
              },
              profile: {
                create: {},
              },
            },
          });
        } else {
          // Update existing account or create new one
          await prisma.account.upsert({
            where: {
              provider_providerAccountId: {
                provider: AuthProvider.GOOGLE,
                providerAccountId: profile.id,
              },
            },
            update: { accessToken, refreshToken },
            create: {
              userId: user.id,
              provider: AuthProvider.GOOGLE,
              providerAccountId: profile.id,
              accessToken,
              refreshToken,
            },
          });
        }

        return done(null, user);
      } catch (error) {
        return done(error as Error, undefined);
      }
    }
  )
);

// GitHub OAuth
passport.use(
  new GitHubStrategy(
    {
      clientID: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      callbackURL: '/api/auth/github/callback',
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value;
        if (!email) return done(new Error('No email found'), undefined);

        let user = await prisma.user.findUnique({ where: { email } });

        if (!user) {
          user = await prisma.user.create({
            data: {
              email,
              name: profile.displayName || profile.username,
              avatar: profile.photos?.[0]?.value,
              emailVerified: new Date(),
              accounts: {
                create: {
                  provider: AuthProvider.GITHUB,
                  providerAccountId: profile.id,
                  accessToken,
                  refreshToken,
                },
              },
              profile: {
                create: {
                  github: profile.username,
                },
              },
            },
          });
        } else {
          await prisma.account.upsert({
            where: {
              provider_providerAccountId: {
                provider: AuthProvider.GITHUB,
                providerAccountId: profile.id,
              },
            },
            update: { accessToken, refreshToken },
            create: {
              userId: user.id,
              provider: AuthProvider.GITHUB,
              providerAccountId: profile.id,
              accessToken,
              refreshToken,
            },
          });
        }

        return done(null, user);
      } catch (error) {
        return done(error as Error, undefined);
      }
    }
  )
);

// LinkedIn OAuth
passport.use(
  new LinkedInStrategy(
    {
      clientID: process.env.LINKEDIN_CLIENT_ID!,
      clientSecret: process.env.LINKEDIN_CLIENT_SECRET!,
      callbackURL: '/api/auth/linkedin/callback',
      scope: ['r_emailaddress', 'r_liteprofile'],
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value;
        if (!email) return done(new Error('No email found'), undefined);

        let user = await prisma.user.findUnique({ where: { email } });

        if (!user) {
          user = await prisma.user.create({
            data: {
              email,
              name: profile.displayName,
              avatar: profile.photos?.[0]?.value,
              emailVerified: new Date(),
              accounts: {
                create: {
                  provider: AuthProvider.LINKEDIN,
                  providerAccountId: profile.id,
                  accessToken,
                  refreshToken,
                },
              },
              profile: {
                create: {
                  linkedin: profile.id,
                },
              },
            },
          });
        } else {
          await prisma.account.upsert({
            where: {
              provider_providerAccountId: {
                provider: AuthProvider.LINKEDIN,
                providerAccountId: profile.id,
              },
            },
            update: { accessToken, refreshToken },
            create: {
              userId: user.id,
              provider: AuthProvider.LINKEDIN,
              providerAccountId: profile.id,
              accessToken,
              refreshToken,
            },
          });
        }

        return done(null, user);
      } catch (error) {
        return done(error as Error, undefined);
      }
    }
  )
);

// Twitter/X OAuth
passport.use(
  new TwitterStrategy(
    {
      consumerKey: process.env.TWITTER_CONSUMER_KEY!,
      consumerSecret: process.env.TWITTER_CONSUMER_SECRET!,
      callbackURL: '/api/auth/twitter/callback',
      includeEmail: true,
    },
    async (token, tokenSecret, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value;
        if (!email) return done(new Error('No email found'), undefined);

        let user = await prisma.user.findUnique({ where: { email } });

        if (!user) {
          user = await prisma.user.create({
            data: {
              email,
              name: profile.displayName,
              avatar: profile.photos?.[0]?.value,
              emailVerified: new Date(),
              accounts: {
                create: {
                  provider: AuthProvider.TWITTER,
                  providerAccountId: profile.id,
                  accessToken: token,
                },
              },
              profile: {
                create: {
                  twitter: profile.username,
                },
              },
            },
          });
        } else {
          await prisma.account.upsert({
            where: {
              provider_providerAccountId: {
                provider: AuthProvider.TWITTER,
                providerAccountId: profile.id,
              },
            },
            update: { accessToken: token },
            create: {
              userId: user.id,
              provider: AuthProvider.TWITTER,
              providerAccountId: profile.id,
              accessToken: token,
            },
          });
        }

        return done(null, user);
      } catch (error) {
        return done(error as Error, undefined);
      }
    }
  )
);

// ============================================
// Authentication Routes
// ============================================

// Google Auth
router.get('/google', passport.authenticate('google', { 
  scope: ['profile', 'email'],
  session: false 
}));

router.get('/google/callback', 
  passport.authenticate('google', { session: false, failureRedirect: '/login' }),
  handleOAuthCallback
);

// GitHub Auth
router.get('/github', passport.authenticate('github', { 
  scope: ['user:email'],
  session: false 
}));

router.get('/github/callback',
  passport.authenticate('github', { session: false, failureRedirect: '/login' }),
  handleOAuthCallback
);

// LinkedIn Auth
router.get('/linkedin', passport.authenticate('linkedin', { session: false }));

router.get('/linkedin/callback',
  passport.authenticate('linkedin', { session: false, failureRedirect: '/login' }),
  handleOAuthCallback
);

// Twitter Auth
router.get('/twitter', passport.authenticate('twitter', { session: false }));

router.get('/twitter/callback',
  passport.authenticate('twitter', { session: false, failureRedirect: '/login' }),
  handleOAuthCallback
);

// OAuth Callback Handler
async function handleOAuthCallback(req: Request, res: Response) {
  try {
    const user = req.user as any;

    // Generate tokens
    const payload: JWTPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    // Create session
    await prisma.session.create({
      data: {
        userId: user.id,
        sessionToken: refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      },
    });

    // Update last login
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Redirect to frontend with tokens
    const redirectUrl = `${process.env.FRONTEND_URL}/auth/callback?accessToken=${accessToken}&refreshToken=${refreshToken}`;
    res.redirect(redirectUrl);
  } catch (error) {
    console.error('OAuth callback error:', error);
    res.redirect('/login?error=auth_failed');
  }
}

// Refresh Token
router.post('/refresh', async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(401).json({ error: 'Refresh token required' });
    }

    const payload = verifyRefreshToken(refreshToken);
    if (!payload) {
      return res.status(401).json({ error: 'Invalid refresh token' });
    }

    // Verify session exists
    const session = await prisma.session.findFirst({
      where: {
        sessionToken: refreshToken,
        userId: payload.userId,
        expiresAt: { gt: new Date() },
      },
    });

    if (!session) {
      return res.status(401).json({ error: 'Session expired' });
    }

    // Generate new access token
    const newAccessToken = generateAccessToken(payload);

    res.json({ accessToken: newAccessToken });
  } catch (error) {
    console.error('Token refresh error:', error);
    res.status(500).json({ error: 'Failed to refresh token' });
  }
});

// Logout
router.post('/logout', async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body;

    if (refreshToken) {
      await prisma.session.deleteMany({
        where: { sessionToken: refreshToken },
      });
    }

    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Failed to logout' });
  }
});

// Get Current User
router.get('/me', authenticateToken, async (req: Request, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: (req as any).user.userId },
      include: {
        profile: true,
        skills: {
          include: { skill: true },
        },
      },
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(user);
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

// ============================================
// Authentication Middleware
// ============================================

export function authenticateToken(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  const payload = verifyAccessToken(token);
  if (!payload) {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }

  (req as any).user = payload;
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user as JWTPayload;

    if (!roles.includes(user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    next();
  };
}

export default router;
