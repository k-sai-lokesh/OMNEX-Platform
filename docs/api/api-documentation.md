# OMNEX Platform - API Documentation

## Base URLs

- **Development**: `http://localhost:3000/api`
- **Staging**: `https://staging-api.omnex.io/api`
- **Production**: `https://api.omnex.io/api`

## Authentication

All authenticated endpoints require a Bearer token in the Authorization header:

```
Authorization: Bearer <access_token>
```

### Token Refresh

Access tokens expire after 15 minutes. Use the refresh endpoint to get a new token:

```http
POST /auth/refresh
Content-Type: application/json

{
  "refreshToken": "your_refresh_token"
}
```

---

## API Endpoints

## Authentication (`/auth`)

### OAuth Authentication

#### Google Login
```http
GET /auth/google
```
Redirects to Google OAuth consent screen.

#### GitHub Login
```http
GET /auth/github
```
Redirects to GitHub OAuth consent screen.

#### LinkedIn Login
```http
GET /auth/linkedin
```
Redirects to LinkedIn OAuth consent screen.

#### Twitter Login
```http
GET /auth/twitter
```
Redirects to Twitter OAuth consent screen.

### OAuth Callback
```http
GET /auth/{provider}/callback
```
Handles OAuth callback and returns tokens.

**Response**:
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "name": "John Doe",
    "rank": "BEGINNER"
  }
}
```

### Get Current User
```http
GET /auth/me
Authorization: Bearer <token>
```

**Response**:
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "name": "John Doe",
  "avatar": "https://...",
  "rank": "PROFESSIONAL",
  "rankScore": 65,
  "profile": { ... },
  "skills": [ ... ]
}
```

### Logout
```http
POST /auth/logout
Content-Type: application/json

{
  "refreshToken": "your_refresh_token"
}
```

---

## Profile (`/profile`)

### Get Profile
```http
GET /profile/:userId
Authorization: Bearer <token>
```

### Update Profile
```http
PUT /profile
Authorization: Bearer <token>
Content-Type: application/json

{
  "bio": "Passionate developer...",
  "headline": "Full-stack Developer",
  "location": "San Francisco, CA",
  "interests": ["AI", "Web3", "Design"],
  "goals": ["Learn machine learning", "Build a startup"]
}
```

### Onboarding

#### Get Status
```http
GET /profile/onboarding/status
Authorization: Bearer <token>
```

#### Update Step
```http
POST /profile/onboarding/step
Authorization: Bearer <token>
Content-Type: application/json

{
  "step": 1,
  "data": {
    "bio": "...",
    "headline": "..."
  }
}
```

### Skills

#### Submit Assessment
```http
POST /profile/skills/assess
Authorization: Bearer <token>
Content-Type: application/json

{
  "skills": [
    {
      "skillName": "JavaScript",
      "category": "Programming",
      "proficiency": 75,
      "yearsExperience": 3.5
    }
  ]
}
```

#### Get Skills
```http
GET /profile/skills
Authorization: Bearer <token>
```

#### Update Skill
```http
PUT /profile/skills/:skillId
Authorization: Bearer <token>
Content-Type: application/json

{
  "proficiency": 80,
  "yearsExperience": 4
}
```

#### Skill Recommendations
```http
GET /profile/skills/recommendations
Authorization: Bearer <token>
```

### User Ranking
```http
GET /profile/rank
Authorization: Bearer <token>
```

**Response**:
```json
{
  "currentRank": "PROFESSIONAL",
  "score": 65,
  "nextRank": "EXPERT",
  "nextThreshold": 80,
  "progress": 81.25
}
```

### Search Profiles
```http
GET /profile/search?query=developer&rank=PROFESSIONAL&skills=JavaScript,React
Authorization: Bearer <token>
```

---

## Teams (`/teams`)

### Create Team
```http
POST /teams
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Awesome Project Team",
  "description": "Building the next big thing",
  "maxMembers": 8,
  "isPublic": true,
  "tags": ["AI", "Web3"],
  "skillRequirements": [
    {
      "skillName": "Python",
      "minProficiency": 60,
      "required": true
    }
  ]
}
```

### Get Team
```http
GET /teams/:teamId
Authorization: Bearer <token>
```

### Update Team
```http
PUT /teams/:teamId
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Updated Team Name",
  "status": "ACTIVE"
}
```

### Delete Team
```http
DELETE /teams/:teamId
Authorization: Bearer <token>
```

### Members

#### Add Member
```http
POST /teams/:teamId/members
Authorization: Bearer <token>
Content-Type: application/json

{
  "userId": "uuid",
  "role": "MEMBER"
}
```

#### Remove Member
```http
DELETE /teams/:teamId/members/:userId
Authorization: Bearer <token>
```

#### Update Role
```http
PUT /teams/:teamId/members/:userId/role
Authorization: Bearer <token>
Content-Type: application/json

{
  "role": "ADMIN"
}
```

### Team Matching

#### Find Teams for Me
```http
GET /teams/match/for-me
Authorization: Bearer <token>
```

