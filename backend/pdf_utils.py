# pdf_utils.py
import PyPDF2
from pathlib import Path
from typing import Tuple

def extract_text_from_pdf(file_path: Path) -> Tuple[str, int]:
    try:
        text = ""
        with open(file_path, 'rb') as pdf_file:
            pdf_reader = PyPDF2.PdfReader(pdf_file)
            total_pages = len(pdf_reader.pages)
            
            for page_num in range(total_pages):
                page = pdf_reader.pages[page_num]
                page_text = page.extract_text()
                if page_text:
                    text += f"\n--- Page {page_num + 1} ---\n"
                    text += page_text
            
            return text.strip() if text.strip() else "No text found", total_pages
    except Exception as e:
        return f"Error: {str(e)}", 0