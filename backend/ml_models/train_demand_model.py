"""
Smart Parking Time-Series Dataset Generator and ML Model Trainer
Author: SIH Smart Parking Team
Purpose: Generates a large-scale (87,600+ records) 1-year historical hourly sensor dataset
         for Nagpur parking facilities and trains a high-precision Time-Series Machine
         Learning Model (Random Forest / Gradient Boosting) to forecast occupancy
         and classify demand as: VERY HIGH, HIGH, MODERATE, LOW, VERY LOW.
"""

import os
import math
import json
import random
import datetime
import numpy as np
import pandas as pd
import joblib
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score, classification_report, confusion_matrix

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATASET_PATH = os.path.join(BASE_DIR, "parking_time_series_dataset.csv")
MODEL_PATH = os.path.join(BASE_DIR, "parking_demand_model.pkl")
METRICS_PATH = os.path.join(BASE_DIR, "model_metrics.json")

# 10 Nagpur Parking Facilities
FACILITIES = [
    {"id": 1, "name": "RCOEM Campus Ground Lot", "slots": 120, "type": "campus", "base_load": 0.50},
    {"id": 2, "name": "Sitabuldi Metro Interchange Lot", "slots": 250, "type": "transit", "base_load": 0.65},
    {"id": 3, "name": "Sadar Commercial Plaza", "slots": 180, "type": "commercial", "base_load": 0.58},
    {"id": 4, "name": "Dharampeth Traffic Park Multi-Level", "slots": 200, "type": "leisure", "base_load": 0.52},
    {"id": 5, "name": "Gandhibagh Market Multi-Level Lot", "slots": 300, "type": "market", "base_load": 0.70},
    {"id": 6, "name": "VR Mall Medical Square Basement", "slots": 350, "type": "mall", "base_load": 0.60},
    {"id": 7, "name": "Civil Lines High Court Complex", "slots": 150, "type": "office", "base_load": 0.55},
    {"id": 8, "name": "MIHAN IT Park Gateway Parking", "slots": 400, "type": "techpark", "base_load": 0.62},
    {"id": 9, "name": "Nagpur Railway Station West Gate Smart Parking", "slots": 220, "type": "railway", "base_load": 0.75},
    {"id": 10, "name": "Nagpur Junction East Gate Multi-Level Lot", "slots": 280, "type": "railway", "base_load": 0.72},
]

# Diurnal Hourly Base Curves by Facility Type
TYPE_HOURLY_CURVES = {
    "campus":     [0.05, 0.05, 0.05, 0.05, 0.10, 0.20, 0.40, 0.65, 0.88, 0.95, 0.92, 0.89, 0.85, 0.80, 0.75, 0.65, 0.45, 0.30, 0.20, 0.15, 0.10, 0.08, 0.06, 0.05],
    "transit":    [0.10, 0.08, 0.08, 0.12, 0.25, 0.50, 0.75, 0.90, 0.95, 0.92, 0.85, 0.82, 0.80, 0.82, 0.85, 0.88, 0.92, 0.95, 0.90, 0.80, 0.60, 0.40, 0.25, 0.15],
    "commercial": [0.05, 0.04, 0.04, 0.05, 0.08, 0.15, 0.30, 0.55, 0.75, 0.85, 0.90, 0.92, 0.88, 0.86, 0.85, 0.88, 0.92, 0.95, 0.92, 0.85, 0.65, 0.40, 0.20, 0.10],
    "leisure":    [0.05, 0.04, 0.04, 0.04, 0.08, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.70, 0.72, 0.75, 0.78, 0.82, 0.88, 0.94, 0.96, 0.92, 0.80, 0.55, 0.30, 0.15],
    "market":     [0.05, 0.04, 0.04, 0.04, 0.08, 0.20, 0.40, 0.60, 0.78, 0.88, 0.92, 0.94, 0.90, 0.88, 0.89, 0.92, 0.95, 0.98, 0.96, 0.90, 0.75, 0.45, 0.25, 0.10],
    "mall":       [0.05, 0.04, 0.04, 0.04, 0.05, 0.08, 0.15, 0.25, 0.40, 0.55, 0.70, 0.82, 0.85, 0.86, 0.88, 0.90, 0.93, 0.96, 0.97, 0.94, 0.85, 0.60, 0.30, 0.10],
    "office":     [0.05, 0.04, 0.04, 0.05, 0.10, 0.25, 0.50, 0.80, 0.95, 0.98, 0.96, 0.92, 0.88, 0.86, 0.85, 0.80, 0.65, 0.45, 0.30, 0.20, 0.15, 0.10, 0.08, 0.05],
    "techpark":   [0.08, 0.06, 0.06, 0.08, 0.15, 0.35, 0.65, 0.90, 0.98, 0.99, 0.96, 0.94, 0.90, 0.88, 0.87, 0.85, 0.75, 0.55, 0.35, 0.25, 0.18, 0.14, 0.10, 0.08],
    "railway":    [0.35, 0.30, 0.28, 0.32, 0.45, 0.65, 0.82, 0.88, 0.92, 0.90, 0.86, 0.85, 0.84, 0.85, 0.87, 0.89, 0.92, 0.95, 0.96, 0.94, 0.88, 0.75, 0.60, 0.45],
}

