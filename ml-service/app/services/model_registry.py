import json
from pathlib import Path
from typing import Any, Dict, List, Optional

import joblib

from app.ml.trainer import train_and_evaluate


class ModelRegistry:
    """Manages loading, training, and accessing Scikit-learn/XGBoost artifacts."""

    def __init__(self, model_dir: Path, data_dir: Path) -> None:
        self.model_dir = model_dir
        self.data_dir = data_dir
        self._model: Optional[Any] = None
        self._metadata: Dict[str, Any] = {}

    @property
    def is_loaded(self) -> bool:
        return self._model is not None

    @property
    def metadata(self) -> Dict[str, Any]:
        return self._metadata

    def load_or_train_initial(self) -> None:
        model_path = self.model_dir / "wait_time_model.joblib"
        metadata_path = self.model_dir / "model_metadata.json"

        if model_path.exists() and metadata_path.exists():
            self._model = joblib.load(model_path)
            self._metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
            return

        self.retrain()

    def retrain(self, historical_records: Optional[List[Dict[str, Any]]] = None) -> Dict[str, Any]:
        metadata = train_and_evaluate(
            model_dir=self.model_dir,
            data_dir=self.data_dir,
            historical_records=historical_records,
        )
        self._model = joblib.load(self.model_dir / "wait_time_model.joblib")
        self._metadata = metadata
        return metadata

    def get_model(self) -> Optional[Any]:
        return self._model
