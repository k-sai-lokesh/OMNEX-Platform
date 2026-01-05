# AI Agent Framework - Multi-Agent System
# Emotion-aware AI partner for research, design, and collaboration

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional, Dict, Any, Literal
from datetime import datetime
import os
import json
from anthropic import Anthropic
import openai

app = FastAPI(title="OMNEX AI Agent Framework")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# AI Clients
anthropic_client = Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))
openai.api_key = os.getenv("OPENAI_API_KEY")

# ============================================
# Data Models
# ============================================

class EmotionContext(BaseModel):
    sentiment: Literal["positive", "neutral", "negative", "frustrated", "excited", "confused"]
    confidence: float
    indicators: List[str]

class AgentMessage(BaseModel):
    conversationId: str
    userId: str
    agentType: Literal["research", "design", "code", "emotion", "general"]
    message: str
    context: Optional[Dict[str, Any]] = None
    history: List[Dict[str, str]] = []

class ResearchRequest(BaseModel):
    userId: str
    query: str
    researchType: Literal["web", "papers", "code", "general"]
    depth: Literal["quick", "detailed", "comprehensive"] = "detailed"

class CodeReviewRequest(BaseModel):
    userId: str
    code: str
    language: str
    context: Optional[str] = None

class DesignAssistRequest(BaseModel):
    userId: str
    designDescription: str
    designType: Literal["3d", "ui", "architecture", "general"]
    constraints: Optional[List[str]] = None

# ============================================
# Emotion Detection
# ============================================

async def detect_emotion(text: str, history: List[Dict[str, str]]) -> EmotionContext:
    """
    Analyze user's emotional state from their message
    """
    try:
        # Build context from recent history
        recent_context = "\n".join([
            f"{msg['role']}: {msg['content'][:100]}"
            for msg in history[-5:]
        ])

        prompt = f"""Analyze the emotional tone and sentiment of this user message in context.

Recent conversation:
{recent_context}

Current message:
"{text}"

Detect:
1. Overall sentiment (positive/neutral/negative/frustrated/excited/confused)
2. Confidence level (0.0-1.0)
3. Emotional indicators (words, phrases, patterns)

Return JSON:
{{
    "sentiment": "positive|neutral|negative|frustrated|excited|confused",
    "confidence": 0.0-1.0,
    "indicators": ["indicator1", "indicator2"],
    "needs": ["what the user might need based on emotion"]
}}"""

        response = anthropic_client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=512,
            messages=[{"role": "user", "content": prompt}]
        )

        emotion_data = json.loads(response.content[0].text)
        
        return EmotionContext(
            sentiment=emotion_data["sentiment"],
            confidence=emotion_data["confidence"],
            indicators=emotion_data["indicators"]
        )

    except Exception as e:
        # Default to neutral if detection fails
        return EmotionContext(
            sentiment="neutral",
            confidence=0.5,
            indicators=[]
        )

# ============================================
# Research Assistant Agent
# ============================================

