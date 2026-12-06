
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from datetime import datetime
from pypdf import PdfReader
from io import BytesIO
from pathlib import Path
from typing import Optional
import sqlite3
import requests
import psutil
import shutil
import os
import subprocess
import hashlib

app = FastAPI(title="NOVA 2.0")

OLLAMA_URL = "http://127.0.0.1:11434/api/chat"
MODEL = "qwen3.5:4b"

MAX_PDF_SIZE = 10 * 1024 * 1024
MAX_TEXT_LENGTH = 20000
CHUNK_SIZE = 1800

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(exist_ok=True)
DB_PATH = DATA_DIR / "nova.db"

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# REQUEST MODELS

class ChatRequest(BaseModel):
    message: str


class MessageRequest(BaseModel):
    role: str
    text: str


class NoteRequest(BaseModel):
    title: str
    content: str


class TaskRequest(BaseModel):
    title: str
    due_date: Optional[str] = None
    completed: bool = False


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    due_date: Optional[str] = None
    completed: Optional[bool] = None


# DATABASE

def get_db():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def init_database():
    with get_db() as db:

        db.execute("""
            CREATE TABLE IF NOT EXISTS chats (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
        """)

        db.execute("""
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                chat_id INTEGER NOT NULL,
                role TEXT NOT NULL,
                text TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY(chat_id) REFERENCES chats(id)
            )
        """)

        db.execute("""
            CREATE TABLE IF NOT EXISTS notes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
        """)

        db.execute("""
            CREATE TABLE IF NOT EXISTS tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                due_date TEXT,
                completed INTEGER DEFAULT 0,
                created_at TEXT NOT NULL
            )
        """)

        # PDF SUMMARY HISTORY
        db.execute("""
            CREATE TABLE IF NOT EXISTS pdf_summaries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                filename TEXT NOT NULL,
                summary TEXT NOT NULL,
                pages INTEGER DEFAULT 0,
                created_at TEXT NOT NULL
            )
        """)


init_database()


# AI ENGINE

def ask_ollama(messages, num_predict=700):

    try:
        response = requests.post(
            OLLAMA_URL,
            json={
                "model": MODEL,
                "messages": messages,
                "stream": False,
                "think": False,
                "options": {
                    "num_ctx": 4096,
                    "num_predict": num_predict
                }
            },
            timeout=240
        )

        response.raise_for_status()

        result = response.json()

        content = result.get(
            "message", {}
        ).get("content", "")

        if not content.strip():
            raise HTTPException(
                502,
                "AI returned an empty response."
            )

        return content.strip()

    except requests.exceptions.ConnectionError:
        raise HTTPException(503, "Ollama is not running.")

    except requests.exceptions.Timeout:
        raise HTTPException(504, "AI response timed out.")

    except requests.exceptions.HTTPError as e:
        details = (
            e.response.text
            if e.response is not None
            else str(e)
        )
        raise HTTPException(502, details)

    except requests.exceptions.RequestException as e:
        raise HTTPException(502, str(e))


# PDF HELPERS

def split_text(text):
    return [
        text[i:i + CHUNK_SIZE].strip()
        for i in range(0, len(text), CHUNK_SIZE)
        if text[i:i + CHUNK_SIZE].strip()
    ]


# HOME

@app.get("/")
def home():
    return {
        "assistant": "NOVA 2.0",
        "status": "Online",
        "message": "NOVA backend is running!"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "time": datetime.now().isoformat()
    }


# SYSTEM MONITOR

