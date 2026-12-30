
import os

import psycopg
from fastapi import FastAPI, HTTPException

app = FastAPI(
    title="SecureKube API",
    description="Backend API for the Docker/Kubernetes security project",
    version="1.0.0",
)


@app.get("/")
def root():
    return {
        "application": "SecureKube",
        "message": "Backend is running",
        "version": "1.0.0",
    }


@app.get("/health")
def health():
    return {"status": "healthy"}


@app.get("/db-check")
def database_check():
    try:
        with psycopg.connect(
            host=os.getenv("DB_HOST", "localhost"),
            port=int(os.getenv("DB_PORT", "5432")),
            dbname=os.getenv("DB_NAME", "securekube"),
            user=os.getenv("DB_USER", "appuser"),
            password=os.getenv("DB_PASSWORD", "change_me"),
            connect_timeout=3,
        ) as connection:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                cursor.fetchone()

        return {"database": "connected", "status": "healthy"}

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Database connection unavailable",
        )
