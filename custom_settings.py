from google.genai import types

# --- Define the function schema for intent confirmation ---
custom_functions_schema = {
            'name': 'intent_confirmation_layer',
            'description': 'Get the laptop information from the body of the input text',
            'parameters': {
                'type': 'object',
                'properties': {
                    'GPU_intensity': {'type': 'string', 'description': 'low or medium or high based on user requirement on GPU capacity of Laptop'},
                    'display_quality': {'type': 'string', 'description': 'low or medium or high based on user requirement on screen/display qualities of Laptop'},
                    'Portability': {'type': 'string', 'description': 'low or medium or high based on user requirement on ease of Portability of Laptop'},
                    'Multitasking': {'type': 'string', 'description': 'low or medium or high based on user requirement on Multitasking capability of Laptop'},
                    'Processing_speed': {'type': 'string', 'description': 'low or medium or high based on user requirement on Processing speed of Laptop'},
                    'Budget': {'type': 'integer', 'description': 'Budget of a laptop in rupees, it will be an ineger value in form of a string.'}
                },
                'required': ["GPU_intensity", "display_quality", "Portability", "Multitasking", "Processing_speed", "Budget"]
            }
        }
# --- Define the custom safety settings ---

# Setting a threshold to BLOCK_NONE effectively disables that filter.
# Setting to BLOCK_ALWAYS blocks everything in that category.
# BLOCK_MEDIUM_AND_ABOVE is often a good balance.

custom_safety_settings = [
    types.SafetySetting(
        category=types.HarmCategory.HARM_CATEGORY_HARASSMENT,
        threshold=types.HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE
    ),
    types.SafetySetting(
        category=types.HarmCategory.HARM_CATEGORY_HATE_SPEECH,
        threshold=types.HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE
    ),
    types.SafetySetting(
        category=types.HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
        threshold=types.HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE
    ),
    types.SafetySetting(
        category=types.HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
        threshold=types.HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE
    ),
]