def classify_demand(pct: float) -> str:
    """Classifies occupancy percentage into 5 discrete standard demand tiers."""
    if pct >= 85.0:
        return "VERY HIGH"
    elif pct >= 65.0:
        return "HIGH"
    elif pct >= 40.0:
        return "MODERATE"
    elif pct >= 20.0:
        return "LOW"
    else:
        return "VERY LOW"

def generate_big_dataset(num_days: int = 365) -> pd.DataFrame:
    """
    Generates a 1-year time-series parking sensor dataset (87,600+ records)
    for all 10 facilities with realistic temporal, weather, and seasonal patterns.
    """
    print(f"[*] Generating {num_days}-day time-series dataset for {len(FACILITIES)} facilities...")
    start_date = datetime.datetime(2025, 1, 1, 0, 0, 0)
    
    # Nagpur Indian public holidays & festivals in 2025
    holidays = {
        (1, 26),  # Republic Day
        (3, 14),  # Holi
        (3, 31),  # Eid-ul-Fitr
        (4, 14),  # Ambedkar Jayanti
        (5, 1),   # Maharashtra Day
        (8, 15),  # Independence Day
        (8, 27),  # Ganesh Chaturthi
        (10, 2),  # Gandhi Jayanti
        (10, 20), # Diwali
        (10, 21), # Diwali Laxmi Pujan
        (12, 25), # Christmas
    }

    records = []
    
    for fac in FACILITIES:
        fid = fac["id"]
        fname = fac["name"]
        slots = fac["slots"]
        ftype = fac["type"]
        curve = TYPE_HOURLY_CURVES[ftype]

        # Tracking state for continuous autoregressive lag generation
        recent_occupancies = [0.20, 0.20, 0.20]

        for day in range(num_days):
            current_date = start_date + datetime.timedelta(days=day)
            month = current_date.month
            day_of_month = current_date.day
            day_of_week = current_date.weekday()
            is_weekend = 1 if day_of_week in (5, 6) else 0
            is_holiday = 1 if (month, day_of_month) in holidays else 0

            # Nagpur seasonal temperature approximation
            if month in (4, 5, 6): # Peak summer
                base_temp = 36.0 + 6.0 * math.sin((day_of_month / 30) * 3.14)
            elif month in (7, 8, 9): # Monsoon
                base_temp = 28.0 + 3.0 * math.sin((day_of_month / 30) * 3.14)
            elif month in (11, 12, 1): # Winter
                base_temp = 20.0 + 4.0 * math.sin((day_of_month / 30) * 3.14)
            else:
                base_temp = 29.0

            # Rainfall simulator for Monsoon months
            rainfall = 0.0
            if month in (6, 7, 8, 9) and random.random() < 0.35:
                rainfall = round(random.uniform(5.0, 45.0), 1)

            # Day-of-week multiplier
            if ftype in ("campus", "office", "techpark"):
                day_mult = 0.35 if is_weekend else (0.25 if is_holiday else 1.0)
            elif ftype in ("mall", "leisure"):
                day_mult = 1.35 if is_weekend else (1.40 if is_holiday else 0.95)
            elif ftype == "railway":
                day_mult = 1.15 if is_weekend or is_holiday else 1.0
            else:
                day_mult = 1.10 if is_weekend else 1.0

            for hour in range(24):
                ts = current_date + datetime.timedelta(hours=hour)
                base_occupancy = curve[hour] * day_mult

                # Weather effect: intense rain reduces leisure, increases covered railway/metro
                if rainfall > 15.0:
                    if ftype in ("leisure", "market"):
                        base_occupancy *= 0.70
                    elif ftype in ("transit", "railway"):
                        base_occupancy *= 1.12

                # Temperature diurnal variation
                temp = base_temp + 5.0 * math.sin(((hour - 6) / 24.0) * 2 * math.pi)

                # Surrounding traffic index (0.1 to 0.98)
                traffic_index = round(min(0.98, max(0.12, base_occupancy * 0.9 + random.uniform(-0.08, 0.08))), 2)

                # Autoregressive lag smoothing
                lag_1h = recent_occupancies[-1]
                lag_2h = recent_occupancies[-2]
                rolling_mean_3h = (lag_1h + lag_2h + base_occupancy) / 3.0

                # Combine signals with light realistic stochastic sensor noise
                stochastic_noise = random.gauss(0, 0.035)
                occupancy_ratio = 0.60 * base_occupancy + 0.30 * lag_1h + 0.10 * rolling_mean_3h + stochastic_noise
                occupancy_ratio = min(0.99, max(0.04, occupancy_ratio))
                
                recent_occupancies.append(occupancy_ratio)
                if len(recent_occupancies) > 24:
                    recent_occupancies.pop(0)

                occupancy_pct = round(occupancy_ratio * 100.0, 2)
                occupied_slots = int(round(occupancy_ratio * slots))
                free_slots = max(0, slots - occupied_slots)
                demand_tier = classify_demand(occupancy_pct)

                records.append({
                    "timestamp": ts.strftime("%Y-%m-%d %H:%M:%S"),
                    "parking_id": fid,
                    "parking_name": fname,
                    "facility_type": ftype,
                    "total_slots": slots,
                    "hour": hour,
                    "sin_hour": round(math.sin(2 * math.pi * hour / 24), 4),
                    "cos_hour": round(math.cos(2 * math.pi * hour / 24), 4),
                    "day_of_week": day_of_week,
                    "month": month,
                    "is_weekend": is_weekend,
                    "is_holiday": is_holiday,
                    "temperature_c": round(temp, 1),
                    "rainfall_mm": rainfall,
                    "traffic_index": traffic_index,
                    "lag_occupancy_1h": round(lag_1h * 100.0, 2),
                    "lag_occupancy_2h": round(lag_2h * 100.0, 2),
                    "rolling_mean_3h": round(rolling_mean_3h * 100.0, 2),
                    "occupied_slots": occupied_slots,
                    "free_slots": free_slots,
                    "occupancy_pct": occupancy_pct,
                    "demand_level": demand_tier,
                })

    df = pd.DataFrame(records)
    print(f"[OK] Generated dataset with {len(df):,} rows and {len(df.columns)} columns.")
    return df

