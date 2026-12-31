"""SecureStories REST API. The browser is a client; authorization is enforced here."""
import hashlib
import os
import re
import secrets
from datetime import timedelta
from functools import wraps

import psycopg
from psycopg.rows import dict_row
from flask import Flask, Response, g, jsonify, request, session
from werkzeug.security import check_password_hash, generate_password_hash

app = Flask(__name__)
app.config.update(
    SECRET_KEY=os.environ["SECRET_KEY"],
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Strict",
    SESSION_COOKIE_SECURE=os.getenv("COOKIE_SECURE", "false").lower() == "true",
    PERMANENT_SESSION_LIFETIME=timedelta(minutes=30),
    SESSION_REFRESH_EACH_REQUEST=False,
    MAX_CONTENT_LENGTH=256 * 1024,
)
GENRES = ("General", "Adventure", "Mystery", "Fantasy", "Science fiction", "Drama")
USERNAME_PATTERN = re.compile(r"[a-z0-9_.-]{3,40}")
# Similar password hash work for nonexistent and existing accounts.
DUMMY_HASH = generate_password_hash(secrets.token_hex(32))


def get_db():
    return psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row)


def error(message, code):
    return jsonify({"error": message}), code


@app.after_request
def private_api(response):
    if request.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.errorhandler(413)
def too_large(_):
    return error("Request too large", 413)


def token_hash(token):
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def current_user():
    token = session.get("auth_token")
    if not isinstance(token, str):
        return None
    with get_db() as conn:
        return conn.execute(
            """SELECT u.id, u.username, u.role, s.csrf_token
               FROM auth_sessions s JOIN users u ON u.id = s.user_id
               WHERE s.token_hash = %s AND s.expires_at > CURRENT_TIMESTAMP""",
            (token_hash(token),)
        ).fetchone()


def session_payload(user):
    return {
        "username": user["username"], "role": user["role"],
        "csrf_token": user["csrf_token"]
    }


def start_session(user):
    token = secrets.token_urlsafe(32)
    csrf = secrets.token_hex(32)
    previous = session.get("auth_token")
    with get_db() as conn:
        if isinstance(previous, str):
            conn.execute("DELETE FROM auth_sessions WHERE token_hash=%s", (token_hash(previous),))
        conn.execute("DELETE FROM auth_sessions WHERE expires_at <= CURRENT_TIMESTAMP")
        conn.execute(
            """INSERT INTO auth_sessions(token_hash,user_id,csrf_token,expires_at)
               VALUES (%s,%s,%s,CURRENT_TIMESTAMP + INTERVAL '30 minutes')""",
            (token_hash(token), user["id"], csrf)
        )
    session.clear()
    session.permanent = True
    session["auth_token"] = token
    return jsonify(session_payload({**user, "csrf_token": csrf}))


def csrf_valid():
    received = request.headers.get("X-CSRF-Token", "")
    return secrets.compare_digest(g.user["csrf_token"].encode(), received.encode())


