# main.py
from fastapi import FastAPI, UploadFile, File, HTTPException, Query
from pydantic import BaseModel
from typing import List, Dict
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from pathlib import Path
import uuid
from datetime import datetime
import os

from gemini_handler import gemini_handler
from pdf_utils import extract_text_from_pdf
from storage import JSONStorage

load_dotenv()

from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="PDF Analyzer", version="2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Paths
BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

DATA_FILE = BASE_DIR / "data.json"
RESULT_FILE = BASE_DIR / "result.json"

# Storage
pdf_storage = JSONStorage(DATA_FILE)
result_storage = JSONStorage(RESULT_FILE)

print(f"📁 Data file: {DATA_FILE}")
print(f"📁 Result file: {RESULT_FILE}")
print(f"📊 PDFs: {pdf_storage.count()}, Results: {result_storage.count()}")

# --- Admin: Runtime API Key Update ---
class ReconfigureRequest(BaseModel):
    api_key: str
    model: str = None
    admin_password: str

ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "shersquad2026")  # set in .env for production

@app.post("/admin/reconfigure")
async def reconfigure_api(req: ReconfigureRequest):
    """Hidden endpoint to swap Gemini API key at runtime"""
    if req.admin_password != ADMIN_PASSWORD:
        raise HTTPException(403, "Invalid admin password")
    success = gemini_handler.reconfigure(req.api_key, req.model)
    if not success:
        raise HTTPException(500, "Reconfiguration failed — check the new API key")
    return {"status": "ok", "message": "Gemini API key updated successfully", "model": gemini_handler.model_name}



@app.post("/upload/")
async def upload_pdf(file: UploadFile = File(...)):
    """Step 1: Upload a PDF"""
    if not file.filename or (not file.filename.lower().endswith('.pdf') and file.content_type != 'application/pdf'):
        raise HTTPException(400, "Only PDF files allowed")
    
    # Save file
    file_id = str(uuid.uuid4())
    file_path = UPLOAD_DIR / f"{file_id}.pdf"
    
    content = await file.read()
    file_path.write_bytes(content)
    
    # Extract text
    text, pages = extract_text_from_pdf(file_path)
    
    # Save to data.json
    record = {
        "id": file_id,
        "filename": file.filename,
        "file_path": str(file_path),
        "pages": pages,
        "text_length": len(text),
        "text": text,
        "uploaded_at": datetime.now().isoformat(),
        "analyzed": False,
        "result_id": None
    }
    
    # Wipe old data
    pdf_storage.clear()
    result_storage.clear()
    
    pdf_storage.add(record)
    
    return {
        "message": "Uploaded successfully. Now call /analyze/ with this ID",
        "file_id": file_id,
        "pages": pages,
        "text_length": len(text),
        "next": f"POST /analyze/{file_id}"
    }