#### Find Members for Team
```http
GET /teams/:teamId/match/members
Authorization: Bearer <token>
```

### Search Teams
```http
GET /teams?status=FORMING&skills=JavaScript,React&page=1&limit=20
Authorization: Bearer <token>
```

---

## Challenges (`/challenges`)

### Create Challenge
```http
POST /challenges
Authorization: Bearer <token>
Content-Type: application/json

{
  "title": "Build an AI Chatbot",
  "description": "Create a chatbot using Claude API...",
  "difficulty": "MEDIUM",
  "tags": ["AI", "NLP"],
  "startDate": "2025-01-01T00:00:00Z",
  "endDate": "2025-02-01T00:00:00Z",
  "maxSubmissions": 100,
  "evaluationCriteria": {
    "functionality": 40,
    "codeQuality": 30,
    "creativity": 30
  },
  "rewards": {
    "winner": { "points": 100, "badge": "AI Master" }
  }
}
```

### Get Challenge
```http
GET /challenges/:challengeId
Authorization: Bearer <token>
```

### Update Challenge
```http
PUT /challenges/:challengeId
Authorization: Bearer <token>
```

### Publish Challenge
```http
POST /challenges/:challengeId/publish
Authorization: Bearer <token>
```

### Submit Solution
```http
POST /challenges/:challengeId/submit
Authorization: Bearer <token>
Content-Type: application/json

{
  "title": "My AI Chatbot Solution",
  "description": "Built using Claude Sonnet 4.5...",
  "submissionUrl": "https://github.com/user/chatbot",
  "repository": "https://github.com/user/chatbot",
  "demo": "https://chatbot-demo.vercel.app",
  "teamId": "uuid" // optional
}
```

### Get Submission
```http
GET /challenges/:challengeId/submissions/:submissionId
Authorization: Bearer <token>
```

### Review Submission (Moderator)
```http
POST /challenges/:challengeId/submissions/:submissionId/review
Authorization: Bearer <token>
Content-Type: application/json

{
  "status": "APPROVED",
  "score": 85,
  "feedback": "Great work! The chatbot is responsive..."
}
```

### List Challenges
```http
GET /challenges?status=ACTIVE&difficulty=MEDIUM&page=1&limit=20
Authorization: Bearer <token>
```

### Leaderboard

#### Challenge Leaderboard
```http
GET /challenges/:challengeId/leaderboard
Authorization: Bearer <token>
```

#### Global Leaderboard
```http
GET /challenges/leaderboard/global?timeframe=30d
Authorization: Bearer <token>
```

### Analytics
```http
GET /challenges/:challengeId/analytics
Authorization: Bearer <token>
```

---

## Learning Service (`/learning`) - Python/FastAPI

### Generate Learning Roadmap
```http
POST /api/learning/roadmap/generate
Content-Type: application/json

{
  "userId": "uuid",
  "currentSkills": [
    {
      "name": "JavaScript",
      "category": "Programming",
      "proficiency": 70,
      "yearsExperience": 3
    }
  ],
  "goals": ["Learn machine learning", "Build AI apps"],
  "interests": ["AI", "Data Science"],
  "availableHoursPerWeek": 10,
  "preferredLearningStyle": "hands-on"
}
```

**Response**:
```json
{
  "success": true,
  "roadmap": {
    "title": "Machine Learning Journey",
    "phases": [ ... ],
    "estimatedHours": 120
  }
}
```

### Chat with AI Tutor
```http
POST /api/learning/tutor/chat
Content-Type: application/json

{
  "userId": "uuid",
  "message": "Can you explain neural networks?",
  "context": {
    "currentTopic": "machine learning",
    "skillLevel": "beginner"
  },
  "conversationHistory": [
    { "role": "user", "content": "I want to learn AI" },
    { "role": "assistant", "content": "Great! Let's start..." }
  ]
}
```

### Skill Gap Analysis
```http
POST /api/learning/analyze/gap
Content-Type: application/json

{
  "userId": "uuid",
  "currentSkills": [ ... ],
  "goals": [ ... ],
  "interests": [ ... ]
}
```

### Content Recommendations
```http
POST /api/learning/recommend/content?skill=Python&currentLevel=50&targetLevel=80
```

### Generate Quiz
```http
POST /api/learning/quiz/generate
Content-Type: application/json

{
  "skill": "JavaScript",
  "difficulty": "intermediate",
  "numQuestions": 10
}
```

### Learning Insights
```http
POST /api/learning/progress/insights
Content-Type: application/json

{
  "userId": "uuid",
  "completedModules": 8,
  "totalModules": 15,
  "weeklyHoursSpent": 12,
  "skillProgress": [
    {
      "name": "Python",
      "startLevel": 40,
      "currentLevel": 65
    }
  ]
}
```

---

## AI Agents (`/agents`) - Python/FastAPI

### Research Assistant
```http
POST /api/agents/research
Content-Type: application/json

{
  "userId": "uuid",
  "query": "What are the latest trends in AI?",
  "researchType": "web",
  "depth": "detailed"
}
```

