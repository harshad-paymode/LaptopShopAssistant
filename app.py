from flask import Flask, request, jsonify, render_template, make_response
import uuid
from functools import wraps

# Import the modules you already have in your bot implementation
from chat_completions import get_chat_completions_gemini
from initialize_conversation import initialize_conversation
from intent_confirmation import intent_confirmation_layer
from convert_to_dictionary import dictionary_present
from compare_and_select import compare_laptops_with_user, recommendation_validation
from product_recommendation import initialize_conv_reco

app = Flask(__name__)

# Very small in-memory store for session state (for demo/prototype only).
# For production use an external store like Redis.
SESSION_STORE = {}

def get_session_id():
    sid = request.cookies.get("sid")
    if not sid:
        sid = str(uuid.uuid4())
    return sid

def make_default_state():
    return {
        "conversation": [],
        "top_3_laptops": None,
        "confirmation": "No",
        "reco_done": "No",
        "validated_reco": None,
        "conversation_reco": None,
        "response_profile": None
    }

def with_state(f):
    @wraps(f)
    def wrapped(*args, **kwargs):
        sid = get_session_id()
        if sid not in SESSION_STORE:
            # Initialize default state
            SESSION_STORE[sid] = make_default_state()
        response = f(SESSION_STORE[sid], *args, **kwargs)
        # attach cookie if new session id was created
        resp = make_response(response)
        resp.set_cookie("sid", sid)
        return resp
    return wrapped

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/start", methods=["GET"])
@with_state
def start(state):
    """
    Initialize the conversation and return the assistant introduction.
    This endpoint intentionally resets the session state so a fresh conversation starts.
    """
    sid = get_session_id()

    # Reset the entire session state for a fresh conversation
    SESSION_STORE[sid] = make_default_state()

    # initialize conversation structure
    conversation = initialize_conversation()
    SESSION_STORE[sid]["conversation"] = conversation

    # call your existing completion function to get introduction
    introduction = get_chat_completions_gemini(conversation)

    # keep the assistant intro in the conversation history
    SESSION_STORE[sid]["conversation"].append({"role": "model", "content": str(introduction)})

    return jsonify({"reply": str(introduction), "status": "started"})

@app.route("/restart", methods=["GET"])
@with_state
def restart(state):
    """
    Explicit restart endpoint that clears all session variables and returns a fresh assistant intro.
    Use this when the user clicks the 'Restart' button.
    """
    sid = get_session_id()

    # Reset session store completely
    SESSION_STORE[sid] = make_default_state()

    conversation = initialize_conversation()
    SESSION_STORE[sid]["conversation"] = conversation

    introduction = get_chat_completions_gemini(conversation)
    SESSION_STORE[sid]["conversation"].append({"role": "model", "content": str(introduction)})

    return jsonify({"reply": str(introduction), "status": "restarted"})

@app.route("/send", methods=["POST"])
@with_state
def send(state):
    """
    Receive a user message, run through your dialogue logic, and return assistant reply.
    """
    data = request.get_json()
    user_text = data.get("message", "").strip()
    if not user_text:
        return jsonify({"error": "empty message"}), 400

    # Flow mirrors your original dialogue_mgmt_system logic
    if state["top_3_laptops"] is None:
        # working with the primary conversation until recommendations are produced
        state["conversation"].append({"role": "user", "content": user_text})
        response_assistant = get_chat_completions_gemini(state["conversation"])

        # If your model returns a dict (intent/slots), run intent confirmation
        if isinstance(response_assistant, dict):
            missing_parameters = intent_confirmation_layer(response_assistant)
            if missing_parameters:
                # ask user to specify missing parameters
                state["conversation"].append({"role": "model", "content": str(response_assistant)})
                return jsonify({
                    "reply": "Could you please specify the following information?",
                    "missing": missing_parameters
                })
            else:
                state["confirmation"] = "Yes"

        if state["confirmation"] == "No":
            state["conversation"].append({"role": "model", "content": str(response_assistant)})
            return jsonify({"reply": str(response_assistant)})

        # All required info present, proceed to build dictionary and get recommendations
        try:
            user_profile = dictionary_present(response_assistant)
        except Exception:
            user_profile = None

        state["response_profile"] = user_profile

        # fetch products and validate
        state["top_3_laptops"] = compare_laptops_with_user(user_profile)
        validated_reco = recommendation_validation(state["top_3_laptops"])
        state["validated_reco"] = validated_reco

        if validated_reco and state["reco_done"] == "No":
            conversation_reco = initialize_conv_reco(validated_reco)
            conversation_reco.append({"role": "user", "content": "This is my user profile" + str(user_profile)})
            reco_response = get_chat_completions_gemini(conversation_reco, function_call=False)
            conversation_reco.append({"role": "model", "content": str(reco_response)})
            state["conversation_reco"] = conversation_reco
            state["reco_done"] = "Yes"

            return jsonify({
                "reply": str(reco_response),
                "recommendations": validated_reco
            })

        return jsonify({
            "reply": "I found these products. Would you like to see them?",
            "top_products": state["top_3_laptops"]
        })

    # If recommendations are done, continue with the recommendation conversation thread
    if state["reco_done"] == "Yes":
        conversation_reco = state.get("conversation_reco", [])
        conversation_reco.append({"role": "user", "content": user_text})
        response = get_chat_completions_gemini(conversation_reco, function_call=False)
        conversation_reco.append({"role": "model", "content": str(response)})
        state["conversation_reco"] = conversation_reco
        return jsonify({"reply": str(response)})

    return jsonify({"reply": "Sorry, I couldn't process that message."}), 500

if __name__ == "__main__":
    app.run(debug=True, port=5000)