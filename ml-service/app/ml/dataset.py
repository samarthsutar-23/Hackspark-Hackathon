from pathlib import Path
from typing import List, Dict, Any

import numpy as np
import pandas as pd

VENUE_CATEGORIES = [
    "Hospitals",
    "Banks",
    "Restaurants",
    "College Offices",
    "Government",
    "Other",
]

OPERATIONAL_STATUSES = ["normal", "busy", "delayed"]

BASE_SERVICE_TIME = {
    "Hospitals": 7.5,
    "Banks": 6.0,
    "Restaurants": 10.5,
    "College Offices": 5.0,
    "Government": 8.5,
    "Other": 6.0,
}


def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    """Clean missing/invalid values and add cyclical time & interaction features."""
    cleaned = df.copy()

    numeric_defaults = {
        "people_ahead": 0,
        "avg_service_time": 6.0,
        "active_counters": 2,
        "historical_service_duration": 6.0,
        "current_queue_length": 1,
        "hour_of_day": 12,
        "day_of_week": 2,
        "historical_crowd_factor": 1.0,
    }

    for col, default in numeric_defaults.items():
        if col not in cleaned.columns:
            cleaned[col] = default
        cleaned[col] = pd.to_numeric(cleaned[col], errors="coerce").fillna(default)

    cleaned["people_ahead"] = cleaned["people_ahead"].clip(lower=0, upper=200)
    cleaned["active_counters"] = cleaned["active_counters"].clip(lower=1, upper=50)
    cleaned["avg_service_time"] = cleaned["avg_service_time"].clip(lower=1.0, upper=120.0)
    cleaned["historical_service_duration"] = cleaned["historical_service_duration"].clip(
        lower=1.0, upper=120.0
    )
    cleaned["current_queue_length"] = cleaned["current_queue_length"].clip(
        lower=0, upper=250
    )
    cleaned["hour_of_day"] = cleaned["hour_of_day"].clip(lower=0, upper=23)
    cleaned["day_of_week"] = cleaned["day_of_week"].clip(lower=0, upper=6)
    cleaned["historical_crowd_factor"] = cleaned["historical_crowd_factor"].clip(
        lower=0.3, upper=2.5
    )

    if "venue_category" not in cleaned.columns:
        cleaned["venue_category"] = "Other"
    cleaned["venue_category"] = cleaned["venue_category"].fillna("Other").astype(str)
    cleaned.loc[
        ~cleaned["venue_category"].isin(VENUE_CATEGORIES), "venue_category"
    ] = "Other"

    if "operational_status" not in cleaned.columns:
        cleaned["operational_status"] = "normal"
    cleaned["operational_status"] = (
        cleaned["operational_status"].fillna("normal").astype(str)
    )
    cleaned.loc[
        ~cleaned["operational_status"].isin(OPERATIONAL_STATUSES), "operational_status"
    ] = "normal"

    # Engineered domain & cyclical time features
    cleaned["hour_sin"] = np.sin(2.0 * np.pi * cleaned["hour_of_day"] / 24.0)
    cleaned["hour_cos"] = np.cos(2.0 * np.pi * cleaned["hour_of_day"] / 24.0)
    cleaned["is_weekend"] = (cleaned["day_of_week"] >= 5).astype(int)
    cleaned["is_peak_hour"] = (
        cleaned["hour_of_day"].between(10, 13) | cleaned["hour_of_day"].between(17, 19)
    ).astype(int)
    cleaned["effective_service_time"] = (
        0.65 * cleaned["avg_service_time"] + 0.35 * cleaned["historical_service_duration"]
    )
    cleaned["theoretical_wait"] = (
        cleaned["people_ahead"] * cleaned["effective_service_time"]
    ) / cleaned["active_counters"]
    cleaned["queue_pressure"] = cleaned["current_queue_length"] / cleaned["active_counters"]

    return cleaned


