from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

import numpy as np
import pandas as pd

from app.ml.dataset import engineer_features, hourly_crowd_multiplier
from app.ml.trainer import CATEGORICAL_FEATURES, NUMERIC_FEATURES


def _compute_confidence(
    predicted_wait: float,
    model_mae: float,
    residual_std: float,
    people_ahead: int,
    operational_status: str,
) -> float:
    """
    Derive prediction confidence from evaluated model MAE/residual error and
    input uncertainty rather than hardcoding static values.
    """
    baseline_scale = max(12.0, predicted_wait + 8.0)
    relative_error = (model_mae + 0.25 * residual_std) / baseline_scale
    status_penalty = {"normal": 0.0, "busy": 0.03, "delayed": 0.07}.get(
        operational_status, 0.04
    )
    horizon_penalty = min(0.10, people_ahead * 0.0025)
    raw_conf = 1.0 - relative_error - status_penalty - horizon_penalty
    return round(float(np.clip(raw_conf * 100.0, 58.0, 97.5)), 1)


def predict_wait_time(
    model: Any,
    metadata: Dict[str, Any],
    payload: Dict[str, Any],
) -> Dict[str, Any]:
    now = datetime.now(timezone.utc)
    hour_of_day = payload.get("hour_of_day")
    day_of_week = payload.get("day_of_week")
    if hour_of_day is None:
        hour_of_day = now.hour
    if day_of_week is None:
        day_of_week = now.weekday()

    category = payload.get("venue_category", "Other")
    crowd_factor = payload.get("historical_crowd_factor")
    if crowd_factor is None:
        crowd_factor = hourly_crowd_multiplier(int(hour_of_day), category)

    hist_svc = payload.get("historical_service_duration")
    curr_q_len = payload.get("current_queue_length")

    row = pd.DataFrame(
        [
            {
                "people_ahead": payload.get("people_ahead", 0),
                "avg_service_time": payload.get("avg_service_time", 6.0),
                "active_counters": payload.get("active_counters", 2),
                "historical_service_duration": (
                    hist_svc if hist_svc is not None else payload.get("avg_service_time", 6.0)
                ),
                "current_queue_length": (
                    curr_q_len if curr_q_len is not None else (payload.get("people_ahead", 0) + 1)
                ),
                "hour_of_day": hour_of_day,
                "day_of_week": day_of_week,
                "venue_category": category,
                "operational_status": payload.get("operational_status", "normal"),
                "historical_crowd_factor": crowd_factor,
            }
        ]
    )

    engineered = engineer_features(row)
    X = engineered[NUMERIC_FEATURES + CATEGORICAL_FEATURES]
    raw_pred = float(model.predict(X)[0])
    predicted_minutes = max(0, int(round(raw_pred)))

    metrics = metadata.get("metrics", {})
    mae = float(metrics.get("mae", 2.0))
    residual_std = float(metadata.get("residual_std", 2.0))
    confidence = _compute_confidence(
        raw_pred,
        mae,
        residual_std,
        int(payload.get("people_ahead", 0)),
        payload.get("operational_status", "normal"),
    )

    reference_time_str = payload.get("reference_time")
    reference_time = (
        datetime.fromisoformat(reference_time_str.replace("Z", "+00:00"))
        if reference_time_str
        else now
    )
    estimated_turn_time = reference_time + timedelta(minutes=predicted_minutes)

    return {
        "predicted_wait_minutes": predicted_minutes,
        "raw_predicted_minutes": round(raw_pred, 2),
        "estimated_turn_time": estimated_turn_time.isoformat(),
        "confidence": confidence,
        "mae": round(mae, 2),
        "model_version": metadata.get("model_version", "unknown"),
        "selected_model": metadata.get("selected_model", "unknown"),
        "is_synthetic_trained": bool(metadata.get("is_synthetic_dataset", True)),
    }