### Emotion-Aware Chat
```http
POST /api/agents/chat
Content-Type: application/json

{
  "conversationId": "uuid",
  "userId": "uuid",
  "agentType": "general",
  "message": "I'm stuck on this bug and getting frustrated",
  "history": [ ... ]
}
```

**Response includes emotion detection**:
```json
{
  "success": true,
  "reply": "I understand debugging can be frustrating...",
  "emotion": {
    "sentiment": "frustrated",
    "confidence": 0.85,
    "indicators": ["stuck", "frustrated"]
  }
}
```

### Code Review
```http
POST /api/agents/code-review
Content-Type: application/json

{
  "userId": "uuid",
  "code": "function add(a, b) { return a + b }",
  "language": "javascript",
  "context": "Simple addition function"
}
```

### Design Assistant
```http
POST /api/agents/design-assist
Content-Type: application/json

{
  "userId": "uuid",
  "designDescription": "A futuristic gaming chair with RGB lighting",
  "designType": "3d",
  "constraints": ["Budget under $500", "Ergonomic"]
}
```

### Project Planning
```http
POST /api/agents/plan-project
Content-Type: application/json

{
  "userId": "uuid",
  "projectDescription": "Build an e-commerce platform",
  "teamSize": 5,
  "timeline": "3 months",
  "constraints": ["Limited budget", "Mobile-first"]
}
```

### Brainstorming
```http
POST /api/agents/brainstorm
Content-Type: application/json

{
  "userId": "uuid",
  "topic": "Sustainable technology",
  "goal": "Reduce carbon footprint",
  "numIdeas": 10
}
```

---

## Marketplace (`/marketplace`)

### Create Listing
```http
POST /marketplace
Authorization: Bearer <token>
Content-Type: application/json

{
  "type": "PROJECT",
  "title": "AI Chatbot Starter Kit",
  "description": "Complete chatbot template...",
  "price": 49.99,
  "currency": "USD",
  "tags": ["AI", "Chatbot", "Template"],
  "metadata": {
    "tech": ["Node.js", "OpenAI"],
    "license": "MIT"
  }
}
```

### Get Listing
```http
GET /marketplace/:listingId
```

### Update Listing
```http
PUT /marketplace/:listingId
Authorization: Bearer <token>
```

### Delete Listing
```http
DELETE /marketplace/:listingId
Authorization: Bearer <token>
```

### Publish Listing
```http
POST /marketplace/:listingId/publish
Authorization: Bearer <token>
```

### Search Marketplace
```http
GET /marketplace?type=JOB&tags=AI,Python&minPrice=0&maxPrice=1000&page=1&limit=20
```

### Reviews

#### Add Review
```http
POST /marketplace/:listingId/reviews
Authorization: Bearer <token>
Content-Type: application/json

{
  "rating": 5,
  "comment": "Excellent product!"
}
```

#### Update Review
```http
PUT /marketplace/:listingId/reviews/:reviewId
Authorization: Bearer <token>
```

#### Delete Review
```http
DELETE /marketplace/:listingId/reviews/:reviewId
Authorization: Bearer <token>
```

### Job Board
```http
GET /marketplace/jobs/all?skills=Python,AI&location=Remote&remote=true
```

### Component Library
```http
GET /marketplace/components/all?category=ui&framework=react
```

### Partnership Matching
```http
GET /marketplace/partnerships/match
Authorization: Bearer <token>
```

---

## Error Responses

All errors follow this format:

```json
{
  "error": "Error message",
  "code": "ERROR_CODE",
  "details": { ... }
}
```

### Common Status Codes

- `200 OK` - Success
- `201 Created` - Resource created
- `400 Bad Request` - Invalid input
- `401 Unauthorized` - Authentication required
- `403 Forbidden` - Insufficient permissions
- `404 Not Found` - Resource not found
- `429 Too Many Requests` - Rate limit exceeded
- `500 Internal Server Error` - Server error

---

## Rate Limiting

- **Anonymous**: 100 requests/hour
- **Authenticated**: 1000 requests/hour
- **Premium**: 10,000 requests/hour

Rate limit headers:
```
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1640000000
```

---

## Pagination

Paginated endpoints return:

```json
{
  "data": [ ... ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "pages": 5
  }
}
```

---

## WebSocket Events

Connect to: `wss://api.omnex.io/ws`

### Authentication
```json
{
  "type": "authenticate",
  "token": "your_access_token"
}
```

### Events

#### New Notification
```json
{
  "type": "notification",
  "data": {
    "id": "uuid",
    "title": "New team member",
    "message": "John joined your team"
  }
}
```

#### Team Message
```json
{
  "type": "team_message",
  "data": {
    "teamId": "uuid",
    "userId": "uuid",
    "message": "Hello team!"
  }
}
```

#### Presence Update
```json
{
  "type": "presence",
  "data": {
    "userId": "uuid",
    "status": "online"
  }
}
```

---

*For detailed examples and interactive testing, visit our API playground at `https://api.omnex.io/docs`*
