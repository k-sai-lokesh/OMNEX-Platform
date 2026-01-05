import express, { Request, Response } from 'express';
import { PrismaClient, UserRank } from '@prisma/client';
import { authenticateToken } from './auth';

const prisma = new PrismaClient();
const router = express.Router();

// ============================================
// Profile Management
// ============================================

// Get Profile
router.get('/:userId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;

    const profile = await prisma.profile.findUnique({
      where: { userId },
      include: {
        user: {
          include: {
            skills: {
              include: { skill: true },
              orderBy: { proficiency: 'desc' },
            },
            achievements: {
              include: { achievement: true },
            },
          },
        },
      },
    });

    if (!profile) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    res.json(profile);
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

// Update Profile
router.put('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;
    const {
      bio,
      headline,
      location,
      timezone,
      website,
      github,
      linkedin,
      twitter,
      interests,
      goals,
    } = req.body;

    const profile = await prisma.profile.update({
      where: { userId },
      data: {
        bio,
        headline,
        location,
        timezone,
        website,
        github,
        linkedin,
        twitter,
        interests,
        goals,
      },
    });

    res.json(profile);
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// ============================================
// Onboarding Process
// ============================================

// Get Onboarding Status
router.get('/onboarding/status', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;

    const profile = await prisma.profile.findUnique({
      where: { userId },
      select: {
        onboardingStep: true,
        onboardingCompleted: true,
      },
    });

    res.json(profile);
  } catch (error) {
    console.error('Get onboarding status error:', error);
    res.status(500).json({ error: 'Failed to fetch onboarding status' });
  }
});

// Update Onboarding Step
router.post('/onboarding/step', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;
    const { step, data } = req.body;

    // Step-specific data processing
    let updateData: any = { onboardingStep: step };

    switch (step) {
      case 1: // Basic Info
        updateData = {
          ...updateData,
          bio: data.bio,
          headline: data.headline,
          location: data.location,
        };
        break;
      
      case 2: // Interests & Goals
        updateData = {
          ...updateData,
          interests: data.interests,
          goals: data.goals,
        };
        break;

      case 3: // Social Links
        updateData = {
          ...updateData,
          github: data.github,
          linkedin: data.linkedin,
          twitter: data.twitter,
          website: data.website,
        };
        break;

      case 4: // Complete
        updateData = {
          ...updateData,
          onboardingCompleted: true,
        };
        break;
    }

    const profile = await prisma.profile.update({
      where: { userId },
      data: updateData,
    });

    res.json(profile);
  } catch (error) {
    console.error('Update onboarding step error:', error);
    res.status(500).json({ error: 'Failed to update onboarding' });
  }
});

// ============================================
// Skill Assessment
// ============================================

// Submit Skill Assessment
router.post('/skills/assess', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;
    const { skills } = req.body; // Array of { skillName, category, proficiency, yearsExperience }

    // Create or update skills
    for (const skillData of skills) {
      // Find or create skill
      let skill = await prisma.skill.findFirst({
        where: { name: { equals: skillData.skillName, mode: 'insensitive' } },
      });

      if (!skill) {
        skill = await prisma.skill.create({
          data: {
            name: skillData.skillName,
            category: skillData.category,
          },
        });
      }

      // Create or update user skill
      await prisma.userSkill.upsert({
        where: {
          userId_skillId: {
            userId,
            skillId: skill.id,
          },
        },
        update: {
          proficiency: skillData.proficiency,
          yearsExperience: skillData.yearsExperience,
          lastAssessed: new Date(),
        },
        create: {
          userId,
          skillId: skill.id,
          proficiency: skillData.proficiency,
          yearsExperience: skillData.yearsExperience,
          lastAssessed: new Date(),
        },
      });
    }

    // Calculate user rank based on skills
    const userRank = await calculateUserRank(userId);

    // Update user rank
    await prisma.user.update({
      where: { id: userId },
      data: { 
        rank: userRank.rank,
        rankScore: userRank.score,
      },
    });

    res.json({ 
      message: 'Skills assessed successfully',
      rank: userRank.rank,
      score: userRank.score,
    });
  } catch (error) {
    console.error('Skill assessment error:', error);
    res.status(500).json({ error: 'Failed to assess skills' });
  }
});

// Get User Skills
router.get('/skills', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;

    const skills = await prisma.userSkill.findMany({
      where: { userId },
      include: { skill: true },
      orderBy: { proficiency: 'desc' },
    });

    res.json(skills);
  } catch (error) {
    console.error('Get skills error:', error);
    res.status(500).json({ error: 'Failed to fetch skills' });
  }
});

// Update Skill
router.put('/skills/:skillId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;
    const { skillId } = req.params;
    const { proficiency, yearsExperience } = req.body;

    const userSkill = await prisma.userSkill.update({
      where: {
        userId_skillId: {
          userId,
          skillId,
        },
      },
      data: {
        proficiency,
        yearsExperience,
        lastAssessed: new Date(),
      },
      include: { skill: true },
    });

    // Recalculate rank
    const userRank = await calculateUserRank(userId);
    await prisma.user.update({
      where: { id: userId },
      data: { 
        rank: userRank.rank,
        rankScore: userRank.score,
      },
    });

    res.json(userSkill);
  } catch (error) {
    console.error('Update skill error:', error);
    res.status(500).json({ error: 'Failed to update skill' });
  }
});

