import express, { Request, Response } from 'express';
import { PrismaClient, ChallengeStatus, ChallengeDifficulty, SubmissionStatus } from '@prisma/client';
import { authenticateToken, requireRole } from './auth';

const prisma = new PrismaClient();
const router = express.Router();

// ============================================
// Challenge Management
// ============================================

// Create Challenge
router.post('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const creatorId = (req as any).user.userId;
    const {
      title,
      description,
      difficulty,
      tags,
      requirements,
      rewards,
      startDate,
      endDate,
      maxSubmissions,
      evaluationCriteria,
    } = req.body;

    const challenge = await prisma.challenge.create({
      data: {
        title,
        description,
        creatorId,
        difficulty: difficulty || ChallengeDifficulty.MEDIUM,
        tags: tags || [],
        requirements,
        rewards,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        maxSubmissions,
        evaluationCriteria,
        status: ChallengeStatus.DRAFT,
      },
    });

    res.status(201).json(challenge);
  } catch (error) {
    console.error('Create challenge error:', error);
    res.status(500).json({ error: 'Failed to create challenge' });
  }
});

// Get Challenge
router.get('/:challengeId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { challengeId } = req.params;

    const challenge = await prisma.challenge.findUnique({
      where: { id: challengeId },
      include: {
        creator: {
          select: { id: true, name: true, avatar: true },
        },
        submissions: {
          select: {
            id: true,
            status: true,
            submittedAt: true,
            user: {
              select: { id: true, name: true, avatar: true },
            },
          },
        },
      },
    });

    if (!challenge) {
      return res.status(404).json({ error: 'Challenge not found' });
    }

    res.json(challenge);
  } catch (error) {
    console.error('Get challenge error:', error);
    res.status(500).json({ error: 'Failed to fetch challenge' });
  }
});

// Update Challenge
router.put('/:challengeId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { challengeId } = req.params;
    const userId = (req as any).user.userId;

    // Check if user is creator
    const challenge = await prisma.challenge.findFirst({
      where: { id: challengeId, creatorId: userId },
    });

    if (!challenge) {
      return res.status(403).json({ error: 'Only creator can update challenge' });
    }

    const updated = await prisma.challenge.update({
      where: { id: challengeId },
      data: req.body,
    });

    res.json(updated);
  } catch (error) {
    console.error('Update challenge error:', error);
    res.status(500).json({ error: 'Failed to update challenge' });
  }
});

// Publish Challenge
router.post('/:challengeId/publish', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { challengeId } = req.params;
    const userId = (req as any).user.userId;

    const challenge = await prisma.challenge.findFirst({
      where: { id: challengeId, creatorId: userId, status: ChallengeStatus.DRAFT },
    });

    if (!challenge) {
      return res.status(404).json({ error: 'Challenge not found or already published' });
    }

    const updated = await prisma.challenge.update({
      where: { id: challengeId },
      data: { status: ChallengeStatus.ACTIVE },
    });

    res.json(updated);
  } catch (error) {
    console.error('Publish challenge error:', error);
    res.status(500).json({ error: 'Failed to publish challenge' });
  }
});

// ============================================
// Challenge Submissions
// ============================================