@app.post("/api/agents/research")
async def research_assistant(request: ResearchRequest):
    """
    AI-powered research assistant for gathering information
    """
    try:
        system_prompt = """You are a brilliant research assistant helping users find information.

Your capabilities:
- Synthesize information from multiple sources
- Provide accurate, well-sourced answers
- Structure research findings clearly
- Suggest further reading and exploration
- Identify knowledge gaps and uncertainties

Guidelines:
- Be thorough and accurate
- Cite sources when possible (even if hypothetical)
- Organize information logically
- Highlight key findings
- Suggest related topics
- Acknowledge limitations"""

        if request.researchType == "papers":
            system_prompt += "\n\nFocus on academic papers, research findings, and scholarly sources."
        elif request.researchType == "code":
            system_prompt += "\n\nFocus on code examples, libraries, frameworks, and technical implementations."
        elif request.researchType == "web":
            system_prompt += "\n\nFocus on practical information, tutorials, and real-world applications."

        prompt = f"""Research Query: {request.query}
Research Depth: {request.depth}

Provide a comprehensive research response with:
1. Executive Summary
2. Key Findings
3. Detailed Information
4. Sources/References (where applicable)
5. Related Topics
6. Suggested Next Steps"""

        response = anthropic_client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=4096 if request.depth == "comprehensive" else 2048,
            system=system_prompt,
            messages=[{"role": "user", "content": prompt}]
        )

        return {
            "success": True,
            "research": response.content[0].text,
            "query": request.query,
            "type": request.researchType,
            "timestamp": datetime.now().isoformat(),
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Research failed: {str(e)}")

# ============================================
# Emotion-Aware Conversational Agent
# ============================================

@app.post("/api/agents/chat")
async def emotion_aware_chat(message: AgentMessage):
    """
    Emotion-aware AI partner that adapts to user's emotional state
    """
    try:
        # Detect emotion
        emotion = await detect_emotion(message.message, message.history)

        # Build emotion-aware system prompt
        system_prompt = """You are OMNEX AI Partner - an emotionally intelligent assistant.

You adapt your responses based on the user's emotional state:
- FRUSTRATED: Be patient, offer step-by-step help, simplify explanations
- EXCITED: Match enthusiasm, celebrate progress, encourage exploration
- CONFUSED: Clarify concepts, use analogies, ask clarifying questions
- NEGATIVE: Be supportive, acknowledge challenges, offer solutions
- POSITIVE: Be encouraging, build on momentum
- NEUTRAL: Be helpful and clear

Your capabilities:
- Project planning and organization
- Technical problem-solving
- Creative brainstorming
- Research assistance
- Learning support
- Emotional support and motivation

Always:
- Acknowledge the user's emotional state implicitly
- Adapt tone and approach accordingly
- Be helpful, empathetic, and constructive
- Provide actionable advice"""

        # Add emotion context
        system_prompt += f"\n\nCurrent user emotion: {emotion.sentiment} (confidence: {emotion.confidence:.2f})"

        if message.context:
            system_prompt += f"\n\nContext: {json.dumps(message.context)}"

        # Build messages
        messages = []
        for msg in message.history[-10:]:
            messages.append({
                "role": msg["role"],
                "content": msg["content"]
            })
        
        messages.append({
            "role": "user",
            "content": message.message
        })

        response = anthropic_client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=2048,
            system=system_prompt,
            messages=messages
        )

        return {
            "success": True,
            "reply": response.content[0].text,
            "emotion": emotion.dict(),
            "conversationId": message.conversationId,
            "timestamp": datetime.now().isoformat(),
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Chat failed: {str(e)}")

# ============================================
# Code Review Agent
# ============================================

@app.post("/api/agents/code-review")
async def code_review_agent(request: CodeReviewRequest):
    """
    AI-powered code review assistant
    """
    try:
        prompt = f"""Review this {request.language} code:

```{request.language}
{request.code}
```

{f"Context: {request.context}" if request.context else ""}

Provide a comprehensive code review with:

1. **Overall Assessment** (1-2 sentences)

2. **Strengths**
   - What's done well
   - Good practices used

3. **Issues & Improvements**
   - Bugs or errors
   - Performance concerns
   - Security issues
   - Code quality problems
   - Best practice violations

4. **Suggested Refactoring** (with code examples)

5. **Best Practices**
   - Language-specific recommendations
   - Design pattern suggestions

6. **Testing Suggestions**
   - What to test
   - Edge cases to consider

Use markdown formatting. Be constructive and educational."""

        response = anthropic_client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=3072,
            messages=[{"role": "user", "content": prompt}]
        )

        return {
            "success": True,
            "review": response.content[0].text,
            "language": request.language,
            "timestamp": datetime.now().isoformat(),
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Code review failed: {str(e)}")

# ============================================
# Design Assistant Agent
# ============================================

@app.post("/api/agents/design-assist")
async def design_assistant(request: DesignAssistRequest):
    """
    AI-powered design assistant for 3D, UI, and architecture
    """
    try:
        system_prompt = """You are an expert design assistant specializing in:
- 3D modeling and CAD design
- UI/UX design
- System architecture
- Design patterns and principles

Provide creative, practical, and technically sound design advice."""

        constraints_text = ""
        if request.constraints:
            constraints_text = f"\n\nConstraints:\n" + "\n".join([f"- {c}" for c in request.constraints])

        prompt = f"""Design Request ({request.designType}):
{request.designDescription}
{constraints_text}

Provide:
1. **Design Approach**: Overall strategy
2. **Key Components**: What to build/design
3. **Technical Specifications**: Dimensions, materials, tech stack, etc.
4. **Implementation Steps**: How to create this
5. **Considerations**: Potential challenges and solutions
6. **Tools & Resources**: Recommended software/libraries
7. **Best Practices**: Industry standards to follow

For 3D designs, include:
- Geometry and topology suggestions
- Material properties
- Physics considerations
- Optimization techniques"""

        response = anthropic_client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=3072,
            system=system_prompt,
            messages=[{"role": "user", "content": prompt}]
        )

        return {
            "success": True,
            "designGuidance": response.content[0].text,
            "designType": request.designType,
            "timestamp": datetime.now().isoformat(),
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Design assistance failed: {str(e)}")

# ============================================
# Project Planning Agent
# ============================================

@app.post("/api/agents/plan-project")
async def project_planning_agent(
    userId: str,
    projectDescription: str,
    teamSize: int,
    timeline: str,
    constraints: Optional[List[str]] = None
):
    """
    AI agent for project planning and organization
    """
    try:
        constraints_text = ""
        if constraints:
            constraints_text = f"\n\nConstraints:\n" + "\n".join([f"- {c}" for c in constraints])

        prompt = f"""Create a comprehensive project plan:

Project: {projectDescription}
Team Size: {teamSize} members
Timeline: {timeline}
{constraints_text}

Provide a structured project plan in JSON format:
{{
    "projectName": "Suggested name",
    "overview": "Executive summary",
    "phases": [
        {{
            "phase": 1,
            "name": "Phase name",
            "duration": "X weeks",
            "objectives": ["obj1", "obj2"],
            "deliverables": ["deliverable1"],
            "tasks": [
                {{
                    "task": "Task name",
                    "assignedTo": "role",
                    "estimatedHours": 0,
                    "dependencies": []
                }}
            ]
        }}
    ],
    "roles": [
        {{
            "role": "Role name",
            "responsibilities": ["resp1", "resp2"],
            "skills": ["skill1", "skill2"]
        }}
    ],
    "milestones": [
        {{
            "milestone": "Milestone name",
            "phase": 1,
            "date": "Week X"
        }}
    ],
    "risks": [
        {{
            "risk": "Risk description",
            "impact": "high|medium|low",
            "mitigation": "How to address"
        }}
    ],
    "resources": {{
        "tools": ["tool1", "tool2"],
        "technologies": ["tech1", "tech2"],
        "budget": "Estimated budget considerations"
    }}
}}"""

        response = anthropic_client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=4096,
            messages=[{"role": "user", "content": prompt}]
        )

        project_plan = json.loads(response.content[0].text)

        return {
            "success": True,
            "projectPlan": project_plan,
            "timestamp": datetime.now().isoformat(),
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Project planning failed: {str(e)}")

# ============================================
# Brainstorming Agent
# ============================================

@app.post("/api/agents/brainstorm")
async def brainstorming_agent(
    userId: str,
    topic: str,
    goal: str,
    numIdeas: int = 10
):
    """
    Creative brainstorming assistant
    """
    try:
        prompt = f"""Brainstorm creative ideas for:

Topic: {topic}
Goal: {goal}
Number of ideas: {numIdeas}

Generate diverse, creative, and practical ideas. For each idea provide:
1. Idea name
2. Description
3. Unique value proposition
4. Feasibility (1-10)
5. Innovation level (1-10)
6. Implementation complexity (low/medium/high)

Return as JSON array:
[
    {{
        "id": 1,
        "name": "Idea name",
        "description": "Detailed description",
        "valueProposition": "Why it's valuable",
        "feasibility": 8,
        "innovation": 7,
        "complexity": "medium",
        "nextSteps": ["step1", "step2"]
    }}
]

Make ideas practical yet innovative."""

        response = anthropic_client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=3072,
            messages=[{"role": "user", "content": prompt}]
        )

        ideas = json.loads(response.content[0].text)

        return {
            "success": True,
            "ideas": ideas,
            "topic": topic,
            "timestamp": datetime.now().isoformat(),
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Brainstorming failed: {str(e)}")

# ============================================
# Health Check
# ============================================

@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "ai-agents",
        "agents": [
            "research", "emotion-aware", "code-review",
            "design", "project-planning", "brainstorming"
        ],
        "model": "claude-sonnet-4-20250514"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8002)
