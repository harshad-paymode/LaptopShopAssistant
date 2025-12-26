# Laptop Shop Assistant

A conversational web assistant that helps users pick from the **top 3 laptops** for their needs using an LLM plus a structured laptop‑spec dataset.

## Features

- Chat in natural language about your laptop needs (budget, usage, size, etc.).
- Assistant asks follow‑up questions if important details are missing.
- Converts your answers into a structured **user profile**.
- Scores all laptops in the dataset and recommends the **top 3**.
- Generates a friendly explanation of why each laptop is a good fit.
- Maintains per‑user conversation state using cookies and a small in‑memory store.

## How It Works 
  Starts a fresh session:
  - Initializes the base conversation with `initialize_conversation`.
  - Calls `get_chat_completions_gemini` to get the assistant’s introduction.
  - Stores the conversation in `SESSION_STORE` under a session id cookie.

  Main chat endpoint:
  1. Appends the user message to the current conversation.
  2. Calls `get_chat_completions_gemini`.
  3. If the model returns a **dict** of features as per user requirement:
     - `intent_confirmation_layer` checks for missing fields.
     - If something is missing, the assistant asks for those details.
     - When all info is present:
       - `dictionary_present` builds a user profile.
       - `compare_laptops_with_user` finds the top 3 laptops.
       - `recommendation_validation` cleans the final list.
       - `initialize_conv_reco` creates a recommendation conversation and the LLM explains the chosen laptops.
  4. Once recommendations are done, further messages continue in the recommendation thread (`conversation_reco`), so the user can ask follow‑up questions or request alternatives.

- `GET /restart`  
  Clears the session and returns a fresh introduction.

> Note: `SESSION_STORE` is in‑memory for simplicity; in production we can use a persistent store such as Redis.

