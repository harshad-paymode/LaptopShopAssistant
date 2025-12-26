from google import genai
from tenacity import retry, wait_random_exponential, stop_after_attempt
from google.genai import types
import time
import os
from custom_settings import custom_safety_settings, custom_functions_schema
from dotenv import load_env

MODEL = os.getenv("MODEL_NAME")
GEMINI_API_KEY = os.getenv("GEMINI_KEY")
client = genai.Client(api_key = GEMINI_API_KEY)

# --- Helper Function (No Change Needed) ---
def to_gemini_format(messages):
    """
    Converts a universal list of message dictionaries (OpenAI-style) 
    into Gemini's required system_instruction and contents list for multi-turn chat.
    """
    gemini_contents = []
    system_instruction = ""
    
    # 1. Separate System Instruction from History
    if messages and messages[0]['role'] == 'system':
        system_instruction = messages[0]['content']
        history = messages[1:]
    else:
        history = messages

    # 2. Convert remaining history (User/Assistant/Tool) to types.Content
    for message in history:
        # Map common roles to Gemini's expected roles
        role_map = {'user': 'user', 'assistant': 'model', 'model': 'model', 'tool': 'function'}
        role = role_map.get(message['role'], 'user')
        
        # Create the Content object (Gemini's required structure)
        # Assuming the 'content' field is always text for this example

        content_part = types.Content(
            role=role, 
            parts=[types.Part(message['content'])]
        )
        gemini_contents.append(content_part)
    return system_instruction, gemini_contents

# Define a Gemini API call function with retry logic
# Note: Tenacity works the same way for Gemini as it does for OpenAI
@retry(wait=wait_random_exponential(min=1, max=20), stop=stop_after_attempt(6))
def get_chat_completions_gemini(messages, function_call=True):
    time.sleep(3)
    """
    Calls the Gemini API to get laptop information using function calling, 
    with optional JSON forcing and safety settings.
    """
    system_instruction, contents = to_gemini_format(messages)

    # If the api is needed to be called with custom functions
    if function_call:
        response = client.models.generate_content(
            model=MODEL,
            contents=contents,
            config=types.GenerateContentConfig(
                thinking_config=types.ThinkingConfig(thinking_budget=2048),
                safety_settings = custom_safety_settings,
                tools = [types.Tool(function_declarations=[custom_functions_schema])],
                system_instruction=system_instruction,
                temperature=0,
            )
        )
    else:
        response = client.models.generate_content(
            model=MODEL,
            contents=contents,
            config=types.GenerateContentConfig(
                thinking_config=types.ThinkingConfig(thinking_budget=2048),
                safety_settings = custom_safety_settings,
                system_instruction=system_instruction,
                temperature=0,
            )
        )
    # --- DYNAMIC RESPONSE HANDLING LOGIC ---
    if response.function_calls:
        # The model chose to call a function
        function_calls = response.function_calls
        
        # For this example, we return the structured call itself.
        return function_calls[0].args
        
    elif response.text:
        # The model chose to reply with a conversational text response
        return  response.text
        