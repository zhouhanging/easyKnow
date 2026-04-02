import json
from typing import List, Dict, Any
from openai import OpenAI
from dotenv import load_dotenv

load_dotenv()


class RouteGenerator:
    """Learning route generation service."""
    
    def __init__(self):
        self.client = OpenAI()
    
    async def generate(
        self,
        material_id: str,
        material_title: str,
        topics: List[str],
        available_time: int = 60,
        difficulty: str = "medium",
        user_level: str = "basic"
    ) -> Dict[str, Any]:
        """Generate a personalized learning route."""
        try:
            prompt = f"""你是一个专业的学习规划师。请为用户生成一个可执行的学习路线。

资料信息：
- 资料名称：{material_title}
- 主题领域：{', '.join(topics) if topics else '综合'}
- 用户可用时间：{available_time}分钟
- 难度偏好：{difficulty}
- 用户基础水平：{user_level}

要求：
1. 根据知识点数量和可用时间，合理划分学习阶段（基础→核心→巩固）
2. 每个阶段明确学习内容、建议时长、重点
3. 每个阶段结束时提供1-3道简单测试题
4. 路线要切实可行，符合用户水平

输出格式（JSON）：
{{
  "stages": [
    {{
      "name": "阶段名称（如：基础入门）",
      "duration": "建议时长（如：15分钟）",
      "content": "学习内容描述",
      "key_points": ["重点1", "重点2"],
      "tests": [
        {{
          "question": "测试题题目",
          "options": ["选项A", "选项B", "选项C", "选项D"],
          "answer": "正确答案"
        }}
      ]
    }}
  ],
  "total_duration": "总时长",
  "difficulty_adjusted": "调整后的难度说明"
}}

请只输出JSON格式，不要有其他文字。"""
            
            response = self.client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=[
                    {"role": "system", "content": "你是一个专业的学习规划师，擅长根据用户情况和资料内容制定合理的学习计划。"},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.7,
                max_tokens=2000
            )
            
            result_text = response.choices[0].message.content
            
            # Parse JSON response
            try:
                json_str = self._extract_json(result_text)
                route = json.loads(json_str)
                return self._validate_route(route, available_time)
            except (json.JSONDecodeError, ValueError):
                return self._generate_fallback_route(topics, available_time, user_level)
            
        except Exception as e:
            print(f"Error generating route: {e}")
            return self._generate_fallback_route(topics, available_time, user_level)
    
    def _extract_json(self, text: str) -> str:
        """Extract JSON from response text."""
        start = text.find("{")
        end = text.rfind("}") + 1
        if start != -1 and end > start:
            return text[start:end]
        raise ValueError("No JSON found in response")
    
    def _validate_route(self, route: Dict[str, Any], available_time: int) -> Dict[str, Any]:
        """Validate and adjust route if needed."""
        if "stages" not in route:
            route["stages"] = []
        
        # Ensure at least one stage
        if not route["stages"]:
            route["stages"] = [{
                "name": "学习",
                "duration": f"{available_time}分钟",
                "content": "完成基础内容学习",
                "key_points": ["核心概念理解"],
                "tests": []
            }]
        
        # Ensure total_duration
        if "total_duration" not in route:
            route["total_duration"] = f"{available_time}分钟"
        
        return route
    
    def _generate_fallback_route(
        self,
        topics: List[str],
        available_time: int,
        user_level: str
    ) -> Dict[str, Any]:
        """Generate a simple fallback route without AI."""
        # Calculate stage duration based on total time
        stage_count = 3 if available_time >= 30 else 2
        stage_time = available_time // stage_count
        
        topics_str = topics[0] if topics else "该主题"
        
        stages = []
        
        if stage_count >= 3:
            stages = [
                {
                    "name": "基础入门",
                    "duration": f"{stage_time}分钟",
                    "content": f"了解{topics_str}的基本概念和背景知识",
                    "key_points": ["基本定义", "核心概念", "应用场景"],
                    "tests": [{
                        "question": f"以下哪项是{topics_str}的正确描述？",
                        "options": ["描述A", "描述B", "描述C", "描述D"],
                        "answer": "描述A"
                    }]
                },
                {
                    "name": "核心内容",
                    "duration": f"{stage_time}分钟",
                    "content": f"深入学习{topics_str}的核心知识点",
                    "key_points": ["重要原理", "关键方法", "实践技巧"],
                    "tests": [{
                        "question": "关于核心内容，哪种说法是正确的？",
                        "options": ["说法A", "说法B", "说法C", "说法D"],
                        "answer": "说法B"
                    }]
                },
                {
                    "name": "巩固练习",
                    "duration": f"{stage_time}分钟",
                    "content": f"通过练习巩固{topics_str}所学知识",
                    "key_points": ["知识回顾", "练习应用", "问题解答"],
                    "tests": [{
                        "question": "如何应用所学知识解决问题？",
                        "options": ["方法A", "方法B", "方法C", "方法D"],
                        "answer": "方法C"
                    }]
                }
            ]
        elif stage_count >= 2:
            stages = [
                {
                    "name": "基础学习",
                    "duration": f"{stage_time}分钟",
                    "content": f"学习{topics_str}的基础知识",
                    "key_points": ["基本概念", "核心要点"],
                    "tests": [{
                        "question": f"{topics_str}的基本概念是什么？",
                        "options": ["选项A", "选项B", "选项C", "选项D"],
                        "answer": "选项A"
                    }]
                },
                {
                    "name": "进阶掌握",
                    "duration": f"{stage_time}分钟",
                    "content": f"深入掌握{topics_str}的核心内容",
                    "key_points": ["深入理解", "实践应用"],
                    "tests": [{
                        "question": "如何更好地应用这些知识？",
                        "options": ["方法A", "方法B", "方法C", "方法D"],
                        "answer": "方法B"
                    }]
                }
            ]
        
        return {
            "stages": stages,
            "total_duration": f"{available_time}分钟",
            "difficulty_adjusted": f"根据{user_level}水平调整的学习路线"
        }