def require_access(*, admin=False, csrf=False):
    def decorate(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            g.user = current_user()
            if g.user is None:
                session.clear()
                return error("Authentication required", 401)
            if admin and g.user["role"] != "admin":
                return error("Access denied", 403)
            if csrf and not csrf_valid():
                return error("Invalid CSRF token", 403)
            return func(*args, **kwargs)
        return wrapper
    return decorate


@app.get("/api/health")
def health():
    return jsonify(status="ok")


@app.post("/api/register")
def register():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error("Invalid request", 400)
    username, password = data.get("username"), data.get("password")
    if not isinstance(username, str) or not isinstance(password, str):
        return error("Invalid registration", 400)
    username = username.strip().lower()
    if not USERNAME_PATTERN.fullmatch(username):
        return error("Use 3–40 letters, digits, dots, underscores or hyphens", 400)
    if not 12 <= len(password) <= 128:
        return error("Password must contain 12–128 characters", 400)
    # Public registration can never grant administrator rights.
    try:
        with get_db() as conn:
            user = conn.execute(
                """INSERT INTO users(username,password_hash,role)
                   VALUES (%s,%s,'user') RETURNING id,username,role""",
                (username, generate_password_hash(password))
            ).fetchone()
    except psycopg.errors.UniqueViolation:
        return error("Username is unavailable", 409)
    return start_session(user), 201


@app.post("/api/login")
def login():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error("Invalid request", 400)
    username, password = data.get("username"), data.get("password")
    if not isinstance(username, str) or not isinstance(password, str):
        return error("Invalid credentials", 401)
    if len(username) > 100 or len(password) > 128:
        return error("Invalid credentials", 401)
    with get_db() as conn:
        user = conn.execute(
            "SELECT id,username,role,password_hash FROM users WHERE username=%s",
            (username.strip().lower(),)
        ).fetchone()
    valid = check_password_hash(user["password_hash"] if user else DUMMY_HASH, password)
    if not user or not valid:
        return error("Invalid credentials", 401)
    return start_session(user)


@app.get("/api/me")
@require_access()
def me():
    return jsonify(session_payload(g.user))


@app.post("/api/logout")
@require_access(csrf=True)
def logout():
    with get_db() as conn:
        conn.execute("DELETE FROM auth_sessions WHERE token_hash=%s",
                     (token_hash(session["auth_token"]),))
    session.clear()
    return jsonify(message="Logged out")


@app.get("/api/covers")
@require_access()
def covers():
    with get_db() as conn:
        rows = conn.execute(
            "SELECT image_key,label FROM images WHERE kind='cover' ORDER BY image_key"
        ).fetchall()
    return jsonify(rows)


@app.get("/api/images/<key>")
@require_access()
def image(key):
    with get_db() as conn:
        item = conn.execute("SELECT mime_type,image_data FROM images WHERE image_key=%s", (key,)).fetchone()
    if item is None:
        return error("Image not found", 404)
    return Response(bytes(item["image_data"]), mimetype=item["mime_type"])


@app.get("/api/stories")
@require_access()
def stories():
    with get_db() as conn:
        rows = conn.execute(
            """SELECT s.*, (f.story_id IS NOT NULL) AS is_favorite
               FROM stories s LEFT JOIN favorites f
               ON f.story_id=s.id AND f.user_id=%s ORDER BY s.id DESC""",
            (g.user["id"],)
        ).fetchall()
    return jsonify(rows)


def story_input():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return None
    title, content = data.get("title"), data.get("content")
    genre = data.get("genre", "General")
    cover = data.get("cover_key")
    if not isinstance(title, str) or not isinstance(content, str):
        return None
    title, content = title.strip(), content.strip()
    if not 1 <= len(title) <= 200 or not 1 <= len(content) <= 50000:
        return None
    if genre not in GENRES or (cover is not None and not isinstance(cover, str)):
        return None
    return title, content, genre, cover


def choose_cover(conn, cover):
    if cover is None or cover == "auto":
        result = conn.execute("SELECT image_key FROM images WHERE kind='cover' ORDER BY random() LIMIT 1").fetchone()
    else:
        result = conn.execute("SELECT image_key FROM images WHERE kind='cover' AND image_key=%s", (cover,)).fetchone()
    return result["image_key"] if result else None


@app.post("/api/stories")
@require_access(admin=True, csrf=True)
def create_story():
    values = story_input()
    if values is None:
        return error("Invalid story", 400)
    title, content, genre, cover = values
    with get_db() as conn:
        key = choose_cover(conn, cover)
        if key is None:
            return error("Invalid cover", 400)
        story = conn.execute(
            """INSERT INTO stories(title,content,genre,cover_key)
               VALUES (%s,%s,%s,%s) RETURNING *""",
            (title, content, genre, key)
        ).fetchone()
    return jsonify(story), 201


@app.put("/api/stories/<int:story_id>")
@require_access(admin=True, csrf=True)
def update_story(story_id):
    values = story_input()
    if values is None:
        return error("Invalid story", 400)
    title, content, genre, cover = values
    with get_db() as conn:
        old = conn.execute("SELECT cover_key FROM stories WHERE id=%s FOR UPDATE", (story_id,)).fetchone()
        if old is None:
            return error("Story not found", 404)
        key = old["cover_key"] if cover is None else choose_cover(conn, cover)
        if key is None:
            return error("Invalid cover", 400)
        story = conn.execute(
            """UPDATE stories SET title=%s,content=%s,genre=%s,cover_key=%s,
               updated_at=CURRENT_TIMESTAMP WHERE id=%s RETURNING *""",
            (title, content, genre, key, story_id)
        ).fetchone()
    return jsonify(story)


@app.delete("/api/stories/<int:story_id>")
@require_access(admin=True, csrf=True)
def delete_story(story_id):
    with get_db() as conn:
        story = conn.execute("DELETE FROM stories WHERE id=%s RETURNING id", (story_id,)).fetchone()
    return jsonify(message="Story deleted") if story else error("Story not found", 404)


@app.put("/api/favorites/<int:story_id>")
@require_access(csrf=True)
def add_favorite(story_id):
    with get_db() as conn:
        # Lock the story against concurrent deletion during insertion.
        if not conn.execute("SELECT id FROM stories WHERE id=%s FOR KEY SHARE", (story_id,)).fetchone():
            return error("Story not found", 404)
        conn.execute(
            "INSERT INTO favorites(user_id,story_id) VALUES (%s,%s) ON CONFLICT DO NOTHING",
            (g.user["id"], story_id)
        )
    return jsonify(is_favorite=True)


@app.delete("/api/favorites/<int:story_id>")
@require_access(csrf=True)
def remove_favorite(story_id):
    with get_db() as conn:
        conn.execute("DELETE FROM favorites WHERE user_id=%s AND story_id=%s", (g.user["id"], story_id))
    return jsonify(is_favorite=False)
