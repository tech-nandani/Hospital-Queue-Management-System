import json
import os
import re
import threading
import datetime
from pathlib import Path

import joblib
import numpy as np
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import FeatureUnion, Pipeline


BASE_DIR = Path(__file__).resolve().parent
DATA_PATH = BASE_DIR / 'ai_data' / 'symptom_triage_dataset.json'
MODELS_DIR = BASE_DIR / 'trained_models'
TRIAGE_MODEL_PATH = MODELS_DIR / 'triage_pipeline.joblib'
WAIT_MODEL_PATH = MODELS_DIR / 'wait_time_regressor.joblib'
METRICS_PATH = MODELS_DIR / 'metrics.json'

MODEL_VERSION = 'careflow-ml-v2.1'

NON_SYMPTOM_INTENTS = {
    'faq_booking',
    'faq_arrival',
    'faq_documents',
    'faq_home_care',
    'faq_companion',
    'off_topic',
}

DEPARTMENT_METADATA = {
    'Emergency Medicine': {
        'urgency': 'Urgent attention',
        'explanation': 'These symptoms need immediate in-person evaluation by emergency medical staff.',
        'is_emergency': True,
        'consult_mins': 20,
        'bullets': [
            'Seek immediate emergency room care or call local emergency services (108 / 112)',
            'Do not drive yourself to the hospital if symptoms are severe or worsening',
            'Keep someone with you and stay calm while emergency assistance arrives',
        ],
    },
    'Cardiology': {
        'urgency': 'Priority visit',
        'explanation': 'A heart specialist can assess circulation, blood pressure, and cardiovascular health.',
        'is_emergency': False,
        'consult_mins': 16,
        'bullets': [
            'Avoid strenuous exertion until evaluated by a cardiologist',
            'Keep a log of any chest tightness, palpitations, or blood pressure readings',
            'Seek emergency care immediately if chest pain radiates or breathing becomes difficult',
        ],
    },
    'Neurology': {
        'urgency': 'Priority visit',
        'explanation': 'A neurologist can evaluate headaches, migraine patterns, vertigo, and nerve-related symptoms.',
        'is_emergency': False,
        'consult_mins': 18,
        'bullets': [
            'Track headache triggers, frequency, and visual or sensory disturbances',
            'Rest in a quiet, softly lit space and stay hydrated',
            'Seek urgent care if sudden explosive headache, weakness, or slurred speech occurs',
        ],
    },
    'Gastroenterology': {
        'urgency': 'Routine visit',
        'explanation': 'A gastroenterologist examines digestive symptoms, stomach pain, reflux, and abdominal health.',
        'is_emergency': False,
        'consult_mins': 13,
        'bullets': [
            'Stay hydrated with small sips of water or oral rehydration solution',
            'Note whether discomfort changes after meals, fasting, or specific foods',
            'Seek prompt care if pain localizes sharply to the lower right or high fever appears',
        ],
    },
    'Pulmonology': {
        'urgency': 'Priority visit',
        'explanation': 'A pulmonologist specializes in lung function, airways, asthma, and chronic respiratory issues.',
        'is_emergency': False,
        'consult_mins': 15,
        'bullets': [
            'Avoid dust, smoke, and known allergens until your respiratory checkup',
            'Note how often wheezing, cough, or shortness of breath occurs',
            'Seek immediate emergency attention if breathing suddenly worsens at rest',
        ],
    },
    'Dermatology': {
        'urgency': 'Routine visit',
        'explanation': 'A dermatologist specializes in skin rashes, allergies, acne, infections, and cutaneous conditions.',
        'is_emergency': False,
        'consult_mins': 11,
        'bullets': [
            'Avoid scratching or applying unprescribed steroid creams before your visit',
            'Note when the rash started and any new soaps, detergents, or foods used',
            'Seek prompt evaluation if rash spreads rapidly or is accompanied by fever',
        ],
    },
    'ENT': {
        'urgency': 'Routine visit',
        'explanation': 'An ENT specialist assesses ear infections, hearing issues, throat pain, and sinus/nasal disorders.',
        'is_emergency': False,
        'consult_mins': 11,
        'bullets': [
            'Avoid inserting cotton swabs or sharp objects into the ear canal',
            'Warm saline gargles or steam inhalation may help mild throat/sinus congestion',
            'Mention any ear discharge, tinnitus, or persistent hoarseness to the specialist',
        ],
    },
    'Orthopedics': {
        'urgency': 'Routine visit',
        'explanation': 'An orthopedic specialist assesses bones, joints, spine posture, sprains, and musculoskeletal injuries.',
        'is_emergency': False,
        'consult_mins': 14,
        'bullets': [
            'Rest and avoid putting heavy load on the painful joint or limb',
            'Apply a cold compress safely (wrapped in cloth) if acute swelling is present',
            'Bring prior X-rays or injury history to your consultation',
        ],
    },
    'Ophthalmology': {
        'urgency': 'Routine visit',
        'explanation': 'An ophthalmologist provides vision exams, eye infection treatment, and ocular health care.',
        'is_emergency': False,
        'consult_mins': 12,
        'bullets': [
            'Avoid rubbing your eyes and pause contact lens wear until examined',
            'Minimize prolonged bright screen exposure if eye strain or light sensitivity is present',
            'Seek urgent eye care for sudden vision loss or painful chemical exposure',
        ],
    },
    'Pediatrics': {
        'urgency': 'Priority visit',
        'explanation': 'Pediatric specialists provide age-appropriate clinical care for infants, children, and teens.',
        'is_emergency': False,
        'consult_mins': 13,
        'bullets': [
            'Track the child’s temperature, fluid intake, and wet diapers/urination',
            'Ensure adequate fluids and keep the child comfortable without over-bundling',
            'Seek urgent care if a child becomes lethargic, dehydrated, or struggles to breathe',
        ],
    },
    'Dentistry': {
        'urgency': 'Routine visit',
        'explanation': 'A dental specialist treats toothache, cavities, gum inflammation, and oral pain.',
        'is_emergency': False,
        'consult_mins': 15,
        'bullets': [
            'Rinse gently with warm salt water and keep the painful area clean',
            'Avoid very hot, cold, or sugary foods on the sensitive tooth',
            'Seek urgent dental care if facial swelling spreads or fever accompanies tooth pain',
        ],
    },
    'Gynecology': {
        'urgency': 'Routine visit',
        'explanation': 'A gynecologist provides specialized care for reproductive, menstrual, prenatal, and pelvic health.',
        'is_emergency': False,
        'consult_mins': 15,
        'bullets': [
            'Note the date of your last menstrual cycle and symptom duration',
            'Bring previous ultrasound scans or lab panels if already performed',
            'Seek prompt care for severe acute pelvic pain or unusually heavy bleeding',
        ],
    },
    'Psychiatry': {
        'urgency': 'Routine visit',
        'explanation': 'A psychiatrist or mental health specialist supports anxiety, mood, sleep, and stress disorders.',
        'is_emergency': False,
        'consult_mins': 20,
        'bullets': [
            'Jot down key triggers, sleep schedule patterns, and duration of symptoms',
            'Try grounding slow-breathing exercises if acute panic or stress arises',
            'Reach out immediately to trusted support or helpline services during acute distress',
        ],
    },
    'Oncology': {
        'urgency': 'Priority visit',
        'explanation': 'An oncologist evaluates persistent unexplained lumps, biopsy findings, and specialized cancer care.',
        'is_emergency': False,
        'consult_mins': 20,
        'bullets': [
            'Bring all imaging scans (CT/MRI/ultrasound), pathology reports, and blood panels',
            'Note how long any swelling or constitutional symptoms have been present',
            'Attend scheduled surveillance checks promptly with a family member if helpful',
        ],
    },
    'General Medicine': {
        'urgency': 'Routine visit',
        'explanation': 'General Medicine evaluates fever, infections, metabolic health, and broad systemic symptoms.',
        'is_emergency': False,
        'consult_mins': 11,
        'bullets': [
            'Monitor fever twice daily and stay hydrated with water or clear fluids',
            'List all ongoing medications and any prior lab tests before visiting',
            'Seek urgent evaluation if high fever persists past 72 hours or breathing worsens',
        ],
    },
}


