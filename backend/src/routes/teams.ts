import express, { Request, Response } from 'express';
import { PrismaClient, TeamStatus, TeamMemberRole, UserRank } from '@prisma/client';
import { authenticateToken } from './auth';

const prisma = new PrismaClient();
const router = express.Router();

// ============================================
// Team Creation & Management
// ============================================

// Create Team
router.post('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;
    const { name, description, maxMembers, isPublic, tags, skillRequirements } = req.body;

    const team = await prisma.team.create({
      data: {
        name,
        description,
        ownerId: userId,
        maxMembers: maxMembers || 10,
        isPublic: isPublic !== false,
        tags: tags || [],
        members: {
          create: {
            userId,
            role: TeamMemberRole.OWNER,
          },
        },
      },
      include: {
        members: {
          include: {
            user: {
              include: {
                skills: {
                  include: { skill: true },
                },
              },
            },
          },
        },
      },
    });

    // Add skill requirements if provided
    if (skillRequirements && Array.isArray(skillRequirements)) {
      for (const req of skillRequirements) {
        const skill = await prisma.skill.findFirst({
          where: { name: { equals: req.skillName, mode: 'insensitive' } },
        });

        if (skill) {
          await prisma.teamSkillRequirement.create({
            data: {
              teamId: team.id,
              skillId: skill.id,
              minProficiency: req.minProficiency || 50,
              required: req.required !== false,
            },
          });
        }
      }
    }

    res.status(201).json(team);
  } catch (error) {
    console.error('Create team error:', error);
    res.status(500).json({ error: 'Failed to create team' });
  }
});

// Get Team Details
router.get('/:teamId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { teamId } = req.params;

    const team = await prisma.team.findUnique({
      where: { id: teamId },
      include: {
        owner: {
          select: { id: true, name: true, avatar: true, rank: true },
        },
        members: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                avatar: true,
                rank: true,
                skills: {
                  include: { skill: true },
                  orderBy: { proficiency: 'desc' },
                  take: 5,
                },
              },
            },
          },
          where: { leftAt: null },
        },
        skillRequirements: {
          include: { skill: true },
        },
        projects: {
          where: { status: { notIn: ['ARCHIVED'] } },
        },
      },
    });

    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }

    // Check if user has access
    if (!team.isPublic) {
      const userId = (req as any).user.userId;
      const isMember = team.members.some(m => m.userId === userId);
      if (!isMember) {
        return res.status(403).json({ error: 'Access denied' });
      }
    }

    res.json(team);
  } catch (error) {
    console.error('Get team error:', error);
    res.status(500).json({ error: 'Failed to fetch team' });
  }
});

// Update Team
router.put('/:teamId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { teamId } = req.params;
    const userId = (req as any).user.userId;
    const { name, description, maxMembers, isPublic, tags, status } = req.body;

    // Check if user is owner or admin
    const member = await prisma.teamMember.findFirst({
      where: {
        teamId,
        userId,
        role: { in: [TeamMemberRole.OWNER, TeamMemberRole.ADMIN] },
        leftAt: null,
      },
    });

    if (!member) {
      return res.status(403).json({ error: 'Only team owners/admins can update team' });
    }

    const team = await prisma.team.update({
      where: { id: teamId },
      data: {
        name,
        description,
        maxMembers,
        isPublic,
        tags,
        status,
      },
    });

    res.json(team);
  } catch (error) {
    console.error('Update team error:', error);
    res.status(500).json({ error: 'Failed to update team' });
  }
});

// Delete Team
router.delete('/:teamId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { teamId } = req.params;
    const userId = (req as any).user.userId;

    // Check if user is owner
    const team = await prisma.team.findFirst({
      where: { id: teamId, ownerId: userId },
    });

    if (!team) {
      return res.status(403).json({ error: 'Only team owner can delete team' });
    }

    await prisma.team.delete({
      where: { id: teamId },
    });

    res.json({ message: 'Team deleted successfully' });
  } catch (error) {
    console.error('Delete team error:', error);
    res.status(500).json({ error: 'Failed to delete team' });
  }
});

// ============================================
// Team Member Management
// ============================================