@app.get("/system")
def system_info():

    memory = psutil.virtual_memory()

    # Read NVIDIA GPU details through the installed NVIDIA utility.
    gpu_info = {
        "available": False,
        "name": None,
        "utilization": None,
        "memory_used_mb": None,
        "memory_total_mb": None
    }

    try:
        result = subprocess.run(
            [
                "nvidia-smi",
                "--query-gpu=name,utilization.gpu,memory.used,memory.total",
                "--format=csv,noheader,nounits"
            ],
            capture_output=True,
            text=True,
            timeout=5,
            check=True
        )

        first_gpu = result.stdout.strip().splitlines()[0]
        parts = [part.strip() for part in first_gpu.split(",")]

        if len(parts) >= 4:
            gpu_info = {
                "available": True,
                "name": parts[0],
                "utilization": int(float(parts[1])) if parts[1].replace('.', '', 1).isdigit() else 0,
                "memory_used_mb": int(float(parts[2])) if parts[2].replace('.', '', 1).isdigit() else 0,
                "memory_total_mb": int(float(parts[3])) if parts[3].replace('.', '', 1).isdigit() else 0
            }

    except (FileNotFoundError, subprocess.SubprocessError, IndexError, ValueError):
        # Keep CPU/RAM monitoring available even if NVIDIA telemetry is unavailable.
        pass

    return {
        "cpu_usage": psutil.cpu_percent(interval=0.2),
        "ram_usage": memory.percent,
        "ram_used_gb": round(memory.used / (1024 ** 3), 2),
        "ram_total_gb": round(memory.total / (1024 ** 3), 2),
        "gpu": gpu_info
    }


# CHAT HISTORY

@app.post("/chats")
def create_chat():

    now = datetime.now().isoformat()

    with get_db() as db:

        cursor = db.execute(
            """
            INSERT INTO chats
            (title, created_at, updated_at)
            VALUES (?, ?, ?)
            """,
            ("New conversation", now, now)
        )

        chat_id = cursor.lastrowid

    return {
        "id": chat_id,
        "title": "New conversation"
    }


@app.get("/chats")
def get_chats():

    with get_db() as db:
        rows = db.execute(
            "SELECT * FROM chats ORDER BY updated_at DESC"
        ).fetchall()

    return [dict(row) for row in rows]


@app.get("/chats/{chat_id}")
def get_chat(chat_id: int):

    with get_db() as db:

        chat = db.execute(
            "SELECT * FROM chats WHERE id = ?",
            (chat_id,)
        ).fetchone()

        if not chat:
            raise HTTPException(404, "Chat not found.")

        messages = db.execute(
            """
            SELECT role, text, created_at
            FROM messages
            WHERE chat_id = ?
            ORDER BY id
            """,
            (chat_id,)
        ).fetchall()

    return {
        "chat": dict(chat),
        "messages": [dict(row) for row in messages]
    }


