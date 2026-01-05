# AI Learning Service - Python FastAPI
# Personalized learning paths and AI tutor

from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from datetime import datetime
import os
from anthropic import Anthropic

app = FastAPI(title="OMNEX Learning Service")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# AI Client (Claude Sonnet 4.5)
anthropic_client = Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))

# ============================================
# Data Models
# ============================================

class UserSkill(BaseModel):
    name: str
    category: str
    proficiency: int
    yearsExperience: Optional[float] = None

class LearningGoal(BaseModel):
    title: str
    description: Optional[str] = None
    targetSkills: List[str]
    timeframe: Optional[str] = None

class RoadmapRequest(BaseModel):
    userId: str
    currentSkills: List[UserSkill]
    goals: List[str]
    interests: List[str]
    availableHoursPerWeek: int = 10
    preferredLearningStyle: Optional[str] = None

class LearningModule(BaseModel):
    title: str
    description: str
    content: Dict[str, Any]
    duration: int  # minutes
    resources: List[Dict[str, str]]
    exercises: List[Dict[str, Any]]
    order: int

class TutorSession(BaseModel):
    userId: str
    message: str
    context: Optional[Dict[str, Any]] = None
    conversationHistory: List[Dict[str, str]] = []

# ============================================
# AI Roadmap Generation
# ============================================