// Submit Solution
router.post('/:challengeId/submit', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { challengeId } = req.params;
    const userId = (req as any).user.userId;
    const {
      title,
      description,
      submissionUrl,
      repository,
      demo,
      teamId,
    } = req.body;

    // Check challenge status
    const challenge = await prisma.challenge.findUnique({
      where: { id: challengeId },
      include: {
        submissions: {
          where: { userId },
        },
      },
    });

    if (!challenge) {
      return res.status(404).json({ error: 'Challenge not found' });
    }

    if (challenge.status !== ChallengeStatus.ACTIVE) {
      return res.status(400).json({ error: 'Challenge is not active' });
    }

    // Check if challenge has ended
    if (new Date() > challenge.endDate) {
      return res.status(400).json({ error: 'Challenge has ended' });
    }

    // Check submission limit
    if (challenge.maxSubmissions && challenge.submissions.length >= challenge.maxSubmissions) {
      return res.status(400).json({ error: 'Submission limit reached' });
    }

    const submission = await prisma.challengeSubmission.create({
      data: {
        challengeId,
        userId,
        teamId,
        title,
        description,
        submissionUrl,
        repository,
        demo,
        status: SubmissionStatus.SUBMITTED,
      },
      include: {
        user: {
          select: { id: true, name: true, avatar: true },
        },
      },
    });

    res.status(201).json(submission);
  } catch (error) {
    console.error('Submit solution error:', error);
    res.status(500).json({ error: 'Failed to submit solution' });
  }
});

// Get Submission
router.get('/:challengeId/submissions/:submissionId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { submissionId } = req.params;

    const submission = await prisma.challengeSubmission.findUnique({
      where: { id: submissionId },
      include: {
        user: {
          select: { id: true, name: true, avatar: true, rank: true },
        },
        challenge: {
          select: { id: true, title: true, evaluationCriteria: true },
        },
      },
    });

    if (!submission) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    res.json(submission);
  } catch (error) {
    console.error('Get submission error:', error);
    res.status(500).json({ error: 'Failed to fetch submission' });
  }
});

// Review Submission (Moderator/Admin)
router.post('/:challengeId/submissions/:submissionId/review', 
  authenticateToken,
  async (req: Request, res: Response) => {
    try {
      const { submissionId } = req.params;
      const { status, score, feedback } = req.body;

      const submission = await prisma.challengeSubmission.update({
        where: { id: submissionId },
        data: {
          status,
          score,
          feedback,
          reviewedAt: new Date(),
        },
      });

      // If approved as winner, update user's rank score
      if (status === SubmissionStatus.WINNER) {
        await prisma.user.update({
          where: { id: submission.userId },
          data: {
            rankScore: { increment: 10 },
          },
        });
      }

      res.json(submission);
    } catch (error) {
      console.error('Review submission error:', error);
      res.status(500).json({ error: 'Failed to review submission' });
    }
  }
);

// ============================================
// Challenge Discovery & Search
// ============================================

router.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const {
      status,
      difficulty,
      tags,
      page = 1,
      limit = 20,
    } = req.query;

    const where: any = {};

    if (status) {
      where.status = status;
    } else {
      // Default to active challenges
      where.status = ChallengeStatus.ACTIVE;
    }

    if (difficulty) {
      where.difficulty = difficulty;
    }

    if (tags) {
      const tagList = (tags as string).split(',');
      where.tags = { hasSome: tagList };
    }

    const challenges = await prisma.challenge.findMany({
      where,
      include: {
        creator: {
          select: { id: true, name: true, avatar: true },
        },
        _count: {
          select: { submissions: true },
        },
      },
      skip: (Number(page) - 1) * Number(limit),
      take: Number(limit),
      orderBy: { startDate: 'desc' },
    });

    const total = await prisma.challenge.count({ where });

    res.json({
      challenges,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error('List challenges error:', error);
    res.status(500).json({ error: 'Failed to fetch challenges' });
  }
});

// ============================================
// Leaderboards
// ============================================

// Challenge Leaderboard
router.get('/:challengeId/leaderboard', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { challengeId } = req.params;

    const submissions = await prisma.challengeSubmission.findMany({
      where: {
        challengeId,
        status: { in: [SubmissionStatus.APPROVED, SubmissionStatus.WINNER] },
        score: { not: null },
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
            rank: true,
          },
        },
      },
      orderBy: { score: 'desc' },
      take: 100,
    });

    const leaderboard = submissions.map((sub, index) => ({
      rank: index + 1,
      user: sub.user,
      score: sub.score,
      submittedAt: sub.submittedAt,
      status: sub.status,
    }));

    res.json(leaderboard);
  } catch (error) {
    console.error('Get leaderboard error:', error);
    res.status(500).json({ error: 'Failed to fetch leaderboard' });
  }
});