class CareFlowAIEngine:
    """
    Hybrid Machine Learning engine powering:
      1) NLP Symptom & Intent Triage Classifier (TF-IDF word + char_wb + LogisticRegression)
      2) Queue Wait-Time ML Regressor (GradientBoostingRegressor)
      3) Clinical Vitals Triage Analyzer (Nurse objective escalation check)
    """

    def __init__(self):
        self._lock = threading.Lock()
        self._triage_model = None
        self._wait_model = None
        self._metrics = None

    def _ensure_models_loaded(self):
        with self._lock:
            if self._triage_model is not None and self._wait_model is not None:
                return
            if TRIAGE_MODEL_PATH.exists() and WAIT_MODEL_PATH.exists():
                self._triage_model = joblib.load(TRIAGE_MODEL_PATH)
                self._wait_model = joblib.load(WAIT_MODEL_PATH)
                if METRICS_PATH.exists():
                    self._metrics = json.loads(METRICS_PATH.read_text(encoding='utf-8'))
            else:
                self._train_all_unlocked(include_db_feedback=False)

    def train_all(self, include_db_feedback=True):
        with self._lock:
            return self._train_all_unlocked(include_db_feedback=include_db_feedback)

    def _should_persist_artifacts(self):
        try:
            from django.db import connection

            db_name = str(connection.settings_dict.get('NAME', ''))
            if ':memory:' in db_name or 'memorydb_' in db_name:
                return False
        except Exception:
            pass
        return True

    def _train_all_unlocked(self, include_db_feedback=True):
        persist = self._should_persist_artifacts()
        if persist:
            MODELS_DIR.mkdir(parents=True, exist_ok=True)
        triage_metrics = self._train_triage_unlocked(include_db_feedback=include_db_feedback, persist=persist)
        wait_metrics = self._train_wait_time_unlocked(persist=persist)

        metrics = {
            'model_version': MODEL_VERSION,
            'trained_at': datetime.datetime.utcnow().isoformat() + 'Z',
            'triage_classifier': triage_metrics,
            'wait_time_regressor': wait_metrics,
        }
        if persist:
            METRICS_PATH.write_text(json.dumps(metrics, indent=2), encoding='utf-8')
        self._metrics = metrics
        return metrics

    _NORMALIZATION_REPLACEMENTS = (
        (r"\bcan'?t\b", 'cannot'),
        (r"\bwon'?t\b", 'will not'),
        (r"\bdon'?t\b", 'do not'),
        (r"\bdidn'?t\b", 'did not'),
        (r"\bi'?m\b", 'i am'),
        (r"\bit'?s\b", 'it is'),
        (r"\bbp\b", 'blood pressure'),
        (r"\buti\b", 'urinary tract infection'),
        (r"\bsugar\b", 'blood sugar diabetes'),
        (r"\bpeeing\b", 'urinating'),
        (r"\burinate\b", 'urinating'),
        (r"\bloose motion\b", 'diarrhea loose stool'),
        (r"\bloose motions\b", 'diarrhea loose stool'),
        (r"\bpaining\b", 'pain aching'),
        (r"\bbackache\b", 'back pain'),
        (r"\bheadache\b", 'headache head pain'),
        (r"\bearache\b", 'earache ear pain'),
        (r"\btoothache\b", 'toothache tooth pain'),
        (r"\bgas\b", 'gas bloating acidity'),
        (r"\bdocs\b", 'documents'),
        (r"\bopd\b", 'outpatient department'),
        (r"\bent\b", 'ear nose throat'),
    )

    @classmethod
    def _normalize_query(cls, text):
        cleaned = str(text or '').strip().lower()
        for pat, rep in cls._NORMALIZATION_REPLACEMENTS:
            cleaned = re.sub(pat, rep, cleaned)
        return re.sub(r'\s+', ' ', cleaned).strip()

    def _train_triage_unlocked(self, include_db_feedback=True, persist=True):
        raw = json.loads(DATA_PATH.read_text(encoding='utf-8'))
        texts = [self._normalize_query(item['text']) for item in raw if item.get('text') and item.get('label')]
        labels = [str(item['label']).strip() for item in raw if item.get('text') and item.get('label')]

        feedback_used = 0
        if include_db_feedback:
            try:
                from .models import AIFeedbackLog

                logs = AIFeedbackLog.objects.all()[:500]
                for log in logs:
                    q = self._normalize_query(log.query_text or '')
                    if not q:
                        continue
                    target = (log.corrected_department or '').strip()
                    if not target and log.helpful:
                        target = (log.predicted_department or log.predicted_intent or '').strip()
                    if target:
                        texts.append(q)
                        labels.append(target)
                        feedback_used += 1
            except Exception:
                pass

        x_train, x_val, y_train, y_val = train_test_split(
            texts,
            labels,
            test_size=0.20,
            random_state=42,
            stratify=labels,
        )

        def build_pipeline():
            features = FeatureUnion([
                ('word', TfidfVectorizer(ngram_range=(1, 2), min_df=1, sublinear_tf=True, strip_accents='unicode')),
                ('char', TfidfVectorizer(analyzer='char_wb', ngram_range=(3, 5), min_df=2, sublinear_tf=True)),
            ])
            clf = LogisticRegression(C=6.0, max_iter=3000, class_weight='balanced', random_state=42)
            return Pipeline([('features', features), ('clf', clf)])

        eval_pipe = build_pipeline()
        eval_pipe.fit(x_train, y_train)
        val_preds = eval_pipe.predict(x_val)

        acc = float(accuracy_score(y_val, val_preds))
        weighted_f1 = float(f1_score(y_val, val_preds, average='weighted'))
        macro_f1 = float(f1_score(y_val, val_preds, average='macro'))

        prod_pipe = build_pipeline()
        prod_pipe.fit(texts, labels)
        if persist:
            joblib.dump(prod_pipe, TRIAGE_MODEL_PATH)
        self._triage_model = prod_pipe

        return {
            'algorithm': 'TF-IDF (Word 1-2 + Char 3-5) + Calibrated LogisticRegression',
            'total_samples': len(texts),
            'validation_samples': len(x_val),
            'classes_count': len(set(labels)),
            'feedback_samples_used': feedback_used,
            'validation_accuracy': round(acc, 4),
            'validation_weighted_f1': round(weighted_f1, 4),
            'validation_macro_f1': round(macro_f1, 4),
        }

    def _train_wait_time_unlocked(self, persist=True):
        rng = np.random.RandomState(42)
        n_synth = 1500

        patients_ahead = rng.randint(0, 26, size=n_synth)
        emergency_ahead = np.array([rng.randint(0, min(4, pa) + 1) if pa > 0 else 0 for pa in patients_ahead])
        high_ahead = np.array([
            rng.randint(0, max(1, min(6, pa - ea) + 1)) if (pa - ea) > 0 else 0
            for pa, ea in zip(patients_ahead, emergency_ahead)
        ])
        priority_rank = rng.choice([0, 1, 2], size=n_synth, p=[0.72, 0.20, 0.08])
        hour_of_day = rng.randint(8, 21, size=n_synth)
        dept_consult_mins = rng.choice([10, 11, 13, 15, 16, 18, 20], size=n_synth)
        doctor_avail = rng.choice([0, 1], size=n_synth, p=[0.08, 0.92])

        # Calibrated domain wait-time target (minutes)
        effective_ahead = np.where(
            priority_rank == 2,
            emergency_ahead * 0.65,
            np.where(
                priority_rank == 1,
                emergency_ahead + high_ahead * 0.75 + np.maximum(0, patients_ahead - emergency_ahead - high_ahead) * 0.2,
                patients_ahead + emergency_ahead * 0.45 + high_ahead * 0.15,
            ),
        )
        rush_factor = np.where((hour_of_day >= 10) & (hour_of_day <= 13), 1.15, 1.0)
        away_delay = np.where(doctor_avail == 0, 12.0, 0.0)
        noise = rng.normal(0.0, 1.8, size=n_synth)

        y = np.clip(
            3.5 + effective_ahead * dept_consult_mins * 0.78 * rush_factor + away_delay + noise,
            3.0,
            240.0,
        )

        x = np.column_stack([
            patients_ahead,
            emergency_ahead,
            high_ahead,
            priority_rank,
            hour_of_day,
            dept_consult_mins,
            doctor_avail,
        ])

        x_train, x_val, y_train, y_val = train_test_split(x, y, test_size=0.20, random_state=42)
        eval_reg = GradientBoostingRegressor(n_estimators=120, max_depth=4, learning_rate=0.08, random_state=42)
        eval_reg.fit(x_train, y_train)
        val_preds = eval_reg.predict(x_val)

        mae = float(mean_absolute_error(y_val, val_preds))
        r2 = float(r2_score(y_val, val_preds))

        prod_reg = GradientBoostingRegressor(n_estimators=120, max_depth=4, learning_rate=0.08, random_state=42)
        prod_reg.fit(x, y)
        if persist:
            joblib.dump(prod_reg, WAIT_MODEL_PATH)
        self._wait_model = prod_reg

        return {
            'algorithm': 'GradientBoostingRegressor (7 Queue Features)',
            'training_samples': int(n_synth),
            'validation_mae_minutes': round(mae, 2),
            'validation_r2_score': round(r2, 4),
        }

    def predict_triage(self, text):
        self._ensure_models_loaded()
        clean = self._normalize_query(text)
        if not clean:
            return {
                'label': 'off_topic',
                'confidence': 0.0,
                'is_department': False,
                'top_predictions': [],
                'model_version': MODEL_VERSION,
            }

        probs = self._triage_model.predict_proba([clean])[0]
        classes = list(self._triage_model.classes_)
        ranked_indices = np.argsort(probs)[::-1]
        best_idx = int(ranked_indices[0])
        best_label = str(classes[best_idx])
        best_prob = float(probs[best_idx])

        top_preds = [
            {'label': str(classes[int(i)]), 'confidence': round(float(probs[int(i)]), 4)}
            for i in ranked_indices[:3]
        ]

        return {
            'label': best_label,
            'confidence': round(best_prob, 4),
            'is_department': best_label not in NON_SYMPTOM_INTENTS,
            'top_predictions': top_preds,
            'model_version': MODEL_VERSION,
        }

    def predict_wait_minutes(
        self,
        patients_ahead,
        emergency_ahead=0,
        high_priority_ahead=0,
        priority='Normal',
        hour=None,
        department_name='General Medicine',
        doctor_is_available=True,
    ):
        self._ensure_models_loaded()
        p_lower = str(priority or 'Normal').strip().lower()
        priority_rank = 2 if p_lower == 'emergency' else (1 if p_lower == 'high' else 0)
        if hour is None:
            hour = datetime.datetime.now().hour
        dept_meta = DEPARTMENT_METADATA.get(department_name, {})
        consult_mins = int(dept_meta.get('consult_mins', 12))

        features = np.array([[
            max(0, int(patients_ahead)),
            max(0, int(emergency_ahead)),
            max(0, int(high_priority_ahead)),
            priority_rank,
            max(0, min(23, int(hour))),
            consult_mins,
            1 if doctor_is_available else 0,
        ]])
        pred = float(self._wait_model.predict(features)[0])
        return int(max(3, min(240, round(pred))))

    def get_metrics(self):
        self._ensure_models_loaded()
        metrics = dict(self._metrics or {})
        try:
            from .models import AIFeedbackLog

            total_fb = AIFeedbackLog.objects.count()
            helpful_fb = AIFeedbackLog.objects.filter(helpful=True).count()
            metrics['live_feedback'] = {
                'total_feedback': total_fb,
                'helpful_count': helpful_fb,
                'needs_improvement_count': max(0, total_fb - helpful_fb),
            }
        except Exception:
            pass
        return metrics


