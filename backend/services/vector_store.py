import os
import json
import uuid
import numpy as np
from pathlib import Path
from typing import List, Dict, Any, Optional


class VectorStore:
    """Vector database service using FAISS for knowledge point storage and retrieval."""
    
    def __init__(self, index_dir: str = "data/vector_index"):
        self.index_dir = Path(index_dir)
        self.index_dir.mkdir(parents=True, exist_ok=True)
        
        self.dimension = 1536  # OpenAI text-embedding-ada-002 dimension
        self.index_file = self.index_dir / "faiss.index"
        self.metadata_file = self.index_dir / "metadata.json"
        
        self.index = None
        self.metadata: List[Dict[str, Any]] = []
        
        self._load_index()
    
    def _load_index(self):
        """Load existing index if available."""
        try:
            import faiss
            
            if self.index_file.exists():
                self.index = faiss.read_index(str(self.index_file))
            else:
                self.index = faiss.IndexFlatL2(self.dimension)
            
            if self.metadata_file.exists():
                with open(self.metadata_file, "r", encoding="utf-8") as f:
                    self.metadata = json.load(f)
        except ImportError:
            # Fallback to simple in-memory storage if FAISS not available
            self.index = None
            self.metadata = []
    
    def _save_index(self):
        """Save index and metadata to disk."""
        if self.index is not None:
            import faiss
            faiss.write_index(self.index, str(self.index_file))
        
        with open(self.metadata_file, "w", encoding="utf-8") as f:
            json.dump(self.metadata, f, ensure_ascii=False, indent=2)
    
    async def add_material(self, material_id: str, knowledge_points: List[Dict[str, Any]]) -> bool:
        """Add knowledge points for a material to the vector store."""
        try:
            from openai import OpenAI
            from dotenv import load_dotenv
            
            load_dotenv()
            client = OpenAI()
            
            embeddings = []
            new_metadata = []
            
            for point in knowledge_points:
                # Generate embedding for knowledge point
                text = f"{point.get('title', '')} {point.get('content', '')}"
                embedding = await self._get_embedding(client, text)
                embeddings.append(embedding)
                
                # Store metadata
                point_id = str(uuid.uuid4())
                new_metadata.append({
                    "id": point_id,
                    "material_id": material_id,
                    "title": point.get("title", ""),
                    "content": point.get("content", ""),
                    "related_points": point.get("related_points", []),
                    "difficulty": point.get("difficulty", "medium")
                })
            
            # Add to FAISS index
            if embeddings and self.index is not None:
                embeddings_array = np.array(embeddings).astype('float32')
                self.index.add(embeddings_array)
                self.metadata.extend(new_metadata)
                self._save_index()
            
            return True
            
        except Exception as e:
            print(f"Error adding material to vector store: {e}")
            # Fallback: store metadata without embeddings
            self.metadata.extend([
                {"id": str(uuid.uuid4()), "material_id": material_id, **kp}
                for kp in knowledge_points
            ])
            self._save_index()
            return True
    
    async def _get_embedding(self, client, text: str) -> List[float]:
        """Get embedding from OpenAI API."""
        try:
            response = client.embeddings.create(
                model="text-embedding-ada-002",
                input=text[:8000]  # Limit input length
            )
            return response.data[0].embedding
        except Exception as e:
            print(f"Error getting embedding: {e}")
            # Return random embedding as fallback
            return np.random.randn(self.dimension).tolist()
    
    async def search(self, material_id: str, query: str, top_k: int = 5) -> List[Dict[str, Any]]:
        """Search knowledge points by query."""
        try:
            from openai import OpenAI
            from dotenv import load_dotenv
            
            load_dotenv()
            client = OpenAI()
            
            # Get query embedding
            query_embedding = await self._get_embedding(client, query)
            
            # Search in FAISS
            if self.index is not None and self.index.ntotal > 0:
                query_array = np.array([query_embedding]).astype('float32')
                distances, indices = self.index.search(query_array, top_k * 2)
                
                results = []
                for idx in indices[0]:
                    if idx >= 0 and idx < len(self.metadata):
                        point = self.metadata[idx]
                        if point["material_id"] == material_id:
                            results.append(point)
                            if len(results) >= top_k:
                                break
                
                return results
            
            # Fallback: simple text search
            return [
                m for m in self.metadata
                if m.get("material_id") == material_id and
                (query.lower() in m.get("title", "").lower() or 
                 query.lower() in m.get("content", "").lower())
            ][:top_k]
            
        except Exception as e:
            print(f"Error searching vector store: {e}")
            return []
    
    def get_all_points(self, material_id: str) -> List[Dict[str, Any]]:
        """Get all knowledge points for a material."""
        return [m for m in self.metadata if m.get("material_id") == material_id]
    
    def delete_material(self, material_id: str) -> bool:
        """Delete all knowledge points for a material."""
        try:
            # Filter out points for this material
            self.metadata = [m for m in self.metadata if m.get("material_id") != material_id]
            
            # Note: FAISS doesn't support deletion, would need to rebuild index
            # For now, just update metadata
            self._save_index()
            return True
        except Exception as e:
            print(f"Error deleting material: {e}")
            return False
    
    def get_stats(self) -> Dict[str, Any]:
        """Get vector store statistics."""
        material_ids = set(m.get("material_id") for m in self.metadata)
        return {
            "total_points": len(self.metadata),
            "total_materials": len(material_ids),
            "index_size": self.index.ntotal if self.index else 0,
            "dimension": self.dimension
        }