@app.post("/api/learning/roadmap/generate")
async def generate_learning_roadmap(request: RoadmapRequest):
    """
    Generate a personalized learning roadmap using Claude Sonnet 4.5
    """
    try:
        # Build prompt for AI
        skills_summary = "\n".join([
            f"- {skill.name} ({skill.category}): Proficiency {skill.proficiency}/100, "
            f"{skill.yearsExperience or 0} years experience"
            for skill in request.currentSkills
        ])

        goals_summary = "\n".join([f"- {goal}" for goal in request.goals])
        interests_summary = "\n".join([f"- {interest}" for interest in request.interests])

        prompt = f"""You are an expert learning advisor creating a personalized learning roadmap.

User Profile:
- Available time: {request.availableHoursPerWeek} hours per week
- Learning style: {request.preferredLearningStyle or 'Not specified'}

Current Skills:
{skills_summary}

Learning Goals:
{goals_summary}

Interests:
{interests_summary}

Create a comprehensive, personalized learning roadmap that:
1. Assesses the skill gap between current abilities and goals
2. Prioritizes learning objectives based on goals and interests
3. Structures content into progressive modules (beginner → advanced)
4. Estimates time commitments for each module
5. Recommends specific resources, courses, and projects
6. Includes practical exercises and milestones
7. Adapts to available weekly time

Return a structured JSON roadmap with this format:
{{
    "title": "Personalized Learning Path Title",
    "description": "Overview of the learning journey",
    "difficulty": "beginner|intermediate|advanced",
    "estimatedHours": 0,
    "targetSkills": ["skill1", "skill2"],
    "phases": [
        {{
            "phase": 1,
            "title": "Foundation Phase",
            "description": "Build core fundamentals",
            "modules": [
                {{
                    "title": "Module Title",
                    "description": "What you'll learn",
                    "duration": 120,
                    "topics": ["topic1", "topic2"],
                    "resources": [
                        {{
                            "type": "course|video|article|book|project",
                            "title": "Resource Title",
                            "url": "https://...",
                            "provider": "Platform name",
                            "isPaid": false
                        }}
                    ],
                    "exercises": [
                        {{
                            "title": "Exercise title",
                            "description": "What to build/practice",
                            "difficulty": "easy|medium|hard"
                        }}
                    ],
                    "learningObjectives": ["objective1", "objective2"],
                    "prerequisites": []
                }}
            ]
        }}
    ],
    "milestones": [
        {{
            "title": "Milestone name",
            "description": "Achievement description",
            "atPhase": 1
        }}
    ],
    "recommendedProjects": [
        {{
            "title": "Project title",
            "description": "Build something practical",
            "skills": ["skill1", "skill2"],
            "difficulty": "easy|medium|hard"
        }}
    ]
}}"""

        # Call Claude API
        message = anthropic_client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=8096,
            messages=[
                {"role": "user", "content": prompt}
            ]
        )

        # Parse response
        import json
        roadmap_data = json.loads(message.content[0].text)

        return {
            "success": True,
            "roadmap": roadmap_data,
            "generatedAt": datetime.now().isoformat(),
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to generate roadmap: {str(e)}")


# ============================================
# AI Tutor Conversations
# ============================================

@app.post("/api/learning/tutor/chat")
async def chat_with_tutor(session: TutorSession):
    """
    Interactive AI tutor powered by Claude Sonnet 4.5
    """
    try:
        # Build conversation context
        system_prompt = """You are OMNEX Tutor - an expert, patient, and encouraging learning assistant.

Your role:
- Explain concepts clearly with examples and analogies
- Adapt explanations to the learner's level
- Ask probing questions to check understanding
- Provide code examples when relevant
- Suggest practice exercises
- Encourage and motivate learners
- Break down complex topics into digestible parts
- Use the Socratic method to guide discovery

Guidelines:
- Be conversational and friendly
- Use markdown formatting for code and structure
- Provide step-by-step explanations
- Acknowledge when you don't know something
- Reference reliable learning resources
- Celebrate progress and learning milestones"""

        # Add context if available
        if session.context:
            system_prompt += f"\n\nCurrent Learning Context:\n{json.dumps(session.context, indent=2)}"

        # Build message history
        messages = []
        for msg in session.conversationHistory[-10:]:  # Last 10 messages for context
            messages.append({
                "role": msg["role"],
                "content": msg["content"]
            })
        
        messages.append({
            "role": "user",
            "content": session.message
        })

        # Call Claude API
        response = anthropic_client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=2048,
            system=system_prompt,
            messages=messages
        )

        reply = response.content[0].text

        return {
            "success": True,
            "reply": reply,
            "conversationId": session.userId,
            "timestamp": datetime.now().isoformat(),
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Tutor chat failed: {str(e)}")


# ============================================
# Skill Gap Analysis
# ============================================

@app.post("/api/learning/analyze/gap")
async def analyze_skill_gap(request: RoadmapRequest):
    """
    Analyze the gap between current skills and target goals
    """
    try:
        skills_text = ", ".join([skill.name for skill in request.currentSkills])
        goals_text = ", ".join(request.goals)

        prompt = f"""Analyze the skill gap for this learner:

Current Skills: {skills_text}
Target Goals: {goals_text}

Provide a detailed analysis in JSON format:
{{
    "skillGap": {{
        "missingSkills": ["skill1", "skill2"],
        "skillsToImprove": [
            {{"skill": "name", "currentLevel": 40, "targetLevel": 80}}
        ],
        "estimatedTimeToGoal": "X months",
        "difficulty": "easy|medium|hard"
    }},
    "recommendations": [
        {{
            "priority": "high|medium|low",
            "skill": "skill name",
            "reason": "why this skill is important",
            "suggestedPath": "brief learning approach"
        }}
    ],
    "quickWins": [
        "Skills that can be learned quickly to show progress"
    ]
}}"""

        message = anthropic_client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=2048,
            messages=[{"role": "user", "content": prompt}]
        )

        import json
        analysis = json.loads(message.content[0].text)

        return {
            "success": True,
            "analysis": analysis,
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gap analysis failed: {str(e)}")


# ============================================
# Content Recommendation
# ============================================

@app.post("/api/learning/recommend/content")
async def recommend_learning_content(
    skill: str,
    currentLevel: int,
    targetLevel: int,
    contentType: Optional[str] = None
):
    """
    Recommend specific learning resources for a skill
    """
    try:
        prompt = f"""Recommend high-quality learning resources for:

Skill: {skill}
Current Level: {currentLevel}/100
Target Level: {targetLevel}/100
Preferred Content Type: {contentType or 'Any'}

Provide 10 specific, real resources in JSON format:
{{
    "resources": [
        {{
            "title": "Resource Title",
            "type": "course|video|article|book|tutorial|documentation",
            "provider": "Platform/Author name",
            "url": "Actual URL if known, or search term",
            "difficulty": "beginner|intermediate|advanced",
            "estimatedHours": 0,
            "isPaid": true/false,
            "rating": 0.0,
            "description": "What you'll learn",
            "prerequisites": []
        }}
    ]
}}

Focus on:
- High-quality, well-reviewed resources
- Mix of free and paid options
- Progressive difficulty
- Hands-on practice opportunities
- Updated/current content"""

        message = anthropic_client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=2048,
            messages=[{"role": "user", "content": prompt}]
        )

        import json
        recommendations = json.loads(message.content[0].text)

        return {
            "success": True,
            "skill": skill,
            "recommendations": recommendations["resources"],
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Content recommendation failed: {str(e)}")


# ============================================
# Quiz & Assessment Generation
# ============================================

@app.post("/api/learning/quiz/generate")
async def generate_assessment_quiz(skill: str, difficulty: str, numQuestions: int = 10):
    """
    Generate an assessment quiz for a specific skill
    """
    try:
        prompt = f"""Create a {difficulty} level assessment quiz for: {skill}

Generate {numQuestions} multiple-choice questions in JSON format:
{{
    "quiz": {{
        "title": "Quiz Title",
        "skill": "{skill}",
        "difficulty": "{difficulty}",
        "timeLimit": 0,
        "questions": [
            {{
                "id": 1,
                "question": "Question text",
                "options": ["A) Option 1", "B) Option 2", "C) Option 3", "D) Option 4"],
                "correctAnswer": "A",
                "explanation": "Why this is correct",
                "points": 10
            }}
        ]
    }}
}}

Requirements:
- Questions should test practical understanding
- Include code snippets if applicable
- Mix of conceptual and application questions
- Clear, unambiguous options
- Detailed explanations for learning"""

        message = anthropic_client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=4096,
            messages=[{"role": "user", "content": prompt}]
        )

        import json
        quiz_data = json.loads(message.content[0].text)

        return {
            "success": True,
            "quiz": quiz_data["quiz"],
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Quiz generation failed: {str(e)}")


# ============================================
# Progress Tracking & Insights
# ============================================

@app.post("/api/learning/progress/insights")
async def get_learning_insights(
    userId: str,
    completedModules: int,
    totalModules: int,
    weeklyHoursSpent: float,
    skillProgress: List[Dict[str, Any]]
):
    """
    Generate personalized learning insights and recommendations
    """
    try:
        progress_pct = (completedModules / totalModules * 100) if totalModules > 0 else 0
        
        skills_text = "\n".join([
            f"- {s['name']}: {s['startLevel']} → {s['currentLevel']}/100"
            for s in skillProgress
        ])

        prompt = f"""Analyze this learner's progress and provide insights:

Overall Progress: {completedModules}/{totalModules} modules ({progress_pct:.1f}%)
Weekly Study Time: {weeklyHoursSpent} hours

Skill Progress:
{skills_text}

Provide insights in JSON format:
{{
    "summary": "Overall progress summary",
    "strengths": ["area1", "area2"],
    "areasForImprovement": ["area1", "area2"],
    "motivation": "Encouraging message",
    "recommendations": [
        {{
            "type": "pacing|focus|resource|break",
            "suggestion": "Specific actionable advice",
            "reason": "Why this helps"
        }}
    ],
    "nextSteps": ["step1", "step2"],
    "estimatedTimeToGoal": "X weeks/months",
    "consistencyScore": 0-100
}}"""

        message = anthropic_client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=1024,
            messages=[{"role": "user", "content": prompt}]
        )

        import json
        insights = json.loads(message.content[0].text)

        return {
            "success": True,
            "insights": insights,
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Insights generation failed: {str(e)}")


# ============================================
# Health Check
# ============================================

@app.get("/health")
async def health_check():
    return {"status": "healthy", "service": "learning", "model": "claude-sonnet-4-20250514"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
