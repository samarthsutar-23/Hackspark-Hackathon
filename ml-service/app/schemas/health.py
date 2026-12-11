from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str
    service: str
    environment: str
    scikit_learn_version: str
    model_loaded: bool
