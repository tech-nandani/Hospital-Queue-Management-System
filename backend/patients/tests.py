from datetime import date, time
from unittest.mock import patch

from django.contrib.auth.models import User
from rest_framework.test import APITestCase

from patients.models import AIFeedbackLog, Appointment, Department, DoctorProfile


class PatientApiTests(APITestCase):
    def setUp(self):
        self.department = Department.objects.create(name='Cardiology')
        doctor_user = User.objects.create_user(
            username='doctor@example.com',
            first_name='Asha Doctor',
            password='secure-password',
        )
        DoctorProfile.objects.create(
            user=doctor_user,
            department=self.department,
            is_approved=True,
            consultation_start=time(9),
            consultation_end=time(17),
        )

    def test_patient_can_register_and_login(self):
        response = self.client.post('/api/patient/auth/register/', {
            'name': 'Test Patient',
            'email': 'patient@example.com',
            'mobile': '9876543210',
            'password': 'secure-password',
        }, format='json')
        self.assertEqual(response.status_code, 201)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")
        profile = self.client.get('/api/patient/profile/')
        self.assertEqual(profile.status_code, 200)
        self.assertEqual(profile.data['name'], 'Test Patient')

    def test_patient_can_list_doctors_and_book(self):
        register = self.client.post('/api/patient/auth/register/', {
            'name': 'Booking Patient',
            'email': 'booking@example.com',
            'mobile': '9999999999',
            'password': 'secure-password',
        }, format='json')
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {register.data['access']}")
        doctors = self.client.get(f'/api/patient/doctors/?department={self.department.id}')
        self.assertEqual(doctors.status_code, 200)
        self.assertEqual(len(doctors.data), 1)
        booking = self.client.post('/api/patient/appointments/', {
            'doctor': doctors.data[0]['id'],
            'appointment_date': date.today().isoformat(),
            'appointment_time': '10:30:00',
            'reason': 'Chest discomfort',
        }, format='json')
        self.assertEqual(booking.status_code, 201)
        self.assertEqual(booking.data['queue_token'], 1)

    def test_patient_can_cancel_appointment(self):
        register = self.client.post('/api/patient/auth/register/', {
            'name': 'Cancel Patient',
            'email': 'cancel@example.com',
            'mobile': '8888888888',
            'password': 'secure-password',
        }, format='json')
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {register.data['access']}")
        booking = self.client.post('/api/patient/appointments/', {
            'doctor': DoctorProfile.objects.first().id,
            'appointment_date': date.today().isoformat(),
            'appointment_time': '11:00:00',
        }, format='json')
        cancelled = self.client.post(f"/api/patient/appointments/{booking.data['id']}/cancel/")
        self.assertEqual(cancelled.status_code, 200)
        self.assertEqual(cancelled.data['status'], 'cancelled')


