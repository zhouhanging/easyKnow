import os
import uuid
import json
import asyncio
from pathlib import Path
from typing import List, Optional
from datetime import datetime

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
import uvicorn

# Import services
from services.file_parser import FileParser
from services.vector_store import VectorStore
from services.ai_explainer import AIExplainer
from services.route_generator import RouteGenerator

# Initialize FastAPI app
app = FastAPI(title="easyKnow API", version="1.0.0")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize services
file_parser = FileParser()
vector_store = VectorStore()
ai_explainer = AIExplainer()
route_generator = RouteGenerator()

# Data storage path
DATA_DIR = Path("data")
DATA_DIR.mkdir(exist_ok=True)
USERS_DIR = DATA_DIR / "users"
USERS_DIR.mkdir(exist_ok=True)
MATERIALS_DIR = DATA_DIR / "materials"
MATERIALS_DIR.mkdir(exist_ok=True)


# ============== Pydantic Models ==============

class UserProfile(BaseModel):
    user_id: str
    age: Optional[int] = None
    level: Optional[str] = None  # "zero", "basic", "experienced"
    test_score: Optional[int] = None


class ExplanationRequest(BaseModel):
    material_id: str
    knowledge_point: Optional[str] = None
    format: str = "paragraph"  # "paragraph" or "bullet"


class RouteRequest(BaseModel):
    material_id: str
    available_time: int = 60  # minutes
    difficulty: str = "medium"  # "easy", "medium", "hard"


class FeedbackRequest(BaseModel):
    material_id: str
    feedback_type: str  # "understandable", "practical", "clear"
    explanation_mode: str
    route_id: Optional[str] = None


class Question(BaseModel):
    question_id: str
    question: str
    options: List[str]
    answer: str


# ============== API Routes ==============

@app.get("/")
async def root():
    return {"message": "easyKnow API is running", "version": "1.0.0"}


@app.get("/health")
async def health_check():
    return {"status": "healthy"}


# ---------- Module 1: File Upload & Parsing ----------

