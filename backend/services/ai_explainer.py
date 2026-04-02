import os
import json
from typing import List, Dict, Any, Optional
from openai import OpenAI
from dotenv import load_dotenv

load_dotenv()


class AIExplainer:
    """AI explanation service for generating simplified knowledge explanations."""
    
    def __init__(self):
        self.client = OpenAI()
        self.max_chunk_size = 4000  # Token limit for API calls
    
    async def split_knowledge_points(self, text: str, domain: str) -> List[Dict[str, Any]]:
        """Split text into knowledge points with AI assistance."""
        try:
            # Split text into chunks for processing
            chunks = self._split_text(text)
            
            knowledge_points = []
            
            for i, chunk in enumerate(chunks):
                prompt = f"""你是一个专业的知识整理专家。请将以下{domain}领域的文本内容拆分成结构化的知识点。

要求：
1. 每个知识点用简洁的语言描述
2. 标注知识点之间的关联关系
3. 标记每个知识点的难度等级（简单/中等/困难）
4. 只输出JSON格式，不要有其他文字

输出格式：
{{
  "points": [
    {{
      "title": "知识点标题",
      "content": "知识点内容（简洁）",
      "related_points": ["关联知识点标题"],
      "difficulty": "简单/中等/困难"
    }}
  ]
}}

文本内容：
{chunk[:3000]}"""
                
                response = self.client.chat.completions.create(
                    model="gpt-3.5-turbo",
                    messages=[
                        {"role": "system", "content": "你是一个专业的知识整理专家，擅长将复杂内容简化为易于理解的知识点。"},
                        {"role": "user", "content": prompt}
                    ],
                    temperature=0.7,
                    max_tokens=1500
                )
                
                result_text = response.choices[0].message.content
                
                # Parse JSON response
                try:
                    # Extract JSON from response
                    json_str = self._extract_json(result_text)
                    result = json.loads(json_str)
                    if "points" in result:
                        knowledge_points.extend(result["points"])
                except json.JSONDecodeError:
                    # Fallback: create simple point from chunk
                    knowledge_points.append({
                        "title": f"知识点 {i+1}",
                        "content": chunk[:500],
                        "related_points": [],
                        "difficulty": "中等"
                    })
            
            # Ensure we have at least some points
            if not knowledge_points:
                knowledge_points = [{
                    "title": "主要内容",
                    "content": text[:1000],
                    "related_points": [],
                    "difficulty": "中等"
                }]
            
            return knowledge_points[:20]  # Limit to 20 points
            
        except Exception as e:
            print(f"Error splitting knowledge points: {e}")
            # Fallback: simple splitting
            return self._simple_split(text)
    
    async def explain(
        self,
        material_id: str,
        text: str,
        knowledge_points: List[Dict[str, Any]],
        target_point: Optional[str] = None,
        format: str = "paragraph",
        mode: str = "concise"
    ) -> str:
        """Generate explanation based on user profile and format preference."""
        try:
            # Determine explanation style based on mode
            style_prompts = {
                "ultra_simple": "你是一个幼儿园老师，用最简单、最短的语言解释概念，只用1-2句话，每个句子不超过10个字，避免所有专业术语。",
                "simple": "你是一个中学老师，用通俗易懂的语言解释概念，逻辑清晰，用简单的例子辅助说明，避免专业术语。",
                "concise": "你是一个大学教授，用精炼的语言直接讲解核心要点，不做多余解释，准确、专业、简洁。",
                "detailed": "你是一个耐心的导师，用详细的语言逐步解释概念，确保完全理解，适当举例说明。"
            }
            
            system_prompt = style_prompts.get(mode, style_prompts["concise"])
            
            # Prepare context
            if target_point and knowledge_points:
                # Find the target point
                target_content = next(
                    (kp["content"] for kp in knowledge_points if target_point.lower() in kp.get("title", "").lower()),
                    ""
                )
                context = f"要讲解的知识点：{target_content}\n\n相关背景：\n" + "\n".join([
                    f"- {kp.get('title', '')}: {kp.get('content', '')[:200]}"
                    for kp in knowledge_points[:5]
                ])
            else:
                context = text[:3000]
            
            # Format prompt
            if format == "bullet":
                format_instruction = """请用1-3条简洁的要点来讲解。每个要点一行，用简短的语言概括核心内容。
格式示例：
• 核心要点1
• 核心要点2
• 核心要点3"""
            else:
                format_instruction = """请用一段简洁的话来讲解。用直白、简单的语言解释，确保知识准确。"""
            
            prompt = f"""{system_prompt}

{format_instruction}

讲解内容：
{context}"""
            
            response = self.client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.7,
                max_tokens=800
            )
            
            return response.choices[0].message.content
            
        except Exception as e:
            print(f"Error generating explanation: {e}")
            # Fallback explanation
            return self._fallback_explanation(target_point, format)
    
    def _split_text(self, text: str) -> List[str]:
        """Split text into manageable chunks."""
        # Split by paragraphs first
        paragraphs = text.split("\n")
        chunks = []
        current_chunk = ""
        
        for para in paragraphs:
            if len(current_chunk) + len(para) > self.max_chunk_size:
                if current_chunk:
                    chunks.append(current_chunk)
                current_chunk = para
            else:
                current_chunk += "\n" + para
        
        if current_chunk:
            chunks.append(current_chunk)
        
        return chunks if chunks else [text[:self.max_chunk_size]]
    
    def _extract_json(self, text: str) -> str:
        """Extract JSON from response text."""
        # Try to find JSON block
        start = text.find("{")
        end = text.rfind("}") + 1
        if start != -1 and end > start:
            return text[start:end]
        raise ValueError("No JSON found in response")
    
    def _simple_split(self, text: str) -> List[Dict[str, Any]]:
        """Simple fallback splitting without AI."""
        paragraphs = [p.strip() for p in text.split("\n") if p.strip()]
        
        points = []
        for i, para in enumerate(paragraphs[:10]):  # Limit to 10 points
            points.append({
                "title": f"第{i+1}节",
                "content": para[:300],
                "related_points": [],
                "difficulty": "中等"
            })
        
        return points if points else [{
            "title": "主要内容",
            "content": text[:1000],
            "related_points": [],
            "difficulty": "中等"
        }]
    
    def _fallback_explanation(self, target: Optional[str], format: str) -> str:
        """Fallback explanation when API fails."""
        if format == "bullet":
            return f"""• 这是关于\"{target or '该主题'}\"的核心内容
• 请查看原始资料获取详细解释
• 如有疑问可以继续提问"""
        else:
            return f"""关于"{target or '该主题'}"的内容：这是一个重要的概念，请参考资料原文获取详细信息。如需进一步讲解，请尝试重新生成或提出具体问题。"""
