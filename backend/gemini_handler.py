# gemini_handler.py
import google.generativeai as genai
import os
from typing import Dict, List, Optional
from dotenv import load_dotenv

load_dotenv()

class GeminiHandler:
    """Handler for all Gemini AI operations"""
    
    def __init__(self):
        self.api_key = os.getenv("GEMINI_API_KEY")
        self.model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
        self.model = None
        
        if self.api_key:
            genai.configure(api_key=self.api_key)
            self.model = genai.GenerativeModel(self.model_name)
            print(f"✅ Gemini initialized with model: {self.model_name}")
        else:
            print("⚠️ WARNING: GEMINI_API_KEY not found in .env file!")
    
    def is_configured(self) -> bool:
        """Check if Gemini is properly configured"""
        return self.api_key is not None and self.model is not None

    def reconfigure(self, new_api_key: str, model_name: str = None) -> bool:
        """Reinitialize Gemini with a new API key at runtime and persist to .env"""
        try:
            self.api_key = new_api_key
            if model_name:
                self.model_name = model_name
            genai.configure(api_key=self.api_key)
            self.model = genai.GenerativeModel(self.model_name)
            print(f"🔄 Gemini reconfigured with new key (model: {self.model_name})")

            # Persist to .env file
            env_path = os.path.join(os.path.dirname(__file__), ".env")
            lines = []
            if os.path.exists(env_path):
                with open(env_path, "r") as f:
                    lines = f.readlines()

            updated = {"GEMINI_API_KEY": False, "GEMINI_MODEL": False}
            for i, line in enumerate(lines):
                if line.startswith("GEMINI_API_KEY="):
                    lines[i] = f'GEMINI_API_KEY="{self.api_key}"\n'
                    updated["GEMINI_API_KEY"] = True
                elif line.startswith("GEMINI_MODEL="):
                    lines[i] = f'GEMINI_MODEL="{self.model_name}"\n'
                    updated["GEMINI_MODEL"] = True

            if not updated["GEMINI_API_KEY"]:
                lines.append(f'GEMINI_API_KEY="{self.api_key}"\n')
            if not updated["GEMINI_MODEL"]:
                lines.append(f'GEMINI_MODEL="{self.model_name}"\n')

            with open(env_path, "w") as f:
                f.writelines(lines)

            print(f"✅ .env updated successfully")
            return True
        except Exception as e:
            print(f"❌ Reconfiguration failed: {e}")
            return False
    
    def generate_summary(self, text: str, document_name: str) -> Dict:
        """Generate comprehensive summary and extract key information"""
        if not self.is_configured():
            return {"error": "Gemini API not configured"}
        
        # Truncate text if too long
        max_chars = 100000
        if len(text) > max_chars:
            text = text[:max_chars] + "\n... [Text truncated due to length]"
        
        prompt = f"""
        Analyze the following document titled "{document_name}" and provide a detailed analysis.
        
        Return the response in the following JSON format:
        {{
            "document_type": "Type of document (contract, report, article, etc.)",
            "purpose": "Main purpose of the document",
            "executive_summary": "Comprehensive summary (300-500 words)",
            "key_topics": ["Topic 1", "Topic 2", ...],
            "key_entities": {{
                "people": ["Name 1", "Name 2"],
                "organizations": ["Org 1", "Org 2"],
                "dates": ["Date 1", "Date 2"],
                "locations": ["Location 1", "Location 2"],
                "monetary_values": ["$Amount 1", "$Amount 2"]
            }},
            "main_findings": ["Finding 1", "Finding 2", ...],
            "recommendations": ["Recommendation 1", "Recommendation 2", ...],
            "important_clauses": ["Clause 1", "Clause 2", ...],
            "risk_factors": ["Risk 1", "Risk 2", ...],
            "positive_aspects": ["Favorable Term 1", "Favorable Term 2", ...],
            "metadata": {{
                "language": "document language",
                "tone": "formal/informal/neutral",
                "complexity": "simple/moderate/complex",
                "estimated_reading_time_minutes": number,
                "risk_score": number,
                "clause_count": number
            }}
        }}

        CLAUSE COUNTING INSTRUCTION:
        For "clause_count", count the actual numbered or titled sections/clauses in the document (e.g., Section 1, Clause 2, Article III). This should reflect the real structure of the document, not an estimate.

        IMPORTANT RISK ASSESSMENT INSTRUCTION:
        Carefully assess the contract's risk. Identify positive aspects (standard, fair, or favorable terms) and compare them to the risk_factors. 
        Assign a "risk_score" between 0 and 100. 
        - 0-20: Very safe, standard, or highly favorable to the user.
        - 21-50: Low/Moderate risk, standard commercial terms with minor exposure.
        - 51-80: High risk, notable liabilities, unbalanced terms.
        - 81-100: Critical risk, predatory terms, uncapped liability.

        Document text:
        {text}
        """
        
        try:
            response = self.model.generate_content(prompt)
            
            # Try to parse as JSON, if fails return as text
            try:
                import json
                # Clean the response to extract JSON
                response_text = response.text
                # Find JSON content between curly braces
                start_idx = response_text.find('{')
                end_idx = response_text.rfind('}') + 1
                if start_idx != -1 and end_idx > start_idx:
                    json_str = response_text[start_idx:end_idx]
                    return json.loads(json_str)
                else:
                    return {"summary_text": response_text}
            except json.JSONDecodeError:
                return {"summary_text": response.text}
                
        except Exception as e:
            return {"error": f"Summary generation failed: {str(e)}"}
    
    def generate_qa_pairs(self, text: str, document_name: str, num_questions: int = 10) -> Dict:
        """Generate Q&A pairs from document"""
        if not self.is_configured():
            return {"error": "Gemini API not configured"}
        
        max_chars = 100000
        if len(text) > max_chars:
            text = text[:max_chars] + "\n... [Text truncated due to length]"
        
        prompt = f"""
        Based on the following document titled "{document_name}", generate exactly {num_questions} 
        of the MOST PROBABLE AND CRITICAL questions that a user might ask about this document, along with detailed answers.

        Requirements:
        - Focus ONLY on the most important aspects of the document (risks, obligations, key terms, deadlines).
        - Avoid trivial or overly broad questions.
        - Answers should be comprehensive and accurate.
        - Reference specific parts of the document when possible.
        - Questions should be numbered from 1 to {num_questions}.

        Document text:
        {text}

        Return ONLY the Q&A pairs in this exact format:
        Q1: [Question text]
        A1: [Answer text]

        Q2: [Question text]
        A2: [Answer text]
        ...and so on.
        """
        
        try:
            response = self.model.generate_content(prompt)
            qa_pairs = self._parse_qa_pairs(response.text)
            
            return {
                "qa_pairs": qa_pairs,
                "total_questions": len(qa_pairs),
                "status": "success"
            }
        except Exception as e:
            return {"error": f"Q&A generation failed: {str(e)}"}
    
    def _parse_qa_pairs(self, qa_text: str) -> List[Dict]:
        """Parse Q&A pairs from text response"""
        qa_pairs = []
        lines = qa_text.split('\n')
        
        current_q = None
        current_a = None
        
        for line in lines:
            line = line.strip()
            if not line:
                continue
            
            # Match Q patterns
            if (line.upper().startswith('Q') and ':' in line and 
                any(line.split(':')[0].replace('Q', '').replace('q', '').strip().isdigit() 
                    for _ in [1])):
                if current_q and current_a:
                    qa_pairs.append({
                        "question": current_q,
                        "answer": current_a.strip(),
                        "id": len(qa_pairs) + 1
                    })
                
                question_num = line.split(':')[0]
                current_q = line[len(question_num)+1:].strip()
                current_a = ""
            
            # Match A patterns
            elif (line.upper().startswith('A') and ':' in line and 
                  any(line.split(':')[0].replace('A', '').replace('a', '').strip().isdigit() 
                      for _ in [1])):
                answer_num = line.split(':')[0]
                current_a = line[len(answer_num)+1:].strip()
            
            # Continuation of answer
            elif current_a is not None:
                current_a += " " + line
        
        # Add the last pair
        if current_q and current_a:
            qa_pairs.append({
                "question": current_q,
                "answer": current_a.strip(),
                "id": len(qa_pairs) + 1
            })
        
        return qa_pairs
    
    def extract_specific_info(self, text: str, query: str) -> Dict:
        """Extract specific information based on a custom query"""
        if not self.is_configured():
            return {"error": "Gemini API not configured"}
        
        max_chars = 50000
        if len(text) > max_chars:
            text = text[:max_chars]
        
        prompt = f"""
        Based on the following document, answer this specific query:
        
        Query: {query}
        
        Document text:
        {text}
        
        Provide a detailed and accurate answer, referencing specific parts of the document.
        """
        
        try:
            response = self.model.generate_content(prompt)
            return {
                "query": query,
                "answer": response.text,
                "status": "success"
            }
        except Exception as e:
            return {"error": f"Query failed: {str(e)}"}
    
    def compare_documents(self, text1: str, text2: str, name1: str, name2: str) -> Dict:
        """Compare two documents"""
        if not self.is_configured():
            return {"error": "Gemini API not configured"}
        
        # Truncate both texts
        max_chars_per_doc = 50000
        text1 = text1[:max_chars_per_doc] if len(text1) > max_chars_per_doc else text1
        text2 = text2[:max_chars_per_doc] if len(text2) > max_chars_per_doc else text2
        
        prompt = f"""
        Compare and contrast the following two documents:
        
        Document 1: "{name1}"
        {text1}
        
        Document 2: "{name2}"
        {text2}
        
        Provide:
        1. Key similarities
        2. Key differences
        3. Which document is more comprehensive/detailed
        4. Any contradictions between the documents
        5. Summary of comparison
        """
        
        try:
            response = self.model.generate_content(prompt)
            return {
                "document1": name1,
                "document2": name2,
                "comparison": response.text,
                "status": "success"
            }
        except Exception as e:
            return {"error": f"Comparison failed: {str(e)}"}
    
    def chat_with_document(self, text: str, conversation_history: List[Dict], user_message: str) -> Dict:
        """Chat with a document using conversation history"""
        if not self.is_configured():
            return {"error": "Gemini API not configured"}
        
        # Build conversation context
        context = f"""You are an expert AI Legal and Business Consultant. Your job is to analyze the provided contract summary and answer the user's questions.
        
        CRITICAL DIRECTIVE ON STYLE AND LENGTH:
        1. Keep all responses EXTREMELY short, punchy, and to the point. MAXIMUM 2-3 sentences.
        2. DO NOT write long paragraphs or use bullet points unless absolutely necessary.
        3. Be decisive. If asked whether to "accept" or "sign", give a clear verdict immediately (e.g., "Proceed with caution", "Do not sign", "Yes") followed by 1 sentence explaining the primary reason. 
        4. NEVER include generic disclaimers like "I am not a lawyer". Act like a confident, highly-paid consultant who values brevity.
        5. IF the user asks to "generate a dashboard" or "show the report", ONLY reply with "I have prepared the full analytics dashboard for you. Click the button below to view it." DO NOT generate text dashboards.
        
        Document context:
        {text[:50000]}
        
        Previous conversation:
        """
        
        for msg in conversation_history[-5:]:  # Keep last 5 messages for context
            context += f"\n{msg['role']}: {msg['content']}"
        
        context += f"\nUser: {user_message}\nAssistant:"
        
        try:
            response = self.model.generate_content(context)
            return {
                "user_message": user_message,
                "assistant_response": response.text,
                "status": "success"
            }
        except Exception as e:
            return {"error": f"Chat failed: {str(e)}"}
    
    def generate_questions_by_category(self, text: str, category: str, num_questions: int = 100) -> Dict:
        """Generate questions for a specific category"""
        if not self.is_configured():
            return {"error": "Gemini API not configured"}
        s
        prompt = f"""
        Generate {num_questions} questions about the following document, focusing on: {category}
        
        Document text:
        {text[:50000]}
        
        Return in format:
        Q1: [Question]
        A1: [Answer]
        """
        
        try:
            response = self.model.generate_content(prompt)
            qa_pairs = self._parse_qa_pairs(response.text)
            return {
                "category": category,
                "qa_pairs": qa_pairs,
                "status": "success"
            }
        except Exception as e:
            return {"error": f"Category questions failed: {str(e)}"}

# Create a singleton instance
gemini_handler = GeminiHandler()