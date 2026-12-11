import sklearn
from fastapi import APIRouter, Request

from app.core.config import get_settings
from app.schemas.health import HealthResponse

router = APIRouter()


@router.get("/health", response_model=HealthResponse, tags=["health"])
async def health_check(request: Request) -> HealthResponse:
    settings = get_settings()
    registry = request.app.state.model_registry
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        environment=settings.app_env,
        scikit_learn_version=sklearn.__version__,
        model_loaded=registry.is_loaded,
    )
