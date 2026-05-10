# storage.py
import json
from pathlib import Path
from typing import List, Dict

class JSONStorage:
    def __init__(self, file_path: Path):
        self.file_path = Path(file_path)
        self._init_file()
    
    def _init_file(self):
        if not self.file_path.exists():
            print(f"📝 Creating file: {self.file_path}")
            self.file_path.write_text('[]')
        elif self.file_path.stat().st_size == 0:
            print(f"📝 Initializing empty file: {self.file_path}")
            self.file_path.write_text('[]')
    
    def read(self) -> List[Dict]:
        try:
            content = self.file_path.read_text(encoding='utf-8')
            if not content.strip():
                return []
            return json.loads(content)
        except Exception as e:
            print(f"❌ Error reading {self.file_path}: {e}")
            return []
    
    def write(self, data: List[Dict]):
        try:
            json_str = json.dumps(data, indent=2, ensure_ascii=False, default=str)
            self.file_path.write_text(json_str, encoding='utf-8')
            print(f"✅ Written {len(data)} records to {self.file_path.name}")
        except Exception as e:
            print(f"❌ Error writing to {self.file_path}: {e}")
    
    def add(self, record: Dict):
        data = self.read()
        data.append(record)
        self.write(data)
        print(f"➕ Added record to {self.file_path.name}. Total: {len(data)}")
    
    def clear(self):
        self.write([])
        print(f"🧹 Cleared {self.file_path.name}")
    
    def get_all(self) -> List[Dict]:
        return self.read()
    
    def find(self, key: str, value: str) -> Dict:
        data = self.read()
        for item in data:
            if item.get(key) == value:
                return item
        return None
    
    def update(self, key: str, value: str, updates: Dict):
        data = self.read()
        for item in data:
            if item.get(key) == value:
                item.update(updates)
                self.write(data)
                return True
        return False
    
    def delete(self, key: str, value: str):
        data = self.read()
        new_data = [item for item in data if item.get(key) != value]
        if len(new_data) < len(data):
            self.write(new_data)
            return True
        return False
    
    def count(self) -> int:
        return len(self.read())