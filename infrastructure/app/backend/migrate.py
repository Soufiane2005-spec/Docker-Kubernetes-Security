"""Idempotent, non-destructive migration for the existing SecureStories database."""
import os
from pathlib import Path
import psycopg

ROOT = Path(__file__).resolve().parent
IMAGES = [
    ("cover-0", "Desert journey", "cover"),
    ("cover-1", "Rainy alley", "cover"),
    ("cover-2", "Mountain night", "cover"),
    ("hero", "Railway at dusk", "hero"),
]

with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
    # Prevent concurrent migrations in a single database.
    conn.execute("SELECT pg_advisory_xact_lock(624839)")
    # No user, story or password is replaced.
    conn.execute((ROOT / "schema.sql").read_text(encoding="utf-8"))
    for key, label, kind in IMAGES:
        image = (ROOT / "seed_images" / (key + ".jpg")).read_bytes()
        conn.execute(
            """INSERT INTO images(image_key, label, kind, mime_type, image_data)
               VALUES (%s, %s, %s, 'image/jpeg', %s)
               ON CONFLICT(image_key) DO NOTHING""",
            (key, label, kind, image)
        )
    conn.execute(
        """UPDATE stories SET cover_key = 'cover-' || (id % 3)::text
           WHERE cover_key IS NULL"""
    )
    conn.execute("ALTER TABLE stories ALTER COLUMN cover_key SET NOT NULL")

print("Migration completed. Existing stories and accounts preserved.")
