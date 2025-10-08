import json
from flask import Flask, render_template, request, session
from flask_socketio import SocketIO
from pymongo import MongoClient

# --- MongoDB Setup ---
try:
    client = MongoClient("mongodb://localhost:27017/")
    db = client.live_poll_db
    polls = db.polls
    client.server_info()
    print("✅ MongoDB connected.")
except Exception as e:
    print(f"❌ MongoDB connection error: {e}")
    polls = None

# --- Flask + Socket.IO ---
app = Flask(__name__)
app.secret_key = "supersecretkey"  # Change this to a random secret in production
socketio = SocketIO(app, cors_allowed_origins="*")

# --- Helper Functions ---
def get_poll():
    if polls is None:
        return None
    poll = polls.find_one_and_update(
        {"pollId": "main"},
        {"$setOnInsert": {"question": "Default Question", "options": {"A": 0, "B": 0}}},
        upsert=True,
        return_document=True
    )
    return json.loads(json.dumps(poll, default=str))

def broadcast_poll():
    poll = get_poll()
    if poll:
        socketio.emit("poll_update", poll)

# --- Routes ---
@app.route("/")
def index():
    return render_template("index.html")  # loads templates/inatex.html

# --- Socket.IO Events ---
@socketio.on("connect")
def handle_connect(auth=None):
    sid = request.sid
    print(f"🟢 Client connected: {sid}")
    poll = get_poll()
    if poll:
        socketio.emit("poll_update", poll, room=sid)

@socketio.on("disconnect")
def handle_disconnect():
    print("🔴 Client disconnected")

@socketio.on("submit_vote")
def handle_vote(option):
    # Check if user has already voted in this session
    if session.get("has_voted"):
        return  # Ignore multiple votes from same session
    if polls is not None:
        polls.update_one({"pollId": "main"}, {"$inc": {f"options.{option}": 1}})
        session["has_voted"] = True
        broadcast_poll()

@socketio.on("create_poll")
def handle_new_poll(data):
    question = data.get("question")
    options = data.get("options")
    if question and options and polls is not None:
        polls.update_one(
            {"pollId": "main"},
            {"$set": {"question": question, "options": {o: 0 for o in options}}},
            upsert=True
        )
        broadcast_poll()

# --- Run Server ---
if __name__ == "__main__":
    print("🚀 Flask + Socket.IO server running at http://localhost:5050")
    socketio.run(app, host="0.0.0.0", port=5050, debug=True)