def predict_arrival_recommendation(
    model: Any,
    metadata: Dict[str, Any],
    payload: Dict[str, Any],
) -> Dict[str, Any]:
    """
    Simulate queue conditions at the user's arrival time and compute optimal departure time.
    """
    now = datetime.now(timezone.utc)
    reference_time_str = payload.get("reference_time")
    reference_time = (
        datetime.fromisoformat(reference_time_str.replace("Z", "+00:00"))
        if reference_time_str
        else now
    )

    travel_time = max(0, int(payload.get("travel_time_minutes", 15)))
    safety_buffer = max(0, int(payload.get("safety_buffer_minutes", 3)))
    active_counters = max(1, int(payload.get("active_counters", 2)))
    avg_service = max(1.0, float(payload.get("avg_service_time", 6.0)))
    current_people_ahead = max(0, int(payload.get("people_ahead") or 0))
    raw_q_len = payload.get("current_queue_length")
    current_queue_length = max(
        current_people_ahead,
        int(raw_q_len if raw_q_len is not None else current_people_ahead + 1),
    )
    category = payload.get("venue_category", "Other")
    arrival_dt = reference_time + timedelta(minutes=travel_time)
    arrival_hour = arrival_dt.hour
    arrival_dow = arrival_dt.weekday()
    arrival_crowd = hourly_crowd_multiplier(arrival_hour, category)

    # Estimate how the queue evolves during the user's travel window
    throughput_per_min = active_counters / avg_service
    served_during_travel = throughput_per_min * travel_time
    arrival_rate_per_min = (throughput_per_min * 0.85) * arrival_crowd
    arrivals_during_travel = arrival_rate_per_min * travel_time

    # If tracking an existing token (`mode == 'existing_token'`), people ahead only decreases
    # as existing customers are served. If simulating a future walk-in (`mode == 'walk_in'`),
    # new arrivals during travel also add to the queue at arrival.
    mode = payload.get("simulation_mode", "existing_token")
    if mode == "walk_in":
        estimated_queue_at_arrival = max(
            0, int(round(current_queue_length - served_during_travel + arrivals_during_travel))
        )
        simulated_people_ahead = estimated_queue_at_arrival
    else:
        estimated_queue_at_arrival = max(
            0, int(round(current_people_ahead - served_during_travel))
        )
        simulated_people_ahead = current_people_ahead

    # Predict current wait for the existing token OR wait at arrival for walk-in
    wait_result = predict_wait_time(
        model,
        metadata,
        {
            **payload,
            "people_ahead": simulated_people_ahead,
            "current_queue_length": max(simulated_people_ahead, estimated_queue_at_arrival),
            "hour_of_day": arrival_hour if mode == "walk_in" else reference_time.hour,
            "day_of_week": arrival_dow if mode == "walk_in" else reference_time.weekday(),
            "historical_crowd_factor": arrival_crowd,
            "reference_time": (arrival_dt if mode == "walk_in" else reference_time).isoformat(),
        },
    )

    predicted_wait = wait_result["predicted_wait_minutes"]

    if mode == "walk_in":
        # Wait time after arriving at arrival_dt
        estimated_turn_dt = arrival_dt + timedelta(minutes=predicted_wait)
        departure_dt = reference_time
        leave_in_minutes = 0
        urgency = "upcoming"
        message = (
            f"If you leave now ({travel_time} min travel), expected queue at arrival is "
            f"{estimated_queue_at_arrival} people with ~{predicted_wait} min wait."
        )
    else:
        estimated_turn_dt = reference_time + timedelta(minutes=predicted_wait)
        departure_dt = estimated_turn_dt - timedelta(minutes=travel_time + safety_buffer)
        leave_in_minutes = int(round((departure_dt - reference_time).total_seconds() / 60.0))

        if leave_in_minutes < -2:
            urgency = "already_late"
            message = (
                f"Your turn is estimated in {predicted_wait} min, which is shorter than your "
                f"{travel_time} min travel time. Head out immediately or reschedule your token."
            )
        elif leave_in_minutes <= 5:
            urgency = "leave_now"
            if leave_in_minutes <= 0:
                message = (
                    f"Leave now! With {travel_time} min travel and a {safety_buffer} min buffer, "
                    f"you will arrive right around your turn."
                )
            else:
                message = (
                    f"Leave in the next {leave_in_minutes} minutes to arrive right as the "
                    f"previous token finishes."
                )
        else:
            urgency = "upcoming"
            message = (
                f"Leave in {leave_in_minutes} minutes (with a {safety_buffer} min buffer) "
                f"to arrive right on time."
            )

    return {
        "predicted_wait_minutes": predicted_wait,
        "estimated_turn_time": estimated_turn_dt.isoformat(),
        "recommended_departure_time": departure_dt.isoformat(),
        "leave_in_minutes": leave_in_minutes,
        "safety_buffer_minutes": safety_buffer,
        "travel_time_minutes": travel_time,
        "queue_at_arrival": estimated_queue_at_arrival,
        "urgency": urgency,
        "recommendation_message": message,
        "confidence": wait_result["confidence"],
        "mae": wait_result["mae"],
        "model_version": wait_result["model_version"],
        "is_synthetic_trained": wait_result["is_synthetic_trained"],
    }


