from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from api.detection_routes import router as detection_router
import logging
import traceback
from logging.handlers import RotatingFileHandler
import os
import contextvars

request_id_var = contextvars.ContextVar("request_id", default="SYSTEM")

class ContextFilter(logging.Filter):
    def filter(self, record):
        record.request_id = request_id_var.get()
        return True

# Create logs directory if it doesn't exist
os.makedirs("logs", exist_ok=True)

# Configure logging with RotatingFileHandler (5MB max, 5 backups)
file_handler = RotatingFileHandler(
    "logs/ai-service.log", maxBytes=5 * 1024 * 1024, backupCount=5
)
console_handler = logging.StreamHandler()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - [ReqID: %(request_id)s] - %(name)s - %(levelname)s - %(message)s",
    handlers=[file_handler, console_handler]
)

# Add filter to root logger
for handler in logging.root.handlers:
    handler.addFilter(ContextFilter())

logger = logging.getLogger("ai_service")

app = FastAPI(title="EcoTrack AI Service")

# Extract Correlation ID Middleware
@app.middleware("http")
async def extract_request_id(request: Request, call_next):
    req_id = request.headers.get("x-request-id", "SYSTEM")
    request_id_var.set(req_id)
    response = await call_next(request)
    return response

# Configure CORS for the Express Backend communication
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(detection_router, prefix="/api/ai", tags=["ai"])

@app.get("/health")
def health_check():
    return {"status": "ok"}

# Global Exception Handler
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(
        f"Unhandled Exception: {exc}\n"
        f"Request: {request.method} {request.url}\n"
        f"Traceback:\n{traceback.format_exc()}"
    )
    return JSONResponse(
        status_code=500,
        content={"success": False, "message": "Internal Server Error", "error": str(exc)},
    )


