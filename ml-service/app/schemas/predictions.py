from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class WaitTimePredictRequest(BaseModel):
    people_ahead: int = Field(default=0, ge=0, le=500)
    avg_service_time: float = Field(default=6.0, ge=1.0, le=120.0)
    active_counters: int = Field(default=2, ge=1, le=50)
    historical_service_duration: Optional[float] = Field(default=None, ge=1.0, le=120.0)
    current_queue_length: Optional[int] = Field(default=None, ge=0, le=500)
    hour_of_day: Optional[int] = Field(default=None, ge=0, le=23)
    day_of_week: Optional[int] = Field(default=None, ge=0, le=6)
    venue_category: str = Field(default="Other")
    operational_status: str = Field(default="normal")
    historical_crowd_factor: Optional[float] = Field(default=None, ge=0.2, le=3.0)
    reference_time: Optional[str] = None


class WaitTimePredictResponse(BaseModel):
    predicted_wait_minutes: int
    raw_predicted_minutes: float
    estimated_turn_time: str
    confidence: float
    mae: float
    model_version: str
    selected_model: str
    is_synthetic_trained: bool


class ArrivalRecommendationRequest(WaitTimePredictRequest):
    travel_time_minutes: int = Field(default=15, ge=0, le=240)
    safety_buffer_minutes: int = Field(default=3, ge=0, le=30)
    simulation_mode: str = Field(default="existing_token")


class ArrivalRecommendationResponse(BaseModel):
    predicted_wait_minutes: int
    estimated_turn_time: str
    recommended_departure_time: str
    leave_in_minutes: int
    safety_buffer_minutes: int
    travel_time_minutes: int
    queue_at_arrival: int
    urgency: str
    recommendation_message: str
    confidence: float
    mae: float
    model_version: str
    is_synthetic_trained: bool


class CrowdForecastRequest(BaseModel):
    venue_category: str = Field(default="Other")
    active_counters: int = Field(default=2, ge=1, le=50)
    avg_service_time: float = Field(default=6.0, ge=1.0, le=120.0)
    baseline_queue_length: int = Field(default=6, ge=1, le=100)
    target_date: Optional[str] = None


class CrowdSlot(BaseModel):
    hour: int
    label: str
    predicted_queue_size: int
    expected_wait_minutes: int
    crowd_level: str
    is_best_window: bool


class CrowdForecastResponse(BaseModel):
    target_date: str
    day_of_week: int
    venue_category: str
    hourly_forecast: List[CrowdSlot]
    best_time_to_visit: Dict[str, Any]
    model_version: str
    is_synthetic_trained: bool


class RetrainRequest(BaseModel):
    historical_records: Optional[List[Dict[str, Any]]] = None
