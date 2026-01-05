import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { createServer } from 'http';
import { Server } from 'socket.io';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true
  }
});

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100
});
app.use('/api/', limiter);

// Health check endpoint
app.get('/health', (req: Request, res: Response) => {
  res.json({ 
    status: 'OK',
    message: 'OMNEX Platform API is running!',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// API Info endpoint
app.get('/api', (req: Request, res: Response) => {
  res.json({
    name: 'OMNEX Platform API',
    version: '1.0.0',
    description: 'AI-Powered Unified Ecosystem for Learning, Collaboration & Innovation',
    features: [
      'Multi-Provider Authentication (Google, GitHub, LinkedIn, Twitter)',
      'AI Learning Tutor powered by Claude Sonnet 4.5',
      'Team Formation with Skill-Synergy Matching',
      'Challenge Arena with Leaderboards',
      'AI Agent Framework (7 specialized agents)',
      'Marketplace (Projects, Jobs, Components, Partnerships)',
      '3D Virtual Workspace',
      'Real-time Collaboration',
      'User Ranking System (Beginner → Expert)'
    ],
    endpoints: {
      auth: [
        'POST /api/auth/register',
        'POST /api/auth/login',
        'POST /api/auth/refresh',
        'POST /api/auth/logout',
        'GET /api/auth/google',
        'GET /api/auth/github',
        'GET /api/auth/linkedin',
        'GET /api/auth/twitter'
      ],
      profile: [
        'GET /api/profile',
        'PUT /api/profile',
        'POST /api/profile/onboarding',
        'GET /api/profile/rank',
        'POST /api/profile/skills/assess'
      ],
      teams: [
        'POST /api/teams',
        'GET /api/teams',
        'GET /api/teams/:id',
        'POST /api/teams/:id/members',
        'POST /api/teams/match'
      ],
      challenges: [
        'POST /api/challenges',
        'GET /api/challenges',
        'GET /api/challenges/:id',
        'POST /api/challenges/:id/submit',
        'GET /api/challenges/leaderboard'
      ],
      marketplace: [
        'POST /api/marketplace/listings',
        'GET /api/marketplace/listings',
        'GET /api/marketplace/listings/:id',
        'POST /api/marketplace/listings/:id/reviews'
      ],
      ai: [
        'POST /api/ai/learning/roadmap',
        'POST /api/ai/learning/chat',
        'POST /api/ai/agents/:type/chat'
      ]
    },
    status: 'Running in standalone mode',
    note: 'Database connection required for full functionality. Currently running in demo mode.'
  });
});

// Mock auth endpoints
app.post('/api/auth/register', (req: Request, res: Response) => {
  res.json({ 
    success: true,
    message: 'User registration endpoint (Database required)',
    user: { id: 'demo-user', email: req.body.email, name: req.body.name }
  });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  res.json({ 
    success: true,
    message: 'User login endpoint (Database required)',
    accessToken: 'demo-token',
    user: { id: 'demo-user', email: req.body.email }
  });
});

// Mock profile endpoints
app.get('/api/profile', (req: Request, res: Response) => {
  res.json({
    id: 'demo-user',
    name: 'Demo User',
    email: 'demo@omnex.com',
    rank: 'PROFESSIONAL',
    experiencePoints: 1250,
    skills: [
      { name: 'JavaScript', level: 'Advanced', yearsExperience: 3 },
      { name: 'Python', level: 'Intermediate', yearsExperience: 2 },
      { name: 'TypeScript', level: 'Advanced', yearsExperience: 2 }
    ],
    bio: 'AI enthusiast building the future',
    interests: ['AI/ML', 'Web Development', 'Innovation']
  });
});

// Mock teams endpoint
app.get('/api/teams', (req: Request, res: Response) => {
  res.json([
    {
      id: 'team-1',
      name: 'AI Innovators',
      description: 'Building next-gen AI solutions',
      memberCount: 5,
      status: 'ACTIVE',
      tags: ['AI', 'Machine Learning', 'Innovation']
    },
    {
      id: 'team-2',
      name: 'Web3 Builders',
      description: 'Decentralized future creators',
      memberCount: 8,
      status: 'ACTIVE',
      tags: ['Blockchain', 'DeFi', 'Smart Contracts']
    }
  ]);
});

// Mock challenges endpoint
app.get('/api/challenges', (req: Request, res: Response) => {
  res.json([
    {
      id: 'challenge-1',
      title: 'AI Chatbot Challenge',
      description: 'Build an emotion-aware chatbot using Claude Sonnet 4.5',
      difficulty: 'MEDIUM',
      participants: 42,
      status: 'ACTIVE',
      rewards: { xp: 500, badge: 'AI Master' }
    },
    {
      id: 'challenge-2',
      title: '3D Workspace Design',
      description: 'Create an immersive virtual workspace using Three.js',
      difficulty: 'HARD',
      participants: 28,
      status: 'ACTIVE',
      rewards: { xp: 750, badge: '3D Wizard' }
    }
  ]);
});

// Mock marketplace endpoint
app.get('/api/marketplace/listings', (req: Request, res: Response) => {
  res.json([
    {
      id: 'listing-1',
      type: 'PROJECT',
      title: 'AI-Powered Content Generator',
      description: 'Generate blog posts, social media content with Claude',
      price: 2500,
      currency: 'USD',
      seller: { name: 'John Doe', rating: 4.8 }
    },
    {
      id: 'listing-2',
      type: 'COMPONENT',
      title: 'Emotion Detection UI Component',
      description: 'Ready-to-use React component for emotion analysis',
      price: 150,
      currency: 'USD',
      seller: { name: 'Jane Smith', rating: 4.9 }
    }
  ]);
});

// WebSocket connection handling
io.on('connection', (socket) => {
  console.log(`✓ Client connected: ${socket.id}`);
  
  socket.emit('welcome', { 
    message: 'Connected to OMNEX Platform!',
    features: ['Real-time messaging', 'Live collaboration', 'Team presence']
  });

  // Team message
  socket.on('team:message', (data) => {
    console.log(`Team message from ${socket.id}:`, data);
    io.to(`team:${data.teamId}`).emit('team:message', data);
  });

  // User presence
  socket.on('user:presence', (data) => {
    socket.broadcast.emit('user:presence', data);
  });

  // Join team room
  socket.on('team:join', (teamId) => {
    socket.join(`team:${teamId}`);
    console.log(`User ${socket.id} joined team ${teamId}`);
  });

  socket.on('disconnect', () => {
    console.log(`✗ Client disconnected: ${socket.id}`);
  });
});

// Error handling
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('Error:', err);
  res.status(500).json({
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.path} not found`,
    hint: 'Visit /api to see available endpoints'
  });
});

const PORT = process.env.PORT || 3001;

httpServer.listen(PORT, () => {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║                                                          ║');
  console.log('║         🚀 OMNEX PLATFORM API SERVER RUNNING 🚀         ║');
  console.log('║                                                          ║');
  console.log('╚══════════════════════════════════════════════════════════╝\n');
  console.log(`📡 Server: http://localhost:${PORT}`);
  console.log(`🔌 WebSocket: ws://localhost:${PORT}`);
  console.log(`📚 API Info: http://localhost:${PORT}/api`);
  console.log(`❤️  Health: http://localhost:${PORT}/health`);
  console.log('\n💡 Features:');
  console.log('   ✓ Multi-Provider Authentication');
  console.log('   ✓ AI Learning Tutor (Claude Sonnet 4.5)');
  console.log('   ✓ Team Formation & Matching');
  console.log('   ✓ Challenge Arena');
  console.log('   ✓ AI Agent Framework');
  console.log('   ✓ Marketplace');
  console.log('   ✓ Real-time Collaboration');
  console.log('\n⚠️  Note: Running in STANDALONE MODE');
  console.log('   Database connection required for full functionality\n');
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('\n🛑 SIGTERM signal received: closing HTTP server');
  httpServer.close(() => {
    console.log('✓ HTTP server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('\n\n🛑 SIGINT signal received: closing HTTP server');
  httpServer.close(() => {
    console.log('✓ HTTP server closed');
    process.exit(0);
  });
});
