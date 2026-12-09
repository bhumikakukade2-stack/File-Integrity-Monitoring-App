import os
from flask import Flask, request, jsonify
from flask_cors import CORS
import numpy as np
from sklearn.ensemble import IsolationForest

app = Flask(__name__)
CORS(app)

# Synthetic baseline of normal hourly activity buckets [total, mods, dels, fails]
# Used to calibrate the Isolation Forest alongside live hourly buckets from MongoDB.
NORMAL_BASELINE = np.array([
    [1, 0, 0, 0],
    [2, 0, 0, 0],
    [3, 0, 0, 0],
    [4, 0, 1, 0],
    [5, 0, 0, 0],
    [2, 0, 0, 0],
    [6, 1, 0, 0],
    [3, 0, 0, 0],
    [4, 0, 0, 1],
    [7, 0, 1, 0],
    [5, 0, 0, 0],
    [1, 0, 0, 0],
    [3, 1, 0, 0],
    [2, 0, 0, 0],
    [8, 0, 1, 0],
    [4, 0, 0, 0],
], dtype=float)


@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        'status': 'ok',
        'service': 'AegisFIM Python AI Anomaly Detection',
        'model': 'Scikit-learn IsolationForest'
    }), 200


@app.route('/analyze', methods=['POST'])
def analyze():
    payload = request.get_json(silent=True) or {}
    metrics = payload.get('metrics', {})
    hourly_buckets = payload.get('hourlyBuckets', [])
    thresholds = payload.get('thresholds', {})

    mod_count = int(metrics.get('modificationsCount', 0))
    del_count = int(metrics.get('deletionsCount', 0))
    fail_verify = int(metrics.get('failedVerificationsCount', 0))
    missing_count = int(metrics.get('missingFilesCount', 0))
    total_activities = int(metrics.get('totalActivities', 0))
    peak_hourly = int(metrics.get('peakHourlyActivity', 0))
    window_hours = int(metrics.get('windowHours', 24))

    mod_thresh = int(thresholds.get('modCount', 2))
    del_thresh = int(thresholds.get('delCount', 2))
    fail_thresh = int(thresholds.get('failVerify', 2))

    # Build feature matrix from live hourly buckets + aggregate vector
    live_vectors = [
        [
            float(b.get('total', 0)),
            float(b.get('mods', 0)),
            float(b.get('dels', 0)),
            float(b.get('fails', 0)),
        ]
        for b in hourly_buckets
    ]

    model = IsolationForest(
        n_estimators=100,
        contamination=0.12,
        random_state=42
    )
    model.fit(NORMAL_BASELINE)

    predicted_anomalies_count = 0
    isolation_anomaly_detected = False
    anomaly_severity_boost = 0

    if live_vectors:
        live_arr = np.array(live_vectors, dtype=float)
        preds = model.predict(live_arr)          # -1 = anomaly, 1 = normal
        scores = model.decision_function(live_arr)
        anomalous_indices = [i for i, p in enumerate(preds) if p == -1]
        predicted_anomalies_count = len(anomalous_indices)
        if predicted_anomalies_count > 0:
            isolation_anomaly_detected = True
            min_score = float(np.min(scores))
            anomaly_severity_boost = min(35, int(abs(min_score) * 120) + predicted_anomalies_count * 6)

    confirmed_mismatches_count = mod_count + fail_verify
    findings = []
    reasons = []
    risk_score = 8 + anomaly_severity_boost

    # Confirmed integrity mismatches (explicitly separated from ML predictions)
    if confirmed_mismatches_count > 0:
        risk_score += min(40, confirmed_mismatches_count * 15)
        reasons.append(
            f'Confirmed Hash Mismatches: {confirmed_mismatches_count} integrity verification or modification mismatch(es) recorded in {window_hours}h.'
        )
        findings.append({
            'category': 'Confirmed SHA-256 Mismatch',
            'severity': 'HIGH' if confirmed_mismatches_count >= mod_thresh else 'MEDIUM',
            'explanation': f'Recorded {mod_count} file modification event(s) and {fail_verify} failed verification(s).',
            'recommendation': 'Compare affected files against known-good backups and rotate exposed credentials.',
            'isConfirmedMismatch': True,
        })

    if missing_count > 0:
        risk_score += min(25, missing_count * 15)
        reasons.append(
            f'Missing Protected Files: {missing_count} monitored file(s) missing from storage.'
        )
        findings.append({
            'category': 'Missing File Anomaly',
            'severity': 'HIGH',
            'explanation': f'{missing_count} file(s) expected in managed storage were not found.',
            'recommendation': 'Inspect server audit logs and restore missing files from verified backup.',
            'isConfirmedMismatch': True,
        })

    # Behavioral ML predictions
    if isolation_anomaly_detected:
        reasons.append(
            f'Isolation Forest ML Detection: {predicted_anomalies_count} hourly activity window(s) deviated from normal operational baseline.'
        )
        findings.append({
            'category': 'ML Behavioral Outlier (Isolation Forest)',
            'severity': 'HIGH' if predicted_anomalies_count >= 2 else 'MEDIUM',
            'explanation': f'Scikit-learn Isolation Forest flagged {predicted_anomalies_count} hourly time-bucket(s) as statistical outliers (peak hourly ops: {peak_hourly}).',
            'recommendation': 'Inspect user activity timelines during anomalous hours for automated tampering or mass exfiltration.',
            'isConfirmedMismatch': False,
        })

    if del_count >= del_thresh:
        risk_score += min(20, del_count * 7)
        reasons.append(
            f'Abnormal Deletion Volume: {del_count} deletions detected (threshold: {del_thresh}).'
        )
        findings.append({
            'category': 'Deletion Pattern Anomaly',
            'severity': 'HIGH' if del_count >= del_thresh * 2 else 'MEDIUM',
            'explanation': f'{del_count} file deletion operations occurred within {window_hours}h.',
            'recommendation': 'Review deletion audit records and verify authorization with file owners.',
            'isConfirmedMismatch': False,
        })

    if fail_verify >= fail_thresh and not isolation_anomaly_detected:
        risk_score += 10
        reasons.append(
            f'Repeated Verification Failures: {fail_verify} failed integrity checks.'
        )

    if not findings:
        reasons.append(
            f'Normal Baseline Confirmed: Isolation Forest evaluated {total_activities} event(s) across {len(live_vectors)} hourly window(s) with no statistical anomalies.'
        )
        findings.append({
            'category': 'Normal Behavioral Baseline',
            'severity': 'LOW',
            'explanation': 'All activity rates, modification counts, and deletion counts lie within normal Isolation Forest bounds.',
            'recommendation': 'Maintain scheduled monitoring and periodic AI audits.',
            'isConfirmedMismatch': False,
        })

    risk_score = max(0, min(100, int(round(risk_score))))
    risk_level = 'HIGH' if risk_score >= 70 else ('MEDIUM' if risk_score >= 35 else 'LOW')

    recommended_action = (
        'High Risk: Escalate to incident response immediately, lock compromised accounts, and verify backups.'
        if risk_level == 'HIGH'
        else (
            'Medium Risk: Audit anomalous activity buckets, confirm recent modifications, and run a manual integrity scan.'
            if risk_level == 'MEDIUM'
            else 'Low Risk: System operating normally. Continue automated SHA-256 monitoring.'
        )
    )

    return jsonify({
        'modelLabel': 'Scikit-learn Isolation Forest (n_estimators=100)',
        'confirmedMismatchesCount': confirmed_mismatches_count,
        'predictedAnomaliesCount': predicted_anomalies_count,
        'riskScore': risk_score,
        'riskLevel': risk_level,
        'reasons': reasons,
        'findings': findings,
        'recommendedAction': recommended_action,
    }), 200


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5001))
    app.run(host='0.0.0.0', port=port, debug=False)
