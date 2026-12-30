import argparse
import os
import re
from getpass import getpass

import psycopg
from werkzeug.security import generate_password_hash

parser = argparse.ArgumentParser(description="Local account provisioning")
parser.add_argument("username")
parser.add_argument("role", choices=["user", "admin"])
args = parser.parse_args()
username = args.username.strip().lower()
if not re.fullmatch(r"[a-z0-9_.-]{3,40}", username):
    raise SystemExit("Use 3–40 letters, digits, dots, underscores or hyphens.")
password = getpass("Password: ")
if password != getpass("Confirm password: "):
    raise SystemExit("Passwords do not match.")
if not 12 <= len(password) <= 128:
    raise SystemExit("Password must contain 12–128 characters.")
try:
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        conn.execute("SELECT pg_advisory_xact_lock(624840)")
        if args.role == "admin" and conn.execute(
            "SELECT 1 FROM users WHERE role = 'admin'"
        ).fetchone():
            raise SystemExit("An administrator already exists.")
        conn.execute(
            "INSERT INTO users(username,password_hash,role) VALUES (%s,%s,%s)",
            (username, generate_password_hash(password), args.role)
        )
except psycopg.errors.UniqueViolation:
    raise SystemExit("Username or administrator already exists.")
print(f"User {username} created with role {args.role}.")
