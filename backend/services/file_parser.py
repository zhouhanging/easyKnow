import re
import uuid
import json
from pathlib import Path
from typing import Dict, Any, List
import pdfplumber
from docx import Document
from pptx import Presentation


class FileParser:
    """File parsing service supporting PDF, Word, EPUB, TXT, PPT formats."""
    
    def __init__(self):
        self.max_text_length = 100000  # Limit text length for processing
    
    async def parse(self, file_path: Path, file_ext: str) -> Dict[str, Any]:
        """Parse file based on extension."""
        parsers = {
            ".pdf": self._parse_pdf,
            ".docx": self._parse_docx,
            ".doc": self._parse_docx,
            ".epub": self._parse_epub,
            ".txt": self._parse_txt,
            ".pptx": self._parse_pptx,
            ".ppt": self._parse_pptx,
        }
        
        parser = parsers.get(file_ext)
        if not parser:
            raise ValueError(f"Unsupported file format: {file_ext}")
        
        return await parser(file_path)
    
    async def _parse_pdf(self, file_path: Path) -> Dict[str, Any]:
        """Parse PDF file with OCR support for scanned PDFs."""
        text_parts = []
        
        with pdfplumber.open(file_path) as pdf:
            total_pages = len(pdf.pages)
            
            for i, page in enumerate(pdf.pages):
                # Try to extract text
                text = page.extract_text()
                
                # If no text found, page might be scanned - try OCR
                if not text or self._is_scan_page(text, page):
                    text = self._ocr_page(page)
                
                if text:
                    text_parts.append(text)
        
        full_text = "\n".join(text_parts)
        cleaned_text = self._clean_text(full_text)
        
        return {
            "text": cleaned_text[:self.max_text_length],
            "page_count": total_pages,
            "topics": self._extract_topics(cleaned_text),
            "domain": self._detect_domain(cleaned_text),
            "preview": cleaned_text[:500]
        }
    
    async def _parse_docx(self, file_path: Path) -> Dict[str, Any]:
        """Parse Word document."""
        doc = Document(file_path)
        paragraphs = []
        
        for para in doc.paragraphs:
            if para.text.strip():
                paragraphs.append(para.text.strip())
        
        full_text = "\n".join(paragraphs)
        cleaned_text = self._clean_text(full_text)
        
        return {
            "text": cleaned_text[:self.max_text_length],
            "paragraph_count": len(paragraphs),
            "topics": self._extract_topics(cleaned_text),
            "domain": self._detect_domain(cleaned_text),
            "preview": cleaned_text[:500]
        }
    
    async def _parse_epub(self, file_path: Path) -> Dict[str, Any]:
        """Parse EPUB file using zipfile and beautifulsoup4."""
        import zipfile
        from bs4 import BeautifulSoup
        
        text_parts = []
        chapter_count = 0
        
        try:
            with zipfile.ZipFile(file_path, 'r') as epub:
                # Find all HTML/XHTML files
                for name in epub.namelist():
                    if name.endswith(('.html', '.xhtml', '.htm')):
                        try:
                            content = epub.read(name).decode('utf-8', errors='ignore')
                            soup = BeautifulSoup(content, 'html.parser')
                            text = soup.get_text(separator=' ', strip=True)
                            if text.strip():
                                text_parts.append(text)
                                chapter_count += 1
                        except Exception:
                            continue
        except Exception:
            return {
                "text": "",
                "chapter_count": 0,
                "topics": [],
                "domain": "unknown",
                "preview": "无法解析EPUB文件"
            }
        
        full_text = "\n".join(text_parts)
        cleaned_text = self._clean_text(full_text)
        
        return {
            "text": cleaned_text[:self.max_text_length],
            "chapter_count": chapter_count,
            "topics": self._extract_topics(cleaned_text),
            "domain": self._detect_domain(cleaned_text),
            "preview": cleaned_text[:500] if cleaned_text else "空文件"
        }
    
    async def _parse_txt(self, file_path: Path) -> Dict[str, Any]:
        """Parse plain text file."""
        encodings = ['utf-8', 'gbk', 'gb2312', 'latin1']
        
        text = None
        for encoding in encodings:
            try:
                with open(file_path, 'r', encoding=encoding) as f:
                    text = f.read()
                break
            except UnicodeDecodeError:
                continue
        
        if text is None:
            raise ValueError("无法解码文本文件")
        
        cleaned_text = self._clean_text(text)
        
        return {
            "text": cleaned_text[:self.max_text_length],
            "topics": self._extract_topics(cleaned_text),
            "domain": self._detect_domain(cleaned_text),
            "preview": cleaned_text[:500]
        }
    
    async def _parse_pptx(self, file_path: Path) -> Dict[str, Any]:
        """Parse PowerPoint file."""
        prs = Presentation(file_path)
        text_parts = []
        
        for slide_num, slide in enumerate(prs.slides):
            for shape in slide.shapes:
                if hasattr(shape, "text") and shape.text.strip():
                    text_parts.append(f"[幻灯片 {slide_num + 1}] {shape.text.strip()}")
        
        full_text = "\n".join(text_parts)
        cleaned_text = self._clean_text(full_text)
        
        return {
            "text": cleaned_text[:self.max_text_length],
            "slide_count": len(prs.slides),
            "topics": self._extract_topics(cleaned_text),
            "domain": self._detect_domain(cleaned_text),
            "preview": cleaned_text[:500]
        }
    
    def _is_scan_page(self, text: str, page) -> bool:
        """Check if a PDF page appears to be scanned (image-based)."""
        if not text or len(text.strip()) < 50:
            return True
        return False
    
    def _ocr_page(self, page) -> str:
        """Perform OCR on a PDF page image."""
        try:
            from PIL import Image
            import pytesseract
            
            # Convert PDF page to image
            image = page.to_image(resolution=300)
            pil_image = image.original
            
            # Perform OCR
            text = pytesseract.image_to_string(pil_image, lang='chi_sim+eng')
            return text
        except Exception:
            return ""
    
    def _clean_text(self, text: str) -> str:
        """Clean extracted text by removing whitespace and garbled characters."""
        # Remove excessive whitespace
        text = re.sub(r'\s+', ' ', text)
        
        # Remove garbled characters (non-printable)
        text = re.sub(r'[\x00-\x08\x0b-\x0c\x0e-\x1f\x7f-\x9f]', '', text)
        
        # Remove control characters
        text = re.sub(r'[\u200b-\u200f\u2028-\u202f\ufeff]', '', text)
        
        # Normalize punctuation spacing
        text = re.sub(r'\s*([，。！？；：、])\s*', r'\1', text)
        
        return text.strip()
    
    def _extract_topics(self, text: str, max_topics: int = 5) -> List[str]:
        """Extract main topics from text."""
        # Simple topic extraction based on repeated keywords
        # In production, this would use NLP
        
        # Common Chinese domain keywords
        domain_keywords = {
            "编程": ["代码", "函数", "变量", "编程", "开发", "程序"],
            "数学": ["公式", "定理", "计算", "数学", "方程", "几何"],
            "物理": ["力", "能量", "运动", "物理", "实验"],
            "化学": ["分子", "反应", "元素", "化学", "实验"],
            "历史": ["历史", "朝代", "战争", "文明", "事件"],
            "生物": ["细胞", "基因", "生物", "进化", "生态"],
            "英语": ["单词", "语法", "英语", "句子", "文章"],
            "经济": ["市场", "经济", "投资", "金融", "贸易"],
        }
        
        text_lower = text.lower()
        topic_counts = {}
        
        for domain, keywords in domain_keywords.items():
            count = sum(1 for kw in keywords if kw in text_lower)
            if count > 0:
                topic_counts[domain] = count
        
        # Sort by count and get top topics
        sorted_topics = sorted(topic_counts.items(), key=lambda x: x[1], reverse=True)
        topics = [t[0] for t in sorted_topics[:max_topics]]
        
        if not topics:
            topics = ["综合"]
        
        return topics
    
    def _detect_domain(self, text: str) -> str:
        """Detect the primary domain of the material."""
        domains = {
            "编程": ["代码", "函数", "变量", "编程", "开发", "程序", "算法", "Python", "Java"],
            "数学": ["公式", "定理", "计算", "数学", "方程", "几何", "代数", "微积分"],
            "物理": ["力", "能量", "运动", "物理", "实验", "速度", "加速度", "电磁"],
            "化学": ["分子", "反应", "元素", "化学", "实验", "原子", "分子"],
            "历史": ["历史", "朝代", "战争", "文明", "事件", "古代", "近代"],
            "生物": ["细胞", "基因", "生物", "进化", "生态", "医学"],
            "英语": ["单词", "语法", "英语", "句子", "文章", "阅读"],
            "经济": ["市场", "经济", "投资", "金融", "贸易", "股票"],
            "法律": ["法律", "法规", "条例", "权利", "义务", "合同"],
            "心理": ["心理", "情感", "认知", "行为", "意识", "记忆"],
        }
        
        text_lower = text.lower()
        max_count = 0
        primary_domain = "综合"
        
        for domain, keywords in domains.items():
            count = sum(1 for kw in keywords if kw in text_lower)
            if count > max_count:
                max_count = count
                primary_domain = domain
        
        return primary_domain
