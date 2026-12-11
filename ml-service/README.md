# ML Service (`ml-service`)

Python + FastAPI + Scikit-learn microservice for wait-time and queue load predictions in **AI Smart Queue Predictor**.

## Structure

```
ml-service/
├── app/
│   ├── api/
│   │   └── v1/
│   │       ├── endpoints/
│   │       │   └── health.py    # Service health & Scikit-learn runtime info
│   │       └── router.py        # API v1 router registration
│   ├── core/
│   │   └── config.py            # Environment settings (pydantic-settings)
│   ├── schemas/
│   │   └── health.py            # Pydantic request/response schemas
│   ├── services/
│   │   └── model_registry.py    # Model artifact loader & registry
│   └── main.py                  # FastAPI app factory & middleware
├── models/                      # Saved Scikit-learn artifacts (.joblib)
├── .env.example
├── requirements.txt
└── README.md
```

## Local Setup

1. Activate the virtual environment:
   ```powershell
   .\.venv\Scripts\Activate.ps1
   ```
2. Install dependencies (already installed if `.venv` was initialized):
   ```powershell
   pip install -r requirements.txt
   ```
3. Start the FastAPI server:
   ```powershell
   uvicorn app.main:app --reload --port 8000
   ```

## Endpoints

- `GET /api/v1/health` — Returns service status, environment, Scikit-learn version, and model state.
- `GET /docs` — Interactive OpenAPI (Swagger) documentation.