class CareFlowMLEngineAndClinicalFeatureTests(APITestCase):
    def setUp(self):
        self.cardiology = Department.objects.create(name='Cardiology')
        self.ortho = Department.objects.create(name='Orthopedics')

        self.doctor_user = User.objects.create_user(
            username='doctor@hospital.org',
            email='doctor@hospital.org',
            first_name='Dr. Vikram Sen',
            password='DoctorPass123!',
        )
        self.doctor = DoctorProfile.objects.create(
            user=self.doctor_user,
            department=self.cardiology,
            role='Doctor',
            is_approved=True,
            is_available=True,
            consultation_start=time(9),
            consultation_end=time(17),
        )

        self.pending_user = User.objects.create_user(
            username='pending_doc@hospital.org',
            email='pending_doc@hospital.org',
            first_name='Dr. Pending',
            password='DoctorPass123!',
        )
        self.pending_doctor = DoctorProfile.objects.create(
            user=self.pending_user,
            department=self.ortho,
            role='Doctor',
            is_approved=False,
            is_available=True,
        )

        reg1 = self.client.post('/api/patient/auth/register/', {
            'name': 'Riya Patient',
            'email': 'riya@example.com',
            'mobile': '9111111111',
            'password': 'secure-password',
        }, format='json')
        self.patient_token = reg1.data['access']
        self.patient_id = User.objects.get(email='riya@example.com').id

        reg2 = self.client.post('/api/patient/auth/register/', {
            'name': 'Aman Patient',
            'email': 'aman@example.com',
            'mobile': '9222222222',
            'password': 'secure-password',
        }, format='json')
        self.other_patient_token = reg2.data['access']

        staff_login = self.client.post('/api/patient/auth/staff-login/', {
            'email': 'doctor@hospital.org',
            'password': 'DoctorPass123!',
        }, format='json')
        self.staff_token = staff_login.data['access']
        self.client.credentials()

    def test_ml_triage_unseen_queries_and_live_doctor_resolution(self):
        # Unseen sports ankle injury phrasing routes to Orthopedics via trained ML pipeline
        res1 = self.client.post('/api/patient/ai/chat/', {
            'message': 'twisted my ankle swollen foot after jogging',
        }, format='json')
        self.assertEqual(res1.status_code, 200)
        self.assertEqual(res1.data['department'], 'Orthopedics')
        self.assertEqual(res1.data['triage_source'], 'ml_nlp_classifier')
        self.assertGreater(res1.data['confidence'], 0.35)

        # Unseen mental health phrasing without exact keyword triggers Psychiatry via ML
        res_ml2 = self.client.post('/api/patient/ai/chat/', {
            'message': 'feeling hopeless empty overwhelmed with mood swings',
        }, format='json')
        self.assertEqual(res_ml2.status_code, 200)
        self.assertEqual(res_ml2.data['department'], 'Psychiatry')
        self.assertEqual(res_ml2.data['triage_source'], 'ml_nlp_classifier')

        # Cardiology symptom resolves real approved DB doctor Dr. Vikram Sen dynamically
        res2 = self.client.post('/api/patient/ai/chat/', {
            'message': 'I am having mild heart palpitations and chest discomfort',
        }, format='json')
        self.assertEqual(res2.status_code, 200)
        self.assertEqual(res2.data['department'], 'Cardiology')
        self.assertIn('Vikram Sen', res2.data['doctor'])

        # Emergency red-flag remains deterministic
        res3 = self.client.post('/api/patient/ai/chat/', {
            'message': 'I have severe chest pain and difficulty breathing.',
        }, format='json')
        self.assertEqual(res3.status_code, 200)
        self.assertTrue(res3.data['is_emergency'])
        self.assertEqual(res3.data['department'], 'Emergency Medicine')

    def test_multi_turn_topic_switch_does_not_repeat_previous_complaint(self):
        # Turn 1: Chest -> Cardiology
        t1 = self.client.post('/api/patient/ai/chat/', {
            'message': 'i am having chest',
            'history': [],
        }, format='json')
        self.assertEqual(t1.status_code, 200)
        self.assertEqual(t1.data['department'], 'Cardiology')
        self.assertNotIn('Thanks for clarifying', t1.data['text'])

        # Turn 2: Unrelated new skin symptom -> switches to Dermatology cleanly (does NOT repeat Cardiology!)
        t2 = self.client.post('/api/patient/ai/chat/', {
            'message': 'i am having a itching on arms',
            'history': [
                {'role': 'user', 'content': 'i am having chest'},
                {'role': 'assistant', 'content': t1.data['text']},
            ],
        }, format='json')
        self.assertEqual(t2.status_code, 200)
        self.assertEqual(t2.data['department'], 'Dermatology')
        self.assertNotIn('chest', t2.data['text'].lower())

    def test_ai_privacy_guard_blocks_unauthorized_clinical_summaries(self):
        # Anonymous caller cannot request clinical summary for patient_id
        anon = self.client.post('/api/patient/ai/chat/', {
            'message': 'Summarize patient history',
            'patient_id': self.patient_id,
        }, format='json')
        self.assertEqual(anon.status_code, 401)

        # Different patient cannot inspect Riya's clinical summary
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.other_patient_token}')
        other = self.client.post('/api/patient/ai/chat/', {
            'message': 'Summarize patient history',
            'patient_id': self.patient_id,
        }, format='json')
        self.assertEqual(other.status_code, 403)

        # Staff member IS authorized
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.staff_token}')
        staff = self.client.post('/api/patient/ai/chat/', {
            'message': 'Summarize patient history',
            'patient_id': self.patient_id,
        }, format='json')
        self.assertEqual(staff.status_code, 200)
        self.assertIn('text', staff.data)

    def test_ai_feedback_logging_and_model_retraining(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.patient_token}')
        fb = self.client.post('/api/patient/ai/feedback/', {
            'query_text': 'my ankles swelled slightly after walking',
            'predicted_department': 'Orthopedics',
            'confidence': 0.52,
            'helpful': False,
            'corrected_department': 'Cardiology',
        }, format='json')
        self.assertEqual(fb.status_code, 201)
        self.assertEqual(AIFeedbackLog.objects.count(), 1)

        metrics_get = self.client.get('/api/patient/ai/metrics/')
        self.assertEqual(metrics_get.status_code, 200)
        self.assertIn('triage_classifier', metrics_get.data)
        self.assertEqual(metrics_get.data['live_feedback']['total_feedback'], 1)

        # Patient blocked from triggering model retrain; staff allowed
        retrain_denied = self.client.post('/api/patient/ai/metrics/')
        self.assertEqual(retrain_denied.status_code, 403)

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.staff_token}')
        retrain_ok = self.client.post('/api/patient/ai/metrics/')
        self.assertEqual(retrain_ok.status_code, 200)
        self.assertGreaterEqual(retrain_ok.data['metrics']['triage_classifier']['feedback_samples_used'], 1)

    def test_queue_status_ml_wait_nurse_vitals_escalation_and_public_board(self):
        today_str = date.today().isoformat()
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.patient_token}')
        normal_appt = self.client.post('/api/patient/appointments/', {
            'doctor': self.doctor.id,
            'appointment_date': today_str,
            'appointment_time': '09:30:00',
            'priority': 'Normal',
            'reason': 'Routine checkup',
        }, format='json')
        self.assertEqual(normal_appt.status_code, 201)
        normal_id = normal_appt.data['id']

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.other_patient_token}')
        emerg_appt = self.client.post('/api/patient/appointments/', {
            'doctor': self.doctor.id,
            'appointment_date': today_str,
            'appointment_time': '10:00:00',
            'priority': 'Emergency',
            'reason': 'Urgent palpitations',
        }, format='json')
        self.assertEqual(emerg_appt.status_code, 201)
        emerg_id = emerg_appt.data['id']

        # Check Normal patient sees Emergency token counted ahead despite lower token number
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.patient_token}')
        q_status = self.client.get(f'/api/patient/appointments/{normal_id}/queue_status/')
        self.assertEqual(q_status.status_code, 200)
        self.assertEqual(q_status.data['ahead_count'], 1)
        self.assertEqual(q_status.data['emergency_ahead'], 1)
        self.assertGreaterEqual(q_status.data['estimated_wait_minutes'], 3)

        # Patient cannot record clinical vitals (403)
        vitals_denied = self.client.post(f'/api/patient/appointments/{normal_id}/record_vitals/', {
            'vital_spo2': '88%',
        }, format='json')
        self.assertEqual(vitals_denied.status_code, 403)

        # Staff records critical SpO2 -> auto-escalates Normal -> Emergency & generates alert
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.staff_token}')
        vitals_ok = self.client.post(f'/api/patient/appointments/{normal_id}/record_vitals/', {
            'vital_bp': '130/85',
            'vital_pulse': '118',
            'vital_temp': '38.5',
            'vital_spo2': '88',
        }, format='json')
        self.assertEqual(vitals_ok.status_code, 200)
        self.assertTrue(vitals_ok.data['priority_escalated'])
        self.assertEqual(vitals_ok.data['appointment']['priority'], 'Emergency')
        self.assertTrue(vitals_ok.data['triage_analysis']['has_critical'])

        # Public anonymized queue board shows tokens without exposing patient names
        self.client.credentials()
        board = self.client.get(f'/api/patient/queue-board/?date={today_str}')
        self.assertEqual(board.status_code, 200)
        self.assertGreaterEqual(len(board.data['waiting_queue']), 1)
        first_item = board.data['waiting_queue'][0]
        self.assertNotIn('patient_name', first_item)
        self.assertNotIn('patient_email', first_item)

    def test_staff_applications_listing_and_approval_flow(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.staff_token}')
        pending_res = self.client.get('/api/patient/staff/applications/?status=pending')
        self.assertEqual(pending_res.status_code, 200)
        self.assertEqual(len(pending_res.data), 1)
        self.assertEqual(pending_res.data[0]['id'], self.pending_doctor.id)

        approve_res = self.client.post(
            f'/api/patient/staff/applications/{self.pending_doctor.id}/decision/',
            {'action': 'approve'},
            format='json',
        )
        self.assertEqual(approve_res.status_code, 200)
        self.assertTrue(approve_res.data['is_approved'])

        self.pending_doctor.refresh_from_db()
        self.assertTrue(self.pending_doctor.is_approved)

    def test_google_oauth_config_and_login(self):
        self.client.credentials()
        cfg = self.client.get('/api/patient/auth/google/config/')
        self.assertEqual(cfg.status_code, 200)
        self.assertIn('configured', cfg.data)
        self.assertNotIn('client_secret', cfg.data)

        with self.settings(
            GOOGLE_OAUTH_CLIENT_ID='test-client-id.apps.googleusercontent.com',
            GOOGLE_OAUTH_CLIENT_SECRET='test-client-secret',
        ):
            cfg_ready = self.client.get('/api/patient/auth/google/config/')
            self.assertEqual(cfg_ready.status_code, 200)
            self.assertTrue(cfg_ready.data['configured'])
            self.assertEqual(
                cfg_ready.data['client_id'],
                'test-client-id.apps.googleusercontent.com',
            )

        login_res = self.client.post(
            '/api/patient/auth/google/',
            {'email': 'new.google.user@gmail.com', 'name': 'Google Patient'},
            format='json',
        )
        self.assertEqual(login_res.status_code, 200)
        self.assertIn('access', login_res.data)
        self.assertEqual(login_res.data['patient']['email'], 'new.google.user@gmail.com')

        with self.settings(
            GOOGLE_OAUTH_CLIENT_ID='test-client-id.apps.googleusercontent.com',
            GOOGLE_OAUTH_CLIENT_SECRET='test-client-secret',
        ):
            with patch(
                'patients.views.GoogleLoginView._exchange_auth_code',
                return_value={
                    'email': 'oauth.verified@gmail.com',
                    'name': 'OAuth Verified',
                    'google_id': 'sub-123',
                },
            ) as mock_exchange:
                code_res = self.client.post(
                    '/api/patient/auth/google/',
                    {'code': 'sample-auth-code', 'redirect_uri': 'postmessage'},
                    format='json',
                )
                self.assertEqual(code_res.status_code, 200)
                self.assertEqual(code_res.data['patient']['email'], 'oauth.verified@gmail.com')
                self.assertTrue(code_res.data['oauth_configured'])
                mock_exchange.assert_called_once_with(
                    'sample-auth-code',
                    'postmessage',
                    'test-client-id.apps.googleusercontent.com',
                    'test-client-secret',
                )

    def test_cancelled_visit_deletion_clear_and_retention(self):
        from datetime import timedelta
        from django.utils import timezone

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.patient_token}')
        future_date = (timezone.localdate() + timedelta(days=3)).strftime('%Y-%m-%d')

        a1_res = self.client.post('/api/patient/appointments/', {
            'doctor': self.doctor.id,
            'appointment_date': future_date,
            'appointment_time': '10:00:00',
            'reason': 'Checkup 1',
        }, format='json')
        self.assertEqual(a1_res.status_code, 201)
        a1 = a1_res.data['id']
        a2_res = self.client.post('/api/patient/appointments/', {
            'doctor': self.doctor.id,
            'appointment_date': future_date,
            'appointment_time': '10:30:00',
            'reason': 'Checkup 2',
        }, format='json')
        self.assertEqual(a2_res.status_code, 201)
        a2 = a2_res.data['id']

        # Active visit cannot be deleted without cancelling first
        active_del = self.client.delete(f'/api/patient/appointments/{a1}/')
        self.assertEqual(active_del.status_code, 400)

        # Cancel both visits, then single-delete a1 and clear_cancelled a2
        self.assertEqual(
            self.client.post(f'/api/patient/appointments/{a1}/cancel/').status_code,
            200,
        )
        self.assertEqual(
            self.client.post(f'/api/patient/appointments/{a2}/cancel/').status_code,
            200,
        )

        del_res = self.client.delete(f'/api/patient/appointments/{a1}/')
        self.assertEqual(del_res.status_code, 204)

        clear_res = self.client.post('/api/patient/appointments/clear_cancelled/')
        self.assertEqual(clear_res.status_code, 200)
        self.assertEqual(clear_res.data['deleted_count'], 1)

        # Verify >7-day auto-cleanup prunes stale cancelled appointments on list fetch
        stale = Appointment.objects.create(
            patient=User.objects.get(pk=self.patient_id),
            doctor=self.doctor,
            appointment_date=timezone.localdate() + timedelta(days=4),
            appointment_time='11:00:00',
            queue_token=99,
            status='cancelled',
            reason='Stale Visit',
        )
        Appointment.objects.filter(pk=stale.pk).update(
            updated_at=timezone.now() - timedelta(days=10),
        )
        list_res = self.client.get('/api/patient/appointments/')
        self.assertEqual(list_res.status_code, 200)
        self.assertFalse(Appointment.objects.filter(pk=stale.pk).exists())

    def test_distinct_specialist_doctors_for_different_pains_and_multi_turn_switches(self):
        cases = [
            ('I have chest pain and palpitations', 'Cardiology', 'Dr. Vikram Sen'),
            ('my back is paining', 'Orthopedics', 'Dr. Rajesh Khanna'),
            ('i have leg pain', 'Orthopedics', 'Dr. Rajesh Khanna'),
            ('my ankle hurts when walking', 'Orthopedics', 'Dr. Rajesh Khanna'),
            ('I have severe toothache and gum pain', 'Dentistry', 'Dr. Nisha Kapoor'),
            ('I have ear pain and blocked sinus', 'ENT', 'Dr. Meera Iyer'),
            ('my eyes are red and vision is blurry', 'Ophthalmology', 'Dr. Kabir Verma'),
            ('I have a skin rash and itching', 'Dermatology', 'Dr. Kavita Shukla'),
            ('I have stomach pain and acidity', 'Gastroenterology', 'Dr. Emily Joseph'),
            ('I have a migraine headache', 'Neurology', 'Dr. Arjun Mehta'),
            ('I have asthma and wheezing', 'Pulmonology', 'Dr. Rohan Nair'),
            ('I have fever and body aches', 'General Medicine', 'Dr. Priya Sharma'),
        ]
        recommended_doctors = set()
        for prompt, expected_dept, expected_doc in cases:
            res = self.client.post('/api/patient/ai/chat/', {
                'message': prompt,
                'history': [],
            }, format='json')
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.data['department'], expected_dept, f'Failed dept for: {prompt}')
            self.assertEqual(res.data['doctor'], expected_doc, f'Failed doctor for: {prompt}')
            self.assertNotEqual(res.data['doctor'], 'Dr. Sarah Khan')
            recommended_doctors.add(res.data['doctor'])

        # 10 unique specialists represented across these 12 prompts
        self.assertGreaterEqual(len(recommended_doctors), 10)

        # Direct doctor inquiries must resolve live specialist and department (including leg pain)
        q_leg = self.client.post('/api/patient/ai/chat/', {
            'message': 'which doctor should I see for leg pain',
            'history': [],
        }, format='json')
        self.assertEqual(q_leg.status_code, 200)
        self.assertEqual(q_leg.data['department'], 'Orthopedics')
        self.assertEqual(q_leg.data['doctor'], 'Dr. Rajesh Khanna')

        q_tooth = self.client.post('/api/patient/ai/chat/', {
            'message': 'which doctor should I see for toothache',
            'history': [],
        }, format='json')
        self.assertEqual(q_tooth.status_code, 200)
        self.assertEqual(q_tooth.data['department'], 'Dentistry')
        self.assertEqual(q_tooth.data['doctor'], 'Dr. Nisha Kapoor')

        # Multi-turn switches from chest pain to back pain to ankle pain to toothache
        history = []
        turns = [
            ('I have chest pain', 'Cardiology', 'Dr. Vikram Sen'),
            ('my back is paining', 'Orthopedics', 'Dr. Rajesh Khanna'),
            ('actually my ankle hurts too', 'Orthopedics', 'Dr. Rajesh Khanna'),
            ('I also have toothache', 'Dentistry', 'Dr. Nisha Kapoor'),
            ('and my eye is paining', 'Ophthalmology', 'Dr. Kabir Verma'),
        ]
        for msg, exp_dept, exp_doc in turns:
            res = self.client.post('/api/patient/ai/chat/', {
                'message': msg,
                'history': list(history),
            }, format='json')
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.data['department'], exp_dept, f'Turn failed dept: {msg}')
            self.assertEqual(res.data['doctor'], exp_doc, f'Turn failed doc: {msg}')
            history.append({'role': 'user', 'content': msg})
            history.append({'role': 'assistant', 'content': res.data['text']})

    def test_colloquial_queries_avoid_generic_and_default_fallback(self):
        # Retrained ML + domain rules must handle casual phrasing with tailored guidance (no generic boilerplate!)
        casual_cases = [
            ('my body is paining', 'General Medicine', 'Dr. Priya Sharma'),
            ('feeling weak and tired', 'General Medicine', 'Dr. Priya Sharma'),
            ('burning when peeing', 'General Medicine', 'Dr. Priya Sharma'),
            ('sugar level is high', 'General Medicine', 'Dr. Priya Sharma'),
            ('loose motion and gas', 'Gastroenterology', 'Dr. Emily Joseph'),
            ('chest burning acidity', 'Gastroenterology', 'Dr. Emily Joseph'),
            ('cant sleep at night', 'Psychiatry', 'Dr. Devika Menon'),
            ('cant see clearly', 'Ophthalmology', 'Dr. Kabir Verma'),
            ('hair fall problem', 'Dermatology', 'Dr. Kavita Shukla'),
            ('period is late', 'Gynecology', 'Dr. Sunita Rao'),
            ('my kid is having fever', 'Pediatrics', 'Dr. Sneha Roy'),
            ('dry cough since 2 days', 'Pulmonology', 'Dr. Rohan Nair'),
        ]
        for prompt, exp_dept, exp_doc in casual_cases:
            res = self.client.post('/api/patient/ai/chat/', {
                'message': prompt,
                'history': [],
            }, format='json')
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.data['department'], exp_dept, f'Wrong dept for {prompt}: {res.data}')
            self.assertEqual(res.data['doctor'], exp_doc, f'Wrong doc for {prompt}: {res.data}')
            self.assertNotIn('Thank you for reaching out to CareFlow AI regarding', res.data['text'])
            self.assertNotIn('I understand you are experiencing these symptoms', res.data['text'])
            self.assertGreaterEqual(len(res.data.get('bullet_points', [])), 3)

        # Ambiguous pain asks where it hurts instead of showing generic Section 8 fallback
        pain_ask = self.client.post('/api/patient/ai/chat/', {
            'message': 'which doctor for pain',
            'history': [],
        }, format='json')
        self.assertEqual(pain_ask.status_code, 200)
        self.assertIsNone(pain_ask.data['department'])
        self.assertIn('Orthopedics', ' '.join(pain_ask.data['bullet_points']))