@app.post("/api/upload")
async def upload_file(file: UploadFile = File(...)):
    """Upload a single file and parse it."""
    try:
        # Validate file extension
        allowed_extensions = {".pdf", ".docx", ".doc", ".epub", ".txt", ".pptx", ".ppt"}
        file_ext = Path(file.filename).suffix.lower()
        
        if file_ext not in allowed_extensions:
            raise HTTPException(
                status_code=400,
                detail=f"不支持的文件格式。支持的格式：{', '.join(allowed_extensions)}"
            )
        
        # Check file size (max 50MB)
        content = await file.read()
        if len(content) > 50 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="文件体积过大，最大支持50MB")
        
        # Generate material ID
        material_id = str(uuid.uuid4())
        file_path = MATERIALS_DIR / f"{material_id}{file_ext}"
        
        # Save file
        with open(file_path, "wb") as f:
            f.write(content)
        
        # Parse file
        parse_result = await file_parser.parse(file_path, file_ext)
        
        # Store material metadata
        material_data = {
            "material_id": material_id,
            "filename": file.filename,
            "file_type": file_ext,
            "upload_time": datetime.now().isoformat(),
            "file_size": len(content),
            "text_length": len(parse_result["text"]),
            "topics": parse_result["topics"],
            "domain": parse_result["domain"],
            "status": "parsed"
        }
        
        with open(MATERIALS_DIR / f"{material_id}.json", "w", encoding="utf-8") as f:
            json.dump(material_data, f, ensure_ascii=False, indent=2)
        
        return {
            "success": True,
            "material_id": material_id,
            "filename": file.filename,
            "preview": parse_result["preview"],
            "topics": parse_result["topics"],
            "domain": parse_result["domain"],
            "text_length": len(parse_result["text"])
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/upload/batch")
async def upload_files(files: List[UploadFile] = File(...)):
    """Upload multiple files."""
    results = []
    errors = []
    
    for file in files:
        try:
            result = await upload_file(file)
            results.append(result)
        except HTTPException as e:
            errors.append({"filename": file.filename, "error": e.detail})
        except Exception as e:
            errors.append({"filename": file.filename, "error": str(e)})
    
    return {
        "success_count": len(results),
        "error_count": len(errors),
        "results": results,
        "errors": errors
    }


# ---------- Module 2: AI Understanding & Vector Storage ----------

@app.post("/api/materials/{material_id}/process")
async def process_material(material_id: str):
    """Process material: split knowledge points and store in vector DB."""
    try:
        material_file = MATERIALS_DIR / f"{material_id}.json"
        if not material_file.exists():
            raise HTTPException(status_code=404, detail="资料不存在")
        
        with open(material_file, "r", encoding="utf-8") as f:
            material = json.load(f)
        
        # Get original file path
        file_ext = material["file_type"]
        file_path = MATERIALS_DIR / f"{material_id}{file_ext}"
        
        # Re-parse if needed
        parse_result = await file_parser.parse(file_path, file_ext)
        
        # Process knowledge points with AI
        knowledge_points = await ai_explainer.split_knowledge_points(
            parse_result["text"],
            material.get("domain", "general")
        )
        
        # Store in vector database
        await vector_store.add_material(material_id, knowledge_points)
        
        # Update material status
        material["status"] = "processed"
        material["knowledge_points_count"] = len(knowledge_points)
        material["processed_time"] = datetime.now().isoformat()
        
        with open(material_file, "w", encoding="utf-8") as f:
            json.dump(material, f, ensure_ascii=False, indent=2)
        
        return {
            "success": True,
            "material_id": material_id,
            "knowledge_points_count": len(knowledge_points),
            "knowledge_points": knowledge_points[:5]  # Return first 5 as preview
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/materials/{material_id}")
async def get_material(material_id: str):
    """Get material information."""
    try:
        material_file = MATERIALS_DIR / f"{material_id}.json"
        if not material_file.exists():
            raise HTTPException(status_code=404, detail="资料不存在")
        
        with open(material_file, "r", encoding="utf-8") as f:
            material = json.load(f)
        
        return material
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/materials")
async def list_materials():
    """List all materials."""
    try:
        materials = []
        for file in MATERIALS_DIR.glob("*.json"):
            with open(file, "r", encoding="utf-8") as f:
                material = json.load(f)
                materials.append(material)
        
        # Sort by upload time (newest first)
        materials.sort(key=lambda x: x.get("upload_time", ""), reverse=True)
        
        return {"materials": materials}
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ---------- Module 3: AI Explanation ----------

@app.post("/api/explain")
async def explain_material(request: ExplanationRequest):
    """Generate explanation for material or knowledge point."""
    try:
        # Get user profile for explanation mode
        user_profile = get_user_profile_from_request()
        explanation_mode = get_explanation_mode(user_profile)
        
        # Get material
        material_file = MATERIALS_DIR / f"{request.material_id}.json"
        if not material_file.exists():
            raise HTTPException(status_code=404, detail="资料不存在")
        
        with open(material_file, "r", encoding="utf-8") as f:
            material = json.load(f)
        
        # Search relevant knowledge points
        relevant_points = []
        if request.knowledge_point:
            relevant_points = await vector_store.search(
                request.material_id,
                request.knowledge_point,
                top_k=5
            )
        
        # Generate explanation
        explanation = await ai_explainer.explain(
            material_id=request.material_id,
            text=material.get("text", ""),
            knowledge_points=relevant_points,
            target_point=request.knowledge_point,
            format=request.format,
            mode=explanation_mode
        )
        
        return {
            "success": True,
            "explanation": explanation,
            "format": request.format,
            "mode": explanation_mode,
            "target_point": request.knowledge_point
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def get_user_profile_from_request() -> UserProfile:
    """Get user profile from request headers or default."""
    # In a real app, this would get the authenticated user's profile
    return UserProfile(user_id="default", age=25)


def get_explanation_mode(user: UserProfile) -> str:
    """Determine explanation mode based on user age/profile."""
    age = user.age if user.age else 25  # Default to 25 if not specified
    
    if age < 11:
        return "ultra_simple"  # 超简洁讲解
    elif age < 18:
        return "simple"  # 通俗讲解
    elif age < 45:
        return "concise"  # 精炼讲解
    elif age <= 60:
        return "simple"  # 通俗讲解
    else:
        return "simple"  # 通俗讲解


# ---------- Module 4: Learning Route Generation ----------

@app.post("/api/route/generate")
async def generate_route(request: RouteRequest):
    """Generate learning route for material."""
    try:
        # Get material
        material_file = MATERIALS_DIR / f"{request.material_id}.json"
        if not material_file.exists():
            raise HTTPException(status_code=404, detail="资料不存在")
        
        with open(material_file, "r", encoding="utf-8") as f:
            material = json.load(f)
        
        # Get user profile
        user_profile = get_user_profile_from_request()
        
        # Generate route
        route = await route_generator.generate(
            material_id=request.material_id,
            material_title=material.get("filename", "未知资料"),
            topics=material.get("topics", []),
            available_time=request.available_time,
            difficulty=request.difficulty,
            user_level=user_profile.level or "basic"
        )
        
        # Save route
        route_id = str(uuid.uuid4())
        route_data = {
            "route_id": route_id,
            "material_id": request.material_id,
            "created_time": datetime.now().isoformat(),
            "route": route
        }
        
        with open(DATA_DIR / "routes" / f"{route_id}.json", "w", encoding="utf-8") as f:
            json.dump(route_data, f, ensure_ascii=False, indent=2)
        
        return {
            "success": True,
            "route_id": route_id,
            "route": route
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/route/{route_id}")
async def get_route(route_id: str):
    """Get learning route by ID."""
    try:
        route_file = DATA_DIR / "routes" / f"{route_id}.json"
        if not route_file.exists():
            raise HTTPException(status_code=404, detail="路线不存在")
        
        with open(route_file, "r", encoding="utf-8") as f:
            route_data = json.load(f)
        
        return route_data
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ---------- Module 5: User Ability Test ----------

@app.get("/api/test/questions")
async def get_test_questions():
    """Get ability test questions."""
    questions = [
        Question(
            question_id="q1",
            question="你之前学习过相关内容吗？",
            options=["完全没有", "了解一点", "比较熟悉"],
            answer="0"
        ),
        Question(
            question_id="q2",
            question="你能用自己的话解释什么是变量吗？",
            options=["完全不会", "大概知道", "能解释清楚"],
            answer="1"
        ),
        Question(
            question_id="q3",
            question="学习新知识时，你更倾向于：",
            options=["看视频教程", "阅读文字资料", "动手实践"],
            answer="2"
        ),
        Question(
            question_id="q4",
            question="你通常需要多久理解一个新概念？",
            options=["很快就能理解", "需要一些时间", "需要反复学习"],
            answer="1"
        ),
        Question(
            question_id="q5",
            question="你之前有使用过AI学习工具吗？",
            options=["没有用过", "偶尔使用", "经常使用"],
            answer="0"
        )
    ]
    
    return {"questions": questions}


@app.post("/api/test/submit")
async def submit_test(user_id: str, answers: List[str]):
    """Submit test answers and get result."""
    # Calculate score based on answers
    score = sum([int(a) for a in answers]) * 20  # Scale to 0-100
    
    # Determine level
    if score < 40:
        level = "zero"
        explanation_mode = "ultra_simple"
    elif score < 70:
        level = "basic"
        explanation_mode = "simple"
    else:
        level = "experienced"
        explanation_mode = "concise"
    
    # Save user profile
    user_profile = UserProfile(
        user_id=user_id,
        level=level,
        test_score=score
    )
    
    save_user_profile(user_profile)
    
    return {
        "success": True,
        "score": score,
        "level": level,
        "explanation_mode": explanation_mode,
        "message": f"测试完成！你的水平等级为：{level}"
    }


@app.post("/api/user/set-level")
async def set_user_level(user_id: str, level: str, age: Optional[int] = None):
    """Set user level directly without test."""
    user_profile = UserProfile(user_id=user_id, level=level, age=age)
    save_user_profile(user_profile)
    
    return {"success": True, "message": "等级设置成功"}


# ---------- Module 6: Positive Feedback ----------

@app.post("/api/feedback")
async def submit_feedback(request: FeedbackRequest):
    """Submit positive feedback."""
    try:
        feedback_data = {
            "material_id": request.material_id,
            "feedback_type": request.feedback_type,
            "explanation_mode": request.explanation_mode,
            "route_id": request.route_id,
            "timestamp": datetime.now().isoformat()
        }
        
        # Save feedback
        feedback_id = str(uuid.uuid4())
        feedback_file = DATA_DIR / "feedback" / f"{feedback_id}.json"
        feedback_file.parent.mkdir(exist_ok=True)
        
        with open(feedback_file, "w", encoding="utf-8") as f:
            json.dump(feedback_data, f, ensure_ascii=False, indent=2)
        
        return {
            "success": True,
            "message": "感谢你的反馈，我们会优化后续学习体验"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ============== Helper Functions ==============

def get_user_profile_path(user_id: str) -> Path:
    return USERS_DIR / f"{user_id}.json"


def get_user_profile(user_id: str) -> Optional[UserProfile]:
    profile_path = get_user_profile_path(user_id)
    if profile_path.exists():
        with open(profile_path, "r", encoding="utf-8") as f:
            data = json.load(f)
            return UserProfile(**data)
    return None


def save_user_profile(profile: UserProfile):
    profile_path = get_user_profile_path(profile.user_id)
    profile_path.parent.mkdir(exist_ok=True)
    
    with open(profile_path, "w", encoding="utf-8") as f:
        json.dump(profile.model_dump(), f, ensure_ascii=False, indent=2)


# ============== Main ==============

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