def predict_crowd_forecast(
    model: Any,
    metadata: Dict[str, Any],
    payload: Dict[str, Any],
) -> Dict[str, Any]:
    category = payload.get("venue_category", "Other")
    active_counters = max(1, int(payload.get("active_counters", 2)))
    avg_service = max(1.0, float(payload.get("avg_service_time", 6.0)))
    target_date_str = payload.get("target_date")
    base_queue = max(1, int(payload.get("baseline_queue_length", 6)))

    if target_date_str:
        target_dt = datetime.fromisoformat(target_date_str.split("T")[0])
    else:
        target_dt = datetime.now(timezone.utc)

    day_of_week = target_dt.weekday()
    hours = list(range(9, 19))  # 9 AM to 6 PM
    raw_rows: List[Dict[str, Any]] = []
    meta_rows: List[Dict[str, Any]] = []

    for hour in hours:
        mult = hourly_crowd_multiplier(hour, category)
        if day_of_week >= 5 and category in ("Restaurants", "Hospitals"):
            mult *= 1.15
        elif day_of_week == 0 and category in ("Banks", "Government", "College Offices"):
            mult *= 1.18

        predicted_queue_size = max(1, int(round(base_queue * mult * 1.35)))
        op_status = "busy" if mult >= 1.3 else "normal"

        raw_rows.append(
            {
                "people_ahead": predicted_queue_size,
                "avg_service_time": avg_service,
                "active_counters": active_counters,
                "historical_service_duration": avg_service,
                "current_queue_length": predicted_queue_size + 1,
                "hour_of_day": hour,
                "day_of_week": day_of_week,
                "venue_category": category,
                "operational_status": op_status,
                "historical_crowd_factor": mult,
            }
        )
        meta_rows.append((hour, predicted_queue_size))

    engineered = engineer_features(pd.DataFrame(raw_rows))
    preds = np.clip(model.predict(engineered[NUMERIC_FEATURES + CATEGORICAL_FEATURES]), 0.0, None)

    hourly_slots: List[Dict[str, Any]] = []
    for (hour, predicted_queue_size), raw_pred in zip(meta_rows, preds):
        wait_min = max(0, int(round(float(raw_pred))))
        if wait_min <= 10:
            crowd_level = "Low"
        elif wait_min <= 20:
            crowd_level = "Moderate"
        else:
            crowd_level = "Peak"

        label = f"{hour if hour <= 12 else hour - 12} {'AM' if hour < 12 else 'PM'}"
        hourly_slots.append(
            {
                "hour": hour,
                "label": label,
                "predicted_queue_size": predicted_queue_size,
                "expected_wait_minutes": wait_min,
                "crowd_level": crowd_level,
                "is_best_window": False,
            }
        )

    best_slot = min(hourly_slots, key=lambda s: s["expected_wait_minutes"])
    best_slot["is_best_window"] = True

    return {
        "target_date": target_dt.strftime("%Y-%m-%d"),
        "day_of_week": day_of_week,
        "venue_category": category,
        "hourly_forecast": hourly_slots,
        "best_time_to_visit": {
            "hour": best_slot["hour"],
            "label": best_slot["label"],
            "expected_wait_minutes": best_slot["expected_wait_minutes"],
            "crowd_level": best_slot["crowd_level"],
        },
        "model_version": metadata.get("model_version", "unknown"),
        "is_synthetic_trained": bool(metadata.get("is_synthetic_dataset", True)),
    }
