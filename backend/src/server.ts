import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import dotenv from 'dotenv';
import passport from 'passport';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { PrismaClient } from '@prisma/client';

// Load environment variables
dotenv.config();

// Import routes
import authRoutes from './routes/auth';
import profileRoutes from './routes/profile';
import teamsRoutes from './routes/teams';
import challengesRoutes from './routes/challenges';
import marketplaceRoutes from './routes/marketplace';

// Initialize Prisma
export const prisma = new PrismaClient();

// Initialize Express
const app: Application = express();
const httpServer = createServer(app);

// Initialize Socket.IO
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true,
  },
});

// ============================================
// Middleware
// ============================================

// Security
app.use(helmet());

// CORS
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true,
}));

// Compression
app.use(compression());

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Passport initialization
app.use(passport.initialize());

// ============================================
// Routes
// ============================================

app.get('/', (req: Request, res: Response) => {
  res.json({
    name: 'OMNEX Platform API',
    version: '1.0.0',
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });
});

app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    database: 'connected',
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/teams', teamsRoutes);
app.use('/api/challenges', challengesRoutes);
app.use('/api/marketplace', marketplaceRoutes);

// ============================================
// WebSocket Events
// ============================================

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  // Authentication
  socket.on('authenticate', async (data) => {
    try {
      const { token } = data;
      // Verify token and associate socket with user
      // Implementation depends on your auth strategy
      socket.emit('authenticated', { success: true });
    } catch (error) {
      socket.emit('error', { message: 'Authentication failed' });
    }
  });

  // Join room (team, project, etc.)
  socket.on('join', (room: string) => {
    socket.join(room);
    console.log(`Socket ${socket.id} joined room: ${room}`);
  });

  // Leave room
  socket.on('leave', (room: string) => {
    socket.leave(room);
    console.log(`Socket ${socket.id} left room: ${room}`);
  });

  // Team messages
  socket.on('team_message', (data) => {
    const { teamId, message } = data;
    io.to(`team_${teamId}`).emit('team_message', {
      userId: socket.data.userId,
      message,
      timestamp: new Date(),
    });
  });

  // Presence
  socket.on('presence', (status: 'online' | 'away' | 'offline') => {
    if (socket.data.userId) {
      io.emit('presence_update', {
        userId: socket.data.userId,
        status,
      });
    }
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
    if (socket.data.userId) {
      io.emit('presence_update', {
        userId: socket.data.userId,
        status: 'offline',
      });
    }
  });
});

// ============================================
// Error Handling
// ============================================

// 404 Handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.url} not found`,
  });
});

// Global Error Handler
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('Error:', err);

  const statusCode = (err as any).statusCode || 500;
  const message = err.message || 'Internal Server Error';

  res.status(statusCode).json({
    error: message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

// ============================================
// Server Startup
// ============================================

const PORT = process.env.PORT || 3001;

async function startServer() {
  try {
    // Test database connection
    await prisma.$connect();
    console.log('✅ Database connected');

    // Start server
    httpServer.listen(PORT, () => {
      console.log(`
╔═══════════════════════════════════════════╗
║                                           ║
║        OMNEX Platform API Server         ║
║                                           ║
║  🚀 Server: http://localhost:${PORT}       ║
║  📡 WebSocket: ws://localhost:${PORT}      ║
║  🗄️  Database: Connected                  ║
║                                           ║
║  Environment: ${process.env.NODE_ENV || 'development'}                  ║
║                                           ║
╚═══════════════════════════════════════════╝
      `);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down gracefully...');
  await prisma.$disconnect();
  httpServer.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
});

process.on('SIGTERM', async () => {
  console.log('\n🛑 Shutting down gracefully...');
  await prisma.$disconnect();
  httpServer.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
});

// Start the server
startServer();

export { io };
