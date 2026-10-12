#!/usr/bin/env python3
"""Train and serve a small synthetic credit-card fraud model."""

import json
import sys

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler


ALGORITHM = "Scikit-learn Logistic Regression"
DEFAULT_THRESHOLD = 0.5
CATEGORIES = [
    "Shopping",
    "Travel",
    "Dining",
    "Electronics",
    "Groceries",
    "Digital goods",
]


def feature_matrix(rows):
    amount = np.array([row["amount"] for row in rows], dtype=float)
    hour = np.array([row["hour"] for row in rows], dtype=float)
    distance = np.array([row["distanceKm"] for row in rows], dtype=float)
    recent = np.array([row["recentTransactions"] for row in rows], dtype=float)
    international = np.array([row["international"] for row in rows], dtype=float)
    new_merchant = np.array([row["newMerchant"] for row in rows], dtype=float)

    return np.column_stack(
        [
            np.log1p(amount),
            (hour < 5).astype(float),
            np.log1p(distance),
            recent,
            international,
            new_merchant,
            international * new_merchant,
            (amount > 450).astype(float),
        ]
    )


def generate_observations(seed):
    rng = np.random.default_rng(seed)
    rows = []
    labels = []

    for index in range(1000):
        amount = min(float(rng.exponential(86)), 1800)
        hour = int(rng.integers(0, 24))
        distance = min(float(rng.exponential(95)), 4200)
        recent = int(rng.integers(0, 8))
        international = bool(rng.random() < 0.11)
        new_merchant = bool(rng.random() < 0.23)

        risk = (
            -8.4
            + np.log1p(amount) * 0.56
            + (1.0 if hour < 5 else 0)
            + np.log1p(distance) * 0.37
            + recent * 0.26
            + (0.82 if international else 0)
            + (0.58 if new_merchant else 0)
            + (0.55 if international and new_merchant else 0)
            + (0.62 if amount > 450 else 0)
        )
        fraud_probability = 1 / (1 + np.exp(-risk))
        is_fraud = bool(rng.random() < fraud_probability)

        rows.append(
            {
                "id": f"TXN-{index + 1:04d}",
                "amount": round(amount, 2),
                "hour": hour,
                "distanceKm": int(round(distance)),
                "recentTransactions": recent,
                "international": international,
                "newMerchant": new_merchant,
                "category": CATEGORIES[int(rng.integers(0, len(CATEGORIES)))],
                "actualFraud": is_fraud,
            }
        )
        labels.append(int(is_fraud))

    return rows, np.asarray(labels, dtype=int)


def evaluation(labels, scores, threshold):
    predicted = (scores >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(
        labels, predicted, labels=[0, 1]
    ).ravel()
    return {
        "accuracy": float(accuracy_score(labels, predicted)),
        "precision": float(precision_score(labels, predicted, zero_division=0)),
        "recall": float(recall_score(labels, predicted, zero_division=0)),
        "f1": float(f1_score(labels, predicted, zero_division=0)),
        "auc": float(roc_auc_score(labels, scores)),
        "truePositive": int(tp),
        "falsePositive": int(fp),
        "trueNegative": int(tn),
        "falseNegative": int(fn),
    }


def fit_model(seed):
    rows, labels = generate_observations(seed)
    indices = np.arange(len(rows))
    train_indices, test_indices = train_test_split(
        indices,
        test_size=0.2,
        random_state=seed,
        stratify=labels,
    )
    model = make_pipeline(
        StandardScaler(),
        LogisticRegression(
            class_weight="balanced",
            max_iter=1200,
            random_state=seed,
            solver="lbfgs",
        ),
    )
    matrix = feature_matrix(rows)
    model.fit(matrix[train_indices], labels[train_indices])
    scores = model.predict_proba(matrix)[:, 1]

    train_set = set(int(index) for index in train_indices)
    test_scores = scores[test_indices]
    test_labels = labels[test_indices]
    for index, row in enumerate(rows):
        row["partition"] = "train" if index in train_set else "test"
        row["score"] = float(scores[index])

    result = {
        "model": {
            "algorithm": ALGORITHM,
            "seed": int(seed),
            "observationCount": len(rows),
            "fraudCount": int(labels.sum()),
            "trainCount": len(train_indices),
            "testCount": len(test_indices),
            "threshold": DEFAULT_THRESHOLD,
            "metrics": evaluation(test_labels, test_scores, DEFAULT_THRESHOLD),
        },
        "transactions": rows,
    }
    return result, model


def main():
    if len(sys.argv) < 3:
        raise ValueError("Expected an action and input.")

    action = sys.argv[1]
    if action == "lab":
        seed = int(sys.argv[2])
        result, _ = fit_model(seed)
        print(json.dumps(result, allow_nan=False))
        return

    if action == "predict":
        request = json.loads(sys.argv[2])
        seed = int(request["seed"])
        _, model = fit_model(seed)
        score = float(
            model.predict_proba(feature_matrix([request]))[0, 1]
        )
        print(
            json.dumps(
                {
                    "score": score,
                    "decision": "review" if score >= DEFAULT_THRESHOLD else "clear",
                    "algorithm": ALGORITHM,
                },
                allow_nan=False,
            )
        )
        return

    raise ValueError(f"Unsupported action: {action}")


if __name__ == "__main__":
    main()