def analyze_vitals(vital_bp='', vital_pulse='', vital_temp='', vital_spo2=''):
    """
    Evaluate nurse-recorded vitals and return objective triage warnings & suggested queue priority.
    """
    alerts = []
    suggested_priority = 'Normal'

    def _parse_float(val):
        m = re.search(r'-?\d+(?:\.\d+)?', str(val or ''))
        return float(m.group(0)) if m else None

    spo2 = _parse_float(vital_spo2)
    if spo2 is not None:
        if spo2 < 90:
            alerts.append(f'CRITICAL Hypoxia: SpO2 is {spo2:.0f}% (< 90%) — immediate urgent care required.')
            suggested_priority = 'Emergency'
        elif spo2 < 94:
            alerts.append(f'Low Oxygen Saturation: SpO2 is {spo2:.0f}% (< 94%).')
            if suggested_priority == 'Normal':
                suggested_priority = 'High'

    temp = _parse_float(vital_temp)
    if temp is not None:
        # Support both Celsius (35..43) and Fahrenheit (95..108)
        if temp <= 45:
            if temp >= 39.5:
                alerts.append(f'Very High Fever: Temperature is {temp:.1f}°C.')
                if suggested_priority == 'Normal':
                    suggested_priority = 'High'
            elif temp >= 38.0:
                alerts.append(f'Fever noted: Temperature is {temp:.1f}°C.')
        else:
            if temp >= 103.0:
                alerts.append(f'Very High Fever: Temperature is {temp:.1f}°F.')
                if suggested_priority == 'Normal':
                    suggested_priority = 'High'
            elif temp >= 100.4:
                alerts.append(f'Fever noted: Temperature is {temp:.1f}°F.')

    pulse = _parse_float(vital_pulse)
    if pulse is not None:
        if pulse > 130 or pulse < 45:
            alerts.append(f'Abnormal Heart Rate: Pulse is {pulse:.0f} bpm.')
            suggested_priority = 'Emergency'
        elif pulse > 110 or pulse < 50:
            alerts.append(f'Elevated/Low Heart Rate: Pulse is {pulse:.0f} bpm.')
            if suggested_priority == 'Normal':
                suggested_priority = 'High'

    bp_str = str(vital_bp or '')
    bp_match = re.search(r'(\d{2,3})\s*/\s*(\d{2,3})', bp_str)
    if bp_match:
        systolic = int(bp_match.group(1))
        diastolic = int(bp_match.group(2))
        if systolic >= 180 or diastolic >= 120 or systolic < 85:
            alerts.append(f'Hypertensive/Hypotensive Crisis: BP is {systolic}/{diastolic} mmHg.')
            suggested_priority = 'Emergency'
        elif systolic >= 150 or diastolic >= 95:
            alerts.append(f'Elevated Blood Pressure: BP is {systolic}/{diastolic} mmHg.')
            if suggested_priority == 'Normal':
                suggested_priority = 'High'

    return {
        'alerts': alerts,
        'recommended_priority': suggested_priority,
        'has_critical': suggested_priority == 'Emergency',
    }


ai_engine = CareFlowAIEngine()
