# OMNEX Platform - Quick Start Guide

Welcome to OMNEX! This guide will help you set up and run the platform locally.

## Prerequisites

Before you begin, ensure you have:

- **Node.js** 20+ ([Download](https://nodejs.org/))
- **Python** 3.11+ ([Download](https://python.org/))
- **Docker** & Docker Compose ([Download](https://docker.com/))
- **Git** ([Download](https://git-scm.com/))
- **PostgreSQL** 15+ (or use Docker)
- **Redis** (or use Docker)

## Quick Start (5 Minutes)

### 1. Clone the Repository

```bash
git clone https://github.com/your-org/omnex-platform.git
cd omnex-platform
```

### 2. Start Infrastructure Services

```bash
# Start PostgreSQL, Redis, and MongoDB
docker-compose up -d
```

### 3. Install Dependencies

```bash
# Frontend
npm install

# Backend
cd backend
npm install

# Python services
pip install -r requirements.txt
```

### 4. Configure Environment Variables

```bash
# Copy example environment files
cp .env.example .env
cp backend/.env.example backend/.env
```

Edit `.env` files and add your API keys:

```env
# .env (Frontend)
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_WS_URL=ws://localhost:3001

# backend/.env
DATABASE_URL="postgresql://postgres:password@localhost:5432/omnex"
REDIS_URL="redis://localhost:6379"
JWT_SECRET="your-secret-key-change-in-production"
JWT_REFRESH_SECRET="your-refresh-secret-change-in-production"

# OAuth credentials
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"
GITHUB_CLIENT_ID="your-github-client-id"
GITHUB_CLIENT_SECRET="your-github-client-secret"

# AI Services
ANTHROPIC_API_KEY="your-anthropic-key"
OPENAI_API_KEY="your-openai-key"
```

### 5. Run Database Migrations

```bash
cd backend
npx prisma migrate dev
npx prisma generate
```

### 6. Seed Database (Optional)

```bash
npm run seed
```

### 7. Start Development Servers

Open 3 terminal windows:

**Terminal 1 - Frontend:**
```bash
npm run dev
```
Runs on `http://localhost:3000`

**Terminal 2 - Backend API:**
```bash
cd backend
npm run dev
```
Runs on `http://localhost:3001`

**Terminal 3 - AI Services:**
```bash
cd backend/src/services
python learning-service.py &
python ai-agents.py
```
Learning service: `http://localhost:8001`
AI agents: `http://localhost:8002`

### 8. Access the Application

Open your browser and navigate to:
- **App**: http://localhost:3000
- **API Docs**: http://localhost:3001/api-docs
- **AI Services**: http://localhost:8001/docs

## Project Structure

```
omnex-platform/
├── frontend/                 # Next.js application
│   ├── src/
│   │   ├── app/             # App router pages
│   │   ├── components/      # React components
│   │   │   ├── landing/     # Landing page
│   │   │   └── ui/          # UI components
│   │   ├── hooks/           # Custom hooks
│   │   └── lib/             # Utilities
│   ├── public/              # Static assets
│   └── package.json
│
├── backend/                  # Node.js backend
│   ├── prisma/
│   │   └── schema.prisma    # Database schema
│   ├── src/
│   │   ├── routes/          # API routes
│   │   │   ├── auth.ts      # Authentication
│   │   │   ├── profile.ts   # User profiles
│   │   │   ├── teams.ts     # Team management
│   │   │   ├── challenges.ts # Challenge arena
│   │   │   └── marketplace.ts # Marketplace
│   │   ├── services/        # AI services (Python)
│   │   │   ├── learning-service.py
│   │   │   └── ai-agents.py
│   │   ├── middleware/      # Express middleware
│   │   └── utils/           # Helper functions
│   └── package.json
│
├── docs/                     # Documentation
│   ├── api/                 # API documentation
│   ├── architecture/        # Architecture docs
│   ├── deployment/          # Deployment guides
│   └── security/            # Security docs
│
├── docker-compose.yml       # Local development services
├── .env.example             # Environment template
└── README.md
```

## Development Workflow

### Making Changes

1. **Create a feature branch:**
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make your changes** and test locally

3. **Run linting:**
   ```bash
   npm run lint
   npm run lint:fix  # Auto-fix issues
   ```

4. **Run tests:**
   ```bash
   npm test
   ```

5. **Commit changes:**
   ```bash
   git add .
   git commit -m "feat: add new feature"
   ```

6. **Push and create PR:**
   ```bash
   git push origin feature/your-feature-name
   ```

### Database Changes

When modifying the database schema:

```bash
cd backend

# 1. Edit prisma/schema.prisma

# 2. Create migration
npx prisma migrate dev --name your_migration_name

# 3. Generate Prisma client
npx prisma generate

# 4. Restart backend server
```

### Adding New API Routes

1. Create route file in `backend/src/routes/`
2. Implement endpoints with proper authentication
3. Add route to main app (usually in `server.ts`)
4. Document in `docs/api/`
5. Add tests

Example:
```typescript
// backend/src/routes/example.ts
import express from 'express';
import { authenticateToken } from './auth';

const router = express.Router();

router.get('/', authenticateToken, async (req, res) => {
  // Your logic here
  res.json({ message: 'Success' });
});

export default router;
```

## Testing

### Unit Tests
```bash
npm test
npm test -- --watch  # Watch mode
npm test -- --coverage  # Coverage report
```

### Integration Tests
```bash
npm run test:integration
```

### E2E Tests
```bash
npm run test:e2e
```

## Common Issues & Solutions

### Issue: "Port already in use"

**Solution:** Kill the process using the port
```bash
# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# Mac/Linux
lsof -ti:3000 | xargs kill -9
```

### Issue: "Cannot connect to database"

**Solution:** Ensure PostgreSQL is running
```bash
docker-compose ps  # Check if containers are running
docker-compose up -d postgres  # Start PostgreSQL
```

### Issue: "Prisma Client not generated"

**Solution:** Generate Prisma Client
```bash
cd backend
npx prisma generate
```

### Issue: "AI API errors"

**Solution:** Check your API keys
1. Verify keys in `.env` file
2. Check API quota/limits
3. Test with curl:
```bash
curl https://api.anthropic.com/v1/messages \
  -H "x-api-key: $ANTHROPIC_API_KEY" \
  -H "content-type: application/json"
```

## Environment Variables

### Frontend (.env)
```env
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_WS_URL=ws://localhost:3001
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-google-client-id
```

### Backend (backend/.env)
```env
# Database
DATABASE_URL="postgresql://postgres:password@localhost:5432/omnex"
REDIS_URL="redis://localhost:6379"
MONGODB_URL="mongodb://localhost:27017/omnex"

# JWT
JWT_SECRET="your-jwt-secret-key-min-32-chars"
JWT_REFRESH_SECRET="your-refresh-secret-key-min-32-chars"

# OAuth
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"
GITHUB_CLIENT_ID="your-github-client-id"
GITHUB_CLIENT_SECRET="your-github-client-secret"
LINKEDIN_CLIENT_ID="your-linkedin-client-id"
LINKEDIN_CLIENT_SECRET="your-linkedin-client-secret"
TWITTER_CONSUMER_KEY="your-twitter-consumer-key"
TWITTER_CONSUMER_SECRET="your-twitter-consumer-secret"

# AI Services
ANTHROPIC_API_KEY="sk-ant-..."
OPENAI_API_KEY="sk-..."
GOOGLE_AI_API_KEY="..."

# Frontend URL (for OAuth redirects)
FRONTEND_URL="http://localhost:3000"

# Email (optional)
SMTP_HOST="smtp.gmail.com"
SMTP_PORT="587"
SMTP_USER="your-email@gmail.com"
SMTP_PASS="your-app-password"

# Storage
AWS_REGION="us-east-1"
AWS_ACCESS_KEY_ID="your-access-key"
AWS_SECRET_ACCESS_KEY="your-secret-key"
S3_BUCKET="omnex-uploads"

# Monitoring (optional)
SENTRY_DSN="https://..."
```

## Getting OAuth Credentials

### Google OAuth
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project
3. Enable Google+ API
4. Create OAuth 2.0 credentials
5. Add authorized redirect URI: `http://localhost:3001/api/auth/google/callback`

### GitHub OAuth
1. Go to [GitHub Developer Settings](https://github.com/settings/developers)
2. Create a new OAuth App
3. Set callback URL: `http://localhost:3001/api/auth/github/callback`

### LinkedIn OAuth
1. Go to [LinkedIn Developers](https://www.linkedin.com/developers/apps)
2. Create a new app
3. Add redirect URL: `http://localhost:3001/api/auth/linkedin/callback`

### Twitter/X OAuth
1. Go to [Twitter Developer Portal](https://developer.twitter.com/)
2. Create a new app
3. Set callback URL: `http://localhost:3001/api/auth/twitter/callback`

## Getting AI API Keys

### Anthropic (Claude)
1. Sign up at [Anthropic Console](https://console.anthropic.com/)
2. Create an API key
3. Add to `.env` as `ANTHROPIC_API_KEY`

### OpenAI (GPT-4)
1. Sign up at [OpenAI Platform](https://platform.openai.com/)
2. Create an API key
3. Add to `.env` as `OPENAI_API_KEY`

## Docker Commands

```bash
# Start all services
docker-compose up -d

# Stop all services
docker-compose down

# View logs
docker-compose logs -f

# Restart a service
docker-compose restart postgres

# Rebuild containers
docker-compose up -d --build

# Remove all data (destructive!)
docker-compose down -v
```

## Database Management

### Prisma Studio (Visual DB Editor)
```bash
cd backend
npx prisma studio
```
Opens at `http://localhost:5555`

### Manual Database Access
```bash
# PostgreSQL
docker exec -it omnex-postgres psql -U postgres -d omnex

# Common commands
\dt           # List tables
\d users      # Describe users table
\q            # Quit
```

### Reset Database (Development Only!)
```bash
cd backend
npx prisma migrate reset
npx prisma migrate dev
npm run seed
```

## API Testing

### Using cURL

```bash
# Login
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password"}'

# Get profile (with token)
curl http://localhost:3001/api/profile/me \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Using Postman

1. Import collection from `docs/postman/`
2. Set environment variables
3. Test endpoints

## Deployment

See [docs/deployment/](docs/deployment/) for production deployment guides.

## Resources

- **Documentation**: `/docs`
- **API Docs**: http://localhost:3001/api-docs
- **Prisma Studio**: http://localhost:5555
- **Learning Service**: http://localhost:8001/docs
- **AI Agents**: http://localhost:8002/docs

## Getting Help

- **Documentation**: Check `/docs` folder
- **Issues**: [GitHub Issues](https://github.com/your-org/omnex-platform/issues)
- **Discussions**: [GitHub Discussions](https://github.com/your-org/omnex-platform/discussions)
- **Discord**: [Join our community](https://discord.gg/omnex)

## Next Steps

1. ✅ Complete the onboarding flow
2. ✅ Take the skill assessment
3. ✅ Create or join a team
4. ✅ Try the AI tutor
5. ✅ Participate in a challenge
6. ✅ Explore the marketplace

Happy coding! 🚀