def hourly_crowd_multiplier(hour: int, category: str) -> float:
    """Realistic intraday demand curve per venue category."""
    if category == "Restaurants":
        if 12 <= hour <= 14 or 19 <= hour <= 21:
            return 1.45
        if 15 <= hour <= 17:
            return 0.65
        return 0.95
    if category == "Banks":
        if 10 <= hour <= 13:
            return 1.40
        if 15 <= hour <= 16:
            return 0.80
        return 1.0
    if category == "Hospitals":
        if 9 <= hour <= 12:
            return 1.45
        if 15 <= hour <= 17:
            return 0.72
        if 18 <= hour <= 20:
            return 1.15
        return 0.90
    if category == "College Offices":
        if 11 <= hour <= 14:
            return 1.38
        if hour >= 16:
            return 0.68
        return 0.95
    if 10 <= hour <= 13:
        return 1.32
    if 15 <= hour <= 17:
        return 0.75
    return 0.95


def generate_synthetic_dataset(
    output_path: Path, n_samples: int = 3500, seed: int = 42
) -> pd.DataFrame:
    """Create a clearly labeled synthetic queue dataset for development & initial training."""
    rng = np.random.default_rng(seed)
    rows: List[Dict[str, Any]] = []

    for _ in range(n_samples):
        category = str(rng.choice(VENUE_CATEGORIES, p=[0.28, 0.22, 0.20, 0.14, 0.10, 0.06]))
        hour = int(rng.integers(8, 21))
        day_of_week = int(rng.integers(0, 7))
        active_counters = int(rng.integers(1, 7))
        base_service = BASE_SERVICE_TIME[category]
        avg_service_time = float(np.clip(rng.normal(base_service, 1.4), 2.0, 25.0))
        historical_service = float(
            np.clip(avg_service_time + rng.normal(0.0, 0.9), 2.0, 25.0)
        )

        crowd_mult = hourly_crowd_multiplier(hour, category)
        if day_of_week >= 5 and category in ("Restaurants", "Hospitals"):
            crowd_mult *= 1.15
        elif day_of_week == 0 and category in ("Banks", "Government", "College Offices"):
            crowd_mult *= 1.18

        status = str(rng.choice(OPERATIONAL_STATUSES, p=[0.62, 0.28, 0.10]))
        status_factor = {"normal": 1.0, "busy": 1.18, "delayed": 1.42}[status]

        base_queue = rng.poisson(lam=max(1.5, 4.5 * crowd_mult * (active_counters / 2.2)))
        current_queue_length = int(np.clip(base_queue, 0, 60))
        people_ahead = int(
            np.clip(
                rng.integers(0, max(1, current_queue_length + 1)),
                0,
                current_queue_length,
            )
        )

        # Realistic M/M/c-like queuing wait + operational friction + stochastic noise
        eff_service = 0.65 * avg_service_time + 0.35 * historical_service
        base_wait = (people_ahead * eff_service) / active_counters
        congestion_penalty = 0.35 * max(0, current_queue_length - active_counters * 2)
        rush_bump = 2.2 if (11 <= hour <= 13 and status != "normal") else 0.0
        noise = rng.normal(0.0, max(0.8, 0.08 * base_wait))

        actual_wait = max(
            0.5,
            round(
                float((base_wait + congestion_penalty + rush_bump) * status_factor * (0.9 + 0.1 * crowd_mult) + noise),
                2,
            ),
        )

        rows.append(
            {
                "people_ahead": people_ahead,
                "avg_service_time": round(avg_service_time, 2),
                "active_counters": active_counters,
                "historical_service_duration": round(historical_service, 2),
                "current_queue_length": current_queue_length,
                "hour_of_day": hour,
                "day_of_week": day_of_week,
                "venue_category": category,
                "operational_status": status,
                "historical_crowd_factor": round(crowd_mult, 3),
                "actual_wait_minutes": actual_wait,
                "is_synthetic": True,
            }
        )

    df = pd.DataFrame(rows)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(output_path, index=False)
    return df
