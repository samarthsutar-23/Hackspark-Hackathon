import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from xgboost import XGBRegressor

from app.ml.dataset import engineer_features, generate_synthetic_dataset

NUMERIC_FEATURES = [
    "people_ahead",
    "avg_service_time",
    "active_counters",
    "historical_service_duration",
    "current_queue_length",
    "hour_of_day",
    "day_of_week",
    "historical_crowd_factor",
    "hour_sin",
    "hour_cos",
    "is_weekend",
    "is_peak_hour",
    "effective_service_time",
    "theoretical_wait",
    "queue_pressure",
]

CATEGORICAL_FEATURES = ["venue_category", "operational_status"]


def build_preprocessor() -> ColumnTransformer:
    numeric_pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]
    )
    categorical_pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("encoder", OneHotEncoder(handle_unknown="ignore")),
        ]
    )
    return ColumnTransformer(
        transformers=[
            ("num", numeric_pipeline, NUMERIC_FEATURES),
            ("cat", categorical_pipeline, CATEGORICAL_FEATURES),
        ]
    )


def train_and_evaluate(
    model_dir: Path,
    data_dir: Path,
    historical_records: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Train and compare regression models, persist the best model and evaluation metrics."""
    synthetic_path = data_dir / "synthetic_queue_history.csv"
    if not synthetic_path.exists():
        synthetic_df = generate_synthetic_dataset(synthetic_path)
    else:
        synthetic_df = pd.read_csv(synthetic_path)

    used_synthetic = True
    real_count = 0

    if historical_records and len(historical_records) >= 40:
        real_df = pd.DataFrame(historical_records)
        real_df["is_synthetic"] = False
        real_count = len(real_df)
        combined_df = pd.concat([synthetic_df, real_df], ignore_index=True)
        used_synthetic = False if real_count >= 250 else True
    else:
        combined_df = synthetic_df

    combined_df = combined_df.dropna(subset=["actual_wait_minutes"]).copy()
    features_df = engineer_features(combined_df)
    X = features_df[NUMERIC_FEATURES + CATEGORICAL_FEATURES]
    y = pd.to_numeric(combined_df["actual_wait_minutes"], errors="coerce").fillna(0.0).clip(lower=0.0)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    candidates = {
        "RandomForestRegressor": RandomForestRegressor(
            n_estimators=160, max_depth=14, min_samples_leaf=2, random_state=42, n_jobs=-1
        ),
        "GradientBoostingRegressor": GradientBoostingRegressor(
            n_estimators=180, learning_rate=0.06, max_depth=4, random_state=42
        ),
        "XGBRegressor": XGBRegressor(
            n_estimators=200,
            learning_rate=0.06,
            max_depth=5,
            subsample=0.85,
            colsample_bytree=0.85,
            random_state=42,
            n_jobs=2,
        ),
    }

    comparisons: List[Dict[str, Any]] = []
    best_pipeline: Optional[Pipeline] = None
    best_name = ""
    best_mae = float("inf")
    best_metrics: Dict[str, float] = {}
    best_residual_std = 2.0

    for name, estimator in candidates.items():
        pipeline = Pipeline(
            steps=[
                ("preprocessor", build_preprocessor()),
                ("regressor", estimator),
            ]
        )
        pipeline.fit(X_train, y_train)
        preds = np.clip(pipeline.predict(X_test), 0.0, None)

        mae = float(mean_absolute_error(y_test, preds))
        rmse = float(root_mean_squared_error(y_test, preds))
        r2 = float(r2_score(y_test, preds))
        residual_std = float(np.std(y_test.to_numpy() - preds))

        comparisons.append(
            {
                "model_name": name,
                "mae": round(mae, 3),
                "rmse": round(rmse, 3),
                "r2": round(r2, 4),
            }
        )

        if mae < best_mae:
            best_mae = mae
            best_name = name
            best_pipeline = pipeline
            best_residual_std = residual_std
            best_metrics = {
                "mae": round(mae, 3),
                "rmse": round(rmse, 3),
                "r2": round(r2, 4),
                "residual_std": round(residual_std, 3),
            }

    model_dir.mkdir(parents=True, exist_ok=True)
    version = f"v{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}"
    model_path = model_dir / "wait_time_model.joblib"
    metadata_path = model_dir / "model_metadata.json"

    metadata = {
        "model_version": version,
        "selected_model": best_name,
        "metrics": best_metrics,
        "model_comparisons": comparisons,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "total_samples": int(len(combined_df)),
        "train_samples": int(len(X_train)),
        "test_samples": int(len(X_test)),
        "real_samples": int(real_count),
        "is_synthetic_dataset": used_synthetic,
        "features": NUMERIC_FEATURES + CATEGORICAL_FEATURES,
        "residual_std": round(best_residual_std, 3),
    }

    joblib.dump(best_pipeline, model_path)
    metadata_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")

    return metadata
