import json
from django.core.management.base import BaseCommand
from patients.ai_engine import ai_engine


class Command(BaseCommand):
    help = 'Train CareFlow NLP Symptom Triage Classifier and Queue Wait-Time ML Regressor.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--include-feedback',
            action='store_true',
            help='Include user-verified AIFeedbackLog records from database during retraining.',
        )

    def handle(self, *args, **options):
        include_fb = bool(options.get('include_feedback'))
        metrics = ai_engine.train_all(include_db_feedback=include_fb)
        self.stdout.write(self.style.SUCCESS('CareFlow ML models trained successfully!'))
        self.stdout.write(json.dumps(metrics, indent=2))
