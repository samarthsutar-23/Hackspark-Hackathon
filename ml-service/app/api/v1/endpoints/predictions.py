from fastapi import APIRouter, HTTPException, Request

from app.ml.predictor import (
    predict_arrival_recommendation,
    predict_crowd_forecast,
    predict_wait_time,
)
from app.schemas.predictions import (
    ArrivalRecommendationRequest,
    ArrivalRecommendationResponse,
    CrowdForecastRequest,
    CrowdForecastResponse,
    RetrainRequest,
    WaitTimePredictRequest,
    WaitTimePredictResponse,
)

router = APIRouter(tags=["predictions"])


def _require_model(request: Request):
    registry = request.app.state.model_registry
    model = registry.get_model()
    if model is None:
        raise HTTPException(status_code=503, detail="ML model is not loaded yet.")
    return model, registry.metadata, registry


@router.post("/predict/wait-time", response_model=WaitTimePredictResponse)
async def predict_wait(
    payload: WaitTimePredictRequest, request: Request
) -> WaitTimePredictResponse:
    model, metadata, _ = _require_model(request)
    result = predict_wait_time(model, metadata, payload.model_dump())
    return WaitTimePredictResponse(**result)


@router.post(
    "/predict/arrival-recommendation", response_model=ArrivalRecommendationResponse
)
async def arrival_recommendation(
    payload: ArrivalRecommendationRequest, request: Request
) -> ArrivalRecommendationResponse:
    model, metadata, _ = _require_model(request)
    result = predict_arrival_recommendation(model, metadata, payload.model_dump())
    return ArrivalRecommendationResponse(**result)


@router.post("/predict/crowd-forecast", response_model=CrowdForecastResponse)
async def crowd_forecast(
    payload: CrowdForecastRequest, request: Request
) -> CrowdForecastResponse:
    model, metadata, _ = _require_model(request)
    result = predict_crowd_forecast(model, metadata, payload.model_dump())
    return CrowdForecastResponse(**result)


@router.get("/models/performance")
async def model_performance(request: Request):
    _, metadata, _ = _require_model(request)
    return metadata


@router.post("/models/train")
async def retrain_model(payload: RetrainRequest, request: Request):
    registry = request.app.state.model_registry
    metadata = registry.retrain(historical_records=payload.historical_records)
    return {"status": "retrained", "metadata": metadata}
