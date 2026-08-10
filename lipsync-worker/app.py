import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import uuid
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.responses import FileResponse

IS_WINDOWS = os.name == "nt"

WAV2LIP = Path(os.environ.get("WAV2LIP_DIR", r"C:\wav2lip" if IS_WINDOWS else "/wav2lip"))
WAV2LIP_REPO = "https://github.com/Rudrabha/Wav2Lip.git"
WAV2LIP_COMMIT = "bac9a81e63ecc153202353372e5724b83d9e6322"
CHECKPOINT = WAV2LIP / "checkpoints" / "wav2lip_gan.pth"
S3FD = WAV2LIP / "face_detection" / "detection" / "sfd" / "s3fd.pth"
WEIGHT_URLS = [
    ("https://huggingface.co/tensorbanana/wav2lip/resolve/main/wav2lip_gan.pth", CHECKPOINT),
    ("https://huggingface.co/rippertnt/wav2lip/resolve/main/s3fd.pth", S3FD),
]

JOBS_DIR = Path(os.environ.get("JOBS_DIR", str(Path(tempfile.gettempdir()) / "lipsync-jobs")))
MAX_RESULTS = 15
MAX_QUEUE = 8
ACCEPTED_VIDEO = {"video/mp4", "video/quicktime", "video/webm", "video/x-matroska"}
ACCEPTED_AUDIO = {"audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/x-mpeg"}

JOBS: dict[str, dict] = {}
JOBS_LOCK = threading.Lock()
INFERENCE_LOCK = threading.Lock()

app = FastAPI(title="Wav2Lip Worker")


def _run(cmd, **kwargs) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, capture_output=True, **kwargs)


