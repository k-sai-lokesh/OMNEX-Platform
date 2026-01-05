import express, { Request, Response } from 'express';
import { PrismaClient, ListingType, ListingStatus } from '@prisma/client';
import { authenticateToken } from './auth';

const prisma = new PrismaClient();
const router = express.Router();

// ============================================
// Marketplace Listings
// ============================================

// Create Listing
router.post('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;
    const {
      type,
      title,
      description,
      price,
      currency,
      tags,
      metadata,
    } = req.body;

    const listing = await prisma.marketplaceListing.create({
      data: {
        type,
        title,
        description,
        userId,
        price,
        currency: currency || 'USD',
        tags: tags || [],
        metadata,
        status: ListingStatus.DRAFT,
      },
    });

    res.status(201).json(listing);
  } catch (error) {
    console.error('Create listing error:', error);
    res.status(500).json({ error: 'Failed to create listing' });
  }
});

// Get Listing
router.get('/:listingId', async (req: Request, res: Response) => {
  try {
    const { listingId } = req.params;

    const listing = await prisma.marketplaceListing.findUnique({
      where: { id: listingId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
            rank: true,
            profile: {
              select: {
                headline: true,
                location: true,
              },
            },
          },
        },
        reviews: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                avatar: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!listing) {
      return res.status(404).json({ error: 'Listing not found' });
    }

    // Increment views
    await prisma.marketplaceListing.update({
      where: { id: listingId },
      data: { views: { increment: 1 } },
    });

    res.json(listing);
  } catch (error) {
    console.error('Get listing error:', error);
    res.status(500).json({ error: 'Failed to fetch listing' });
  }
});

// Update Listing
router.put('/:listingId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { listingId } = req.params;
    const userId = (req as any).user.userId;

    // Verify ownership
    const listing = await prisma.marketplaceListing.findFirst({
      where: { id: listingId, userId },
    });

    if (!listing) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const updated = await prisma.marketplaceListing.update({
      where: { id: listingId },
      data: req.body,
    });

    res.json(updated);
  } catch (error) {
    console.error('Update listing error:', error);
    res.status(500).json({ error: 'Failed to update listing' });
  }
});

// Delete Listing
router.delete('/:listingId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { listingId } = req.params;
    const userId = (req as any).user.userId;

    const listing = await prisma.marketplaceListing.findFirst({
      where: { id: listingId, userId },
    });

    if (!listing) {
      return res.status(403).json({ error: 'Access denied' });
    }

    await prisma.marketplaceListing.delete({
      where: { id: listingId },
    });

    res.json({ message: 'Listing deleted successfully' });
  } catch (error) {
    console.error('Delete listing error:', error);
    res.status(500).json({ error: 'Failed to delete listing' });
  }
});

// Publish Listing
router.post('/:listingId/publish', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { listingId } = req.params;
    const userId = (req as any).user.userId;

    const listing = await prisma.marketplaceListing.findFirst({
      where: { id: listingId, userId, status: ListingStatus.DRAFT },
    });

    if (!listing) {
      return res.status(404).json({ error: 'Listing not found or already published' });
    }

    const updated = await prisma.marketplaceListing.update({
      where: { id: listingId },
      data: { status: ListingStatus.ACTIVE },
    });

    res.json(updated);
  } catch (error) {
    console.error('Publish listing error:', error);
    res.status(500).json({ error: 'Failed to publish listing' });
  }
});

// ============================================
// Marketplace Search & Discovery
// ============================================