@app.post("/chats/{chat_id}/messages")
def save_message(chat_id: int, data: MessageRequest):

    if data.role not in ("user", "assistant"):
        raise HTTPException(400, "Invalid message role.")

    if not data.text.strip():
        raise HTTPException(400, "Message cannot be empty.")

    now = datetime.now().isoformat()

    with get_db() as db:

        chat = db.execute(
            "SELECT id FROM chats WHERE id = ?",
            (chat_id,)
        ).fetchone()

        if not chat:
            raise HTTPException(404, "Chat not found.")

        db.execute(
            """
            INSERT INTO messages
            (chat_id, role, text, created_at)
            VALUES (?, ?, ?, ?)
            """,
            (chat_id, data.role, data.text, now)
        )

        if data.role == "user":

            count = db.execute(
                "SELECT COUNT(*) FROM messages WHERE chat_id = ?",
                (chat_id,)
            ).fetchone()[0]

            if count == 1:
                db.execute(
                    """
                    UPDATE chats
                    SET title = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (data.text[:45], now, chat_id)
                )
            else:
                db.execute(
                    """
                    UPDATE chats
                    SET updated_at = ?
                    WHERE id = ?
                    """,
                    (now, chat_id)
                )

        else:
            db.execute(
                """
                UPDATE chats
                SET updated_at = ?
                WHERE id = ?
                """,
                (now, chat_id)
            )

    return {"status": "saved"}


@app.delete("/chats/{chat_id}")
def delete_chat(chat_id: int):

    with get_db() as db:

        db.execute(
            "DELETE FROM messages WHERE chat_id = ?",
            (chat_id,)
        )

        result = db.execute(
            "DELETE FROM chats WHERE id = ?",
            (chat_id,)
        )

        if result.rowcount == 0:
            raise HTTPException(404, "Chat not found.")

    return {"status": "deleted"}


# SMART NOTES

@app.post("/notes")
def create_note(data: NoteRequest):

    if not data.title.strip():
        raise HTTPException(400, "Note title is required.")

    now = datetime.now().isoformat()

    with get_db() as db:

        cursor = db.execute(
            """
            INSERT INTO notes
            (title, content, created_at, updated_at)
            VALUES (?, ?, ?, ?)
            """,
            (data.title.strip(), data.content, now, now)
        )

    return {
        "id": cursor.lastrowid,
        "title": data.title,
        "content": data.content,
        "status": "created"
    }


@app.get("/notes")
def get_notes():

    with get_db() as db:
        rows = db.execute(
            "SELECT * FROM notes ORDER BY updated_at DESC"
        ).fetchall()

    return [dict(row) for row in rows]


@app.put("/notes/{note_id}")
def update_note(note_id: int, data: NoteRequest):

    if not data.title.strip():
        raise HTTPException(400, "Note title is required.")

    now = datetime.now().isoformat()

    with get_db() as db:

        result = db.execute(
            """
            UPDATE notes
            SET title = ?, content = ?, updated_at = ?
            WHERE id = ?
            """,
            (data.title.strip(), data.content, now, note_id)
        )

        if result.rowcount == 0:
            raise HTTPException(404, "Note not found.")

    return {"status": "updated", "id": note_id}


@app.delete("/notes/{note_id}")
def delete_note(note_id: int):

    with get_db() as db:

        result = db.execute(
            "DELETE FROM notes WHERE id = ?",
            (note_id,)
        )

        if result.rowcount == 0:
            raise HTTPException(404, "Note not found.")

    return {"status": "deleted"}


# TO-DO TASKS

@app.post("/tasks")
def create_task(data: TaskRequest):

    if not data.title.strip():
        raise HTTPException(400, "Task title is required.")

    now = datetime.now().isoformat()

    with get_db() as db:

        cursor = db.execute(
            """
            INSERT INTO tasks
            (title, due_date, completed, created_at)
            VALUES (?, ?, ?, ?)
            """,
            (
                data.title.strip(),
                data.due_date,
                int(data.completed),
                now
            )
        )

    return {
        "id": cursor.lastrowid,
        "title": data.title,
        "due_date": data.due_date,
        "completed": data.completed,
        "status": "created"
    }


@app.get("/tasks")
def get_tasks():

    with get_db() as db:
        rows = db.execute(
            """
            SELECT * FROM tasks
            ORDER BY completed ASC, id DESC
            """
        ).fetchall()

    return [dict(row) for row in rows]


@app.patch("/tasks/{task_id}")
def update_task(task_id: int, data: TaskUpdate):

    updates = data.model_dump(exclude_unset=True)

    if not updates:
        raise HTTPException(400, "No task updates provided.")

    allowed = {"title", "due_date", "completed"}

    if not set(updates).issubset(allowed):
        raise HTTPException(400, "Invalid task fields.")

    if "title" in updates and (
        updates["title"] is None or not updates["title"].strip()
    ):
        raise HTTPException(400, "Task title cannot be empty.")

    if "completed" in updates:
        updates["completed"] = int(updates["completed"])

    if "title" in updates:
        updates["title"] = updates["title"].strip()

    query = ", ".join(
        f"{key} = ?" for key in updates
    )

    values = list(updates.values()) + [task_id]

    with get_db() as db:

        result = db.execute(
            f"UPDATE tasks SET {query} WHERE id = ?",
            values
        )

        if result.rowcount == 0:
            raise HTTPException(404, "Task not found.")

    return {"status": "updated", "id": task_id}


@app.delete("/tasks/{task_id}")
def delete_task(task_id: int):

    with get_db() as db:

        result = db.execute(
            "DELETE FROM tasks WHERE id = ?",
            (task_id,)
        )

        if result.rowcount == 0:
            raise HTTPException(404, "Task not found.")

    return {"status": "deleted", "id": task_id}


# AI CHAT

@app.post("/chat")
def chat(data: ChatRequest):

    if not data.message.strip():
        raise HTTPException(400, "Message is empty.")

    reply = ask_ollama(
        [
            {
                "role": "system",
                "content": (
                    "You are NOVA, a helpful personal AI assistant. "
                    "Give clear, accurate and friendly answers."
                )
            },
            {
                "role": "user",
                "content": data.message
            }
        ],
        num_predict=800
    )

    return {
        "reply": reply,
        "model": MODEL
    }


# PDF SUMMARIZER - AUTO SAVE

@app.post("/summarize")
async def summarize(file: UploadFile = File(...)):

    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(400, "Please upload a PDF file.")

    content = await file.read()

    if not content:
        raise HTTPException(400, "Uploaded PDF is empty.")

    if len(content) > MAX_PDF_SIZE:
        raise HTTPException(
            413,
            "PDF must be smaller than 10 MB."
        )

    try:

        reader = PdfReader(BytesIO(content))

        if reader.is_encrypted:
            raise HTTPException(
                400,
                "Password-protected PDFs are not supported."
            )

        extracted_text = "\n".join(
            page.extract_text() or ""
            for page in reader.pages
        )

        if not extracted_text.strip():
            raise HTTPException(
                400,
                "No readable text found in this PDF."
            )

        chunks = split_text(
            extracted_text[:MAX_TEXT_LENGTH]
        )

        section_summaries = []

        for index, chunk in enumerate(chunks, start=1):

            print(
                f"NOVA: Summarizing section {index}/{len(chunks)}"
            )

            prompt = f"""
You are NOVA, an expert study assistant.

Summarize this PDF section in simple language.
Include important definitions, formulas, facts and examples.
Use headings and bullet points.
Do not invent information.

PDF SECTION:
{chunk}
"""

            summary = ask_ollama(
                [{"role": "user", "content": prompt}],
                num_predict=700
            )

            section_summaries.append(
                f"## Section {index}\n\n{summary}"
            )

        final_summary = "\n\n---\n\n".join(
            section_summaries
        )

        now = datetime.now().isoformat()

        # SAVE SUMMARY IN SQLITE
        with get_db() as db:

            cursor = db.execute(
                """
                INSERT INTO pdf_summaries
                (filename, summary, pages, created_at)
                VALUES (?, ?, ?, ?)
                """,
                (
                    file.filename,
                    final_summary,
                    len(reader.pages),
                    now
                )
            )

            summary_id = cursor.lastrowid

        return {
            "id": summary_id,
            "filename": file.filename,
            "summary": final_summary,
            "pages": len(reader.pages),
            "chunks_processed": len(chunks),
            "model": MODEL,
            "created_at": now,
            "status": "saved"
        }

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            500,
            f"PDF processing failed: {str(e)}"
        )


# PDF SUMMARY HISTORY

@app.get("/pdf-history")
def get_pdf_history():

    with get_db() as db:

        rows = db.execute(
            """
            SELECT id, filename, pages, created_at
            FROM pdf_summaries
            ORDER BY id DESC
            """
        ).fetchall()

    return [dict(row) for row in rows]


@app.get("/pdf-history/{summary_id}")
def get_pdf_summary(summary_id: int):

    with get_db() as db:

        row = db.execute(
            """
            SELECT * FROM pdf_summaries
            WHERE id = ?
            """,
            (summary_id,)
        ).fetchone()

    if not row:
        raise HTTPException(
            404,
            "PDF summary not found."
        )

    return dict(row)


@app.delete("/pdf-history/{summary_id}")
def delete_pdf_summary(summary_id: int):

    with get_db() as db:

        result = db.execute(
            """
            DELETE FROM pdf_summaries
            WHERE id = ?
            """,
            (summary_id,)
        )

        if result.rowcount == 0:
            raise HTTPException(
                404,
                "PDF summary not found."
            )

    return {
        "status": "deleted",
        "id": summary_id
    }


# ============================================================
# NOVA AUTO-PILOT + WORKSPACE FILE MANAGER + DESKTOP AUTOMATION
# ============================================================

UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

# Restrict Auto-Pilot to common user folders. It never scans the whole drive.
def allowed_locations():
    home = Path.home()
    candidates = {
        "Downloads": home / "Downloads",
        "Desktop": home / "Desktop",
        "Documents": home / "Documents",
    }
    return {name: path for name, path in candidates.items() if path.exists() and path.is_dir()}

CATEGORY_RULES = {
    "PDFs": {".pdf"},
    "Documents": {".doc", ".docx", ".txt", ".rtf", ".odt"},
    "Spreadsheets": {".xls", ".xlsx", ".csv", ".ods"},
    "Presentations": {".ppt", ".pptx", ".odp"},
    "Images": {".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".svg"},
    "Videos": {".mp4", ".mkv", ".mov", ".avi", ".webm"},
    "Audio": {".mp3", ".wav", ".m4a", ".aac", ".flac", ".ogg"},
    "Archives": {".zip", ".rar", ".7z", ".tar", ".gz"},
    "Code": {".py", ".js", ".jsx", ".ts", ".tsx", ".html", ".css", ".json", ".java", ".c", ".cpp", ".sql"},
    "Installers": {".exe", ".msi", ".apk", ".dmg"},
}
EXTENSION_CATEGORY = {
    ext: category
    for category, extensions in CATEGORY_RULES.items()
    for ext in extensions
}

with get_db() as db:
    db.execute("""
        CREATE TABLE IF NOT EXISTS autopilot_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            location TEXT NOT NULL,
            filename TEXT NOT NULL,
            destination TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
    """)


class AutoPilotScanRequest(BaseModel):
    location: str = "Downloads"


class AutoPilotApplyRequest(BaseModel):
    location: str = "Downloads"
    moves: list[dict]


class WorkspaceActionRequest(BaseModel):
    name: str
    action: str
    new_name: Optional[str] = None


def get_allowed_folder(location: str) -> Path:
    locations = allowed_locations()
    if location not in locations:
        raise HTTPException(400, "Folder is not available or not allowed.")
    return locations[location].resolve()


def safe_child(parent: Path, name: str) -> Path:
    # Only a single filename is accepted; no user-supplied paths.
    if not name or name in {".", ".."} or Path(name).name != name or "/" in name or "\\" in name:
        raise HTTPException(400, "Invalid filename.")
    candidate = (parent / name).resolve()
    if candidate.parent != parent.resolve():
        raise HTTPException(400, "Invalid file location.")
    return candidate


def unique_destination(path: Path) -> Path:
    if not path.exists():
        return path
    stem, suffix = path.stem, path.suffix
    counter = 1
    while True:
        candidate = path.with_name(f"{stem} ({counter}){suffix}")
        if not candidate.exists():
            return candidate
        counter += 1


@app.get("/autopilot/locations")
def autopilot_locations():
    return [{"name": name, "path": str(path)} for name, path in allowed_locations().items()]


@app.post("/autopilot/scan")
def autopilot_scan(data: AutoPilotScanRequest):
    folder = get_allowed_folder(data.location)
    results = []
    for item in sorted(folder.iterdir(), key=lambda p: p.name.lower()):
        try:
            if not item.is_file() or item.is_symlink() or item.name.startswith("~$"):
                continue
            category = EXTENSION_CATEGORY.get(item.suffix.lower(), "Other")
            results.append({
                "name": item.name,
                "size": item.stat().st_size,
                "category": category,
                "modified": datetime.fromtimestamp(item.stat().st_mtime).isoformat(),
                "move": category != "Other",
            })
        except (PermissionError, OSError):
            continue
    return {"location": data.location, "count": len(results), "files": results}


@app.post("/autopilot/apply")
def autopilot_apply(data: AutoPilotApplyRequest):
    folder = get_allowed_folder(data.location)
    moved = []
    skipped = []
    now = datetime.now().isoformat()
    for entry in data.moves:
        name = str(entry.get("name", ""))
        category = str(entry.get("category", ""))
        try:
            source = safe_child(folder, name)
            if category not in CATEGORY_RULES and category != "Other":
                skipped.append({"name": name, "reason": "Unknown category"})
                continue
            expected = EXTENSION_CATEGORY.get(source.suffix.lower(), "Other")
            # Do not let a client send an arbitrary destination/category.
            if category != expected:
                skipped.append({"name": name, "reason": "Category does not match file type"})
                continue
            if not source.exists() or not source.is_file() or source.is_symlink():
                skipped.append({"name": name, "reason": "File no longer exists"})
                continue
            if category == "Other":
                skipped.append({"name": name, "reason": "Unrecognized file type"})
                continue
            destination_dir = (folder / category).resolve()
            if destination_dir.parent != folder.resolve():
                skipped.append({"name": name, "reason": "Invalid destination"})
                continue
            destination_dir.mkdir(exist_ok=True)
            destination = unique_destination(destination_dir / name)
            shutil.move(str(source), str(destination))
            with get_db() as db:
                db.execute(
                    "INSERT INTO autopilot_logs (location, filename, destination, created_at) VALUES (?, ?, ?, ?)",
                    (data.location, name, str(destination), now),
                )
            moved.append({"name": name, "destination": str(destination)})
        except (OSError, HTTPException) as exc:
            skipped.append({"name": name, "reason": str(exc.detail) if isinstance(exc, HTTPException) else str(exc)})
    return {"status": "completed", "moved": moved, "skipped": skipped}


@app.get("/autopilot/history")
def autopilot_history():
    with get_db() as db:
        rows = db.execute("SELECT * FROM autopilot_logs ORDER BY id DESC LIMIT 100").fetchall()
    return [dict(row) for row in rows]


class DuplicateDeleteRequest(BaseModel):
    location: str = "Downloads"
    files: list[dict]


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def scan_duplicate_groups(folder: Path):
    by_hash = {}
    for item in folder.rglob("*"):
        try:
            if not item.is_file() or item.is_symlink():
                continue
            resolved = item.resolve()
            if folder.resolve() not in resolved.parents:
                continue
            file_hash = sha256_file(resolved)
            by_hash.setdefault(file_hash, []).append({
                "path": str(resolved.relative_to(folder.resolve())),
                "name": item.name,
                "size": item.stat().st_size,
            })
        except (PermissionError, OSError):
            continue
    groups = []
    for file_hash, entries in by_hash.items():
        if len(entries) > 1:
            entries.sort(key=lambda entry: entry["path"].lower())
            groups.append({
                "sha256": file_hash,
                "size": entries[0]["size"],
                "files": entries,
                "duplicate_count": len(entries) - 1,
                "wasted_bytes": entries[0]["size"] * (len(entries) - 1),
            })
    groups.sort(key=lambda group: group["wasted_bytes"], reverse=True)
    return groups


@app.post("/autopilot/duplicates/scan")
def autopilot_scan_duplicates(data: AutoPilotScanRequest):
    folder = get_allowed_folder(data.location)
    groups = scan_duplicate_groups(folder)
    return {
        "location": data.location,
        "groups": groups,
        "group_count": len(groups),
        "duplicate_count": sum(group["duplicate_count"] for group in groups),
        "wasted_bytes": sum(group["wasted_bytes"] for group in groups),
    }


@app.post("/autopilot/duplicates/delete")
def autopilot_delete_duplicates(data: DuplicateDeleteRequest):
    folder = get_allowed_folder(data.location).resolve()
    current_groups = scan_duplicate_groups(folder)
    allowed_duplicates = {}
    for group in current_groups:
        # The first sorted path is retained as the original; only later copies are deletable.
        for entry in group["files"][1:]:
            allowed_duplicates[entry["path"]] = group["sha256"]

    deleted = []
    skipped = []
    for requested in data.files:
        relative = str(requested.get("path", ""))
        expected_hash = str(requested.get("sha256", ""))
        try:
            raw_candidate = folder / relative
            if raw_candidate.is_symlink():
                skipped.append({"path": relative, "reason": "Symbolic links cannot be deleted"})
                continue
            candidate = raw_candidate.resolve()
            if folder not in candidate.parents or not candidate.is_file():
                skipped.append({"path": relative, "reason": "Invalid or unavailable file"})
                continue
            if allowed_duplicates.get(relative) != expected_hash:
                skipped.append({"path": relative, "reason": "File is no longer a verified duplicate"})
                continue
            if sha256_file(candidate) != expected_hash:
                skipped.append({"path": relative, "reason": "File changed after scanning"})
                continue
            size = candidate.stat().st_size
            candidate.unlink()
            deleted.append({"path": relative, "size": size})
        except (PermissionError, OSError) as exc:
            skipped.append({"path": relative, "reason": str(exc)})
    return {"status": "completed", "deleted": deleted, "skipped": skipped}


# NOVA's internal File Manager operates only inside the project uploads folder.
@app.get("/files")
def list_workspace_files(q: str = ""):
    query = q.strip().lower()
    output = []
    for item in sorted(UPLOAD_DIR.iterdir(), key=lambda p: p.name.lower()):
        if item.is_file() and not item.is_symlink() and (not query or query in item.name.lower()):
            stat = item.stat()
            output.append({"name": item.name, "size": stat.st_size, "modified": datetime.fromtimestamp(stat.st_mtime).isoformat()})
    return output


@app.post("/files/upload")
async def upload_workspace_file(file: UploadFile = File(...)):
    filename = Path(file.filename or "").name
    if not filename or filename in {".", ".."}:
        raise HTTPException(400, "Invalid filename.")
    content = await file.read()
    if len(content) > 25 * 1024 * 1024:
        raise HTTPException(413, "File must be smaller than 25 MB.")
    destination = unique_destination(UPLOAD_DIR / filename)
    destination.write_bytes(content)
    return {"status": "uploaded", "name": destination.name}


@app.post("/files/action")
def workspace_file_action(data: WorkspaceActionRequest):
    source = safe_child(UPLOAD_DIR.resolve(), data.name)
    if not source.exists() or not source.is_file() or source.is_symlink():
        raise HTTPException(404, "File not found.")
    if data.action == "delete":
        source.unlink()
        return {"status": "deleted", "name": data.name}
    if data.action == "rename":
        new_name = Path(data.new_name or "").name
        if not new_name or new_name in {".", ".."} or new_name != (data.new_name or ""):
            raise HTTPException(400, "Invalid new filename.")
        destination = safe_child(UPLOAD_DIR.resolve(), new_name)
        if destination.exists():
            raise HTTPException(409, "A file with that name already exists.")
        source.rename(destination)
        return {"status": "renamed", "name": destination.name}
    raise HTTPException(400, "Unsupported file action.")


# Explicit allowlist: the agent cannot run arbitrary shell commands.
DESKTOP_ACTIONS = {
    "notepad": {"description": "Open Notepad", "command": ["notepad.exe"]},
    "calculator": {"description": "Open Calculator", "command": ["calc.exe"]},
    "paint": {"description": "Open Paint", "command": ["mspaint.exe"]},
    "explorer": {"description": "Open File Explorer", "command": ["explorer.exe"]},
    "task_manager": {"description": "Open Task Manager", "command": ["taskmgr.exe"]},
}


@app.get("/automation/actions")
def automation_actions():
    return {"actions": [{"id": key, "description": value["description"]} for key, value in DESKTOP_ACTIONS.items()]}


class AutomationExecuteRequest(BaseModel):
    action: str
    approved: bool = False


@app.post("/automation/execute")
def automation_execute(data: AutomationExecuteRequest):
    if not data.approved:
        raise HTTPException(400, "User approval is required.")
    action = DESKTOP_ACTIONS.get(data.action)
    if not action:
        raise HTTPException(400, "This application is not allowlisted.")
    try:
        subprocess.Popen(action["command"], shell=False)
        return {"success": True, "message": f"{action['description']} launched."}
    except OSError as exc:
        raise HTTPException(500, f"Could not launch application: {exc}")