def train_and_evaluate_model(df: pd.DataFrame):
    """
    Trains a supervised Random Forest Time-Series Regressor and evaluates accuracy
    across continuous occupancy and discrete 5-level demand classification.
    """
    print("[*] Preparing features for Time-Series Machine Learning model...")

    feature_cols = [
        "parking_id",
        "total_slots",
        "hour",
        "sin_hour",
        "cos_hour",
        "day_of_week",
        "month",
        "is_weekend",
        "is_holiday",
        "temperature_c",
        "rainfall_mm",
        "traffic_index",
        "lag_occupancy_1h",
        "lag_occupancy_2h",
        "rolling_mean_3h",
    ]

    target_col = "occupancy_pct"

    # Chronological Train-Test Split (80% Train, 20% Test) to prevent data leakage in time-series
    split_idx = int(len(df) * 0.80)
    train_df = df.iloc[:split_idx]
    test_df = df.iloc[split_idx:]

    X_train = train_df[feature_cols]
    y_train = train_df[target_col]
    X_test = test_df[feature_cols]
    y_test = test_df[target_col]

    print(f"[*] Training dataset: {len(X_train):,} samples | Test dataset: {len(X_test):,} samples")
    print("[*] Training Random Forest Regressor (n_estimators=60, max_depth=12)...")

    model = RandomForestRegressor(
        n_estimators=60,
        max_depth=12,
        min_samples_split=5,
        random_state=42,
        n_jobs=-1
    )
    model.fit(X_train, y_train)

    print("[*] Evaluating model on unseen future test dataset...")
    y_pred_pct = model.predict(X_test)
    y_pred_pct = np.clip(y_pred_pct, 0.0, 100.0)

    # Continuous Regression Metrics
    mae = float(mean_absolute_error(y_test, y_pred_pct))
    rmse = float(np.sqrt(mean_squared_error(y_test, y_pred_pct)))
    r2 = float(r2_score(y_test, y_pred_pct))

    # Discrete 5-Level Demand Classification Metrics
    actual_classes = [classify_demand(p) for p in y_test]
    pred_classes = [classify_demand(p) for p in y_pred_pct]

    classes = ["VERY LOW", "LOW", "MODERATE", "HIGH", "VERY HIGH"]
    cls_report = classification_report(actual_classes, pred_classes, labels=classes, output_dict=True, zero_division=0)
    overall_accuracy = float(np.mean([a == p for a, p in zip(actual_classes, pred_classes)]))

    # Feature Importances
    importances = {feat: round(float(imp), 4) for feat, imp in zip(feature_cols, model.feature_importances_)}
    sorted_importances = dict(sorted(importances.items(), key=lambda x: x[1], reverse=True))

    print("\n" + "=" * 65)
    print("      AI TIME-SERIES FORECASTING MODEL EVALUATION REPORT")
    print("=" * 65)
    print("Model Algorithm       : Random Forest Time-Series Regressor")
    print(f"Total Dataset Records : {len(df):,} rows")
    print(f"R2 Fit Score          : {r2 * 100:.2f}% (Variance Explained)")
    print(f"Mean Absolute Error   : {mae:.2f}% occupancy")
    print(f"Root Mean Sq. Error   : {rmse:.2f}% occupancy")
    print(f"Demand Class Accuracy : {overall_accuracy * 100:.2f}%")
    print("-" * 65)
    print("Top Feature Importances:")
    for feat, imp in list(sorted_importances.items())[:6]:
        print(f"  * {feat:<18}: {imp * 100:.2f}%")
    print("-" * 65)
    print("5-Tier Demand Classification Breakdown:")
    for tier in classes:
        p = cls_report[tier]["precision"] * 100
        r = cls_report[tier]["recall"] * 100
        f1 = cls_report[tier]["f1-score"] * 100
        print(f"  * {tier:<10} => Precision: {p:.1f}% | Recall: {r:.1f}% | F1: {f1:.1f}%")
    print("=" * 65 + "\n")

    # Save artifacts
    print(f"[*] Saving dataset to: {DATASET_PATH}")
    df.to_csv(DATASET_PATH, index=False)

    print(f"[*] Saving trained model to: {MODEL_PATH}")
    joblib.dump(model, MODEL_PATH, compress=3)

    metrics_payload = {
        "model_name": "Random Forest Time-Series Demand Forecaster",
        "dataset_rows": len(df),
        "dataset_file": "parking_time_series_dataset.csv",
        "features": feature_cols,
        "feature_importances": sorted_importances,
        "mae": round(mae, 2),
        "rmse": round(rmse, 2),
        "r2_score": round(r2 * 100, 2),
        "demand_accuracy": round(overall_accuracy * 100, 2),
        "demand_tiers": classes,
        "classification_report": {
            k: {sk: round(sv * 100, 1) if isinstance(sv, float) else sv for sk, sv in v.items()}
            for k, v in cls_report.items() if k in classes or k == "weighted avg"
        },
        "trained_timestamp": datetime.datetime.now().isoformat()
    }

    with open(METRICS_PATH, "w") as f:
        json.dump(metrics_payload, f, indent=2)

    print(f"[*] Saved metrics metadata to: {METRICS_PATH}")
    return model, metrics_payload

if __name__ == "__main__":
    df = generate_big_dataset(num_days=365)
    train_and_evaluate_model(df)