router.get('/', async (req: Request, res: Response) => {
  try {
    const {
      type,
      query,
      tags,
      minPrice,
      maxPrice,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = 1,
      limit = 20,
    } = req.query;

    const where: any = {
      status: ListingStatus.ACTIVE,
    };

    if (type) {
      where.type = type;
    }

    if (query) {
      where.OR = [
        { title: { contains: query as string, mode: 'insensitive' } },
        { description: { contains: query as string, mode: 'insensitive' } },
      ];
    }

    if (tags) {
      const tagList = (tags as string).split(',');
      where.tags = { hasSome: tagList };
    }

    if (minPrice || maxPrice) {
      where.price = {};
      if (minPrice) where.price.gte = Number(minPrice);
      if (maxPrice) where.price.lte = Number(maxPrice);
    }

    const orderBy: any = {};
    orderBy[sortBy as string] = sortOrder;

    const listings = await prisma.marketplaceListing.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
            rank: true,
          },
        },
        reviews: {
          select: { rating: true },
        },
      },
      orderBy,
      skip: (Number(page) - 1) * Number(limit),
      take: Number(limit),
    });

    const total = await prisma.marketplaceListing.count({ where });

    // Calculate average ratings
    const enrichedListings = listings.map(listing => ({
      ...listing,
      avgRating: listing.reviews.length > 0
        ? listing.reviews.reduce((sum, r) => sum + r.rating, 0) / listing.reviews.length
        : null,
      reviewCount: listing.reviews.length,
    }));

    res.json({
      listings: enrichedListings,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error('Search listings error:', error);
    res.status(500).json({ error: 'Failed to search listings' });
  }
});

// ============================================
// Reviews & Ratings
// ============================================

// Add Review
router.post('/:listingId/reviews', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { listingId } = req.params;
    const userId = (req as any).user.userId;
    const { rating, comment } = req.body;

    // Check if listing exists
    const listing = await prisma.marketplaceListing.findUnique({
      where: { id: listingId },
    });

    if (!listing) {
      return res.status(404).json({ error: 'Listing not found' });
    }

    // Prevent self-review
    if (listing.userId === userId) {
      return res.status(400).json({ error: 'Cannot review your own listing' });
    }

    // Check if already reviewed
    const existing = await prisma.review.findUnique({
      where: {
        listingId_userId: {
          listingId,
          userId,
        },
      },
    });

    if (existing) {
      return res.status(400).json({ error: 'Already reviewed this listing' });
    }

    const review = await prisma.review.create({
      data: {
        listingId,
        userId,
        rating,
        comment,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
    });

    res.status(201).json(review);
  } catch (error) {
    console.error('Add review error:', error);
    res.status(500).json({ error: 'Failed to add review' });
  }
});

// Update Review
router.put('/:listingId/reviews/:reviewId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { reviewId } = req.params;
    const userId = (req as any).user.userId;
    const { rating, comment } = req.body;

    const review = await prisma.review.findFirst({
      where: { id: reviewId, userId },
    });

    if (!review) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const updated = await prisma.review.update({
      where: { id: reviewId },
      data: { rating, comment },
    });

    res.json(updated);
  } catch (error) {
    console.error('Update review error:', error);
    res.status(500).json({ error: 'Failed to update review' });
  }
});

// Delete Review
router.delete('/:listingId/reviews/:reviewId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { reviewId } = req.params;
    const userId = (req as any).user.userId;

    const review = await prisma.review.findFirst({
      where: { id: reviewId, userId },
    });

    if (!review) {
      return res.status(403).json({ error: 'Access denied' });
    }

    await prisma.review.delete({
      where: { id: reviewId },
    });

    res.json({ message: 'Review deleted successfully' });
  } catch (error) {
    console.error('Delete review error:', error);
    res.status(500).json({ error: 'Failed to delete review' });
  }
});

// ============================================
// Job Board Specific
// ============================================