// Global Leaderboard
router.get('/leaderboard/global', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { timeframe = '30d' } = req.query;

    // Calculate date filter
    const since = new Date();
    if (timeframe === '7d') {
      since.setDate(since.getDate() - 7);
    } else if (timeframe === '30d') {
      since.setDate(since.getDate() - 30);
    } else if (timeframe === '90d') {
      since.setDate(since.getDate() - 90);
    } else {
      since.setFullYear(since.getFullYear() - 1);
    }

    // Get top performers
    const users = await prisma.user.findMany({
      where: {
        challengeSubmissions: {
          some: {
            submittedAt: { gte: since },
            status: { in: [SubmissionStatus.APPROVED, SubmissionStatus.WINNER] },
          },
        },
      },
      include: {
        challengeSubmissions: {
          where: {
            submittedAt: { gte: since },
            status: { in: [SubmissionStatus.APPROVED, SubmissionStatus.WINNER] },
          },
          select: { score: true },
        },
      },
      orderBy: { rankScore: 'desc' },
      take: 100,
    });

    const leaderboard = users.map((user, index) => ({
      rank: index + 1,
      user: {
        id: user.id,
        name: user.name,
        avatar: user.avatar,
        rank: user.rank,
      },
      totalScore: user.rankScore,
      submissions: user.challengeSubmissions.length,
      avgScore: user.challengeSubmissions.length > 0
        ? user.challengeSubmissions.reduce((sum, s) => sum + (s.score || 0), 0) / user.challengeSubmissions.length
        : 0,
    }));

    res.json({ leaderboard, timeframe });
  } catch (error) {
    console.error('Get global leaderboard error:', error);
    res.status(500).json({ error: 'Failed to fetch global leaderboard' });
  }
});

// ============================================
// Challenge Analytics
// ============================================

router.get('/:challengeId/analytics', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { challengeId } = req.params;
    const userId = (req as any).user.userId;

    // Verify user is challenge creator
    const challenge = await prisma.challenge.findFirst({
      where: { id: challengeId, creatorId: userId },
    });

    if (!challenge) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Get submission statistics
    const submissions = await prisma.challengeSubmission.findMany({
      where: { challengeId },
      include: {
        user: {
          select: { rank: true },
        },
      },
    });

    const analytics = {
      totalSubmissions: submissions.length,
      byStatus: {
        submitted: submissions.filter(s => s.status === SubmissionStatus.SUBMITTED).length,
        underReview: submissions.filter(s => s.status === SubmissionStatus.UNDER_REVIEW).length,
        approved: submissions.filter(s => s.status === SubmissionStatus.APPROVED).length,
        rejected: submissions.filter(s => s.status === SubmissionStatus.REJECTED).length,
        winner: submissions.filter(s => s.status === SubmissionStatus.WINNER).length,
      },
      byRank: {
        beginner: submissions.filter(s => s.user.rank === 'BEGINNER').length,
        professional: submissions.filter(s => s.user.rank === 'PROFESSIONAL').length,
        expert: submissions.filter(s => s.user.rank === 'EXPERT').length,
      },
      avgScore: submissions.filter(s => s.score).reduce((sum, s) => sum + (s.score || 0), 0) / 
        submissions.filter(s => s.score).length || 0,
      submissionRate: {
        daily: submissions.filter(s => 
          new Date(s.submittedAt).getTime() > Date.now() - 24 * 60 * 60 * 1000
        ).length,
        weekly: submissions.filter(s => 
          new Date(s.submittedAt).getTime() > Date.now() - 7 * 24 * 60 * 60 * 1000
        ).length,
      },
    };

    res.json(analytics);
  } catch (error) {
    console.error('Get analytics error:', error);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

export default router;