def _download(url: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if shutil.which("curl"):
        res = _run(["curl", "-L", "--fail", "--silent", "--show-error", "-o", str(dest), url], timeout=3600)
    else:
        res = _run(["wget", "-q", "-O", str(dest), url], timeout=3600)
    if res.returncode != 0:
        raise RuntimeError(
            f"download failed: {url} -> {res.stderr.decode(errors='ignore')[-500:]}"
        )


def ensure_environment() -> None:
    if not (WAV2LIP / "inference.py").exists():
        WAV2LIP.mkdir(parents=True, exist_ok=True)
        res = _run(["git", "clone", "--depth", "1", WAV2LIP_REPO, str(WAV2LIP)], timeout=1800)
        if res.returncode != 0:
            raise RuntimeError(f"git clone failed: {res.stderr.decode(errors='ignore')[-500:]}")
        res = _run(["git", "-C", str(WAV2LIP), "checkout", WAV2LIP_COMMIT], timeout=300)
        if res.returncode != 0:
            raise RuntimeError(f"git checkout failed: {res.stderr.decode(errors='ignore')[-500:]}")
    for url, dest in WEIGHT_URLS:
        if not dest.exists():
            print(f"downloading weights: {dest.name} ...", flush=True)
            _download(url, dest)
    if not shutil.which("ffmpeg"):
        raise RuntimeError("ffmpeg was not found on PATH; install it (winget install ffmpeg) and retry")


def _set_status(job_id: str, **fields) -> None:
    with JOBS_LOCK:
        JOBS[job_id].update(fields)


def _cleanup_results() -> None:
    with JOBS_LOCK:
        done = sorted(
            (j for j in JOBS.values() if j.get("status") == "done" and j.get("result_path")),
            key=lambda j: j.get("finished_at", 0),
        )
        for stale in done[: -MAX_RESULTS]:
            try:
                Path(stale["result_path"]).unlink(missing_ok=True)
            except Exception:
                pass
            stale["result_path"] = None


def _run_job(job_id: str, video_path: Path, audio_path: Path) -> None:
    try:
        in_dir = video_path.parent
        with INFERENCE_LOCK:
            _set_status(job_id, status="running")
            wav_path = in_dir / "audio.wav"
            subprocess.run(
                ["ffmpeg", "-y", "-i", str(audio_path), "-ac", "1", "-ar", "16000", str(wav_path)],
                check=True,
                capture_output=True,
            )
            out_path = JOBS_DIR / job_id / "out" / "result.mp4"
            result = subprocess.run(
                [
                    sys.executable,
                    str(WAV2LIP / "inference.py"),
                    "--checkpoint_path",
                    str(CHECKPOINT),
                    "--face",
                    str(video_path),
                    "--audio",
                    str(wav_path),
                    "--outfile",
                    str(out_path),
                ],
                cwd=WAV2LIP,
                capture_output=True,
                timeout=1800,
            )
            if result.returncode != 0:
                raise RuntimeError(
                    result.stderr.decode(errors="ignore")[-2000:]
                    or f"inference failed with exit code {result.returncode}"
                )
            if not out_path.exists():
                raise RuntimeError("inference finished without producing an output file")
        _set_status(job_id, status="done", result_path=str(out_path), finished_at=time.time())
    except Exception as exc:
        _set_status(job_id, status="error", error=str(exc)[-2000:])
    finally:
        try:
            shutil.rmtree(video_path.parent)
        except Exception:
            pass
        _cleanup_results()


@app.get("/")
async def health() -> dict:
    return {
        "status": "ok",
        "checkpoint_ready": CHECKPOINT.exists(),
        "face_detector_ready": S3FD.exists(),
        "wav2lip_dir": str(WAV2LIP),
    }


@app.post("/jobs")
async def create_job(video: UploadFile = File(...), audio: UploadFile = File(...)) -> dict:
    if video.content_type not in ACCEPTED_VIDEO:
        raise HTTPException(400, "Unsupported video format. Use mp4, mov, webm or mkv.")
    if audio.content_type not in ACCEPTED_AUDIO:
        raise HTTPException(400, "Unsupported audio format. Use mp3 or wav.")

    with JOBS_LOCK:
        pending = sum(1 for j in JOBS.values() if j["status"] in ("queued", "running"))
    if pending >= MAX_QUEUE:
        raise HTTPException(429, "Queue is full, try again in a minute.")

    job_id = uuid.uuid4().hex[:12]
    in_dir = JOBS_DIR / job_id / "in"
    (JOBS_DIR / job_id / "out").mkdir(parents=True, exist_ok=True)
    in_dir.mkdir(parents=True, exist_ok=True)

    video_ext = Path(video.filename or "video.mp4").suffix or ".mp4"
    audio_ext = Path(audio.filename or "audio.mp3").suffix or ".mp3"
    video_path = in_dir / f"video{video_ext}"
    audio_path = in_dir / f"audio{audio_ext}"
    video_path.write_bytes(await video.read())
    audio_path.write_bytes(await audio.read())

    with JOBS_LOCK:
        JOBS[job_id] = {"status": "queued", "created_at": time.time()}
    threading.Thread(target=_run_job, args=(job_id, video_path, audio_path), daemon=True).start()
    return {"job_id": job_id}


@app.get("/job/{token}")
async def job_status(token: str) -> dict:
    with JOBS_LOCK:
        job = JOBS.get(token)
    if not job:
        raise HTTPException(404, "Unknown job")
    resp = {"status": job["status"]}
    if job.get("error"):
        resp["error"] = job["error"]
    if job.get("result_path"):
        resp["result_url"] = f"/result/{token}.mp4"
    return resp


@app.get("/result/{token}.mp4")
async def result_file(token: str) -> FileResponse:
    with JOBS_LOCK:
        job = JOBS.get(token)
    if not job or job.get("status") != "done" or not job.get("result_path"):
        raise HTTPException(404, "No result yet")
    path = Path(job["result_path"])
    if not path.exists():
        raise HTTPException(404, "Result has expired")
    return FileResponse(path, media_type="video/mp4", filename="lipsynced.mp4")


if __name__ == "__main__":
    ensure_environment()
    import uvicorn

    uvicorn.run(
        app,
        host=os.environ.get("WORKER_HOST", "127.0.0.1"),
        port=int(os.environ.get("WORKER_PORT", "7860")),
    )