// Get Jobs
router.get('/jobs/all', async (req: Request, res: Response) => {
  try {
    const {
      skills,
      location,
      remote,
      page = 1,
      limit = 20,
    } = req.query;

    const where: any = {
      type: ListingType.JOB,
      status: ListingStatus.ACTIVE,
    };

    // Filter jobs by metadata
    const jobs = await prisma.marketplaceListing.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: (Number(page) - 1) * Number(limit),
      take: Number(limit),
    });

    // Apply metadata filters
    let filteredJobs = jobs;

    if (skills) {
      const skillList = (skills as string).split(',');
      filteredJobs = filteredJobs.filter(job => {
        const jobSkills = (job.metadata as any)?.requiredSkills || [];
        return skillList.some(skill => 
          jobSkills.some((js: string) => 
            js.toLowerCase().includes(skill.toLowerCase())
          )
        );
      });
    }

    if (location) {
      filteredJobs = filteredJobs.filter(job =>
        (job.metadata as any)?.location?.toLowerCase().includes((location as string).toLowerCase())
      );
    }

    if (remote === 'true') {
      filteredJobs = filteredJobs.filter(job =>
        (job.metadata as any)?.remote === true
      );
    }

    res.json({
      jobs: filteredJobs,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: filteredJobs.length,
      },
    });
  } catch (error) {
    console.error('Get jobs error:', error);
    res.status(500).json({ error: 'Failed to fetch jobs' });
  }
});

// ============================================
// Component Library
// ============================================

// Get Components
router.get('/components/all', async (req: Request, res: Response) => {
  try {
    const {
      category,
      framework,
      page = 1,
      limit = 20,
    } = req.query;

    const where: any = {
      type: ListingType.COMPONENT,
      status: ListingStatus.ACTIVE,
    };

    const components = await prisma.marketplaceListing.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
        reviews: {
          select: { rating: true },
        },
      },
      orderBy: { views: 'desc' },
      skip: (Number(page) - 1) * Number(limit),
      take: Number(limit),
    });

    // Apply metadata filters
    let filteredComponents = components;

    if (category) {
      filteredComponents = filteredComponents.filter(comp =>
        (comp.metadata as any)?.category === category
      );
    }

    if (framework) {
      filteredComponents = filteredComponents.filter(comp =>
        (comp.metadata as any)?.framework === framework
      );
    }

    // Add ratings
    const enriched = filteredComponents.map(comp => ({
      ...comp,
      avgRating: comp.reviews.length > 0
        ? comp.reviews.reduce((sum, r) => sum + r.rating, 0) / comp.reviews.length
        : null,
    }));

    res.json({
      components: enriched,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: filteredComponents.length,
      },
    });
  } catch (error) {
    console.error('Get components error:', error);
    res.status(500).json({ error: 'Failed to fetch components' });
  }
});

// ============================================
// Partnership Matching
// ============================================

router.get('/partnerships/match', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;

    // Get user's skills and interests
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        skills: {
          include: { skill: true },
        },
        profile: {
          select: { interests: true, goals: true },
        },
      },
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Find partnership opportunities
    const partnerships = await prisma.marketplaceListing.findMany({
      where: {
        type: ListingType.PARTNERSHIP,
        status: ListingStatus.ACTIVE,
        NOT: { userId },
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

    // Score partnerships based on match
    const scored = partnerships.map(partnership => {
      let score = 0;
      const requiredSkills = (partnership.metadata as any)?.requiredSkills || [];
      const partnershipGoals = (partnership.metadata as any)?.goals || [];

      // Skill matching
      const userSkillNames = user.skills.map(s => s.skill.name.toLowerCase());
      const matchedSkills = requiredSkills.filter((skill: string) =>
        userSkillNames.includes(skill.toLowerCase())
      );
      score += matchedSkills.length * 10;

      // Interest/goal matching
      const userInterests = user.profile?.interests || [];
      const matchedGoals = partnershipGoals.filter((goal: string) =>
        userInterests.some(interest =>
          interest.toLowerCase().includes(goal.toLowerCase()) ||
          goal.toLowerCase().includes(interest.toLowerCase())
        )
      );
      score += matchedGoals.length * 5;

      return {
        ...partnership,
        matchScore: score,
        matchedSkills,
        matchedGoals,
      };
    });

    // Sort by score
    scored.sort((a, b) => b.matchScore - a.matchScore);

    res.json({
      partnerships: scored.filter(p => p.matchScore > 0).slice(0, 20),
    });
  } catch (error) {
    console.error('Partnership matching error:', error);
    res.status(500).json({ error: 'Failed to match partnerships' });
  }
});

export default router;
