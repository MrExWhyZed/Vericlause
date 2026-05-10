# list_models.py
import google.generativeai as genai
from dotenv import load_dotenv
import os

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")
genai.configure(api_key=api_key)

print("\n" + "="*50)
print("AVAILABLE MODELS FOR YOUR API KEY")
print("="*50 + "\n")

for model in genai.list_models():
    if 'generateContent' in model.supported_generation_methods:
        print(f"MODEL: {model.name}")
        print(f"  Display Name: {model.display_name}")
        print()

print("="*50)
print("Copy one of these model names to your .env file")
print("Example: GEMINI_MODEL=models/gemini-pro")