@app.post("/analyze/{pdf_id}")
async def analyze_pdf(pdf_id: str):
    """Step 2: Analyze the uploaded PDF with Gemini"""
    print(f"\n🔍 Analyzing PDF: {pdf_id}")
    
    # Find PDF
    pdf = pdf_storage.find("id", pdf_id)
    if not pdf:
        raise HTTPException(404, "PDF not found. Upload first!")
    
    if not pdf.get("text"):
        raise HTTPException(400, "No text found in PDF")
    
    # Check Gemini
    if not gemini_handler.is_configured():
        raise HTTPException(500, "Gemini API not configured. Check .env file")
    
    print(f"📄 Analyzing: {pdf['filename']}")
    print(f"📝 Text length: {len(pdf['text'])} characters")
    
    # Generate summary
    print("🤖 Calling Gemini for summary...")
    summary = gemini_handler.generate_summary(pdf["text"], pdf["filename"])
    
    if "error" in summary:
        print(f"❌ Summary error: {summary['error']}")
        raise HTTPException(500, f"Summary generation failed: {summary['error']}")
    
    print("✅ Summary generated")
    
    # Generate Q&A
    print("🤖 Calling Gemini for Q&A...")
    qa_result = gemini_handler.generate_qa_pairs(pdf["text"], pdf["filename"], 10)  # Reduced to 10 most probable questions
    
    qa_pairs = qa_result.get("qa_pairs", [])
    print(f"✅ Generated {len(qa_pairs)} Q&A pairs")
    
    # Create result
    result_id = str(uuid.uuid4())
    result = {
        "result_id": result_id,
        "pdf_id": pdf_id,
        "filename": pdf["filename"],
        "analyzed_at": datetime.now().isoformat(),
        "summary": summary,
        "qa_pairs": qa_pairs,
        "total_qa": len(qa_pairs)
    }
    
    # SAVE TO RESULT.JSON
    print(f"💾 Saving to result.json...")
    result_storage.add(result)
    
    # Verify save
    saved = result_storage.find("result_id", result_id)
    if saved:
        print(f"✅ Result saved and verified!")
        print(f"📊 Results in file: {result_storage.count()}")
    else:
        print(f"❌ Result was NOT saved!")
    
    # Update PDF record
    pdf_storage.update("id", pdf_id, {
        "analyzed": True,
        "result_id": result_id
    })
    
    return {
        "message": "Analysis complete!",
        "result_id": result_id,
        "total_qa": len(qa_pairs),
        "check": f"GET /results/{result_id}"
    }

@app.get("/results/")
async def list_results():
    """View all analysis results"""
    results = result_storage.get_all()
    return {
        "total": len(results),
        "results": [
            {
                "result_id": r["result_id"],
                "filename": r["filename"],
                "analyzed_at": r["analyzed_at"],
                "total_qa": r.get("total_qa", 0)
            }
            for r in results
        ]
    }

@app.get("/results/{result_id}")
async def get_result(result_id: str):
    """Get full analysis result"""
    result = result_storage.find("result_id", result_id)
    if not result:
        raise HTTPException(404, "Result not found")
    return result

class ChatRequest(BaseModel):
    message: str
    history: List[Dict] = []

@app.post("/chat/{pdf_id}")
async def chat_with_pdf(pdf_id: str, request: ChatRequest):
    """Chat with an analyzed document"""
    # 1. Fetch PDF and verify it exists
    pdf = pdf_storage.find("id", pdf_id)
    if not pdf:
        raise HTTPException(404, "PDF not found")
        
    # 2. Get the result to ensure it has been analyzed
    result = result_storage.find("pdf_id", pdf_id)
    if not result:
        raise HTTPException(400, "PDF has not been analyzed yet")

    # 3. Formulate prompt context: We use the summary and QA as context instead of full text to save tokens
    context_text = f"SUMMARY:\n{result.get('summary', {})}\n\nPREVIOUS QA:\n{result.get('qa_pairs', [])}"
    
    # 4. Generate response
    response = gemini_handler.chat_with_document(
        text=context_text,
        conversation_history=request.history,
        user_message=request.message
    )
    
    if "error" in response:
        raise HTTPException(500, response["error"])
        
    return response

@app.get("/")
async def root():
    return {
        "app": "PDF Analyzer",
        "pdfs": pdf_storage.count(),
        "results": result_storage.count(),
        "steps": [
            "1. POST /upload/ - Upload PDF",
            "2. POST /analyze/{pdf_id} - Analyze with Gemini",
            "3. GET /results/ - View all results",
            "4. GET /results/{result_id} - View specific result"
        ]
    }

# Test endpoint to check if files exist
@app.get("/debug/")
async def debug():
    return {
        "data_file_exists": DATA_FILE.exists(),
        "result_file_exists": RESULT_FILE.exists(),
        "data_file_size": DATA_FILE.stat().st_size if DATA_FILE.exists() else 0,
        "result_file_size": RESULT_FILE.stat().st_size if RESULT_FILE.exists() else 0,
        "pdfs_count": pdf_storage.count(),
        "results_count": result_storage.count(),
        "gemini_configured": gemini_handler.is_configured()
    }