// Add Member to Team
router.post('/:teamId/members', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { teamId } = req.params;
    const { userId: newMemberId, role } = req.body;
    const requesterId = (req as any).user.userId;

    // Check if requester has permission
    const requester = await prisma.teamMember.findFirst({
      where: {
        teamId,
        userId: requesterId,
        role: { in: [TeamMemberRole.OWNER, TeamMemberRole.ADMIN] },
        leftAt: null,
      },
    });

    if (!requester) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    // Check team capacity
    const team = await prisma.team.findUnique({
      where: { id: teamId },
      include: { members: { where: { leftAt: null } } },
    });

    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }

    if (team.members.length >= team.maxMembers) {
      return res.status(400).json({ error: 'Team is full' });
    }

    // Check if user is already a member
    const existingMember = team.members.find(m => m.userId === newMemberId);
    if (existingMember) {
      return res.status(400).json({ error: 'User is already a member' });
    }

    // Add member
    const member = await prisma.teamMember.create({
      data: {
        teamId,
        userId: newMemberId,
        role: role || TeamMemberRole.MEMBER,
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
    });

    res.status(201).json(member);
  } catch (error) {
    console.error('Add member error:', error);
    res.status(500).json({ error: 'Failed to add member' });
  }
});

// Remove Member from Team
router.delete('/:teamId/members/:userId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { teamId, userId } = req.params;
    const requesterId = (req as any).user.userId;

    // Check permissions (owner/admin or self)
    if (userId !== requesterId) {
      const requester = await prisma.teamMember.findFirst({
        where: {
          teamId,
          userId: requesterId,
          role: { in: [TeamMemberRole.OWNER, TeamMemberRole.ADMIN] },
          leftAt: null,
        },
      });

      if (!requester) {
        return res.status(403).json({ error: 'Insufficient permissions' });
      }
    }

    // Prevent owner from leaving (must transfer ownership first)
    const member = await prisma.teamMember.findFirst({
      where: { teamId, userId, leftAt: null },
    });

    if (member?.role === TeamMemberRole.OWNER) {
      return res.status(400).json({ error: 'Owner must transfer ownership before leaving' });
    }

    // Mark as left
    await prisma.teamMember.update({
      where: { id: member!.id },
      data: { leftAt: new Date() },
    });

    res.json({ message: 'Member removed successfully' });
  } catch (error) {
    console.error('Remove member error:', error);
    res.status(500).json({ error: 'Failed to remove member' });
  }
});

// Update Member Role
router.put('/:teamId/members/:userId/role', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { teamId, userId } = req.params;
    const { role } = req.body;
    const requesterId = (req as any).user.userId;

    // Only owner can change roles
    const requester = await prisma.teamMember.findFirst({
      where: {
        teamId,
        userId: requesterId,
        role: TeamMemberRole.OWNER,
        leftAt: null,
      },
    });

    if (!requester) {
      return res.status(403).json({ error: 'Only team owner can change roles' });
    }

    const member = await prisma.teamMember.findFirst({
      where: { teamId, userId, leftAt: null },
    });

    if (!member) {
      return res.status(404).json({ error: 'Member not found' });
    }

    const updated = await prisma.teamMember.update({
      where: { id: member.id },
      data: { role },
    });

    res.json(updated);
  } catch (error) {
    console.error('Update role error:', error);
    res.status(500).json({ error: 'Failed to update role' });
  }
});

// ============================================
// Team Matching & Recommendations
// ============================================

// Find Matching Teams for User
router.get('/match/for-me', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;

    // Get user's skills
    const userSkills = await prisma.userSkill.findMany({
      where: { userId },
      include: { skill: true },
    });

    // Find teams looking for members with matching skills
    const teams = await prisma.team.findMany({
      where: {
        status: TeamStatus.FORMING,
        isPublic: true,
        NOT: {
          members: {
            some: { userId, leftAt: null },
          },
        },
      },
      include: {
        owner: {
          select: { id: true, name: true, avatar: true },
        },
        members: {
          where: { leftAt: null },
          select: { role: true },
        },
        skillRequirements: {
          include: { skill: true },
        },
      },
    });

    // Calculate match score for each team
    const scoredTeams = teams.map(team => {
      let matchScore = 0;
      let matchedSkills: string[] = [];
      let missingSkills: string[] = [];

      for (const req of team.skillRequirements) {
        const userSkill = userSkills.find(us => us.skillId === req.skillId);
        
        if (userSkill && userSkill.proficiency >= req.minProficiency) {
          matchScore += req.required ? 10 : 5;
          matchedSkills.push(req.skill.name);
        } else if (req.required) {
          matchScore -= 5;
          missingSkills.push(req.skill.name);
        }
      }

      // Bonus for complementary skills
      const currentMemberCount = team.members.length;
      const hasSpace = currentMemberCount < team.maxMembers;
      if (hasSpace) matchScore += 5;

      return {
        ...team,
        matchScore,
        matchedSkills,
        missingSkills,
        availableSlots: team.maxMembers - currentMemberCount,
      };
    });

    // Sort by match score
    scoredTeams.sort((a, b) => b.matchScore - a.matchScore);

    res.json({
      recommendations: scoredTeams.filter(t => t.matchScore > 0).slice(0, 10),
    });
  } catch (error) {
    console.error('Team matching error:', error);
    res.status(500).json({ error: 'Failed to find matching teams' });
  }
});

