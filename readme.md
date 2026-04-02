# AI智能学习简化工具 - easyKnow

极简、智能、高效的知识学习平台，把复杂知识简单化。

## 技术架构

- **前端**: React 18 + TypeScript + Vite + TailwindCSS
- **后端**: Node.js + Express
- **AI服务**: Python FastAPI + OpenAI API
- **向量数据库**: FAISS (本地向量存储)
- **文件解析**: pdf-parse, mammoth, epub-parser, python-pptx

## 快速开始

### 后端启动

```bash
cd backend
pip install -r requirements.txt
python main.py
```

### 前端启动

```bash
cd frontend
npm install
npm run dev
```

## 核心功能

1. 多格式资料导入（PDF/Word/EPUB/TXT/PPT）
2. AI理解与向量数据库存储
3. 复杂知识极简讲解
4. 智能学习路线生成
5. 用户能力测试与讲解匹配
6. 正向反馈优化系统

## 年龄-讲解模式对应

| 年龄段 | 理解水平 | 讲解模式 |
|--------|----------|----------|
| 3-10岁 | 低 | 超简洁讲解 |
| 11-17岁 | 中等 | 通俗讲解 |
| 18-44岁 | 较高 | 精炼讲解 |
| 45-60岁 | 中等偏上 | 通俗讲解 |
| 60+ | 中等 | 通俗讲解 |