// Delete Skill
router.delete('/skills/:skillId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;
    const { skillId } = req.params;

    await prisma.userSkill.delete({
      where: {
        userId_skillId: {
          userId,
          skillId,
        },
      },
    });

    res.json({ message: 'Skill removed successfully' });
  } catch (error) {
    console.error('Delete skill error:', error);
    res.status(500).json({ error: 'Failed to remove skill' });
  }
});

// ============================================
// Skill Recommendations (AI-Powered)
// ============================================

router.get('/skills/recommendations', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;

    // Get user's current skills
    const currentSkills = await prisma.userSkill.findMany({
      where: { userId },
      include: { skill: true },
    });

    // Get user's goals and interests
    const profile = await prisma.profile.findUnique({
      where: { userId },
      select: { goals: true, interests: true },
    });

    // This would integrate with AI service for personalized recommendations
    // For now, return popular complementary skills
    const skillCategories = [...new Set(currentSkills.map(s => s.skill.category))];
    
    const recommendations = await prisma.skill.findMany({
      where: {
        category: { in: skillCategories },
        NOT: {
          id: { in: currentSkills.map(s => s.skillId) },
        },
      },
      take: 10,
    });

    res.json({
      recommendations,
      basedOn: {
        skills: currentSkills.length,
        categories: skillCategories,
        goals: profile?.goals || [],
      },
    });
  } catch (error) {
    console.error('Get skill recommendations error:', error);
    res.status(500).json({ error: 'Failed to fetch recommendations' });
  }
});

// ============================================
// User Ranking System
// ============================================

async function calculateUserRank(userId: string): Promise<{ rank: UserRank; score: number }> {
  // Get all user skills
  const skills = await prisma.userSkill.findMany({
    where: { userId },
  });

  if (skills.length === 0) {
    return { rank: UserRank.BEGINNER, score: 0 };
  }

  // Calculate score based on:
  // 1. Number of skills (max 20 points)
  // 2. Average proficiency (max 40 points)
  // 3. Years of experience (max 20 points)
  // 4. Verified skills (max 10 points)
  // 5. Endorsements (max 10 points)

  const numSkills = Math.min(skills.length, 10);
  const skillScore = (numSkills / 10) * 20;

  const avgProficiency = skills.reduce((sum, s) => sum + s.proficiency, 0) / skills.length;
  const proficiencyScore = (avgProficiency / 100) * 40;

  const totalExperience = skills.reduce((sum, s) => sum + (s.yearsExperience || 0), 0);
  const experienceScore = Math.min((totalExperience / 10) * 20, 20);

  const verifiedSkills = skills.filter(s => s.verified).length;
  const verifiedScore = (verifiedSkills / skills.length) * 10;

  const totalEndorsements = skills.reduce((sum, s) => sum + s.endorsements, 0);
  const endorsementScore = Math.min((totalEndorsements / 50) * 10, 10);

  const totalScore = Math.round(
    skillScore + proficiencyScore + experienceScore + verifiedScore + endorsementScore
  );

  // Determine rank based on score
  let rank: UserRank;
  if (totalScore >= 80) {
    rank = UserRank.EXPERT;
  } else if (totalScore >= 60) {
    rank = UserRank.PROFESSIONAL;
  } else {
    rank = UserRank.BEGINNER;
  }

  return { rank, score: totalScore };
}

// Get User Rank Details
router.get('/rank', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        rank: true,
        rankScore: true,
      },
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Calculate next rank threshold
    let nextRank: UserRank | null = null;
    let nextThreshold = 0;

    if (user.rank === UserRank.BEGINNER) {
      nextRank = UserRank.PROFESSIONAL;
      nextThreshold = 60;
    } else if (user.rank === UserRank.PROFESSIONAL) {
      nextRank = UserRank.EXPERT;
      nextThreshold = 80;
    }

    res.json({
      currentRank: user.rank,
      score: user.rankScore,
      nextRank,
      nextThreshold,
      progress: nextRank ? ((user.rankScore / nextThreshold) * 100) : 100,
    });
  } catch (error) {
    console.error('Get rank error:', error);
    res.status(500).json({ error: 'Failed to fetch rank' });
  }
});

// ============================================
// Search Profiles
// ============================================

router.get('/search', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { 
      query, 
      rank, 
      skills, 
      location,
      page = 1, 
      limit = 20 
    } = req.query;

    const where: any = {
      isActive: true,
    };

    if (rank) {
      where.rank = rank;
    }

    if (skills) {
      const skillNames = (skills as string).split(',');
      where.skills = {
        some: {
          skill: {
            name: { in: skillNames, mode: 'insensitive' },
          },
        },
      };
    }

    if (location) {
      where.profile = {
        location: { contains: location as string, mode: 'insensitive' },
      };
    }

    if (query) {
      where.OR = [
        { name: { contains: query as string, mode: 'insensitive' } },
        { email: { contains: query as string, mode: 'insensitive' } },
        { profile: { 
          bio: { contains: query as string, mode: 'insensitive' } 
        }},
      ];
    }

    const users = await prisma.user.findMany({
      where,
      include: {
        profile: true,
        skills: {
          include: { skill: true },
          take: 5,
        },
      },
      skip: (Number(page) - 1) * Number(limit),
      take: Number(limit),
      orderBy: { rankScore: 'desc' },
    });

    const total = await prisma.user.count({ where });

    res.json({
      users,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error('Search profiles error:', error);
    res.status(500).json({ error: 'Failed to search profiles' });
  }
});

export default router;