// Find Matching Users for Team
router.get('/:teamId/match/members', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { teamId } = req.params;
    const userId = (req as any).user.userId;

    // Verify user is team member
    const member = await prisma.teamMember.findFirst({
      where: { teamId, userId, leftAt: null },
    });

    if (!member) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Get team requirements
    const team = await prisma.team.findUnique({
      where: { id: teamId },
      include: {
        skillRequirements: {
          include: { skill: true },
        },
        members: {
          where: { leftAt: null },
        },
      },
    });

    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }

    // Get current team composition
    const currentMembers = await prisma.user.findMany({
      where: {
        id: { in: team.members.map(m => m.userId) },
      },
      select: { rank: true },
    });

    const rankCounts = {
      [UserRank.EXPERT]: currentMembers.filter(u => u.rank === UserRank.EXPERT).length,
      [UserRank.PROFESSIONAL]: currentMembers.filter(u => u.rank === UserRank.PROFESSIONAL).length,
      [UserRank.BEGINNER]: currentMembers.filter(u => u.rank === UserRank.BEGINNER).length,
    };

    // Find candidates
    const candidates = await prisma.user.findMany({
      where: {
        isActive: true,
        NOT: {
          id: { in: team.members.map(m => m.userId) },
        },
      },
      include: {
        skills: {
          include: { skill: true },
        },
        profile: true,
      },
      take: 50,
    });

    // Score candidates
    const scoredCandidates = candidates.map(candidate => {
      let score = 0;
      let matchedSkills: string[] = [];

      // Skill matching
      for (const req of team.skillRequirements) {
        const candidateSkill = candidate.skills.find(s => s.skillId === req.skillId);
        
        if (candidateSkill && candidateSkill.proficiency >= req.minProficiency) {
          score += req.required ? 10 : 5;
          matchedSkills.push(req.skill.name);
        }
      }

      // Rank diversity bonus
      const needsExpert = rankCounts[UserRank.EXPERT] === 0;
      const needsProfessional = rankCounts[UserRank.PROFESSIONAL] === 0;
      const needsBeginner = rankCounts[UserRank.BEGINNER] === 0;

      if (needsExpert && candidate.rank === UserRank.EXPERT) score += 15;
      if (needsProfessional && candidate.rank === UserRank.PROFESSIONAL) score += 10;
      if (needsBeginner && candidate.rank === UserRank.BEGINNER) score += 5;

      return {
        user: {
          id: candidate.id,
          name: candidate.name,
          avatar: candidate.avatar,
          rank: candidate.rank,
          rankScore: candidate.rankScore,
        },
        profile: candidate.profile,
        skills: candidate.skills.map(s => ({
          name: s.skill.name,
          proficiency: s.proficiency,
        })).slice(0, 5),
        matchScore: score,
        matchedSkills,
      };
    });

    // Sort by score
    scoredCandidates.sort((a, b) => b.matchScore - a.matchScore);

    res.json({
      recommendations: scoredCandidates.filter(c => c.matchScore > 0).slice(0, 20),
    });
  } catch (error) {
    console.error('Member matching error:', error);
    res.status(500).json({ error: 'Failed to find matching members' });
  }
});

// ============================================
// Team Search & Discovery
// ============================================

router.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { 
      query, 
      status, 
      skills,
      page = 1, 
      limit = 20 
    } = req.query;

    const where: any = {
      isPublic: true,
    };

    if (status) {
      where.status = status;
    }

    if (skills) {
      const skillNames = (skills as string).split(',');
      where.skillRequirements = {
        some: {
          skill: {
            name: { in: skillNames, mode: 'insensitive' },
          },
        },
      };
    }

    if (query) {
      where.OR = [
        { name: { contains: query as string, mode: 'insensitive' } },
        { description: { contains: query as string, mode: 'insensitive' } },
        { tags: { has: query as string } },
      ];
    }

    const teams = await prisma.team.findMany({
      where,
      include: {
        owner: {
          select: { id: true, name: true, avatar: true },
        },
        members: {
          where: { leftAt: null },
          select: { role: true },
        },
        skillRequirements: {
          include: { skill: true },
        },
      },
      skip: (Number(page) - 1) * Number(limit),
      take: Number(limit),
      orderBy: { createdAt: 'desc' },
    });

    const total = await prisma.team.count({ where });

    res.json({
      teams: teams.map(team => ({
        ...team,
        memberCount: team.members.length,
        availableSlots: team.maxMembers - team.members.length,
      })),
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error('Search teams error:', error);
    res.status(500).json({ error: 'Failed to search teams' });
  }
});

export default router;
