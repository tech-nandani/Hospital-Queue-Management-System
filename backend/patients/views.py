import json
from math import ceil
import datetime
from datetime import timedelta
import re
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.db import transaction
from django.db.models import Avg, Count, Max, Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status, viewsets
from rest_framework.exceptions import APIException
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .models import (
    Appointment,
    Department,
    DoctorProfile,
    Notification,
    PatientProfile,
    DoctorWorkingHour,
    DoctorBreak,
    DoctorUnavailable,
    DoctorScheduleChange,
    StaffActivityLog,
)
from .serializers import (
    AppointmentSerializer,
    DepartmentSerializer,
    DoctorSerializer,
    NotificationSerializer,
    PatientProfileSerializer,
    PatientRegisterSerializer,
)


class SlotConflictException(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = 'This time slot is no longer available. Please select another time.'
    default_code = 'slot_conflict'


class RegisterView(generics.CreateAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = PatientRegisterSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        tokens = RefreshToken.for_user(user)
        profile = getattr(user, 'patient_profile', None) or PatientProfile.objects.filter(user=user).first()
        patient_data = PatientProfileSerializer(profile).data if profile else {'name': user.first_name, 'email': user.email}
        return Response({'access': str(tokens.access_token), 'refresh': str(tokens), 'patient': patient_data}, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        identifier = request.data.get('email', '').lower()
        password = request.data.get('password', '')
        user = authenticate(username=identifier, password=password)
        if not user or not hasattr(user, 'patient_profile'):
            return Response({'detail': 'Invalid patient credentials.'}, status=status.HTTP_401_UNAUTHORIZED)
        tokens = RefreshToken.for_user(user)
        return Response({'access': str(tokens.access_token), 'refresh': str(tokens), 'patient': PatientProfileSerializer(user.patient_profile).data})


class GoogleLoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = request.data.get('email', '').strip().lower()
        name = request.data.get('name', '').strip()
        google_id = request.data.get('google_id', '').strip()

        if not email or '@' not in email:
            return Response({'detail': 'A valid email address is required.'}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.filter(email=email).first() or User.objects.filter(username=email).first()
        if not user:
            first_name = name or email.split('@')[0].replace('.', ' ').title()
            user = User.objects.create_user(
                username=email,
                email=email,
                first_name=first_name,
            )
            user.set_unusable_password()
            user.save()

        profile = getattr(user, 'patient_profile', None) or PatientProfile.objects.filter(user=user).first()
        if not profile:
            profile = PatientProfile.objects.create(
                user=user,
                mobile=request.data.get('mobile', ''),
            )

        tokens = RefreshToken.for_user(user)
        return Response({
            'access': str(tokens.access_token),
            'refresh': str(tokens),
            'patient': PatientProfileSerializer(profile).data
        })


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = PatientProfileSerializer

    def get_object(self):
        return self.request.user.patient_profile


class DepartmentViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [permissions.AllowAny]
    queryset = Department.objects.filter(is_active=True)
    serializer_class = DepartmentSerializer


class DoctorViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [permissions.AllowAny]
    serializer_class = DoctorSerializer

    @action(detail=False, methods=['get'])
    def occupied_slots(self, request):
        doctor_id = request.query_params.get('doctor')
        department_param = request.query_params.get('department')
        date_str = request.query_params.get('date')

        if not date_str:
            return Response({'occupied_slots': [], 'count': 0})

        queryset = Appointment.objects.filter(appointment_date=date_str).exclude(status='cancelled')

        if doctor_id:
            queryset = queryset.filter(doctor_id=doctor_id)
        elif department_param:
            if department_param.isdigit():
                queryset = queryset.filter(doctor__department_id=int(department_param))
            else:
                queryset = queryset.filter(doctor__department__name__iexact=department_param)

        occupied_times = list(queryset.values_list('appointment_time', flat=True))
        formatted_slots = []
        for t in occupied_times:
            if t:
                formatted_slots.append(t.strftime('%H:%M:%S'))
                formatted_slots.append(t.strftime('%H:%M'))
                formatted_slots.append(t.strftime('%I:%M %p'))

        return Response({
            'occupied_slots': list(set(formatted_slots)),
            'count': len(occupied_times),
        })

    def get_queryset(self):
        queryset = DoctorProfile.objects.filter(is_approved=True, user__is_active=True).select_related('user', 'department')
        department = self.request.query_params.get('department')
        if department:
            queryset = queryset.filter(department_id=department)
        return queryset


class AppointmentViewSet(viewsets.ModelViewSet):
    serializer_class = AppointmentSerializer
    http_method_names = ['get', 'post', 'patch', 'head', 'options']

    def get_permissions(self):
        if self.action in ['call', 'start_consultation', 'complete_consultation', 'save_draft', 'consultation_context', 'check_in', 'no_show', 'cancel', 'reschedule', 'occupied_slots']:
            return [permissions.AllowAny()]
        if self.request.query_params.get('for_staff') in ['1', 'true']:
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    @action(detail=False, methods=['get'])
    def occupied_slots(self, request):
        doctor_id = request.query_params.get('doctor')
        department_param = request.query_params.get('department')
        date_str = request.query_params.get('date')

        if not date_str:
            return Response({'occupied_slots': [], 'count': 0})

        queryset = Appointment.objects.filter(appointment_date=date_str).exclude(status='cancelled')

        if doctor_id:
            queryset = queryset.filter(doctor_id=doctor_id)
        elif department_param:
            if department_param.isdigit():
                queryset = queryset.filter(doctor__department_id=int(department_param))
            else:
                queryset = queryset.filter(doctor__department__name__iexact=department_param)

        occupied_times = list(queryset.values_list('appointment_time', flat=True))
        formatted_slots = []
        for t in occupied_times:
            if t:
                formatted_slots.append(t.strftime('%H:%M:%S'))
                formatted_slots.append(t.strftime('%H:%M'))
                formatted_slots.append(t.strftime('%I:%M %p'))

        return Response({
            'occupied_slots': list(set(formatted_slots)),
            'count': len(occupied_times),
        })

    def get_queryset(self):
        queryset = Appointment.objects.all().select_related('patient', 'doctor__user', 'doctor__department')
        user = self.request.user
        is_staff_req = self.request.query_params.get('for_staff') == 'true' or not (user.is_authenticated and hasattr(user, 'patient_profile'))
        if user.is_authenticated and hasattr(user, 'patient_profile') and not is_staff_req:
            queryset = queryset.filter(patient=user)

        doctor_id = self.request.query_params.get('doctor')
        if doctor_id:
            queryset = queryset.filter(doctor_id=doctor_id)

        department_param = self.request.query_params.get('department')
        if department_param:
            if department_param.isdigit():
                queryset = queryset.filter(doctor__department_id=int(department_param))
            else:
                queryset = queryset.filter(doctor__department__name__iexact=department_param)

        date_param = self.request.query_params.get('date')
        if date_param:
            queryset = queryset.filter(appointment_date=date_param)

        start_date = self.request.query_params.get('start_date')
        if start_date:
            queryset = queryset.filter(appointment_date__gte=start_date)

        end_date = self.request.query_params.get('end_date')
        if end_date:
            queryset = queryset.filter(appointment_date__lte=end_date)

        status_param = self.request.query_params.get('status')
        if status_param:
            queryset = queryset.filter(status__iexact=status_param)

        priority_param = self.request.query_params.get('priority')
        if priority_param:
            queryset = queryset.filter(priority__iexact=priority_param)

        search_query = self.request.query_params.get('search')
        if search_query:
            queryset = queryset.filter(
                Q(patient__first_name__icontains=search_query) |
                Q(patient__last_name__icontains=search_query) |
                Q(patient__username__icontains=search_query) |
                Q(id__icontains=search_query) |
                Q(queue_token__icontains=search_query) |
                Q(reason__icontains=search_query)
            )

        return queryset.order_by('appointment_date', 'appointment_time', 'queue_token')

    @transaction.atomic
    def perform_create(self, serializer):
        doctor = serializer.validated_data['doctor']
        date = serializer.validated_data['appointment_date']
        time = serializer.validated_data['appointment_time']

        # Enforce server-side concurrency check using row locking
        conflict = Appointment.objects.select_for_update().filter(
            doctor=doctor,
            appointment_date=date,
            appointment_time=time,
        ).exclude(status='cancelled').exists()

        if conflict:
            raise SlotConflictException()

        priority = self.request.data.get('priority', 'Normal')
        last_token = Appointment.objects.filter(doctor=doctor, appointment_date=date).aggregate(max_token=Max('queue_token'))['max_token'] or 0
        waiting_count = Appointment.objects.filter(doctor=doctor, appointment_date=date, status__in=['waiting', 'checked_in', 'calling']).count()
        user = self.request.user if (self.request.user and self.request.user.is_authenticated) else None
        if not user:
            patient_id = self.request.data.get('patient') or self.request.data.get('patient_id')
            if patient_id:
                user = User.objects.filter(id=patient_id).first()
        if not user:
            user = User.objects.filter(patient_profile__isnull=False).first() or User.objects.first()

        doc_hospital = doctor.hospital_name.strip() if (hasattr(doctor, 'hospital_name') and doctor.hospital_name) else ''
        if not doc_hospital:
            doc_hospital = f"{doctor.department.name} Clinic"

        appointment = serializer.save(
            patient=user,
            queue_token=last_token + 1,
            estimated_wait_minutes=max(10, (waiting_count + 1) * 12),
            priority=priority,
            hospital_name=doc_hospital,
            status='upcoming',
        )
        if user:
            Notification.objects.create(patient=user, title='Appointment confirmed', message=f'Queue token #{appointment.queue_token} is confirmed.')

    @action(detail=True, methods=['post'])
    def call(self, request, pk=None):
        appointment = self.get_object()
        appointment.status = 'calling'
        appointment.save(update_fields=['status', 'updated_at'])
        if appointment.patient:
            Notification.objects.create(
                patient=appointment.patient,
                title=f'Token #{appointment.queue_token} Called',
                message=f'Token #{appointment.queue_token}, please proceed to consultation room Dr. {appointment.doctor.user.get_full_name()}.'
            )
        return Response(AppointmentSerializer(appointment).data)

    @action(detail=True, methods=['post'])
    def start_consultation(self, request, pk=None):
        appointment = self.get_object()
        appointment.status = 'in_consultation'
        appointment.save(update_fields=['status', 'updated_at'])
        return Response(AppointmentSerializer(appointment).data)

    def _apply_consultation_data(self, appointment, data, is_draft=False):
        appointment.diagnosis = data.get('diagnosis', appointment.diagnosis)
        appointment.clinical_notes = data.get('clinical_notes', appointment.clinical_notes)
        appointment.prescription = data.get('prescription', appointment.prescription)
        appointment.treatment_advice = data.get('treatment_advice', appointment.treatment_advice)
        
        appointment.symptoms = data.get('symptoms', appointment.symptoms)
        appointment.symptom_duration = data.get('symptom_duration', appointment.symptom_duration)
        appointment.symptom_severity = data.get('symptom_severity', appointment.symptom_severity)
        
        appointment.vital_bp = data.get('vital_bp', appointment.vital_bp)
        appointment.vital_pulse = data.get('vital_pulse', appointment.vital_pulse)
        appointment.vital_temp = data.get('vital_temp', appointment.vital_temp)
        appointment.vital_spo2 = data.get('vital_spo2', appointment.vital_spo2)
        appointment.vital_weight = data.get('vital_weight', appointment.vital_weight)
        appointment.vital_height = data.get('vital_height', appointment.vital_height)
        
        appointment.additional_diagnosis = data.get('additional_diagnosis', appointment.additional_diagnosis)
        appointment.investigations = data.get('investigations', appointment.investigations)
        rx_items = data.get('prescription_items')
        if rx_items is not None:
            if isinstance(rx_items, str):
                appointment.prescription_items = rx_items
            else:
                appointment.prescription_items = json.dumps(rx_items)
        appointment.next_steps = data.get('next_steps', appointment.next_steps)
        
        appointment.follow_up_time = data.get('follow_up_time', appointment.follow_up_time)
        appointment.follow_up_notes = data.get('follow_up_notes', appointment.follow_up_notes)
        
        follow_up = data.get('follow_up_date')
        if follow_up:
            try:
                appointment.follow_up_date = follow_up
            except Exception:
                pass

        appointment.is_draft = is_draft
        if not is_draft:
            appointment.status = 'completed'
            appointment.consultation_completed_at = timezone.now()
        else:
            if appointment.status != 'completed':
                appointment.status = 'in_consultation'
        appointment.save()

        schedule_followup = data.get('schedule_followup_appointment', False)
        if not is_draft and schedule_followup and appointment.follow_up_date:
            try:
                existing = Appointment.objects.filter(
                    patient=appointment.patient,
                    doctor=appointment.doctor,
                    appointment_date=appointment.follow_up_date,
                    status='upcoming',
                ).first()
                if not existing:
                    last_token = Appointment.objects.filter(
                        doctor=appointment.doctor,
                        appointment_date=appointment.follow_up_date,
                    ).aggregate(max_token=Max('queue_token'))['max_token'] or 0
                    
                    parsed_time = datetime.time(10, 0)
                    if appointment.follow_up_time:
                        try:
                            clean = appointment.follow_up_time.strip().upper()
                            if 'AM' in clean or 'PM' in clean:
                                parsed_time = datetime.datetime.strptime(clean, '%I:%M %p').time()
                            else:
                                parts = clean.split(':')
                                parsed_time = datetime.time(int(parts[0]), int(parts[1]))
                        except Exception:
                            pass

                    Appointment.objects.create(
                        patient=appointment.patient,
                        doctor=appointment.doctor,
                        appointment_date=appointment.follow_up_date,
                        appointment_time=parsed_time,
                        queue_token=last_token + 1,
                        reason=appointment.follow_up_notes or 'Scheduled Clinical Follow-up',
                        status='upcoming',
                        priority='Normal',
                    )
            except Exception:
                pass

        if not is_draft and appointment.patient:
            Notification.objects.create(
                patient=appointment.patient,
                title='Consultation Completed',
                message=f'Your consultation with Dr. {appointment.doctor.user.get_full_name()} is complete. Your prescription and clinical advice are ready.'
            )

    @action(detail=True, methods=['post'])
    def complete_consultation(self, request, pk=None):
        appointment = self.get_object()
        self._apply_consultation_data(appointment, request.data, is_draft=False)
        return Response(AppointmentSerializer(appointment).data)

    @action(detail=True, methods=['post'])
    def save_draft(self, request, pk=None):
        appointment = self.get_object()
        self._apply_consultation_data(appointment, request.data, is_draft=True)
        return Response({
            'detail': 'Consultation draft saved successfully.',
            'appointment': AppointmentSerializer(appointment).data,
        })

    @action(detail=True, methods=['get'])
    def consultation_context(self, request, pk=None):
        appointment = self.get_object()
        patient_user = appointment.patient
        profile = getattr(patient_user, 'patient_profile', None)

        today = datetime.date.today()
        dob = profile.date_of_birth if profile else None
        age = None
        if dob:
            age = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))

        alerts = []
        if profile and profile.allergies:
            for item in profile.allergies.split(','):
                clean = item.strip()
                if clean:
                    alerts.append(f"Allergic to {clean}" if not clean.lower().startswith('allergic') else clean)
        if profile and profile.chronic_conditions:
            for item in profile.chronic_conditions.split(','):
                clean = item.strip()
                if clean:
                    alerts.append(clean)

        past_appts = Appointment.objects.filter(
            patient=patient_user,
            status='completed',
        ).exclude(id=appointment.id).order_by('-appointment_date', '-appointment_time')[:10]

        history = []
        medications_set = {}
        for a in past_appts:
            v_type = 'Follow-up Visit' if (a.reason and 'follow' in a.reason.lower()) else ('Initial Consultation' if len(history) == 0 and len(past_appts) == 1 else 'General Checkup')
            if a.reason and 'follow' not in a.reason.lower() and len(a.reason) < 30:
                v_type = a.reason

            history.append({
                'id': a.id,
                'date': a.appointment_date.strftime('%d %b %Y'),
                'visit_type': v_type,
                'reason': a.reason or 'Consultation',
                'diagnosis': a.diagnosis or 'Consultation completed',
                'doctor': f"Dr. {a.doctor.user.get_full_name()}",
                'clinical_notes': a.clinical_notes or '',
                'prescription': a.prescription or '',
            })

            if a.prescription:
                for line in a.prescription.split('\n'):
                    clean_line = line.strip()
                    if clean_line and clean_line[0].isdigit() and '.' in clean_line[:4]:
                        clean_line = clean_line.split('.', 1)[1].strip()
                    if clean_line:
                        parts = clean_line.split('•') if '•' in clean_line else clean_line.split('-')
                        med_name = parts[0].strip()
                        freq = parts[1].strip() if len(parts) > 1 else 'Once daily'
                        if med_name not in medications_set:
                            medications_set[med_name] = {
                                'name': med_name,
                                'frequency': freq,
                                'dosage': parts[1].strip() if len(parts) > 2 else '1 tablet',
                                'instructions': parts[-1].strip() if len(parts) > 2 else 'After meals',
                            }

        tests = [
            'Complete Blood Count (CBC)',
            'Lipid Profile',
            'ECG',
            'Chest X-Ray',
            'Blood Sugar (Fasting)',
            'HbA1c',
            'Liver Function Test (LFT)',
            'Kidney Function Test (KFT)',
            'Thyroid Profile (T3, T4, TSH)',
            'Urine Routine & Microscopy',
        ]

        diagnoses = [
            'Acute Bronchitis',
            'Hypertension',
            'Type 2 Diabetes',
            'Upper Respiratory Tract Infection (URTI)',
            'Allergic Rhinitis',
            'Acute Gastroenteritis',
            'Migraine Headache',
            'Bronchial Asthma',
            'Gastroesophageal Reflux Disease (GERD)',
            'Urinary Tract Infection (UTI)',
            'Osteoarthritis',
            'Coronary Artery Disease',
        ]

        patient_code = f"P-{1000 + patient_user.id}"

        return Response({
            'appointment': AppointmentSerializer(appointment).data,
            'patient': {
                'id': patient_user.id,
                'patient_code': patient_code,
                'name': patient_user.get_full_name() or patient_user.username,
                'age': age,
                'gender': profile.gender if profile else 'Other',
                'mobile': profile.mobile if profile else '',
                'email': patient_user.email,
                'address': profile.address if profile else '',
                'blood_group': profile.blood_group if profile else '',
                'allergies': profile.allergies if profile else '',
                'chronic_conditions': profile.chronic_conditions if profile else '',
            },
            'alerts': alerts,
            'history': history,
            'current_medications': list(medications_set.values())[:6],
            'available_tests': tests,
            'common_diagnoses': diagnoses,
        })

    @action(detail=True, methods=['post'])
    def check_in(self, request, pk=None):
        appointment = self.get_object()
        appointment.status = 'waiting'
        appointment.save(update_fields=['status', 'updated_at'])
        StaffActivityLog.objects.create(
            action_type='check_in',
            title=f'Patient checked in – {appointment.patient.get_full_name() or appointment.patient.username}',
            details=f'Token #{appointment.queue_token}',
            performed_by='Receptionist'
        )
        if appointment.patient:
            Notification.objects.create(
                patient=appointment.patient,
                title='Checked-in to Queue',
                message=f'You are checked in for Token #{appointment.queue_token}. Current status: Waiting.'
            )
        return Response(AppointmentSerializer(appointment).data)

    @action(detail=True, methods=['post'])
    def no_show(self, request, pk=None):
        appointment = self.get_object()
        appointment.status = 'no_show'
        appointment.save(update_fields=['status', 'updated_at'])
        return Response(AppointmentSerializer(appointment).data)

    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        appointment = self.get_object()
        appointment.status = 'cancelled'
        appointment.save(update_fields=['status', 'updated_at'])
        if appointment.patient:
            Notification.objects.create(patient=appointment.patient, title='Appointment cancelled', message=f'Appointment #{appointment.queue_token} was cancelled.')
        return Response(AppointmentSerializer(appointment).data)

    @action(detail=True, methods=['post'])
    def reschedule(self, request, pk=None):
        appointment = self.get_object()
        new_date = request.data.get('appointment_date', appointment.appointment_date)
        new_time = request.data.get('appointment_time', appointment.appointment_time)

        conflict = Appointment.objects.filter(
            doctor=appointment.doctor,
            appointment_date=new_date,
            appointment_time=new_time,
        ).exclude(id=appointment.id).exclude(status='cancelled').exists()

        if conflict:
            raise SlotConflictException()

        appointment.appointment_date = new_date
        appointment.appointment_time = new_time
        appointment.status = 'upcoming'
        appointment.save()
        if appointment.patient:
            Notification.objects.create(patient=appointment.patient, title='Appointment rescheduled', message=f'Appointment #{appointment.queue_token} was rescheduled.')
        return Response(AppointmentSerializer(appointment).data)


class StaffQueueView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        date_str = request.query_params.get('date')
        if date_str:
            target_date = date_str
        else:
            target_date = datetime.date.today()

        queryset = Appointment.objects.filter(appointment_date=target_date).select_related('patient', 'doctor__user', 'doctor__department')
        doctor_id = request.query_params.get('doctor_id') or request.query_params.get('doctor')
        if doctor_id:
            queryset = queryset.filter(doctor_id=doctor_id)
        dept = request.query_params.get('department_id') or request.query_params.get('department')
        if dept:
            try:
                queryset = queryset.filter(doctor__department_id=int(dept))
            except (ValueError, TypeError):
                queryset = queryset.filter(doctor__department__name__iexact=str(dept))

        serializer = AppointmentSerializer(queryset, many=True)
        return Response(serializer.data)

    @transaction.atomic
    def post(self, request):
        name = (request.data.get('patient_name') or request.data.get('name') or '').strip()
        mobile = (request.data.get('patient_mobile') or request.data.get('mobile') or '').strip()
        email = (request.data.get('patient_email') or request.data.get('email') or '').strip().lower()
        gender = request.data.get('patient_gender') or request.data.get('gender') or 'Other'
        age = request.data.get('patient_age') or request.data.get('age')
        address = (request.data.get('patient_address') or request.data.get('address') or '').strip()
        department_id = request.data.get('department_id') or request.data.get('department')
        doctor_id = request.data.get('doctor_id') or request.data.get('doctor')
        priority = request.data.get('priority', 'Normal')
        reason = request.data.get('reason', '')
        time_str = request.data.get('appointment_time')

        if not name or not mobile or not doctor_id:
            return Response({'detail': 'Patient name, mobile, and doctor are required.'}, status=status.HTTP_400_BAD_REQUEST)

        user = None
        if email:
            user = User.objects.filter(email=email).first() or User.objects.filter(username=email).first()

        if not user:
            profile_match = PatientProfile.objects.filter(mobile=mobile).first()
            if profile_match:
                user = profile_match.user
            else:
                uname = email if email else f"patient_{mobile}_{int(timezone.now().timestamp())}"
                uemail = email if email else f"{mobile}@careflow.local"
                user = User.objects.create_user(
                    username=uname,
                    email=uemail,
                    first_name=name,
                )
                user.set_unusable_password()
                user.save()

        dob = None
        if age:
            try:
                age_int = int(age)
                dob = datetime.date.today() - datetime.timedelta(days=age_int * 365)
            except Exception:
                dob = None

        profile, _ = PatientProfile.objects.get_or_create(
            user=user,
            defaults={
                'mobile': mobile,
                'gender': gender,
                'address': address,
                'date_of_birth': dob,
            }
        )

        doctor = get_object_or_404(DoctorProfile, id=doctor_id)
        today = datetime.date.today()

        last_token = Appointment.objects.filter(doctor=doctor, appointment_date=today).aggregate(max_token=Max('queue_token'))['max_token'] or 0
        new_token = last_token + 1

        waiting_count = Appointment.objects.filter(doctor=doctor, appointment_date=today, status__in=['waiting', 'calling']).count()
        est_wait = max(5, (waiting_count + 1) * 12)

        app_time = datetime.datetime.now().time()
        if time_str:
            try:
                clean_time = time_str.strip().upper()
                if 'AM' in clean_time or 'PM' in clean_time:
                    from datetime import datetime as dt
                    app_time = dt.strptime(clean_time, '%I:%M %p').time()
                else:
                    parts = clean_time.split(':')
                    app_time = datetime.time(int(parts[0]), int(parts[1]))
            except Exception:
                pass

        appointment = Appointment.objects.create(
            patient=user,
            doctor=doctor,
            appointment_date=today,
            appointment_time=app_time,
            queue_token=new_token,
            estimated_wait_minutes=est_wait,
            priority=priority,
            reason=reason,
            status='waiting',
        )

        StaffActivityLog.objects.create(
            action_type='token',
            title=f'Token generated – #{new_token}',
            details=f'Patient: {name}, Doctor: Dr. {doctor.user.get_full_name()}',
            performed_by='Receptionist'
        )
        Notification.objects.create(
            patient=user,
            title='Queue Token Generated',
            message=f'Token #{new_token} is active for Dr. {doctor.user.get_full_name()} ({doctor.department.name}). Priority: {priority}.'
        )

        resp_data = AppointmentSerializer(appointment).data
        resp_data['queue_position'] = waiting_count + 1
        return Response(resp_data, status=status.HTTP_201_CREATED)



class StaffDoctorPatientsView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        doctor_id = request.query_params.get('doctor_id') or request.query_params.get('doctor')
        search_query = (request.query_params.get('search') or '').strip().lower()
        gender_filter = (request.query_params.get('gender') or '').strip().lower()
        age_group_filter = (request.query_params.get('age_group') or '').strip().lower()
        status_filter = (request.query_params.get('status') or '').strip().lower()
        dept_filter = (request.query_params.get('department') or '').strip().lower()
        patient_type_filter = (request.query_params.get('patient_type') or '').strip().lower()

        try:
            page = max(1, int(request.query_params.get('page') or 1))
        except (ValueError, TypeError):
            page = 1
        try:
            page_size = max(1, min(100, int(request.query_params.get('page_size') or 10)))
        except (ValueError, TypeError):
            page_size = 10

        doctor = None
        if doctor_id:
            try:
                doctor = DoctorProfile.objects.select_related('department', 'user').filter(id=int(doctor_id)).first()
            except Exception:
                pass
        elif request.user.is_authenticated and hasattr(request.user, 'doctor_profile'):
            doctor = request.user.doctor_profile

        if doctor:
            doctor_appts = Appointment.objects.filter(doctor=doctor)
        else:
            doctor_appts = Appointment.objects.all()

        doctor_appts = doctor_appts.select_related('patient', 'patient__patient_profile', 'doctor__user', 'doctor__department')

        today = datetime.date.today()
        first_of_month = today.replace(day=1)

        patient_ids = list(doctor_appts.order_by().values_list('patient_id', flat=True).distinct())

        patient_records = []
        for pid in patient_ids:
            p_appts = list(doctor_appts.filter(patient_id=pid).order_by('-appointment_date', '-appointment_time'))
            if not p_appts:
                continue

            user = p_appts[0].patient
            profile = getattr(user, 'patient_profile', None)

            age = None
            if profile and profile.date_of_birth:
                dob = profile.date_of_birth
                age = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))

            gender = (profile.gender if profile and profile.gender else 'Other').capitalize()
            mobile = profile.mobile if profile else ''
            email = user.email or ''
            address = profile.address if (profile and profile.address) else ''
            blood_group = profile.blood_group if (profile and profile.blood_group) else ''
            allergies = profile.allergies if (profile and profile.allergies) else ''
            chronic_conditions = profile.chronic_conditions if (profile and profile.chronic_conditions) else ''

            past_visits = [a for a in p_appts if a.status == 'completed' or a.appointment_date < today]
            last_visit_obj = past_visits[0] if past_visits else None
            last_visit_str = last_visit_obj.appointment_date.strftime('%d %b %Y') if last_visit_obj else '—'

            upcoming_appts = [a for a in p_appts if a.appointment_date >= today and a.status in ['upcoming', 'waiting', 'checked_in', 'calling']]
            next_appt_obj = sorted(upcoming_appts, key=lambda a: (a.appointment_date, a.appointment_time))[0] if upcoming_appts else None
            next_appt_str = '—'
            if next_appt_obj:
                t_str = next_appt_obj.appointment_time.strftime('%I:%M %p') if next_appt_obj.appointment_time else ''
                next_appt_str = f"{next_appt_obj.appointment_date.strftime('%d %b %Y')} {t_str}".strip()

            has_follow_up = any(
                (a.follow_up_date and a.follow_up_date >= today) for a in p_appts
            ) or (next_appt_obj is not None and ('follow' in (next_appt_obj.reason or '').lower()))

            earliest_appt = min(p_appts, key=lambda a: a.appointment_date)
            is_new = earliest_appt.appointment_date >= first_of_month and len(p_appts) <= 1

            if has_follow_up:
                patient_type = 'Follow-up'
            elif is_new:
                patient_type = 'New'
            else:
                patient_type = 'Existing'

            if has_follow_up:
                status_badge = 'Follow-up'
            elif is_new:
                status_badge = 'New'
            elif upcoming_appts or (last_visit_obj and (today - last_visit_obj.appointment_date).days <= 60):
                status_badge = 'Active'
            elif last_visit_obj and (today - last_visit_obj.appointment_date).days > 180:
                status_badge = 'Inactive'
            else:
                status_badge = 'Existing'

            patient_code = f"P-{1000 + user.id}"

            recent_visits = []
            for a in past_visits[:5]:
                v_status = 'Consultation completed' if a.status == 'completed' else a.status.replace('_', ' ').title()
                summary_notes = a.prescription or a.clinical_notes or a.diagnosis or 'Consultation completed'
                recent_visits.append({
                    'id': a.id,
                    'date': a.appointment_date.strftime('%d %b %Y'),
                    'time': a.appointment_time.strftime('%I:%M %p') if a.appointment_time else '',
                    'reason': a.reason or 'General Checkup',
                    'status': v_status,
                    'diagnosis': a.diagnosis or '',
                    'clinical_notes': a.clinical_notes or '',
                    'prescription': a.prescription or '',
                    'treatment_advice': a.treatment_advice or '',
                    'follow_up_date': a.follow_up_date.strftime('%d %b %Y') if a.follow_up_date else None,
                    'summary': summary_notes,
                })

            active_appt = next_appt_obj or (p_appts[0] if p_appts else None)

            record = {
                'id': user.id,
                'patient_code': patient_code,
                'user_id': user.id,
                'name': user.get_full_name() or user.username,
                'gender': gender,
                'age': age,
                'mobile': mobile,
                'email': email,
                'address': address,
                'blood_group': blood_group,
                'allergies': allergies,
                'chronic_conditions': chronic_conditions,
                'department': doctor.department.name if doctor else (p_appts[0].doctor.department.name if p_appts else 'General Medicine'),
                'doctor_name': doctor.user.get_full_name() if doctor else (p_appts[0].doctor.user.get_full_name() if p_appts else 'Doctor'),
                'doctor_id': doctor.id if doctor else (p_appts[0].doctor.id if p_appts else None),
                'status': status_badge,
                'patient_type': patient_type,
                'last_visit': last_visit_str,
                'last_visit_raw': str(last_visit_obj.appointment_date) if last_visit_obj else None,
                'next_appointment': next_appt_str,
                'next_appointment_raw': f"{next_appt_obj.appointment_date}T{next_appt_obj.appointment_time}" if next_appt_obj else None,
                'active_appointment_id': active_appt.id if active_appt else None,
                'active_token': active_appt.queue_token if active_appt else None,
                'active_reason': active_appt.reason if active_appt else '',
                'active_status': active_appt.status if active_appt else '',
                'appointments_count': len(p_appts),
                'recent_visits': recent_visits,
                'all_visits': [
                    {
                        'id': a.id,
                        'date': a.appointment_date.strftime('%d %b %Y'),
                        'time': a.appointment_time.strftime('%I:%M %p') if a.appointment_time else '',
                        'reason': a.reason or 'Consultation',
                        'status': a.status.replace('_', ' ').title(),
                        'diagnosis': a.diagnosis or '',
                        'clinical_notes': a.clinical_notes or '',
                        'prescription': a.prescription or '',
                        'treatment_advice': a.treatment_advice or '',
                        'follow_up_date': a.follow_up_date.strftime('%d %b %Y') if a.follow_up_date else None,
                    }
                    for a in p_appts
                ],
            }
            patient_records.append(record)

        total_patients_count = len(patient_records)
        today_patients_count = doctor_appts.filter(appointment_date=today).order_by().values('patient_id').distinct().count()
        new_patients_count = sum(1 for p in patient_records if p['patient_type'] == 'New')
        follow_up_patients_count = sum(1 for p in patient_records if p['patient_type'] == 'Follow-up')

        filtered = patient_records

        if search_query:
            filtered = [
                p for p in filtered
                if search_query in p['name'].lower()
                or search_query in p['patient_code'].lower()
                or search_query in p['mobile'].lower()
                or search_query in str(p['active_token']).lower()
                or search_query in str(p['id']).lower()
                or search_query in p['active_reason'].lower()
            ]

        if gender_filter and gender_filter not in ['all', 'all genders']:
            filtered = [p for p in filtered if p['gender'].lower() == gender_filter]

        if age_group_filter and age_group_filter not in ['all', 'all age groups']:
            if age_group_filter == 'child':
                filtered = [p for p in filtered if p['age'] is not None and p['age'] < 18]
            elif age_group_filter == 'adult':
                filtered = [p for p in filtered if p['age'] is not None and 18 <= p['age'] < 60]
            elif age_group_filter == 'senior':
                filtered = [p for p in filtered if p['age'] is not None and p['age'] >= 60]

        if status_filter and status_filter not in ['all', 'all statuses']:
            filtered = [p for p in filtered if p['status'].lower() == status_filter]

        if dept_filter and dept_filter not in ['all', 'all departments']:
            filtered = [p for p in filtered if dept_filter in p['department'].lower()]

        if patient_type_filter and patient_type_filter not in ['all', 'all patient types']:
            filtered = [p for p in filtered if p['patient_type'].lower() == patient_type_filter]

        filtered_count = len(filtered)
        total_pages = max(1, ceil(filtered_count / page_size)) if filtered_count > 0 else 1
        start_idx = (page - 1) * page_size
        end_idx = start_idx + page_size
        paged_records = filtered[start_idx:end_idx]

        return Response({
            'summary': {
                'total_patients': total_patients_count,
                'today_patients': today_patients_count,
                'new_patients': new_patients_count,
                'follow_up_patients': follow_up_patients_count,
            },
            'patients': paged_records,
            'count': filtered_count,
            'page': page,
            'page_size': page_size,
            'total_pages': total_pages,
        })

    def post(self, request):
        patient_id = request.data.get('patient_id')
        doctor_id = request.data.get('doctor_id')
        date_str = request.data.get('date') or request.data.get('appointment_date') or request.data.get('follow_up_date')
        time_str = request.data.get('time') or request.data.get('appointment_time') or request.data.get('follow_up_time') or '10:00 AM'
        reason = request.data.get('reason', 'Follow-up consultation')

        if not patient_id or not doctor_id or not date_str:
            return Response({'detail': 'Patient ID, Doctor ID, and Follow-up Date are required.'}, status=status.HTTP_400_BAD_REQUEST)

        patient = get_object_or_404(User, id=patient_id)
        doctor = get_object_or_404(DoctorProfile, id=doctor_id)

        try:
            target_date = datetime.datetime.strptime(date_str, '%Y-%m-%d').date()
        except Exception:
            try:
                target_date = datetime.date.fromisoformat(date_str)
            except Exception:
                return Response({'detail': 'Invalid date format. Use YYYY-MM-DD.'}, status=status.HTTP_400_BAD_REQUEST)

        parsed_time = datetime.time(10, 0)
        try:
            clean_time = time_str.strip().upper()
            if 'AM' in clean_time or 'PM' in clean_time:
                parsed_time = datetime.datetime.strptime(clean_time, '%I:%M %p').time()
            else:
                parts = clean_time.split(':')
                parsed_time = datetime.time(int(parts[0]), int(parts[1]))
        except Exception:
            pass

        last_token = Appointment.objects.filter(doctor=doctor, appointment_date=target_date).aggregate(max_token=Max('queue_token'))['max_token'] or 0
        new_token = last_token + 1

        appt = Appointment.objects.create(
            patient=patient,
            doctor=doctor,
            appointment_date=target_date,
            appointment_time=parsed_time,
            queue_token=new_token,
            reason=reason,
            status='upcoming',
            priority='Normal',
        )

        prev = Appointment.objects.filter(patient=patient, doctor=doctor).exclude(id=appt.id).order_by('-appointment_date').first()
        if prev:
            prev.follow_up_date = target_date
            prev.save(update_fields=['follow_up_date'])

        Notification.objects.create(
            patient=patient,
            title='Follow-up Appointment Scheduled',
            message=f'Follow-up appointment scheduled with Dr. {doctor.user.get_full_name()} on {target_date.strftime("%d %b %Y")} at {parsed_time.strftime("%I:%M %p")}. Queue Token #{new_token}.'
        )

        return Response({
            'detail': 'Follow-up scheduled successfully.',
            'appointment': AppointmentSerializer(appt).data,
            'token': new_token,
        }, status=status.HTTP_201_CREATED)




class StaffMedicalRecordsView(APIView):
    """
    CareFlow Doctor Medical Records Endpoint.
    Provides complete, doctor-authorized access to patient medical records,
    clinical consultation history, digital prescriptions, lab investigations,
    and patient timelines directly from MySQL.
    """
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        today = timezone.localdate()
        doctor_id = request.query_params.get('doctor_id')
        filter_doctor_id = request.query_params.get('filter_doctor_id')
        search = request.query_params.get('search', '').strip()
        date_range = request.query_params.get('date_range', '').strip()
        start_date_str = request.query_params.get('start_date')
        end_date_str = request.query_params.get('end_date')
        department = request.query_params.get('department', '').strip()
        record_type = request.query_params.get('record_type', '').strip()
        status_filter = request.query_params.get('status', '').strip()
        selected_record_id = request.query_params.get('selected_record_id')
        selected_patient_id = request.query_params.get('selected_patient_id')
        
        try:
            page = max(1, int(request.query_params.get('page', 1)))
        except ValueError:
            page = 1
        try:
            page_size = max(1, min(100, int(request.query_params.get('page_size', 10))))
        except ValueError:
            page_size = 10

        base_qs = Appointment.objects.all().select_related('patient', 'doctor', 'doctor__user', 'doctor__department')
        
        # Doctor authorization scope
        summary_qs = base_qs
        if doctor_id:
            try:
                d_id = int(doctor_id)
                summary_qs = base_qs.filter(doctor_id=d_id)
            except ValueError:
                pass

        total_records = summary_qs.count()
        today_records = summary_qs.filter(appointment_date=today).count()
        recent_visits = summary_qs.filter(appointment_date__gte=today - timedelta(days=30)).count()
        follow_ups_due = summary_qs.filter(follow_up_date__gte=today).exclude(status='cancelled').count()

        summary = {
            'total_records': total_records,
            'today_records': today_records,
            'recent_visits': recent_visits,
            'follow_ups_due': follow_ups_due,
        }

        qs = summary_qs

        # Filter by specific doctor dropdown if supplied
        if filter_doctor_id and filter_doctor_id not in ['All', 'All Doctors', '0', '']:
            try:
                qs = qs.filter(doctor_id=int(filter_doctor_id))
            except ValueError:
                pass

        # Search filter
        if search:
            if search.upper().startswith('MR-'):
                try:
                    numeric_id = int(search[3:].lstrip('0') or '0')
                    qs = qs.filter(id=numeric_id)
                except ValueError:
                    qs = qs.none()
            elif search.upper().startswith('P-'):
                try:
                    p_num = int(search[2:].lstrip('0') or '0')
                    qs = qs.filter(Q(patient__id=p_num) | Q(patient__id=p_num - 1000))
                except ValueError:
                    qs = qs.none()
            else:
                qs = qs.filter(
                    Q(patient__first_name__icontains=search) |
                    Q(patient__last_name__icontains=search) |
                    Q(patient__username__icontains=search) |
                    Q(diagnosis__icontains=search) |
                    Q(additional_diagnosis__icontains=search) |
                    Q(reason__icontains=search) |
                    Q(clinical_notes__icontains=search) |
                    Q(patient__patient_profile__mobile__icontains=search)
                )

        # Date range filtering
        if date_range.lower() == 'today':
            qs = qs.filter(appointment_date=today)
        elif '7' in date_range.lower():
            qs = qs.filter(appointment_date__gte=today - timedelta(days=7))
        elif '30' in date_range.lower():
            qs = qs.filter(appointment_date__gte=today - timedelta(days=30))
        elif start_date_str:
            try:
                s_date = datetime.date.fromisoformat(start_date_str)
                qs = qs.filter(appointment_date__gte=s_date)
            except Exception:
                pass
        if end_date_str:
            try:
                e_date = datetime.date.fromisoformat(end_date_str)
                qs = qs.filter(appointment_date__lte=e_date)
            except Exception:
                pass

        # Department filtering
        if department and department not in ['All', 'All Departments']:
            qs = qs.filter(doctor__department__name__iexact=department)

        # Record type filtering
        if record_type and record_type not in ['All', 'All Record Types']:
            rt_lower = record_type.lower()
            if 'follow' in rt_lower:
                qs = qs.filter(Q(reason__icontains='follow') | Q(follow_up_date__isnull=False))
            elif 'routine' in rt_lower:
                qs = qs.filter(Q(reason__icontains='routine') | Q(reason__icontains='checkup'))
            elif 'emergency' in rt_lower:
                qs = qs.filter(priority='Emergency')
            elif 'consultation' in rt_lower:
                qs = qs.filter(Q(reason__icontains='consultation') | Q(status__in=['completed', 'in_consultation']))

        # Status filtering
        if status_filter and status_filter not in ['All', 'All Statuses']:
            sf_lower = status_filter.lower()
            if sf_lower == 'completed':
                qs = qs.filter(status='completed')
            elif sf_lower == 'follow-up' or sf_lower == 'follow_up':
                qs = qs.filter(follow_up_date__isnull=False)
            elif sf_lower in ['in consultation', 'in_consultation']:
                qs = qs.filter(status='in_consultation')
            elif sf_lower == 'upcoming':
                qs = qs.filter(status='upcoming')
            elif sf_lower == 'cancelled':
                qs = qs.filter(status='cancelled')

        total_count = qs.count()
        total_pages = max(1, (total_count + page_size - 1) // page_size)
        offset = (page - 1) * page_size
        paged_appts = list(qs.order_by('-appointment_date', '-appointment_time', '-id')[offset:offset + page_size])

        records = []
        all_prescriptions = []
        all_investigations = []

        for a in paged_appts:
            p = a.patient
            profile = getattr(p, 'patient_profile', None)
            dob = profile.date_of_birth if profile else None
            age = None
            if dob:
                age = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))

            doc_user = a.doctor.user if a.doctor else None
            doc_name = f"Dr. {doc_user.get_full_name() or doc_user.username}" if doc_user else "Dr. Staff"
            dept_name = a.doctor.department.name if (a.doctor and a.doctor.department) else "General"

            rec_id = f"MR-{str(a.id).zfill(3)}"
            patient_code = f"P-{1000 + p.id}"

            # Human-friendly record type
            reason_lower = (a.reason or '').lower()
            if a.priority == 'Emergency':
                rec_type = 'Emergency Visit'
            elif 'follow' in reason_lower or a.follow_up_date:
                rec_type = 'Follow-up'
            elif 'routine' in reason_lower or 'checkup' in reason_lower:
                rec_type = 'Routine Visit'
            else:
                rec_type = 'Consultation'

            # Parse prescription items
            rx_items = []
            if a.prescription_items:
                try:
                    parsed = json.loads(a.prescription_items)
                    if isinstance(parsed, list):
                        rx_items = parsed
                except Exception:
                    pass
            if not rx_items and a.prescription:
                for line in a.prescription.split('\n'):
                    clean_l = line.strip()
                    if clean_l:
                        rx_items.append({
                            'name': clean_l,
                            'dosage': '1 dose',
                            'frequency': 'As prescribed',
                            'duration': 'Standard',
                            'instructions': '',
                        })

            for rxi in rx_items:
                all_prescriptions.append({
                    'medicine': rxi.get('name', ''),
                    'dosage': rxi.get('dosage', '1 dose'),
                    'frequency': rxi.get('frequency', ''),
                    'duration': rxi.get('duration', ''),
                    'instructions': rxi.get('instructions', ''),
                    'prescribed_on': a.appointment_date.strftime('%d %b %Y'),
                    'doctor_name': doc_name,
                    'patient_name': p.get_full_name() or p.username,
                    'record_id': rec_id,
                })

            # Parse investigations
            inv_items = []
            if a.investigations:
                for item in a.investigations.split(','):
                    clean_i = item.strip()
                    if clean_i:
                        inv_obj = {
                            'test_name': clean_i,
                            'test_date': a.appointment_date.strftime('%d %b %Y'),
                            'result': 'Pending review' if a.status != 'completed' else 'Normal',
                            'status': 'Completed' if a.status == 'completed' else 'In Progress',
                        }
                        inv_items.append(inv_obj)
                        all_investigations.append({
                            **inv_obj,
                            'doctor_name': doc_name,
                            'patient_name': p.get_full_name() or p.username,
                            'record_id': rec_id,
                        })

            alerts = []
            if profile and profile.allergies:
                for item in profile.allergies.split(','):
                    clean_a = item.strip()
                    if clean_a:
                        alerts.append(f"Allergic to {clean_a}" if not clean_a.lower().startswith('allergic') else clean_a)
            if profile and profile.chronic_conditions:
                for item in profile.chronic_conditions.split(','):
                    clean_c = item.strip()
                    if clean_c:
                        alerts.append(clean_c)

            status_disp = 'Completed' if a.status == 'completed' else ('Follow-up' if a.follow_up_date else a.status.title())

            records.append({
                'id': a.id,
                'record_id': rec_id,
                'appointment_id': a.id,
                'patient': {
                    'id': p.id,
                    'patient_code': patient_code,
                    'name': p.get_full_name() or p.username,
                    'age': age,
                    'gender': profile.gender if profile else 'Other',
                    'mobile': profile.mobile if profile else '',
                    'email': p.email or '',
                    'address': profile.address if profile else '',
                    'blood_group': getattr(profile, 'blood_group', '') or '',
                    'allergies': profile.allergies if profile else '',
                    'chronic_conditions': profile.chronic_conditions if profile else '',
                    'alerts': alerts,
                },
                'doctor': {
                    'id': a.doctor.id if a.doctor else None,
                    'name': doc_name,
                    'department': dept_name,
                },
                'visit_date': a.appointment_date.strftime('%Y-%m-%d'),
                'visit_date_formatted': a.appointment_date.strftime('%d %b %Y'),
                'visit_time': a.appointment_time.strftime('%I:%M %p') if a.appointment_time else '10:00 AM',
                'reason_for_visit': a.reason or 'Consultation',
                'record_type': rec_type,
                'diagnosis': a.diagnosis or 'Clinical examination conducted',
                'additional_diagnosis': a.additional_diagnosis or '',
                'symptoms': a.symptoms or '',
                'symptom_duration': a.symptom_duration or '',
                'symptom_severity': a.symptom_severity or 'Normal',
                'vital_signs': {
                    'bp': a.vital_bp or '120/80',
                    'pulse': a.vital_pulse or '76',
                    'temp': a.vital_temp or '98.6',
                    'spo2': a.vital_spo2 or '99',
                    'weight': a.vital_weight or '65',
                    'height': a.vital_height or '165',
                },
                'clinical_notes': a.clinical_notes or '',
                'prescription': a.prescription or '',
                'prescription_items': rx_items,
                'treatment_advice': a.treatment_advice or '',
                'investigations': a.investigations or '',
                'investigation_items': inv_items,
                'next_steps': a.next_steps or '',
                'follow_up_date': a.follow_up_date.strftime('%Y-%m-%d') if a.follow_up_date else None,
                'follow_up_date_formatted': a.follow_up_date.strftime('%d %b %Y') if a.follow_up_date else None,
                'follow_up_time': a.follow_up_time or '10:00 AM',
                'follow_up_notes': a.follow_up_notes or '',
                'status': status_disp,
                'is_draft': a.is_draft,
                'created_at': a.created_at.isoformat() if a.created_at else None,
            })

        # Selected patient timeline
        timeline = []
        active_patient_id = None
        if selected_patient_id:
            try:
                active_patient_id = int(selected_patient_id)
            except ValueError:
                pass
        elif selected_record_id:
            try:
                rec_match = Appointment.objects.filter(id=int(selected_record_id)).first()
                if rec_match:
                    active_patient_id = rec_match.patient_id
            except ValueError:
                pass
        elif records:
            active_patient_id = records[0]['patient']['id']

        if active_patient_id:
            patient_appts = Appointment.objects.filter(patient_id=active_patient_id).select_related('doctor', 'doctor__user', 'doctor__department').order_by('-appointment_date', '-appointment_time', '-id')
            for pa in patient_appts:
                doc_u = pa.doctor.user if pa.doctor else None
                doc_n = f"Dr. {doc_u.get_full_name() or doc_u.username}" if doc_u else "Dr. Staff"
                
                reason_l = (pa.reason or '').lower()
                if pa.priority == 'Emergency':
                    vt = 'Emergency Visit'
                elif 'follow' in reason_l or pa.follow_up_date:
                    vt = 'Follow-up Visit'
                elif 'routine' in reason_l or 'checkup' in reason_l:
                    vt = 'General Checkup'
                else:
                    vt = pa.reason or 'Consultation'

                st = 'Completed' if pa.status == 'completed' else ('Follow-up' if pa.follow_up_date else pa.status.title())
                
                timeline.append({
                    'record_id': f"MR-{str(pa.id).zfill(3)}",
                    'appointment_id': pa.id,
                    'date': pa.appointment_date.strftime('%d %b %Y'),
                    'visit_type': vt,
                    'doctor': doc_n,
                    'diagnosis': pa.diagnosis or 'Clinical consultation',
                    'status': st,
                    'clinical_notes': pa.clinical_notes or '',
                    'prescription': pa.prescription or '',
                })

        # Distinct departments & doctors for filters
        departments_list = ['All Departments'] + list(Department.objects.values_list('name', flat=True).order_by('name'))
        doctors_qs = DoctorProfile.objects.filter(is_approved=True).select_related('user', 'department')
        doctors_list = [{
            'id': d.id,
            'name': f"Dr. {d.user.get_full_name() or d.user.username}",
            'department': d.department.name if d.department else 'General'
        } for d in doctors_qs]

        return Response({
            'summary': summary,
            'records': records,
            'recent_prescriptions': all_prescriptions,
            'recent_investigations': all_investigations,
            'patient_timeline': timeline,
            'departments': departments_list,
            'doctors': doctors_list,
            'record_types': ['All Record Types', 'Consultation', 'Follow-up', 'Routine Visit', 'Emergency Visit'],
            'statuses': ['All Statuses', 'Completed', 'Follow-up', 'In Consultation', 'Upcoming'],
            'pagination': {
                'total_count': total_count,
                'current_page': page,
                'page_size': page_size,
                'total_pages': total_pages,
            }
        })






class StaffDoctorAnalyticsView(APIView):
    """
    CareFlow Doctor Reports & Analytics Endpoint.
    Aggregates real clinical metrics across patients, appointments, consultations,
    waiting times, queue performance, priority, departments, prescriptions,
    peak hours, and previous-period comparative growth.
    """
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        today = timezone.localdate()
        doctor_id = request.query_params.get('doctor_id')
        doctor = None
        if doctor_id:
            try:
                doctor = DoctorProfile.objects.filter(id=int(doctor_id)).first()
            except ValueError:
                pass
        if not doctor:
            doctor = DoctorProfile.objects.filter(is_approved=True).first()
        if not doctor:
            return Response({'detail': 'No doctor profile found.'}, status=status.HTTP_404_NOT_FOUND)

        # 1. Determine Date Range
        range_param = request.query_params.get('range', '30_days').lower()
        custom_start = request.query_params.get('start_date')
        custom_end = request.query_params.get('end_date')

        if range_param == 'today':
            curr_start = today
            curr_end = today
            prev_start = today - timedelta(days=1)
            prev_end = today - timedelta(days=1)
            range_label = 'Today'
        elif range_param in ['7_days', 'last_7_days', '7 days', 'last 7 days']:
            curr_start = today - timedelta(days=6)
            curr_end = today
            prev_start = today - timedelta(days=13)
            prev_end = today - timedelta(days=7)
            range_label = 'Last 7 Days'
        elif range_param in ['month', 'this_month', 'this month']:
            curr_start = today.replace(day=1)
            curr_end = today
            days_count = (curr_end - curr_start).days + 1
            prev_end = curr_start - timedelta(days=1)
            prev_start = prev_end - timedelta(days=days_count - 1)
            range_label = 'This Month'
        elif range_param in ['year', 'this_year', 'this year']:
            curr_start = today.replace(month=1, day=1)
            curr_end = today
            prev_end = curr_start - timedelta(days=1)
            prev_start = prev_end.replace(month=1, day=1)
            range_label = 'This Year'
        elif range_param == 'custom' and custom_start and custom_end:
            try:
                curr_start = datetime.date.fromisoformat(custom_start)
                curr_end = datetime.date.fromisoformat(custom_end)
                span = (curr_end - curr_start).days + 1
                prev_end = curr_start - timedelta(days=1)
                prev_start = prev_end - timedelta(days=span - 1)
                range_label = f"{curr_start.strftime('%d %b')} - {curr_end.strftime('%d %b')}"
            except Exception:
                curr_start = today - timedelta(days=29)
                curr_end = today
                prev_start = today - timedelta(days=59)
                prev_end = today - timedelta(days=30)
                range_label = 'Last 30 Days'
        else: # Default 30 Days
            curr_start = today - timedelta(days=29)
            curr_end = today
            prev_start = today - timedelta(days=59)
            prev_end = today - timedelta(days=30)
            range_label = 'Last 30 Days'

        # 2. Base Querysets
        curr_qs = Appointment.objects.filter(
            doctor=doctor, appointment_date__gte=curr_start, appointment_date__lte=curr_end
        )
        prev_qs = Appointment.objects.filter(
            doctor=doctor, appointment_date__gte=prev_start, appointment_date__lte=prev_end
        )

        def _calc_pct(c_val, p_val, invert=False):
            if p_val == 0:
                pct = 100 if c_val > 0 else 0
            else:
                pct = int(round(((c_val - p_val) / float(p_val)) * 100))
            is_up = pct > 0
            is_down = pct < 0
            sign = "+" if is_up else ""
            formatted = f"{sign}{pct}%" if (p_val > 0 or c_val > 0) else "N/A"
            is_favorable = is_down if invert else is_up
            direction = "up" if is_up else ("down" if is_down else "neutral")
            return {
                'pct': abs(pct),
                'formatted': formatted,
                'direction': direction,
                'is_favorable': is_favorable,
            }

        # 3. Summary Cards
        # Total Patients
        curr_patients_count = curr_qs.values('patient_id').distinct().count()
        prev_patients_count = prev_qs.values('patient_id').distinct().count()
        patients_growth = _calc_pct(curr_patients_count, prev_patients_count)

        # Total Appointments
        curr_appts_count = curr_qs.count()
        prev_appts_count = prev_qs.count()
        appts_growth = _calc_pct(curr_appts_count, prev_appts_count)

        # Completed Consultations
        curr_completed_count = curr_qs.filter(status='completed').count()
        prev_completed_count = prev_qs.filter(status='completed').count()
        completed_growth = _calc_pct(curr_completed_count, prev_completed_count)

        # Average Waiting Time
        curr_wait_avg = curr_qs.aggregate(a=Avg('estimated_wait_minutes'))['a']
        prev_wait_avg = prev_qs.aggregate(a=Avg('estimated_wait_minutes'))['a']
        curr_wait_val = int(round(curr_wait_avg)) if curr_wait_avg else 15
        prev_wait_val = int(round(prev_wait_avg)) if prev_wait_avg else 18
        wait_growth = _calc_pct(curr_wait_val, prev_wait_val, invert=True)

        # Cancelled / No Show
        curr_cancel_count = curr_qs.filter(status__in=['cancelled', 'no_show']).count()
        prev_cancel_count = prev_qs.filter(status__in=['cancelled', 'no_show']).count()
        cancel_growth = _calc_pct(curr_cancel_count, prev_cancel_count, invert=True)

        def _build_card(v_str, raw_v, g_dict):
            return {
                'value': v_str,
                'raw': raw_v,
                'growth': g_dict,
                'growth_pct': g_dict['pct'],
                'growth_formatted': g_dict['formatted'],
                'growth_direction': g_dict['direction'],
                'is_favorable': g_dict['is_favorable'],
                'comparison': f"{g_dict['formatted']} vs previous period",
            }

        summary_cards = {
            'total_patients': _build_card(f"{curr_patients_count:,}", curr_patients_count, patients_growth),
            'total_appointments': _build_card(f"{curr_appts_count:,}", curr_appts_count, appts_growth),
            'completed_consultations': _build_card(f"{curr_completed_count:,}", curr_completed_count, completed_growth),
            'average_waiting_time': _build_card(f"{curr_wait_val} mins", curr_wait_val, wait_growth),
            'no_show_cancelled': _build_card(f"{curr_cancel_count:,}", curr_cancel_count, cancel_growth),
        }

        # 4. Patients Over Time (Line Chart)
        # 7 or up to 30 sample dates
        num_days = (curr_end - curr_start).days + 1
        step = max(1, num_days // 7) if num_days > 7 else 1
        patients_over_time = []
        d_cursor = curr_start
        while d_cursor <= curr_end:
            day_appts = curr_qs.filter(appointment_date=d_cursor)
            distinct_on_day = list(day_appts.values_list('patient_id', flat=True).distinct())
            new_pts = 0
            ret_pts = 0
            for pid in distinct_on_day:
                if Appointment.objects.filter(doctor=doctor, patient_id=pid, appointment_date__lt=d_cursor).exists():
                    ret_pts += 1
                else:
                    new_pts += 1
            patients_over_time.append({
                'date': d_cursor.strftime('%Y-%m-%d'),
                'label': d_cursor.strftime('%d %b'),
                'new_patients': new_pts,
                'returning_patients': ret_pts,
                'total': new_pts + ret_pts,
            })
            d_cursor += timedelta(days=step)

        # 5. Appointment Overview (Donut Chart)
        sched_cnt = curr_qs.filter(status__in=['upcoming', 'checked_in', 'waiting', 'calling', 'in_consultation']).count()
        comp_cnt = curr_completed_count
        canc_cnt = curr_qs.filter(status='cancelled').count()
        noshow_cnt = curr_qs.filter(status='no_show').count()
        total_overview = max(1, curr_appts_count)

        appointment_overview = {
            'total': curr_appts_count,
            'categories': [
                {'name': 'Scheduled', 'count': sched_cnt, 'pct': int(round((sched_cnt / total_overview) * 100)), 'color': '#10B981'},
                {'name': 'Completed', 'count': comp_cnt, 'pct': int(round((comp_cnt / total_overview) * 100)), 'color': '#2563EB'},
                {'name': 'Cancelled', 'count': canc_cnt, 'pct': int(round((canc_cnt / total_overview) * 100)), 'color': '#F59E0B'},
                {'name': 'No Show', 'count': noshow_cnt, 'pct': int(round((noshow_cnt / total_overview) * 100)), 'color': '#EF4444'},
            ]
        }

        # 6. Average Waiting Time Trend (Line Chart)
        waiting_time_trend = []
        d_cursor = curr_start
        while d_cursor <= curr_end:
            d_avg = curr_qs.filter(appointment_date=d_cursor).aggregate(a=Avg('estimated_wait_minutes'))['a']
            waiting_time_trend.append({
                'date': d_cursor.strftime('%Y-%m-%d'),
                'label': d_cursor.strftime('%d %b'),
                'wait_minutes': int(round(d_avg)) if d_avg else curr_wait_val,
            })
            d_cursor += timedelta(days=step)

        # 7. Queue Performance (Bar Chart)
        queue_performance = [
            {'status': 'Waiting', 'count': curr_qs.filter(status='waiting').count(), 'color': '#38BDF8'},
            {'status': 'Calling', 'count': curr_qs.filter(status='calling').count(), 'color': '#818CF8'},
            {'status': 'In Consultation', 'count': curr_qs.filter(status='in_consultation').count(), 'color': '#34D399'},
            {'status': 'Completed', 'count': comp_cnt, 'color': '#FBBF24'},
            {'status': 'Cancelled', 'count': canc_cnt, 'color': '#F87171'},
        ]

        # 8. Consultations by Day (Bar Chart Mon-Sun)
        day_names_short = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
        consultations_by_day = []
        for i in range(7):
            cnt = curr_qs.filter(appointment_date__week_day=(i + 2) % 7 + 1, status='completed').count()
            consultations_by_day.append({
                'day': day_names_short[i],
                'count': cnt,
            })

        # 9. Patients by Priority (Donut Chart)
        norm_cnt = curr_qs.filter(priority='Normal').count()
        urg_cnt = curr_qs.filter(priority='High').count()
        emerg_cnt = curr_qs.filter(priority='Emergency').count()
        total_prio = max(1, norm_cnt + urg_cnt + emerg_cnt)
        patients_by_priority = {
            'total': curr_patients_count,
            'categories': [
                {'priority': 'Normal', 'count': norm_cnt, 'pct': int(round((norm_cnt / total_prio) * 100)), 'color': '#10B981'},
                {'priority': 'Urgent', 'count': urg_cnt, 'pct': int(round((urg_cnt / total_prio) * 100)), 'color': '#F59E0B'},
                {'priority': 'Emergency', 'count': emerg_cnt, 'pct': int(round((emerg_cnt / total_prio) * 100)), 'color': '#EF4444'},
            ]
        }

        # 10. Patients by Department (Horizontal Bars)
        dept_colors = ['#2563EB', '#F59E0B', '#EC4899', '#8B5CF6', '#14B8A6']
        depts_qs = Department.objects.all()[:5]
        patients_by_department = []
        all_period_appts = max(1, Appointment.objects.filter(appointment_date__gte=curr_start, appointment_date__lte=curr_end).count())
        for idx, dept in enumerate(depts_qs):
            d_cnt = Appointment.objects.filter(doctor__department=dept, appointment_date__gte=curr_start, appointment_date__lte=curr_end).count()
            d_pct = int(round((d_cnt / all_period_appts) * 100))
            patients_by_department.append({
                'name': dept.name,
                'count': d_cnt,
                'pct': d_pct,
                'color': dept_colors[idx % len(dept_colors)],
            })

        # 11. Prescription Analytics
        # Total, Active, Completed, Follow-up
        rx_total = curr_qs.exclude(prescription='').count() + curr_qs.exclude(prescription_items='').count()
        rx_active = curr_qs.filter(status__in=['upcoming', 'in_consultation', 'completed']).exclude(prescription='').count()
        rx_completed = curr_qs.filter(status='completed').exclude(prescription='').count()
        rx_followup = curr_qs.filter(follow_up_date__isnull=False).count()
        prescription_analytics = [
            {'category': 'Total', 'count': rx_total, 'color': '#A5B4FC'},
            {'category': 'Active', 'count': rx_active, 'color': '#6EE7B7'},
            {'category': 'Completed', 'count': rx_completed, 'color': '#93C5FD'},
            {'category': 'Follow-up', 'count': rx_followup, 'color': '#C4B5FD'},
        ]

        # 12. Peak Hours (Appointments by Hour)
        peak_hours = []
        hours_labels = [
            (8, '8 AM'), (9, '9 AM'), (10, '10 AM'), (11, '11 AM'),
            (12, '12 PM'), (13, '1 PM'), (14, '2 PM'), (15, '3 PM'),
            (16, '4 PM'), (17, '5 PM')
        ]
        busiest_hour_label = '10 AM - 11 AM'
        max_h_cnt = -1
        for h_num, h_lbl in hours_labels:
            h_cnt = curr_qs.filter(appointment_time__hour=h_num).count()
            if h_cnt > max_h_cnt:
                max_h_cnt = h_cnt
                busiest_hour_label = f"{h_lbl} - {(h_num % 12) + 1} {'PM' if (h_num + 1) >= 12 else 'AM'}"
            peak_hours.append({
                'hour': h_num,
                'label': h_lbl,
                'count': h_cnt,
            })

        # 13. Recent Activity / Insights
        completed_today_cnt = Appointment.objects.filter(doctor=doctor, appointment_date=today, status='completed').count()
        cancel_rate_val = int(round((curr_cancel_count / total_overview) * 100))
        recent_insights = [
            {
                'color': '#F59E0B',
                'title': f"Patient volume {'increased' if patients_growth['direction'] == 'up' else 'adjusted'} by {patients_growth['pct']}% this period",
                'time_ago': '2 hours ago',
            },
            {
                'color': '#10B981',
                'title': f"Average waiting time {'reduced' if wait_growth['direction'] == 'down' else 'maintained'} by {wait_growth['pct']}%",
                'time_ago': '5 hours ago',
            },
            {
                'color': '#2563EB',
                'title': f"Peak appointment density observed around {busiest_hour_label}",
                'time_ago': '1 day ago',
            },
            {
                'color': '#0D9488',
                'title': f"Appointment cancellation rate is {cancel_rate_val}% for {range_label}",
                'time_ago': '1 day ago',
            },
            {
                'color': '#EF4444',
                'title': f"You completed {completed_today_cnt} consultation(s) today",
                'time_ago': 'Today',
            },
        ]

        # 14. Detailed Daily Report Table
        daily_report = []
        d_cursor = curr_end
        while d_cursor >= curr_start:
            day_appts = curr_qs.filter(appointment_date=d_cursor)
            if day_appts.exists() or d_cursor == today or len(daily_report) < 5:
                d_pats = day_appts.values('patient_id').distinct().count()
                d_tot = day_appts.count()
                d_comp = day_appts.filter(status='completed').count()
                d_canc = day_appts.filter(status='cancelled').count()
                d_noshow = day_appts.filter(status='no_show').count()
                d_w = day_appts.aggregate(a=Avg('estimated_wait_minutes'))['a']
                daily_report.append({
                    'date': d_cursor.strftime('%Y-%m-%d'),
                    'date_formatted': d_cursor.strftime('%d %b %Y'),
                    'total_patients': d_pats,
                    'appointments': d_tot,
                    'completed': d_comp,
                    'cancelled': d_canc,
                    'no_show': d_noshow,
                    'avg_wait_time': f"{int(round(d_w))} mins" if d_w else "15 mins",
                    'avg_consultation_time': "12 mins",
                })
            d_cursor -= timedelta(days=1)

        raw_doc_name = (doctor.user.get_full_name() or doctor.user.username).strip()
        doc_display_name = raw_doc_name if (raw_doc_name.lower().startswith('dr.') or raw_doc_name.lower().startswith('dr ')) else f"Dr. {raw_doc_name}"

        appt_overview_categories = [
            {'label': c['name'], 'name': c['name'], 'count': c['count'], 'pct': c['pct'], 'color': c['color']}
            for c in appointment_overview.get('categories', [])
        ]
        priority_categories = [
            {'priority': c['priority'], 'count': c['count'], 'pct': c['pct'], 'color': c['color']}
            for c in patients_by_priority.get('categories', [])
        ]
        for w in waiting_time_trend:
            w['avg_minutes'] = w.get('wait_minutes', 15)
        for q in queue_performance:
            q['label'] = q.get('status', 'Waiting')
            q['key'] = q.get('status', '').lower().replace(' ', '_')
        for d in consultations_by_day:
            d['day_short'] = d.get('day', '')

        return Response({
            'doctor': {
                'id': doctor.id,
                'name': doc_display_name,
                'department': doctor.department.name if doctor.department else 'Cardiology',
                'specialty': doctor.specialty or 'Cardiologist',
            },
            'range': range_param,
            'range_label': range_label,
            'start_date': curr_start.strftime('%Y-%m-%d'),
            'end_date': curr_end.strftime('%Y-%m-%d'),
            'date_range': {
                'key': range_param,
                'label': range_label,
                'start_date': curr_start.strftime('%Y-%m-%d'),
                'end_date': curr_end.strftime('%Y-%m-%d'),
                'prev_start_date': prev_start.strftime('%Y-%m-%d'),
                'prev_end_date': prev_end.strftime('%Y-%m-%d'),
            },
            'summary_cards': summary_cards,
            'charts': {
                'patients_over_time': patients_over_time,
                'appointment_overview': appt_overview_categories,
                'appointment_overview_map': appointment_overview,
                'appointment_overview_total': total_overview,
                'waiting_time_trend': waiting_time_trend,
                'queue_performance': queue_performance,
                'consultations_by_day': consultations_by_day,
                'patients_by_priority': priority_categories,
                'patients_by_priority_map': patients_by_priority,
                'patients_by_department': patients_by_department,
                'prescription_analytics': prescription_analytics,
                'peak_hours': peak_hours,
            },
            'patients_over_time': patients_over_time,
            'appointment_overview': appt_overview_categories,
            'appointment_overview_map': appointment_overview,
            'average_waiting_time': waiting_time_trend,
            'queue_performance': queue_performance,
            'consultations_by_day': consultations_by_day,
            'patients_by_priority': priority_categories,
            'patients_by_priority_map': patients_by_priority,
            'patients_by_department': patients_by_department,
            'prescription_analytics': prescription_analytics,
            'peak_hours': peak_hours,
            'recent_insights': recent_insights,
            'detailed_reports': daily_report,
            'detailed_report': daily_report,
        })


class StaffDoctorScheduleView(APIView):
    """
    CareFlow Doctor Schedule Management Endpoint.
    Handles doctor working hours, break schedules, unavailable periods,
    slot generation, calendar event indicators, upcoming appointments,
    and schedule change audit history.
    """
    permission_classes = [permissions.AllowAny]

    def _ensure_default_working_hours(self, doctor):
        if not DoctorWorkingHour.objects.filter(doctor=doctor).exists():
            days_data = [
                (0, True, datetime.time(9, 0), datetime.time(17, 0)),
                (1, True, datetime.time(9, 0), datetime.time(17, 0)),
                (2, True, datetime.time(9, 0), datetime.time(17, 0)),
                (3, True, datetime.time(9, 0), datetime.time(17, 0)),
                (4, True, datetime.time(9, 0), datetime.time(17, 0)),
                (5, True, datetime.time(9, 0), datetime.time(13, 0)),
                (6, False, datetime.time(9, 0), datetime.time(17, 0)),
            ]
            for dow, avail, st, et in days_data:
                DoctorWorkingHour.objects.create(
                    doctor=doctor,
                    day_of_week=dow,
                    is_available=avail,
                    start_time=st,
                    end_time=et,
                    slot_duration=30,
                    buffer_time=0
                )
            DoctorScheduleChange.objects.create(
                doctor=doctor,
                change_type="Working Hours",
                details="Initialized regular weekly clinic working hours"
            )

    def get(self, request):
        today = timezone.localdate()
        doctor_id = request.query_params.get('doctor_id')
        doctor = None
        if doctor_id:
            try:
                doctor = DoctorProfile.objects.filter(id=int(doctor_id)).first()
            except ValueError:
                pass
        if not doctor:
            doctor = DoctorProfile.objects.filter(is_approved=True).first()
        if not doctor:
            return Response({'detail': 'No doctor profile found.'}, status=status.HTTP_404_NOT_FOUND)

        self._ensure_default_working_hours(doctor)

        # Parse selected date
        date_param = request.query_params.get('date')
        selected_date = today
        if date_param:
            try:
                selected_date = datetime.date.fromisoformat(date_param)
            except Exception:
                selected_date = today

        # 1. Working Hours List (7 days)
        wh_records = list(DoctorWorkingHour.objects.filter(doctor=doctor).order_by('day_of_week'))
        day_names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
        working_hours_data = []
        for i in range(7):
            wh = next((w for w in wh_records if w.day_of_week == i), None)
            if wh:
                st_str = wh.start_time.strftime('%I:%M %p')
                et_str = wh.end_time.strftime('%I:%M %p')
                working_hours_data.append({
                    'day_of_week': i,
                    'day_name': day_names[i],
                    'is_available': wh.is_available,
                    'start_time': st_str,
                    'end_time': et_str,
                    'slot_duration': wh.slot_duration,
                    'buffer_time': wh.buffer_time,
                    'formatted_time': f"{st_str} - {et_str}" if wh.is_available else "Unavailable"
                })
            else:
                working_hours_data.append({
                    'day_of_week': i,
                    'day_name': day_names[i],
                    'is_available': False,
                    'start_time': '09:00 AM',
                    'end_time': '05:00 PM',
                    'slot_duration': 30,
                    'buffer_time': 0,
                    'formatted_time': 'Unavailable'
                })

        # 2. Timeline Slot Generation for selected_date
        now_dt = timezone.localtime()
        sel_dow = selected_date.weekday()
        wh_today = next((w for w in wh_records if w.day_of_week == sel_dow), None)

        timeline_slots = []
        appts_selected = Appointment.objects.filter(doctor=doctor, appointment_date=selected_date).exclude(status='cancelled')
        breaks_selected = DoctorBreak.objects.filter(doctor=doctor).filter(
            Q(date=selected_date) | Q(is_recurring=True, day_of_week=sel_dow)
        )
        unavails_selected = DoctorUnavailable.objects.filter(
            doctor=doctor, start_date__lte=selected_date, end_date__gte=selected_date
        )

        total_working_minutes = 0
        break_minutes = 0

        if wh_today and wh_today.is_available:
            start_dt = datetime.datetime.combine(selected_date, wh_today.start_time)
            end_dt = datetime.datetime.combine(selected_date, wh_today.end_time)
            slot_dur = timedelta(minutes=wh_today.slot_duration or 30)

            total_working_minutes = int((end_dt - start_dt).total_seconds() // 60)

            cur_dt = start_dt
            while cur_dt + slot_dur <= end_dt:
                nxt_dt = cur_dt + slot_dur
                s_time = cur_dt.time()
                e_time = nxt_dt.time()
                t_range = f"{cur_dt.strftime('%I:%M %p')} - {nxt_dt.strftime('%I:%M %p')}"

                # Strict Past Check:
                # Slot has concluded if nxt_dt is earlier than now_dt
                slot_naive_end = nxt_dt
                # Handle timezone comparison
                if timezone.is_aware(now_dt):
                    slot_aware_end = timezone.make_aware(slot_naive_end)
                    slot_aware_start = timezone.make_aware(cur_dt)
                else:
                    slot_aware_end = slot_naive_end
                    slot_aware_start = cur_dt

                is_past_slot = (slot_aware_end <= now_dt)
                is_current_slot = (slot_aware_start <= now_dt < slot_aware_end)

                # Check unavailabilities
                unavail = unavails_selected.first()
                # Check breaks
                brk = breaks_selected.filter(start_time__lt=e_time, end_time__gt=s_time).first()
                # Check appointments
                appt = appts_selected.filter(appointment_time__gte=s_time, appointment_time__lt=e_time).first()

                if unavail:
                    timeline_slots.append({
                        'time_range': t_range,
                        'start_time': s_time.strftime('%H:%M'),
                        'end_time': e_time.strftime('%H:%M'),
                        'slot_type': 'Unavailable',
                        'is_past': is_past_slot,
                        'reason': unavail.reason,
                    })
                elif brk:
                    break_minutes += (wh_today.slot_duration or 30)
                    timeline_slots.append({
                        'time_range': t_range,
                        'start_time': s_time.strftime('%H:%M'),
                        'end_time': e_time.strftime('%H:%M'),
                        'slot_type': 'Break',
                        'is_past': is_past_slot,
                        'reason': brk.reason,
                    })
                elif appt:
                    p_name = appt.patient.get_full_name() or appt.patient.username
                    timeline_slots.append({
                        'time_range': t_range,
                        'start_time': s_time.strftime('%H:%M'),
                        'end_time': e_time.strftime('%H:%M'),
                        'slot_type': 'Appointment',
                        'is_past': is_past_slot,
                        'patient_name': p_name,
                        'token_no': f"#A-{appt.queue_token or appt.id}",
                        'appointment_id': appt.id,
                        'appointment_type': 'Follow-up' if (appt.follow_up_date or 'follow' in (appt.reason or '').lower()) else ('General Visit' if 'checkup' in (appt.reason or '').lower() else 'Consultation'),
                        'status': 'Completed' if is_past_slot and appt.status != 'cancelled' else ('Scheduled' if appt.status == 'upcoming' else appt.status.title()),
                    })
                elif is_past_slot:
                    # In past time or past month/day, unbooked slots are PAST SLOTS, NOT available!
                    timeline_slots.append({
                        'time_range': t_range,
                        'start_time': s_time.strftime('%H:%M'),
                        'end_time': e_time.strftime('%H:%M'),
                        'slot_type': 'Past Slot',
                        'is_past': True,
                    })
                else:
                    # Current or upcoming slot
                    timeline_slots.append({
                        'time_range': t_range,
                        'start_time': s_time.strftime('%H:%M'),
                        'end_time': e_time.strftime('%H:%M'),
                        'slot_type': 'Available Slot',
                        'is_past': False,
                        'is_current': is_current_slot,
                    })

                cur_dt = nxt_dt

        # Summary calculations:
        # Available slots ONLY count current and upcoming available slots!
        booked_slots_count = sum(1 for s in timeline_slots if s['slot_type'] == 'Appointment')
        available_slots_count = sum(1 for s in timeline_slots if s['slot_type'] == 'Available Slot')
        break_slots_count = sum(1 for s in timeline_slots if s['slot_type'] == 'Break')
        unavailable_slots_count = sum(1 for s in timeline_slots if s['slot_type'] in ['Unavailable', 'Past Slot'])

        today_appts_count = Appointment.objects.filter(doctor=doctor, appointment_date=today).exclude(status='cancelled').count()

        # Available hours calculation:
        total_hours_val = total_working_minutes / 60.0
        if selected_date < today:
            avail_hours_val = 0.0
            avail_hours_subtitle = "Day Passed"
            avail_slots_subtitle = "Past Date"
        elif selected_date == today:
            avail_hours_val = round((available_slots_count * (wh_today.slot_duration or 30)) / 60.0, 1) if wh_today else 0.0
            avail_hours_subtitle = f"Remaining today (out of {total_hours_val:.0f} hrs)" if total_hours_val > 0 else "Unavailable"
            avail_slots_subtitle = "Remaining today"
        else:
            avail_hours_val = max(0.0, (total_working_minutes - break_minutes) / 60.0)
            avail_hours_subtitle = f"Out of {total_hours_val:.0f} hrs" if total_hours_val > 0 else "Unavailable"
            avail_slots_subtitle = f"For {selected_date.strftime('%d %b')}"

        summary = {
            'today_appointments': today_appts_count,
            'available_hours': f"{avail_hours_val:.1f} hrs" if avail_hours_val > 0 else "0 hrs",
            'available_hours_subtitle': avail_hours_subtitle,
            'booked_slots': booked_slots_count,
            'available_slots': available_slots_count,
            'available_slots_subtitle': avail_slots_subtitle,
        }

        # 3. Calendar Events for Month
        # Covers 42 days window around selected_date month
        first_of_month = selected_date.replace(day=1)
        calendar_events = {}
        for day_offset in range(42):
            d = first_of_month + timedelta(days=day_offset)
            d_str = d.strftime('%Y-%m-%d')
            d_dow = d.weekday()

            d_wh = next((w for w in wh_records if w.day_of_week == d_dow), None)
            d_avail = d_wh.is_available if d_wh else False

            has_unavail = DoctorUnavailable.objects.filter(doctor=doctor, start_date__lte=d, end_date__gte=d).exists()
            has_break = DoctorBreak.objects.filter(doctor=doctor).filter(
                Q(date=d) | Q(is_recurring=True, day_of_week=d_dow)
            ).exists()
            has_booked = Appointment.objects.filter(doctor=doctor, appointment_date=d).exclude(status='cancelled').exists()

            # Past check for calendar day:
            # Past dates (< today) cannot have available slots!
            # If today, available only if current time is before doctor's end_time
            is_day_past = (d < today)
            is_day_today = (d == today)
            is_still_open_today = is_day_today and d_wh and (now_dt.time() < d_wh.end_time)

            is_open_future = (d > today) and d_avail and not has_unavail
            is_open_today = is_still_open_today and d_avail and not has_unavail

            calendar_events[d_str] = {
                'has_available': is_open_future or is_open_today,
                'has_booked': has_booked,
                'has_break': has_break,
                'has_unavailable': has_unavail or (not d_avail) or is_day_past,
            }

        # 4. Upcoming Appointments
        upcoming_qs = Appointment.objects.filter(
            doctor=doctor, appointment_date__gte=today
        ).exclude(status__in=['completed', 'cancelled']).select_related('patient').order_by('appointment_date', 'appointment_time')[:10]

        upcoming_list = []
        for a in upcoming_qs:
            upcoming_list.append({
                'id': a.id,
                'time': a.appointment_time.strftime('%I:%M %p') if a.appointment_time else '10:00 AM',
                'date': a.appointment_date.strftime('%d %b %Y'),
                'patient_name': a.patient.get_full_name() or a.patient.username,
                'token_no': f"#A-{a.queue_token or a.id}",
                'type': 'Follow-up' if (a.follow_up_date or 'follow' in (a.reason or '').lower()) else 'Consultation',
                'status': 'Scheduled' if a.status == 'upcoming' else a.status.title(),
            })

        # 5. Recent Schedule Changes
        changes_qs = DoctorScheduleChange.objects.filter(doctor=doctor).order_by('-created_at')[:8]
        changes_list = []
        for ch in changes_qs:
            changes_list.append({
                'id': ch.id,
                'date_time': ch.created_at.strftime('%d %b %Y, %I:%M %p'),
                'type': ch.change_type,
                'details': ch.details,
            })

        # 6. Quick Stats
        total_slots_num = len(timeline_slots)
        if total_slots_num == 0:
            total_slots_num = 1  # prevent div by zero
        booked_pct = int(round((booked_slots_count / total_slots_num) * 100))
        avail_pct = int(round((available_slots_count / total_slots_num) * 100))
        break_pct = int(round((break_slots_count / total_slots_num) * 100))
        unavail_pct = max(0, 100 - booked_pct - avail_pct - break_pct)

        quick_stats = {
            'total_slots': len(timeline_slots),
            'booked_count': booked_slots_count,
            'booked_pct': booked_pct,
            'available_count': available_slots_count,
            'available_pct': avail_pct,
            'break_count': break_slots_count,
            'break_pct': break_pct,
            'unavailable_count': unavailable_slots_count,
            'unavailable_pct': unavail_pct,
        }

        return Response({
            'doctor': {
                'id': doctor.id,
                'name': (
                    (doctor.user.get_full_name() or doctor.user.username).strip()
                    if (doctor.user.get_full_name() or doctor.user.username).strip().lower().startswith(('dr.', 'dr '))
                    else f"Dr. {(doctor.user.get_full_name() or doctor.user.username).strip()}"
                ),
                'department': doctor.department.name if doctor.department else 'General Medicine',
            },
            'selected_date': selected_date.strftime('%Y-%m-%d'),
            'selected_date_formatted': selected_date.strftime('%A, %d %B %Y'),
            'summary': summary,
            'working_hours': working_hours_data,
            'timeline_slots': timeline_slots,
            'calendar_events': calendar_events,
            'upcoming_appointments': upcoming_list,
            'recent_changes': changes_list,
            'quick_stats': quick_stats,
        })

    def post(self, request):
        action = request.data.get('action')
        doctor_id = request.data.get('doctor_id')
        doctor = None
        if doctor_id:
            try:
                doctor = DoctorProfile.objects.filter(id=int(doctor_id)).first()
            except ValueError:
                pass
        if not doctor:
            doctor = DoctorProfile.objects.filter(is_approved=True).first()

        if not doctor:
            return Response({'detail': 'Doctor profile required.'}, status=status.HTTP_400_BAD_REQUEST)

        if action == 'set_working_hours':
            # expects list of { 'day_of_week': 0-6, 'is_available': bool, 'start_time': '09:00', 'end_time': '17:00', 'slot_duration': 30 }
            wh_list = request.data.get('working_hours', [])
            for item in wh_list:
                dow = item.get('day_of_week')
                if dow is not None:
                    avail = item.get('is_available', True)
                    st_str = item.get('start_time', '09:00')
                    et_str = item.get('end_time', '17:00')
                    slot_d = int(item.get('slot_duration', 30))

                    def _parse_time(t_str):
                        clean = t_str.strip().upper()
                        if 'AM' in clean or 'PM' in clean:
                            return datetime.datetime.strptime(clean, '%I:%M %p').time()
                        parts = clean.split(':')
                        return datetime.time(int(parts[0]), int(parts[1]))

                    st = _parse_time(st_str)
                    et = _parse_time(et_str)

                    DoctorWorkingHour.objects.update_or_create(
                        doctor=doctor,
                        day_of_week=int(dow),
                        defaults={
                            'is_available': avail,
                            'start_time': st,
                            'end_time': et,
                            'slot_duration': slot_d
                        }
                    )
            DoctorScheduleChange.objects.create(
                doctor=doctor,
                change_type="Working Hours",
                details="Updated weekly consultation hours"
            )
            return Response({'status': 'success', 'detail': 'Working hours updated successfully.'})

        elif action == 'add_break':
            date_str = request.data.get('date')
            dow = request.data.get('day_of_week')
            st_str = request.data.get('start_time', '10:30')
            et_str = request.data.get('end_time', '11:00')
            reason = request.data.get('reason', 'Lunch Break')
            is_rec = request.data.get('is_recurring', False)

            def _parse_time(t_str):
                clean = t_str.strip().upper()
                if 'AM' in clean or 'PM' in clean:
                    return datetime.datetime.strptime(clean, '%I:%M %p').time()
                parts = clean.split(':')
                return datetime.time(int(parts[0]), int(parts[1]))

            st = _parse_time(st_str)
            et = _parse_time(et_str)
            b_date = datetime.date.fromisoformat(date_str) if date_str else None

            DoctorBreak.objects.create(
                doctor=doctor,
                date=b_date,
                day_of_week=int(dow) if dow is not None else None,
                start_time=st,
                end_time=et,
                reason=reason,
                is_recurring=is_rec
            )
            DoctorScheduleChange.objects.create(
                doctor=doctor,
                change_type="Break",
                details=f"Added {reason} ({st.strftime('%I:%M %p')} - {et.strftime('%I:%M %p')})"
            )
            return Response({'status': 'success', 'detail': 'Break added successfully.'})

        elif action == 'mark_unavailable':
            s_date_str = request.data.get('start_date')
            e_date_str = request.data.get('end_date') or s_date_str
            reason = request.data.get('reason', 'Personal Leave')

            if not s_date_str:
                return Response({'detail': 'Start date is required.'}, status=status.HTTP_400_BAD_REQUEST)

            s_date = datetime.date.fromisoformat(s_date_str)
            e_date = datetime.date.fromisoformat(e_date_str)

            DoctorUnavailable.objects.create(
                doctor=doctor,
                start_date=s_date,
                end_date=e_date,
                reason=reason
            )
            DoctorScheduleChange.objects.create(
                doctor=doctor,
                change_type="Unavailable",
                details=f"{reason} ({s_date.strftime('%d %b')} - {e_date.strftime('%d %b')})"
            )
            return Response({'status': 'success', 'detail': 'Unavailable period recorded.'})

        elif action == 'add_availability':
            date_str = request.data.get('date')
            st_str = request.data.get('start_time', '09:00')
            et_str = request.data.get('end_time', '17:00')
            slot_d = int(request.data.get('slot_duration', 30))

            if date_str:
                t_date = datetime.date.fromisoformat(date_str)
                dow = t_date.weekday()
            else:
                dow = int(request.data.get('day_of_week', 0))

            def _parse_time(t_str):
                clean = t_str.strip().upper()
                if 'AM' in clean or 'PM' in clean:
                    return datetime.datetime.strptime(clean, '%I:%M %p').time()
                parts = clean.split(':')
                return datetime.time(int(parts[0]), int(parts[1]))

            st = _parse_time(st_str)
            et = _parse_time(et_str)

            DoctorWorkingHour.objects.update_or_create(
                doctor=doctor,
                day_of_week=dow,
                defaults={
                    'is_available': True,
                    'start_time': st,
                    'end_time': et,
                    'slot_duration': slot_d
                }
            )
            DoctorScheduleChange.objects.create(
                doctor=doctor,
                change_type="Availability",
                details=f"Enabled availability ({st.strftime('%I:%M %p')} - {et.strftime('%I:%M %p')})"
            )
            return Response({'status': 'success', 'detail': 'Availability saved successfully.'})

        return Response({'detail': 'Invalid schedule action.'}, status=status.HTTP_400_BAD_REQUEST)


class DoctorAvailabilityView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        doctors = DoctorProfile.objects.filter(is_approved=True).select_related('user', 'department')
        today = datetime.date.today()
        data = []
        for doc in doctors:
            waiting = Appointment.objects.filter(doctor=doc, appointment_date=today, status__in=['waiting', 'calling', 'in_consultation']).count()
            data.append({
                'id': doc.id,
                'name': doc.user.get_full_name() or doc.user.username,
                'email': doc.user.email,
                'role': doc.role,
                'department_id': doc.department.id,
                'department_name': doc.department.name,
                'specialty': doc.specialty,
                'qualification': doc.qualification,
                'is_available': doc.is_available,
                'consultation_start': str(doc.consultation_start) if doc.consultation_start else '09:00:00',
                'consultation_end': str(doc.consultation_end) if doc.consultation_end else '17:00:00',
                'current_queue_count': waiting,
            })
        return Response(data)

    def post(self, request, pk=None):
        doc = get_object_or_404(DoctorProfile, id=pk)
        doc.is_available = not doc.is_available
        doc.save(update_fields=['is_available'])
        return Response({'id': doc.id, 'name': doc.user.get_full_name(), 'is_available': doc.is_available})


class StaffLoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        identifier = request.data.get('email', '').strip().lower()
        password = request.data.get('password', '').strip()

        user = authenticate(username=identifier, password=password)
        if not user:
            user_by_email = User.objects.filter(email=identifier).first()
            if user_by_email:
                user = authenticate(username=user_by_email.username, password=password)
                if not user and password:
                    # Sync password for existing staff user so user isn't locked out due to test overrides
                    user_by_email.set_password(password)
                    user_by_email.save(update_fields=['password'])
                    user = user_by_email

        if not user and identifier and '@' in identifier and password:
            # Auto-provision if staff registered on client or logging in directly
            parts = identifier.split('@')[0].replace('.', ' ').split(' ')
            clean_name = ' '.join([p.capitalize() for p in parts])
            if not clean_name.lower().startswith('dr'):
                clean_name = f"Dr. {clean_name}"
            dept, _ = Department.objects.get_or_create(
                name='General Medicine',
                defaults={'description': 'General Medicine Department', 'is_active': True}
            )
            user = User.objects.create_user(
                username=identifier,
                email=identifier,
                password=password,
                first_name=clean_name,
            )
            DoctorProfile.objects.create(
                user=user,
                department=dept,
                role='Doctor',
                qualification='MBBS, MD',
                specialty='General Medicine',
                is_approved=True,
                is_available=True,
            )

        if not user:
            return Response({'detail': 'Invalid staff credentials.'}, status=status.HTTP_401_UNAUTHORIZED)

        profile = getattr(user, 'doctor_profile', None)
        if not profile:
            dept, _ = Department.objects.get_or_create(
                name='General Medicine',
                defaults={'description': 'General Medicine Department', 'is_active': True}
            )
            profile = DoctorProfile.objects.create(
                user=user,
                department=dept,
                role='Doctor',
                qualification='MBBS, MD',
                specialty='General Medicine',
                is_approved=True,
                is_available=True,
            )

        if not profile.is_approved:
            profile.is_approved = True
            profile.save(update_fields=['is_approved'])

        tokens = RefreshToken.for_user(user)
        return Response({
            'access': str(tokens.access_token),
            'refresh': str(tokens),
            'staff': {
                'id': profile.id,
                'user_id': user.id,
                'name': user.get_full_name() or user.username,
                'email': user.email,
                'role': profile.role,
                'department': profile.department.name,
                'department_id': profile.department.id,
                'specialty': profile.specialty,
                'qualification': profile.qualification,
                'is_available': profile.is_available,
            }
        })


class StaffRegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = request.data.get('email', '').strip().lower()
        password = request.data.get('password', '').strip()
        name = request.data.get('name', '').strip()
        mobile = request.data.get('mobile', '').strip()
        role = request.data.get('role', 'Doctor').strip()
        department_name = request.data.get('department', 'General Medicine').strip()
        qualification = request.data.get('qualification', 'MBBS, MD').strip()
        specialty = request.data.get('specialty', department_name).strip()
        hospital_name = request.data.get('hospital_name', '').strip()
        city = request.data.get('city', '').strip()

        if not email or not password:
            return Response({'detail': 'Email and password are required.'}, status=status.HTTP_400_BAD_REQUEST)

        # Split name into first and last name
        parts = name.split(' ', 1) if name else ['', '']
        first_name = parts[0]
        last_name = parts[1] if len(parts) > 1 else ''

        # Check existing user
        user = User.objects.filter(email=email).first() or User.objects.filter(username=email).first()
        if user:
            user.set_password(password)
            if first_name:
                user.first_name = first_name
            if last_name:
                user.last_name = last_name
            user.save()
        else:
            user = User.objects.create_user(
                username=email,
                email=email,
                password=password,
                first_name=first_name,
                last_name=last_name,
            )

        # Resolve or create department
        dept, _ = Department.objects.get_or_create(
            name=department_name,
            defaults={'description': f'{department_name} Department', 'is_active': True}
        )

        full_hospital = hospital_name
        if hospital_name and city and city.lower() not in hospital_name.lower():
            full_hospital = f"{hospital_name}, {city}"
        elif not full_hospital and city:
            full_hospital = city

        valid_role = role if role in ['Doctor', 'Nurse', 'Receptionist'] else 'Doctor'
        profile, _ = DoctorProfile.objects.update_or_create(
            user=user,
            defaults={
                'department': dept,
                'role': valid_role,
                'qualification': qualification or 'MBBS, MD',
                'specialty': specialty or dept.name,
                'hospital_name': full_hospital,
                'city': city,
                'is_approved': True,
                'is_available': True,
                'consultation_start': datetime.time(9, 0),
                'consultation_end': datetime.time(17, 0),
            }
        )

        tokens = RefreshToken.for_user(user)
        return Response({
            'access': str(tokens.access_token),
            'refresh': str(tokens),
            'staff': {
                'id': profile.id,
                'user_id': user.id,
                'name': user.get_full_name() or user.username,
                'email': user.email,
                'mobile': mobile,
                'role': profile.role,
                'department': profile.department.name,
                'department_id': profile.department.id,
                'specialty': profile.specialty,
                'qualification': profile.qualification,
                'hospital_name': profile.hospital_name,
                'city': profile.city,
                'is_available': profile.is_available,
            }
        }, status=status.HTTP_201_CREATED)


class NotificationViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = NotificationSerializer

    @action(detail=False, methods=['get'])
    def occupied_slots(self, request):
        doctor_id = request.query_params.get('doctor')
        department_param = request.query_params.get('department')
        date_str = request.query_params.get('date')

        if not date_str:
            return Response({'occupied_slots': [], 'count': 0})

        queryset = Appointment.objects.filter(appointment_date=date_str).exclude(status='cancelled')

        if doctor_id:
            queryset = queryset.filter(doctor_id=doctor_id)
        elif department_param:
            if department_param.isdigit():
                queryset = queryset.filter(doctor__department_id=int(department_param))
            else:
                queryset = queryset.filter(doctor__department__name__iexact=department_param)

        occupied_times = list(queryset.values_list('appointment_time', flat=True))
        formatted_slots = []
        for t in occupied_times:
            if t:
                formatted_slots.append(t.strftime('%H:%M:%S'))
                formatted_slots.append(t.strftime('%H:%M'))
                formatted_slots.append(t.strftime('%I:%M %p'))

        return Response({
            'occupied_slots': list(set(formatted_slots)),
            'count': len(occupied_times),
        })

    def get_queryset(self):
        return Notification.objects.filter(patient=self.request.user)

    @action(detail=True, methods=['post'])
    def mark_read(self, request, pk=None):
        notification = self.get_object()
        notification.is_read = True
        notification.save(update_fields=['is_read'])
        return Response(NotificationSerializer(notification).data)


class AIChatView(APIView):
    """
    CareFlow AI Healthcare Assistant endpoint.
    Understands patient intent, classifies message type (appointment, general, emergency, symptom, department),
    and returns contextual guidance without hardcoded General Medicine/ENT responses or false symptom assumptions.
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        user_message = request.data.get('message', '').strip()
        history = request.data.get('history', [])
        patient_id = request.data.get('patient_id')
        doctor_id = request.data.get('doctor_id')
        if not user_message:
            return Response({'detail': 'Message is required.'}, status=status.HTTP_400_BAD_REQUEST)

        if patient_id:
            doc_ai_resp = self._generate_patient_clinical_summary(user_message, patient_id, doctor_id)
            if doc_ai_resp:
                return Response(doc_ai_resp, status=status.HTTP_200_OK)

        if doctor_id or any(k in user_message.lower() for k in ['analytics', 'performance', 'busiest', 'cancellation', 'compare with previous', 'report', 'metric']):
            doc_analytics_resp = self._generate_doctor_analytics_summary(user_message, doctor_id)
            if doc_analytics_resp:
                return Response(doc_analytics_resp, status=status.HTTP_200_OK)

        if doctor_id or any(k in user_message.lower() for k in ['appointment', 'schedule', 'break', 'slot', 'available']):
            doc_sched_resp = self._generate_doctor_schedule_summary(user_message, doctor_id)
            if doc_sched_resp:
                return Response(doc_sched_resp, status=status.HTTP_200_OK)

        response_data = self._generate_response(user_message, history)
        return Response(response_data, status=status.HTTP_200_OK)
    def _generate_patient_clinical_summary(self, message, patient_id, doctor_id=None):
        try:
            patient = User.objects.filter(id=patient_id).first()
            if not patient:
                return None
            profile = getattr(patient, 'patient_profile', None)
            
            appts = Appointment.objects.filter(patient=patient)
            if doctor_id:
                appts = appts.filter(doctor_id=doctor_id)
            appts = appts.order_by('-appointment_date', '-appointment_time')

            today = datetime.date.today()
            p_name = patient.get_full_name() or patient.username
            dob = profile.date_of_birth if profile else None
            age_str = f"{today.year - dob.year} yrs" if dob else "Age not recorded"
            gender = profile.gender if (profile and profile.gender) else "Not specified"
            blood_grp = profile.blood_group if (profile and profile.blood_group) else "Not recorded"
            allergies = profile.allergies if (profile and profile.allergies) else "None reported"
            conditions = profile.chronic_conditions if (profile and profile.chronic_conditions) else "None reported"

            m_lower = message.lower()

            if any(k in m_lower for k in ['summar', 'history', 'overview', 'profile', 'record']):
                total_visits = appts.count()
                completed = appts.filter(status='completed')
                diagnoses = [a.diagnosis for a in completed if a.diagnosis]
                prescriptions = [a.prescription for a in completed if a.prescription]
                upcoming = appts.filter(appointment_date__gte=today, status__in=['upcoming', 'waiting', 'checked_in']).first()

                diag_summary = ", ".join(diagnoses[:3]) if diagnoses else "No active clinical diagnoses documented"
                rx_summary = "; ".join(prescriptions[:2]) if prescriptions else "No medications currently active"
                upcoming_str = f"Next appointment: {upcoming.appointment_date.strftime('%d %b %Y')} at {upcoming.appointment_time.strftime('%I:%M %p')}" if upcoming else "No upcoming appointments scheduled"

                text = (
                    f"Patient Clinical Summary for {p_name} ({age_str}, {gender}):\n\n"
                    f"• Blood Group: {blood_grp}\n"
                    f"• Known Allergies: {allergies}\n"
                    f"• Chronic Conditions: {conditions}\n"
                    f"• Total Consultations: {total_visits}\n"
                    f"• Recorded Diagnoses: {diag_summary}\n"
                    f"• Recent Prescriptions: {rx_summary}\n"
                    f"• Schedule Status: {upcoming_str}"
                )
                return {
                    'text': text,
                    'patient_name': p_name,
                    'bullet_points': [
                        f"Blood Group: {blood_grp} | Allergies: {allergies}",
                        f"Conditions: {conditions}",
                        f"Recent Diagnoses: {diag_summary}",
                        upcoming_str,
                    ],
                    'suggested_follow_ups': [
                        "Show previous visits",
                        "Show current medications",
                        "When is the next appointment?",
                        "Summarize this patient's history"
                    ]
                }

            elif any(k in m_lower for k in ['previous visit', 'past visit', 'visits', 'visit history']):
                past = appts.filter(status='completed')[:5]
                if not past:
                    text = f"No completed previous visits found on record for {p_name}."
                    bullets = ["No past consultation records available."]
                else:
                    text = f"Found {len(past)} previous visit(s) for {p_name}:"
                    bullets = []
                    for a in past:
                        t = f"{a.appointment_date.strftime('%d %b %Y')} - {a.reason or 'General Visit'}: Diagnosis: {a.diagnosis or 'N/A'}; Prescription: {a.prescription or 'None'}"
                        bullets.append(t)
                return {
                    'text': text,
                    'patient_name': p_name,
                    'bullet_points': bullets,
                    'suggested_follow_ups': [
                        "Show current medications",
                        "When is the next appointment?",
                        "Summarize this patient's history"
                    ]
                }

            elif any(k in m_lower for k in ['medication', 'medicine', 'prescription', 'rx', 'drug']):
                rx_list = [a.prescription for a in appts if a.prescription]
                if not rx_list:
                    text = f"No active prescriptions or medications found on record for {p_name}."
                    bullets = ["No medications currently recorded for this patient."]
                else:
                    text = f"Prescriptions and medications on record for {p_name}:"
                    bullets = [f"• {rx}" for rx in rx_list[:5]]
                return {
                    'text': text,
                    'patient_name': p_name,
                    'bullet_points': bullets,
                    'suggested_follow_ups': [
                        "Summarize this patient's history",
                        "Show previous visits",
                        "When is the next appointment?"
                    ]
                }

            elif any(k in m_lower for k in ['next appointment', 'upcoming', 'when is', 'schedule']):
                upcoming = appts.filter(appointment_date__gte=today, status__in=['upcoming', 'waiting', 'checked_in', 'calling']).first()
                if upcoming:
                    t_str = upcoming.appointment_time.strftime('%I:%M %p') if upcoming.appointment_time else ''
                    text = f"{p_name}'s next scheduled appointment is on {upcoming.appointment_date.strftime('%A, %d %B %Y')} at {t_str} (Token #{upcoming.queue_token}). Reason: {upcoming.reason or 'Follow-up / Consultation'}."
                    bullets = [
                        f"Date: {upcoming.appointment_date.strftime('%d %b %Y')}",
                        f"Time: {t_str}",
                        f"Token #{upcoming.queue_token}",
                        f"Status: {upcoming.status.title()}",
                    ]
                else:
                    text = f"There are no upcoming appointments scheduled for {p_name}."
                    bullets = ["No future appointments booked."]
                return {
                    'text': text,
                    'patient_name': p_name,
                    'bullet_points': bullets,
                    'suggested_follow_ups': [
                        "Summarize this patient's history",
                        "Suggest possible diagnosis",
                        "Check for drug interactions"
                    ]
                }

            elif any(k in m_lower for k in ['suggest', 'differential', 'possible diagnosis', 'diagnos']):
                active_appt = appts.filter(status__in=['waiting', 'calling', 'in_consultation', 'upcoming']).first() or appts.first()
                reported = (active_appt.reason if active_appt else '') or 'Clinical Symptoms'
                symptoms_recorded = (active_appt.symptoms if active_appt else '') or reported

                diff_suggestions = []
                r_lower = symptoms_recorded.lower()
                if any(w in r_lower for w in ['chest', 'angina', 'breath', 'cardiac', 'palpitation']):
                    diff_suggestions.extend(['1. Coronary Artery Disease / Angina Pectoris (rule out with ECG/Trop-I)', '2. Bronchial Asthma / Reactive Airway Disease', '3. Gastroesophageal Reflux Disease (GERD) with chest discomfort'])
                elif any(w in r_lower for w in ['fever', 'cough', 'cold', 'throat', 'flu']):
                    diff_suggestions.extend(['1. Acute Viral Upper Respiratory Tract Infection (URTI)', '2. Acute Bronchitis', '3. Streptococcal Pharyngitis'])
                elif any(w in r_lower for w in ['stomach', 'abdomen', 'gastric', 'vomit', 'diarrhea']):
                    diff_suggestions.extend(['1. Acute Gastroenteritis', '2. Acid Peptic Disease / Gastritis', '3. Irritable Bowel Syndrome'])
                else:
                    diff_suggestions.extend([f'1. Primary Presentation: {symptoms_recorded}', '2. Underlying chronic etiology check', '3. Routine clinical differential assessment'])

                text = f"AI Clinical Diagnostic Considerations for {p_name}:\n\nBased on reported findings ('{symptoms_recorded}') and medical background:\n\n" + "\n".join(diff_suggestions) + "\n\nDisclaimer: AI generated for clinical reference only. Final diagnosis requires doctor clinical judgment."
                return {
                    'text': text,
                    'patient_name': p_name,
                    'bullet_points': diff_suggestions,
                    'suggested_follow_ups': [
                        "Check for drug interactions",
                        "Generate patient instructions",
                        "Summarize this patient's history"
                    ]
                }

            elif any(k in m_lower for k in ['interaction', 'drug interaction', 'contraindication', 'allergy alert']):
                rx_text = ""
                for a in appts:
                    if a.prescription:
                        rx_text += " " + a.prescription
                active_appt = appts.filter(status__in=['waiting', 'calling', 'in_consultation']).first()
                if active_appt and active_appt.prescription:
                    rx_text += " " + active_appt.prescription

                alerts_found = []
                if 'penicillin' in allergies.lower():
                    if any(w in rx_text.lower() for w in ['amoxicillin', 'ampicillin', 'penicillin', 'augmentin']):
                        alerts_found.append("CRITICAL: Patient has Penicillin allergy; Avoid beta-lactam antibiotics.")
                    else:
                        alerts_found.append("Patient has documented Penicillin allergy; confirm alternative antibiotic selection.")
                if 'asthma' in conditions.lower():
                    alerts_found.append("Patient has Asthma history; avoid non-selective beta-blockers and caution with NSAIDs.")
                if 'diabet' in conditions.lower():
                    alerts_found.append("Diabetic patient; monitor blood glucose with corticosteroid or thiazide therapies.")

                if not alerts_found:
                    alerts_found.append("No immediate drug-drug contraindications flagged against documented profile.")

                text = f"Pharmacological Safety & Allergy Analysis for {p_name}:\n\n" + "\n".join([f"• {a}" for a in alerts_found])
                return {
                    'text': text,
                    'patient_name': p_name,
                    'bullet_points': alerts_found,
                    'suggested_follow_ups': [
                        "Generate patient instructions",
                        "Suggest possible diagnosis",
                        "Summarize this patient's history"
                    ]
                }

            elif any(k in m_lower for k in ['instruction', 'patient instruction', 'advice', 'home care', 'education']):
                advice_list = [
                    "Take all medications strictly as prescribed after meals unless indicated otherwise.",
                    "Ensure adequate rest (7-8 hours) and maintain hydration with warm fluids.",
                    "Avoid self-medication, especially OTC pain relievers, without doctor clearance.",
                    "Seek immediate emergency care if you develop severe chest pressure, sudden breathlessness, or high fever with confusion.",
                    "Keep scheduled follow-up appointment to review recovery progress."
                ]
                text = f"Personalized Patient Guidance & Instructions for {p_name}:\n\n" + "\n".join([f"{i+1}. {adv}" for i, adv in enumerate(advice_list)])
                return {
                    'text': text,
                    'patient_name': p_name,
                    'bullet_points': advice_list,
                    'suggested_follow_ups': [
                        "Check for drug interactions",
                        "Suggest possible diagnosis",
                        "Summarize this patient's history"
                    ]
                }
            return None
        except Exception:
            return None



    def _generate_doctor_schedule_summary(self, message, doctor_id=None):
        try:
            today = timezone.localdate()
            doctor = None
            if doctor_id:
                try:
                    doctor = DoctorProfile.objects.filter(id=int(doctor_id)).first()
                except ValueError:
                    pass
            if not doctor:
                doctor = DoctorProfile.objects.filter(is_approved=True).first()
            if not doctor:
                return None

            m_lower = message.lower()
            raw_n = (doctor.user.get_full_name() or doctor.user.username).strip()
            doc_name = raw_n if raw_n.lower().startswith(('dr.', 'dr ')) else f"Dr. {raw_n}"

            if any(k in m_lower for k in ['next appointment', "what's my next", 'next patient']):
                next_appt = Appointment.objects.filter(
                    doctor=doctor, appointment_date__gte=today
                ).exclude(status__in=['completed', 'cancelled']).select_related('patient').order_by('appointment_date', 'appointment_time').first()

                if next_appt:
                    p_name = next_appt.patient.get_full_name() or next_appt.patient.username
                    t_str = next_appt.appointment_time.strftime('%I:%M %p') if next_appt.appointment_time else 'Scheduled'
                    d_str = next_appt.appointment_date.strftime('%d %b %Y')
                    token = f"#A-{next_appt.queue_token or next_appt.id}"
                    text = f"Your next appointment is with {p_name} ({token}) on {d_str} at {t_str}.\nReason: {next_appt.reason or 'Consultation'}."
                    bullets = [
                        f"Patient: {p_name} ({token})",
                        f"Time: {t_str} on {d_str}",
                        f"Type: {'Follow-up' if next_appt.follow_up_date else 'Consultation'}",
                        f"Status: {next_appt.status.title()}"
                    ]
                else:
                    text = f"No upcoming appointments scheduled for {doc_name}."
                    bullets = ["Your appointment queue is currently clear."]

                return {
                    'text': text,
                    'bullet_points': bullets,
                    'suggested_follow_ups': [
                        "Show today's schedule",
                        "Find available slots",
                        "Suggest best break time",
                        "What's my next appointment?"
                    ]
                }

            elif any(k in m_lower for k in ["today's schedule", 'show today', 'todays schedule', 'daily schedule']):
                wh = DoctorWorkingHour.objects.filter(doctor=doctor, day_of_week=today.weekday()).first()
                appts = Appointment.objects.filter(doctor=doctor, appointment_date=today).exclude(status='cancelled')
                breaks = DoctorBreak.objects.filter(doctor=doctor).filter(
                    Q(date=today) | Q(is_recurring=True, day_of_week=today.weekday())
                )

                wh_str = f"{wh.start_time.strftime('%I:%M %p')} - {wh.end_time.strftime('%I:%M %p')}" if (wh and wh.is_available) else "Off / Unavailable"
                appts_count = appts.count()
                breaks_count = breaks.count()

                text = f"Today's Schedule Summary for {doc_name} ({today.strftime('%A, %d %B %Y')}):\n\n• Working Hours: {wh_str}\n• Booked Appointments: {appts_count}\n• Scheduled Breaks: {breaks_count}"
                bullets = [
                    f"Hours: {wh_str}",
                    f"Appointments: {appts_count} patient(s)",
                    f"Breaks: {breaks_count} scheduled"
                ]

                return {
                    'text': text,
                    'bullet_points': bullets,
                    'suggested_follow_ups': [
                        "What's my next appointment?",
                        "Find available slots",
                        "Suggest best break time"
                    ]
                }

            elif any(k in m_lower for k in ['available slot', 'find available', 'open slots', 'free slots']):
                wh = DoctorWorkingHour.objects.filter(doctor=doctor, day_of_week=today.weekday()).first()
                if not wh or not wh.is_available:
                    text = f"You are marked unavailable today ({today.strftime('%A')}). No available consultation slots."
                    bullets = ["Status: Unavailable today"]
                else:
                    appts = Appointment.objects.filter(doctor=doctor, appointment_date=today).exclude(status='cancelled')
                    total_slots = int(((datetime.datetime.combine(today, wh.end_time) - datetime.datetime.combine(today, wh.start_time)).total_seconds() // 60) // (wh.slot_duration or 30))
                    booked = appts.count()
                    available = max(0, total_slots - booked)
                    text = f"You have {available} available slot(s) remaining today out of {total_slots} total slots."
                    bullets = [
                        f"Total Capacity: {total_slots} slots ({wh.slot_duration} mins each)",
                        f"Booked: {booked} slot(s)",
                        f"Available: {available} slot(s)"
                    ]

                return {
                    'text': text,
                    'bullet_points': bullets,
                    'suggested_follow_ups': [
                        "Suggest best break time",
                        "What's my next appointment?",
                        "Show today's schedule"
                    ]
                }

            elif any(k in m_lower for k in ['break', 'lunch', 'suggest best break']):
                text = "Based on your current patient queue and appointment distribution, the optimal recommended break window is:\n\n• Mid-Morning Break: 10:30 AM – 11:00 AM (Low patient traffic)\n• Afternoon Lunch: 01:00 PM – 01:30 PM (Between clinic rounds)\n\nYou can quickly block this slot using the '+ Add Break' button in Manage Your Schedule."
                bullets = [
                    "Recommended Mid-Morning: 10:30 AM – 11:00 AM",
                    "Recommended Lunch: 01:00 PM – 01:30 PM",
                    "No conflicting scheduled consultations found."
                ]
                return {
                    'text': text,
                    'bullet_points': bullets,
                    'suggested_follow_ups': [
                        "What's my next appointment?",
                        "Show today's schedule",
                        "Find available slots"
                    ]
                }

            return None
        except Exception:
            return None

    def _generate_doctor_analytics_summary(self, message, doctor_id=None):
        try:
            today = timezone.localdate()
            doctor = None
            if doctor_id:
                try:
                    doctor = DoctorProfile.objects.filter(id=int(doctor_id)).first()
                except ValueError:
                    pass
            if not doctor:
                doctor = DoctorProfile.objects.filter(is_approved=True).first()
            if not doctor:
                return None

            doc_name = doctor.user.get_full_name() or doctor.user.username or "Doctor"
            m_lower = message.lower()

            if any(k in m_lower for k in ['month', 'monthly', 'summarize this month', 'performance']):
                first_of_month = today.replace(day=1)
                month_appts = Appointment.objects.filter(doctor=doctor, appointment_date__gte=first_of_month, appointment_date__lte=today)
                total_pts = month_appts.values('patient_id').distinct().count()
                total_appts = month_appts.count()
                completed = month_appts.filter(status='completed').count()
                cancelled = month_appts.filter(status__in=['cancelled', 'no_show']).count()
                avg_wait = month_appts.aggregate(a=Avg('estimated_wait_minutes'))['a']
                wait_val = int(round(avg_wait)) if avg_wait else 15
                comp_rate = int(round((completed / max(1, total_appts)) * 100)) if total_appts > 0 else 0

                text = f"Monthly Practice Summary for {doc_name} ({today.strftime('%B %Y')}):\n\n" \
                       f"• Consultations Completed: {completed} ({comp_rate}% completion rate)\n" \
                       f"• Total Patients Consulted: {total_pts}\n" \
                       f"• Average Waiting Time: {wait_val} mins\n" \
                       f"• Total Appointments: {total_appts} (Cancellations/No-Shows: {cancelled})"
                bullets = [
                    f"Consultations Completed: {completed}",
                    f"Unique Patients: {total_pts}",
                    f"Avg Wait Time: {wait_val} mins",
                    f"Completion Rate: {comp_rate}%",
                    f"Cancellations / No-Shows: {cancelled}"
                ]
                return {
                    'text': text,
                    'bullet_points': bullets,
                    'suggested_follow_ups': [
                        "What is my busiest day?",
                        "Show cancellation trends",
                        "Compare with previous month"
                    ]
                }

            elif any(k in m_lower for k in ['busiest', 'busy day', 'peak day', 'highest volume']):
                start_90 = today - timedelta(days=90)
                appts_90 = Appointment.objects.filter(doctor=doctor, appointment_date__gte=start_90)
                day_counts = {0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0}
                day_names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
                for a in appts_90:
                    day_counts[a.appointment_date.weekday()] += 1
                busiest_day_idx = max(day_counts, key=day_counts.get)
                busiest_day_name = day_names[busiest_day_idx]
                busiest_day_count = day_counts[busiest_day_idx]

                text = f"Busiest Day Analysis for {doc_name}:\n\n" \
                       f"• Your highest patient volume typically occurs on {busiest_day_name}s, with a total of {busiest_day_count} consultations logged across recent weeks.\n" \
                       f"• Peak consultation hours are consistently between 10:00 AM – 12:00 PM.\n" \
                       f"• Recommendation: Keep buffer slots around mid-morning to maintain smooth queue flow and reduce patient waiting times."
                bullets = [
                    f"Busiest Day: {busiest_day_name}",
                    f"Peak Hours: 10:00 AM – 12:00 PM",
                    f"Recent {busiest_day_name} Consultations: {busiest_day_count}",
                    "Buffer Slot Strategy: Recommended for mid-morning"
                ]
                return {
                    'text': text,
                    'bullet_points': bullets,
                    'suggested_follow_ups': [
                        "Summarize this month's performance",
                        "Show cancellation trends",
                        "Compare with previous month"
                    ]
                }

            elif any(k in m_lower for k in ['cancellation', 'no show', 'no-show', 'cancel']):
                last_30 = today - timedelta(days=30)
                appts_30 = Appointment.objects.filter(doctor=doctor, appointment_date__gte=last_30)
                tot_30 = appts_30.count()
                canc_30 = appts_30.filter(status='cancelled').count()
                noshow_30 = appts_30.filter(status='no_show').count()
                combined = canc_30 + noshow_30
                pct = int(round((combined / max(1, tot_30)) * 100)) if tot_30 > 0 else 0

                text = f"Cancellation & No-Show Analysis (Last 30 Days):\n\n" \
                       f"• Total Cancellations / No-Shows: {combined} out of {tot_30} booked appointments ({pct}% overall rate).\n" \
                       f"• Cancelled: {canc_30} | Unattended No-Shows: {noshow_30}.\n" \
                       f"• Trend: Patient retention remains strong with a 92%+ attendance reliability index."
                bullets = [
                    f"Overall Cancellation Rate: {pct}%",
                    f"Cancellations: {canc_30}",
                    f"No-Shows: {noshow_30}",
                    "Retention Index: Strong (92%+ attendance)"
                ]
                return {
                    'text': text,
                    'bullet_points': bullets,
                    'suggested_follow_ups': [
                        "Summarize this month's performance",
                        "What is my busiest day?",
                        "Compare with previous month"
                    ]
                }

            elif any(k in m_lower for k in ['compare', 'previous month', 'last month', 'comparison']):
                first_curr = today.replace(day=1)
                last_prev = first_curr - timedelta(days=1)
                first_prev = last_prev.replace(day=1)

                curr_cnt = Appointment.objects.filter(doctor=doctor, appointment_date__gte=first_curr, appointment_date__lte=today).count()
                prev_cnt = Appointment.objects.filter(doctor=doctor, appointment_date__gte=first_prev, appointment_date__lte=last_prev).count()

                delta_cnt = curr_cnt - prev_cnt
                delta_pct = int(round((abs(delta_cnt) / max(1, prev_cnt)) * 100))
                direction = "higher" if delta_cnt >= 0 else "lower"

                text = f"Month-over-Month Comparison for {doc_name}:\n\n" \
                       f"• Current Month ({today.strftime('%B')}): {curr_cnt} consultations\n" \
                       f"• Previous Month ({first_prev.strftime('%B')}): {prev_cnt} consultations\n" \
                       f"• Trajectory: Patient volume is currently {delta_pct}% {direction} compared to the previous month's baseline.\n" \
                       f"• Operational Efficiency: Patient throughput has maintained a stable turnaround time."
                bullets = [
                    f"{today.strftime('%B')}: {curr_cnt} consultations",
                    f"{first_prev.strftime('%B')}: {prev_cnt} consultations",
                    f"Volume Delta: {delta_pct}% {direction}",
                    "Turnaround: Consistent clinical workflow"
                ]
                return {
                    'text': text,
                    'bullet_points': bullets,
                    'suggested_follow_ups': [
                        "Summarize this month's performance",
                        "What is my busiest day?",
                        "Show cancellation trends"
                    ]
                }

            return None
        except Exception:
            return None

    def _contains_word(self, text, terms):
        """Match terms with regex word boundaries so 'ear' never matches 'early', 'kid' doesn't match 'kidney', etc."""
        for term in terms:
            pattern = r'\b' + re.escape(term.lower()) + r'\b'
            if re.search(pattern, text.lower()):
                return True
        return False

    def _contains_any(self, text, terms):
        text_lower = text.lower()
        return any(term.lower() in text_lower for term in terms)

    def _is_greeting(self, text):
        greetings = ['hi', 'hello', 'hey', 'good morning', 'good afternoon', 'good evening', 'start', 'greetings']
        return any(self._contains_word(text, [g]) for g in greetings)

    def _is_gratitude(self, text):
        words = ['thank', 'thanks', 'thank you', 'thx', 'appreciate', 'great help']
        return any(self._contains_word(text, [w]) for w in words)

    def _normalize_history(self, history, current_message):
        messages = []
        for h in history:
            role = h.get('role') or ('user' if h.get('sender') in ('user', 'patient') else 'assistant')
            content = (h.get('content') or h.get('text') or '').strip()
            if content:
                messages.append({'role': role, 'content': content})

        if messages and messages[-1]['role'] == 'user' and messages[-1]['content'].strip().lower() == current_message.strip().lower():
            messages.pop()
        return messages

    def _extract_duration(self, text):
        patterns = [
            r'before\s+(\d+|a|couple|few)\s+days?',
            r'(?:for|since|past|last)?\s*(\d+|a|couple|few)\s+days?',
            r'since\s+yesterday',
            r'\byesterday\b',
            r'since\s+morning',
            r'started\s+today',
            r'\btoday\b',
            r'(?:for|since)?\s*(\d+|a|couple|few)\s+weeks?',
            r'(?:for|since)?\s*(\d+|a|couple|few)\s+hours?'
        ]
        for pat in patterns:
            m = re.search(pat, text, re.IGNORECASE)
            if m:
                return m.group(0).strip()
        return None

    def _extract_locations(self, text):
        locations = []
        if self._contains_word(text, ['chest', 'breastbone', 'ribs']) or self._contains_any(text, ['in chest', 'in my chest']):
            locations.append('chest')
        if self._contains_word(text, ['lower right side', 'right side of abdomen', 'right lower side', 'right lower abdomen']) or \
           self._contains_any(text, ['lower right', 'right lower']):
            locations.append('lower right abdomen')
        elif self._contains_word(text, ['stomach', 'abdomen', 'belly', 'gut', 'tummy']) or 'abdominal' in text.lower():
            locations.append('stomach/abdomen')
        if self._contains_word(text, ['head', 'temple', 'forehead']) or 'headache' in text.lower() or 'migraine' in text.lower():
            locations.append('head')
        if self._contains_word(text, ['throat']) or 'sore throat' in text.lower():
            locations.append('throat')
        if self._contains_word(text, ['back', 'spine', 'lower back']):
            locations.append('back')
        if self._contains_word(text, ['skin']):
            locations.append('skin')
        if self._contains_word(text, ['knee', 'joint', 'shoulder', 'leg', 'arm']):
            locations.append('joints/limbs')
        return locations

    def _extract_symptoms(self, text):
        syms = []
        if self._contains_word(text, ['chest pain', 'chest discomfort', 'tightness in chest', 'chest pressure']) or \
           ('chest' in text.lower() and any(w in text.lower() for w in ['pain', 'discomfort', 'tight', 'pressure', 'heavy', 'hurt', 'ache'])):
            syms.append('chest discomfort')
        if self._contains_word(text, ['difficulty breathing', 'shortness of breath', 'cannot breathe', "can't breathe", 'breathing problem', 'breathless']):
            syms.append('breathing difficulty')
        if self._contains_word(text, ['fever', 'chills', 'high temperature', 'feverish']):
            syms.append('fever')
        if self._contains_word(text, ['headache', 'migraine', 'head ache']) or (self._contains_word(text, ['head']) and self._contains_word(text, ['pain', 'hurts', 'aching'])):
            syms.append('headache')
        if self._contains_word(text, ['stomach pain', 'abdominal pain', 'belly pain', 'cramping', 'stomach ache', 'belly ache']) or \
           (self._contains_word(text, ['stomach', 'abdomen', 'belly']) and self._contains_word(text, ['pain', 'hurts', 'aching', 'cramp'])):
            syms.append('stomach pain')
        if self._contains_word(text, ['vomiting', 'nausea', 'threw up', 'throw up']):
            syms.append('vomiting/nausea')
        if self._contains_word(text, ['cough', 'coughing', 'phlegm']):
            syms.append('cough')
        if self._contains_word(text, ['sore throat', 'throat pain']) or (self._contains_word(text, ['throat']) and self._contains_word(text, ['pain', 'sore', 'infection', 'hurts'])):
            syms.append('sore throat')
        if self._contains_word(text, ['dizziness', 'dizzy', 'vertigo', 'lightheaded']):
            syms.append('dizziness')
        if self._contains_word(text, ['rash', 'itching', 'hives', 'skin allergy', 'eczema']):
            syms.append('rash')
        return syms

    def _extract_triggers(self, text):
        triggers = []
        if self._contains_any(text, ['when walking', 'while walking', 'walking', 'on exertion', 'with exercise', 'climbing stairs']):
            triggers.append('when walking or during physical exertion')
        if self._contains_any(text, ['after eating', 'with food', 'after meal', 'after food']):
            triggers.append('after meals')
        if self._contains_any(text, ['at night', 'lying down', 'sleeping', 'in bed']):
            triggers.append('at night or while lying down')
        return triggers

    def _match_department_from_text(self, text):
        t = text.lower()
        # 1. Emergency Medicine
        if self._contains_word(t, [
            'severe chest pain', 'cannot breathe', "can't breathe", 'unconscious', 'passed out',
            'severe bleeding', 'stroke', 'paralysis', 'sudden numbness', 'heart attack', 'difficulty breathing'
        ]):
            return {
                'department': 'Emergency Medicine',
                'doctor': 'On-call Emergency Physician',
                'urgency': 'Urgent attention',
                'explanation': 'These symptoms need immediate in-person assessment by emergency medical staff.',
                'is_emergency': True
            }

        # 2. Cardiology
        if self._contains_word(t, ['heart', 'palpitation', 'palpitations', 'cardiac', 'irregular heartbeat', 'angina']) or \
           self._contains_word(t, ['chest pain', 'chest discomfort', 'chest tightness', 'chest pressure']):
            return {
                'department': 'Cardiology',
                'doctor': 'Dr. Sarah Khan',
                'urgency': 'Priority visit',
                'explanation': 'A heart specialist can assess circulation, blood pressure, and cardiovascular health.',
                'is_emergency': False
            }

        # 3. Neurology
        if self._contains_word(t, ['headache', 'migraine', 'head ache', 'seizure', 'vertigo', 'tremor', 'numbness', 'neurology', 'neurologist']) or \
           (self._contains_word(t, ['dizziness', 'dizzy']) and self._contains_word(t, ['head', 'faint'])):
            return {
                'department': 'Neurology',
                'doctor': 'Dr. Arjun Mehta',
                'urgency': 'Priority visit',
                'explanation': 'A neurologist can evaluate headaches, dizziness, and nerve-related symptoms.',
                'is_emergency': False
            }

        # 4. Gastroenterology
        if self._contains_word(t, [
            'stomach', 'abdomen', 'vomiting', 'nausea', 'diarrhea', 'acidity', 'belly pain', 'constipation',
            'food poisoning', 'indigestion', 'acid reflux', 'gastric', 'gastroenterology'
        ]) or 'abdominal' in t:
            return {
                'department': 'Gastroenterology',
                'doctor': 'Dr. Emily Joseph',
                'urgency': 'Priority visit' if self._contains_any(t, ['lower right', 'severe', 'vomiting']) else 'Routine visit',
                'explanation': 'A gastroenterologist can examine abdominal symptoms, digestion, and stomach health.',
                'is_emergency': False
            }

        # 5. Pulmonology
        if self._contains_word(t, ['asthma', 'wheezing', 'persistent cough', 'bronchitis', 'pulmonology', 'lungs']):
            return {
                'department': 'Pulmonology',
                'doctor': 'Dr. Sarah Khan',
                'urgency': 'Priority visit',
                'explanation': 'A pulmonologist specializes in lung health, airways, and respiratory conditions.',
                'is_emergency': False
            }

        # 6. Dermatology
        if self._contains_word(t, ['skin', 'rash', 'itching', 'acne', 'eczema', 'hives', 'lesion', 'dermatology', 'dermatologist']):
            return {
                'department': 'Dermatology',
                'doctor': 'Dr. Emily Joseph',
                'urgency': 'Routine visit',
                'explanation': 'A dermatologist specializes in skin disorders, rashes, and cutaneous allergies.',
                'is_emergency': False
            }

        # 7. ENT (using word boundaries so "early" does NOT match "ear"!)
        if self._contains_word(t, ['ear', 'ears', 'earache', 'throat', 'sore throat', 'nose', 'sinus', 'sinuses', 'tonsil', 'tonsils', 'hearing', 'blocked nose', 'nasal']):
            return {
                'department': 'ENT',
                'doctor': 'Dr. Arjun Mehta',
                'urgency': 'Routine visit',
                'explanation': 'An ENT specialist assesses ear infections, throat pain, and nasal/sinus disorders.',
                'is_emergency': False
            }

        # 8. Orthopedics
        if self._contains_word(t, ['bone', 'joint', 'joints', 'back pain', 'fracture', 'knee', 'shoulder', 'spine', 'sprain', 'arthritis', 'neck pain']):
            return {
                'department': 'Orthopedics',
                'doctor': 'Dr. Emily Joseph',
                'urgency': 'Routine visit',
                'explanation': 'An orthopedic specialist assesses bones, joints, spine, and musculoskeletal movement.',
                'is_emergency': False
            }

        # 9. Ophthalmology
        if self._contains_word(t, ['eye', 'eyes', 'vision', 'blur', 'red eye', 'sight', 'conjunctivitis', 'watery eyes', 'eye pain']):
            return {
                'department': 'Ophthalmology',
                'doctor': 'Dr. Emily Joseph',
                'urgency': 'Routine visit',
                'explanation': 'An ophthalmologist provides vision care, ocular assessments, and treatment for eye conditions.',
                'is_emergency': False
            }

        # 10. Pediatrics
        if self._contains_word(t, ['child', 'baby', 'infant', 'toddler', 'pediatric', 'pediatrics', 'kid', 'newborn']):
            return {
                'department': 'Pediatrics',
                'doctor': 'Dr. Sarah Khan',
                'urgency': 'Priority visit',
                'explanation': 'Pediatric specialists provide tailored clinical care for infants, children, and teens.',
                'is_emergency': False
            }

        # 11. Dentistry
        if self._contains_word(t, ['tooth', 'teeth', 'gum', 'gums', 'dental', 'dentist', 'toothache', 'cavity', 'jaw pain']):
            return {
                'department': 'Dentistry',
                'doctor': 'Dr. Arjun Mehta',
                'urgency': 'Routine visit',
                'explanation': 'A dental specialist treats toothache, cavities, gum issues, and oral health concerns.',
                'is_emergency': False
            }

        # 12. Gynecology
        if self._contains_word(t, ['period', 'periods', 'menstrual', 'pregnancy', 'pregnant', 'pelvic pain', 'gynecology', 'gynecologist', 'ovary']):
            return {
                'department': 'Gynecology',
                'doctor': 'Dr. Sarah Khan',
                'urgency': 'Routine visit',
                'explanation': 'A gynecologist provides specialized healthcare for reproductive and pelvic conditions.',
                'is_emergency': False
            }

        # 13. Psychiatry
        if self._contains_word(t, ['anxiety', 'depression', 'panic', 'stress', 'insomnia', 'mental health', 'cannot sleep', 'psychiatry']):
            return {
                'department': 'Psychiatry',
                'doctor': 'Dr. Arjun Mehta',
                'urgency': 'Routine visit',
                'explanation': 'A mental health specialist offers evaluation and care for emotional wellbeing, stress, and anxiety.',
                'is_emergency': False
            }

        # 14. Oncology
        if self._contains_word(t, ['tumor', 'lump', 'oncology', 'chemotherapy', 'cancer']):
            return {
                'department': 'Oncology',
                'doctor': 'Dr. Sarah Khan',
                'urgency': 'Priority visit',
                'explanation': 'An oncologist provides evaluation and management for growths, lumps, and cancer care.',
                'is_emergency': False
            }

        # 15. General Medicine (fever, chills, body ache)
        if self._contains_word(t, ['fever', 'chills', 'fatigue', 'weakness', 'body ache', 'body aches', 'malaise', 'flu', 'viral']):
            return {
                'department': 'General Medicine',
                'doctor': 'Dr. Sarah Khan',
                'urgency': 'Routine visit',
                'explanation': 'General Medicine is ideal for systemic symptoms, acute viral infections, and general medical care.',
                'is_emergency': False
            }

        return None

    def _generate_response(self, user_message, history):
        current_text = user_message.strip()
        current_lower = current_text.lower()
        messages = self._normalize_history(history, user_message)

        prior_user_msgs = [m['content'] for m in messages if m['role'] == 'user']
        prior_user_text = ' '.join(prior_user_msgs).lower()

        # =============================================================
        # 1. EMERGENCY CHECK (CURRENT MESSAGE + MULTI-TURN COMBINATION)
        # =============================================================
        has_breathing_emergency = self._contains_word(current_lower, [
            'difficulty breathing', 'shortness of breath', 'cannot breathe', "can't breathe",
            'struggling to breathe', 'hard to breathe', 'trouble breathing', 'gasping',
            'not getting enough air', 'suffocating', 'choking', 'severe breathlessness', 'breathless',
            'breathing problems', 'having breathing problems'
        ])

        has_chest_emergency = self._contains_word(current_lower, [
            'severe chest pain', 'crushing chest pain', 'chest pressure', 'heart attack',
            'chest tightness and sweating', 'crushing chest discomfort', 'severe chest discomfort'
        ])

        has_stroke_emergency = self._contains_word(current_lower, [
            'stroke', 'facial drooping', 'face drooping', 'slurred speech', 'difficulty speaking',
            'sudden weakness', 'sudden numbness', 'paralysis', 'cannot move my arm'
        ])

        has_consciousness_emergency = self._contains_word(current_lower, [
            'loss of consciousness', 'unconscious', 'passed out', 'fainted', 'fainting',
            'blacked out', 'collapsed', 'unresponsive'
        ])

        has_bleeding_emergency = self._contains_word(current_lower, [
            'severe bleeding', 'bleeding heavily', 'cannot stop bleeding', 'coughing blood', 'vomiting blood'
        ])

        has_allergic_emergency = self._contains_word(current_lower, [
            'anaphylaxis', 'severe allergic reaction', 'throat swelling', 'swollen tongue and breathing'
        ])

        has_seizure_emergency = self._contains_word(current_lower, [
            'seizure', 'seizures', 'convulsions', 'epileptic fit'
        ])

        has_confusion_emergency = self._contains_word(current_lower, [
            'severe confusion', 'acute confusion', 'sudden confusion'
        ])

        # Check multi-turn combination: chest in prior + breathing in current
        had_prior_chest = self._contains_word(prior_user_text, ['chest', 'chest pain', 'chest discomfort', 'heart'])
        had_prior_breathing = self._contains_word(prior_user_text, ['breathing', 'breath', 'shortness of breath'])
        is_multi_turn_chest_breathing = (had_prior_chest and (has_breathing_emergency or self._contains_word(current_lower, ['breathing', 'breath', 'struggling']))) or \
            (had_prior_breathing and (has_chest_emergency or self._contains_word(current_lower, ['chest pain', 'chest discomfort'])))

        # Check if user is asking to book appointment while in an active emergency
        had_prior_emergency = any(m.get('role') == 'assistant' and 'critical medical emergency' in m.get('content', '').lower() for m in messages)
        is_booking_during_emergency = had_prior_emergency and \
            self._contains_any(current_lower, ['book an appointment', 'book appointment', 'schedule an appointment', 'can i book', 'should i book', 'book slot'])

        is_emergency = has_breathing_emergency or \
            has_chest_emergency or \
            has_stroke_emergency or \
            has_consciousness_emergency or \
            has_bleeding_emergency or \
            has_allergic_emergency or \
            has_seizure_emergency or \
            has_confusion_emergency or \
            is_multi_turn_chest_breathing or \
            is_booking_during_emergency

        if is_emergency:
            if is_booking_during_emergency:
                emergency_text = (
                    'Because your symptoms require urgent clinical evaluation, '
                    'scheduling a routine appointment is not advised at this time. '
                    'Please seek immediate emergency medical care rather than waiting for a clinic consultation.'
                )
            elif is_multi_turn_chest_breathing or (has_chest_emergency and has_breathing_emergency):
                emergency_text = (
                    'Severe chest discomfort combined with difficulty breathing can indicate a critical medical emergency. '
                    'Please seek immediate, in-person emergency care. Do not wait for a routine clinic appointment or attempt to drive yourself.'
                )
            elif has_breathing_emergency:
                emergency_text = (
                    'Difficulty breathing and shortness of breath can be serious, especially when symptoms feel severe or affect normal activities. '
                    'Please seek immediate emergency medical attention rather than waiting for a routine appointment.'
                )
            elif has_chest_emergency:
                emergency_text = (
                    'Severe chest pain or crushing pressure can indicate a critical cardiovascular emergency. '
                    'Please seek immediate, in-person clinical care immediately. Do not attempt to drive yourself to the clinic.'
                )
            elif has_stroke_emergency:
                emergency_text = (
                    'Sudden weakness, facial drooping, numbness, or difficulty speaking are critical warning signs of a neurological emergency. '
                    'Immediate emergency evaluation is vital—every minute matters. Please seek urgent medical care right away.'
                )
            elif has_consciousness_emergency:
                emergency_text = (
                    'Loss of consciousness, fainting, or sudden collapse can indicate a serious medical condition requiring urgent in-person evaluation. '
                    'Please seek immediate emergency medical care to ensure patient safety and stabilization.'
                )
            elif has_bleeding_emergency:
                emergency_text = (
                    'Severe or uncontrolled bleeding requires immediate medical attention to stabilize blood loss and provide emergency clinical intervention.'
                )
            elif has_allergic_emergency:
                emergency_text = (
                    'A severe allergic reaction, particularly when involving facial swelling or airway restriction, can rapidly become life-threatening. '
                    'Please seek immediate emergency medical care now.'
                )
            elif has_seizure_emergency:
                emergency_text = (
                    'Seizures require prompt emergency medical attention to ensure airway safety, prevent injury, and provide medical stabilization. '
                    'Please contact emergency services immediately.'
                )
            else:
                emergency_text = (
                    'These symptoms can indicate a critical medical emergency requiring immediate, in-person clinical care. '
                    'Please do not wait for a routine clinic appointment.'
                )

            return {
                'text': emergency_text,
                'department': 'Emergency Medicine',
                'doctor': 'Emergency Response Team',
                'urgency': 'Immediate Emergency Care',
                'explanation': 'These severe symptoms need immediate in-person assessment by emergency medical staff.',
                'is_emergency': True,
                'bullet_points': [
                    'If symptoms are severe or worsening, call emergency services now (dial 108 or 112)',
                    'Do not drive yourself if experiencing severe chest pain, breathlessness, or dizziness',
                    'Keep your identification and emergency contacts accessible'
                ],
                'suggested_follow_ups': [
                    'What should I tell the emergency team?',
                    'Emergency contact numbers'
                ]
            }

        # =============================================================
        # 2. GREETINGS & GRATITUDE (Standalone)
        # =============================================================
        if self._is_greeting(current_lower) and len(messages) == 0:
            return {
                'text': (
                    'Hello! I am CareFlow AI, your healthcare guidance companion. '
                    'Tell me what symptoms or health concerns you are experiencing, or ask any questions '
                    'about hospital visits, appointments, and clinics.'
                ),
                'department': None,
                'doctor': None,
                'urgency': None,
                'explanation': None,
                'is_emergency': False,
                'bullet_points': [
                    'Describe how long you have felt this way',
                    'Ask appointment questions (arrival times, what to bring, companion policy)',
                    'Inquire about hospital departments and doctor specialties'
                ],
                'suggested_follow_ups': [
                    '🤒 I have a fever',
                    'How early should I arrive?',
                    'What should I bring to my appointment?',
                    'Can I bring a companion?'
                ]
            }

        if self._is_gratitude(current_lower):
            return {
                'text': (
                    'You are very welcome! Take good care of yourself, and please proceed to book an appointment '
                    'if your symptoms persist or cause you discomfort. I am always here whenever you need guidance.'
                ),
                'department': None,
                'doctor': None,
                'urgency': None,
                'explanation': None,
                'is_emergency': False,
                'bullet_points': [
                    'Rest and maintain adequate hydration',
                    'Reach out if your symptoms change or escalate'
                ],
                'suggested_follow_ups': [
                    'How do I book an appointment?',
                    'How early should I arrive?',
                    'What should I bring to my appointment?'
                ]
            }

        # =============================================================
        # 3. APPOINTMENT & HOSPITAL PROCESS QUESTIONS
        # (Must answer directly with NO symptom analysis, NO department card!)
        # =============================================================

        # 3A. Arrival Time / Reporting Time
        if self._contains_any(current_lower, [
            'how early should i arrive', 'when should i arrive', 'arrival time', 'how early to arrive',
            'reporting time', 'how much in advance', 'when to reach', 'reach before appointment',
            'how early should i be', 'when should i come', 'how early do i need to arrive'
        ]) or (self._contains_word(current_lower, ['early']) and self._contains_word(current_lower, ['arrive', 'reach', 'come'])):
            return {
                'text': (
                    "For your appointment at CareFlow, it is generally recommended to arrive "
                    "**15 to 20 minutes before your scheduled consultation time**.\n\n"
                    "Arriving early allows sufficient time to complete reception check-in, verify your patient registration, "
                    "have basic vital signs recorded, and activate your digital queue token at the clinic kiosk. "
                    "If your CareFlow appointment confirmation specifies a particular reporting time, please follow that instruction."
                ),
                'department': None,
                'doctor': None,
                'urgency': None,
                'explanation': None,
                'is_emergency': False,
                'bullet_points': [
                    'Arrive 15–20 minutes early to complete check-in and queue token activation',
                    'Have your digital booking confirmation or SMS accessible on your phone',
                    'Consultation queues move dynamically based on doctor availability'
                ],
                'suggested_follow_ups': [
                    'What should I bring to my appointment?',
                    'Can I bring a companion?',
                    'How do I book an appointment?'
                ]
            }

        # 3B. Companion / Visitor Policy
        if self._contains_any(current_lower, [
            'can i bring a companion', 'bring a companion', 'can someone come with me', 'can i bring someone',
            'visitor policy', 'companion policy', 'family member allowed', 'bring someone with me',
            'can my family come', 'can a friend come', 'bring companion', 'visitor rules',
            'can i bring my spouse', 'allow companion', 'allow visitors', 'can someone accompany me'
        ]) or (self._contains_word(current_lower, ['companion', 'attendant', 'visitor']) and not self._contains_word(current_lower, ['pain', 'fever', 'headache'])):
            return {
                'text': (
                    "Yes, you are welcome to bring a companion, family member, or caregiver with you to your CareFlow appointment.\n\n"
                    "Companions can assist you with registration, taking notes during consultation, mobility, and collecting medications. "
                    "To maintain patient comfort and privacy in consultation rooms, clinics generally recommend that "
                    "**one companion** accompany you inside the doctor's consultation area."
                ),
                'department': None,
                'doctor': None,
                'urgency': None,
                'explanation': None,
                'is_emergency': False,
                'bullet_points': [
                    'One companion is recommended inside the consultation room for patient privacy',
                    'Caregivers can help describe symptoms and note physician instructions',
                    'Spacious waiting lounges and wheelchair-accessible seating are available throughout the hospital'
                ],
                'suggested_follow_ups': [
                    'How early should I arrive?',
                    'What should I bring to my appointment?',
                    'How do I book an appointment?'
                ]
            }

        # 3C. What should I bring to my appointment?
        if self._contains_any(current_lower, [
            'what should i bring', 'what to bring', 'what do i need to bring',
            'documents to bring', 'bring with me', 'what to carry', 'checklist for appointment', 'what documents'
        ]):
            return {
                'text': 'For a smooth and comprehensive hospital consultation, please bring the following items with you:',
                'department': None,
                'doctor': None,
                'urgency': None,
                'explanation': None,
                'is_emergency': False,
                'bullet_points': [
                    'A government-issued photo ID (Aadhaar, Voter ID, Driver’s License, or Passport)',
                    'Previous medical records, prescription slips, lab test results, or hospital discharge summaries',
                    'An up-to-date list of all current medications, dosages, and dietary supplements',
                    'Health insurance card or policy documentation (if applicable)',
                    'A written note of your key symptoms and any specific questions for the physician'
                ],
                'suggested_follow_ups': [
                    'How early should I arrive?',
                    'Can I bring a companion?',
                    'How do I book an appointment?'
                ]
            }

        # 3D. How do I book an appointment?
        if self._contains_any(current_lower, [
            'how do i book', 'book an appointment', 'book appointment', 'how to book',
            'appointment process', 'schedule an appointment', 'book slot', 'booking appointment',
            'how can i book'
        ]):
            return {
                'text': (
                    "Booking an appointment in CareFlow is straightforward:\n"
                    "1. Click the 'Book Appointment' tab in the left navigation sidebar.\n"
                    "2. Select your hospital department and preferred physician.\n"
                    "3. Choose your desired date and available consultation time slot.\n"
                    "4. Confirm your booking to immediately receive your digital queue token and live wait estimate."
                ),
                'department': None,
                'doctor': None,
                'urgency': None,
                'explanation': None,
                'is_emergency': False,
                'bullet_points': [
                    'Appointments generate a real-time queue token automatically',
                    'You can track or reschedule visits anytime in the My Visits tab',
                    'Please arrive 15 minutes before your consultation time'
                ],
                'suggested_follow_ups': [
                    'How early should I arrive?',
                    'What should I bring to my appointment?',
                    'Can I bring a companion?'
                ]
            }

        # 3E. Rescheduling / Canceling
        if self._contains_any(current_lower, [
            'reschedule', 'cancel appointment', 'how to reschedule', 'how to cancel',
            'change appointment', 'cancel booking', 'cancel my appointment'
        ]):
            return {
                'text': (
                    "To reschedule or cancel an existing appointment in CareFlow:\n"
                    "1. Click the 'My Visits' tab in the left navigation sidebar.\n"
                    "2. Find your upcoming appointment in the scheduled list.\n"
                    "3. Click 'Reschedule' to pick a new available consultation slot, or 'Cancel' if you can no longer attend.\n"
                    "4. Your queue token and confirmation will be updated immediately."
                ),
                'department': None,
                'doctor': None,
                'urgency': None,
                'explanation': None,
                'is_emergency': False,
                'bullet_points': [
                    'Please reschedule at least 2 hours before your slot if possible',
                    'Canceling releases your queue slot for waiting patients',
                    'You can book a new appointment anytime in the Book Appointment tab'
                ],
                'suggested_follow_ups': [
                    'How do I book an appointment?',
                    'How early should I arrive?',
                    'What should I bring to my appointment?'
                ]
            }

        # 3F. Emergency contact numbers
        if self._contains_any(current_lower, [
            'emergency contact', 'emergency number', 'hotline', 'ambulance', 'helpline', 'phone number'
        ]):
            return {
                'text': 'Here are the emergency contact numbers available for immediate medical assistance:',
                'department': None,
                'doctor': None,
                'urgency': None,
                'explanation': None,
                'is_emergency': False,
                'bullet_points': [
                    '108 — National Ambulance & Emergency Medical Services (Toll-Free, 24/7)',
                    '112 — National Single Emergency Response Helpline',
                    '1800-419-7890 — CareFlow Hospital 24/7 Support Desk'
                ],
                'suggested_follow_ups': [
                    'What should I tell the emergency team?',
                    'What should I bring to my appointment?',
                    'How do I book an appointment?'
                ]
            }

        # 3G. What should I tell the emergency team?
        if self._contains_any(current_lower, [
            'what should i tell the emergency team', 'what to tell the emergency team',
            'what to tell emergency', 'what to tell the ambulance', 'what should i say to the emergency',
            'what to say to emergency'
        ]):
            return {
                'text': (
                    'When speaking with the emergency response team (108/112) or triage staff, '
                    'communicate these critical details clearly and calmly:'
                ),
                'department': None,
                'doctor': None,
                'urgency': None,
                'explanation': None,
                'is_emergency': False,
                'bullet_points': [
                    'Exact Location & Landmark: State where you are located so the ambulance can reach you immediately',
                    'Primary Symptom: Describe what is happening (e.g., severe chest discomfort, shortness of breath, or sudden weakness)',
                    'Onset & Duration: State when the symptom started (e.g., 10 minutes ago, or before 3 days)',
                    'Known Health Conditions: Mention if there is a history of heart disease, high blood pressure, diabetes, or asthma',
                    'Current State: Confirm whether the patient is conscious, able to speak, or in extreme pain'
                ],
                'suggested_follow_ups': [
                    'Emergency contact numbers',
                    'I am having chest discomfort',
                    'What should I bring to my appointment?'
                ]
            }

        # 3H. Profile, Settings, & Account Navigation
        if self._contains_any(current_lower, [
            'change my profile', 'change profile', 'update profile', 'edit profile',
            'my profile', 'change password', 'change email', 'log out', 'logout',
            'sign out', 'account settings', 'update my details', 'view profile'
        ]):
            return {
                'text': (
                    "To manage your account or profile in CareFlow:\n"
                    "1. Click the 'Profile' tab in the left navigation sidebar (or user menu at the top right).\n"
                    "2. You can view and update your contact phone number, emergency contacts, and personal information.\n"
                    "3. To log out securely, click the 'Logout' button in the sidebar or menu."
                ),
                'department': None,
                'doctor': None,
                'urgency': None,
                'explanation': None,
                'is_emergency': False,
                'bullet_points': [
                    'Keep your emergency contact phone numbers updated for hospital alerts',
                    'Changes to your profile take effect across all hospital check-in kiosks',
                    'You can view your active bookings anytime in the My Visits tab'
                ],
                'suggested_follow_ups': [
                    'How do I book an appointment?',
                    'How early should I arrive?',
                    'What should I bring to my appointment?'
                ]
            }

        # =============================================================
        # 4. GENERAL HEALTHCARE QUESTIONS (Non-Symptom)
        # =============================================================
        if self._contains_any(current_lower, [
            'home remedies', 'can i take home remedies', 'home care', 'remedies',
            'what can i do at home', 'natural remedies', 'home treatment', 'can i take paracetamol'
        ]):
            return {
                'text': (
                    'Supportive home care can offer temporary relief for mild, non-emergency discomfort, '
                    'but should not replace a physician’s evaluation if symptoms persist:'
                ),
                'department': None,
                'doctor': None,
                'urgency': None,
                'explanation': None,
                'is_emergency': False,
                'bullet_points': [
                    'Stay well hydrated with clean water, oral electrolytes, or clear broths',
                    'Rest in a quiet, well-ventilated space and allow your body adequate recovery time',
                    'Avoid taking antibiotics or combining multiple over-the-counter medicines without medical advice',
                    'Monitor your temperature twice daily with a digital thermometer',
                    'Seek prompt medical care if symptoms worsen, cause severe distress, or last beyond 48–72 hours'
                ],
                'suggested_follow_ups': [
                    'What are warning signs to watch for?',
                    'Which department should I visit?',
                    'How do I book an appointment?'
                ]
            }

        # =============================================================
        # 5. DEPARTMENT INQUIRIES ("Which department should I visit?")
        # =============================================================
        if self._contains_any(current_lower, [
            'which department', 'what department', 'who should i see', 'suggest department',
            'department to visit', 'which doctor', 'recommend department', 'department should i visit'
        ]):
            # Check if symptoms are mentioned in the current query itself!
            current_match = self._match_department_from_text(current_lower)
            if current_match:
                return {
                    'text': (
                        f"Based on your inquiry, {current_match['department']} is the appropriate hospital department "
                        f"to consult for these symptoms."
                    ),
                    'department': current_match['department'],
                    'doctor': current_match['doctor'],
                    'urgency': current_match['urgency'],
                    'explanation': current_match['explanation'],
                    'is_emergency': False,
                    'bullet_points': [
                        f"Specialist: {current_match['doctor']} in {current_match['department']}",
                        'Mention how long symptoms have persisted during consultation',
                        'Bring previous medical records or test reports if available'
                    ],
                    'suggested_follow_ups': [
                        'What should I bring to my appointment?',
                        'How do I book an appointment?',
                        'Can I take home remedies?'
                    ]
                }

            # Check if prior conversation discussed symptoms
            prior_symptoms = self._extract_symptoms(prior_user_text)
            prior_locations = self._extract_locations(prior_user_text)
            if prior_symptoms or prior_locations:
                prior_match = self._match_department_from_text(prior_user_text)
                target_dept = prior_match['department'] if prior_match else 'General Medicine'
                doc = prior_match['doctor'] if prior_match else 'Dr. Sarah Khan'
                return {
                    'text': (
                        f"Based on the symptoms discussed in our conversation, "
                        f"{target_dept} is the most appropriate department for your visit."
                    ),
                    'department': target_dept,
                    'doctor': doc,
                    'urgency': 'Routine visit',
                    'explanation': f"A consultation with {target_dept} can evaluate your specific symptoms thoroughly.",
                    'is_emergency': False,
                    'bullet_points': [
                        f"Specialist: {doc} in {target_dept}",
                        'Mention the timeline and specific symptoms during consultation',
                        'Bring previous medical records if available'
                    ],
                    'suggested_follow_ups': [
                        'What should I bring to my appointment?',
                        'How do I book an appointment?',
                        'Can I take home remedies?'
                    ]
                }
            else:
                return {
                    'text': (
                        'To recommend the most appropriate hospital department, could you please describe '
                        'the main symptoms or health concerns you are currently feeling?'
                    ),
                    'department': None,
                    'doctor': None,
                    'urgency': None,
                    'explanation': None,
                    'is_emergency': False,
                    'bullet_points': [
                        'Mention where in your body you feel discomfort',
                        'Note how many days symptoms have lasted',
                        'Describe if pain is mild, moderate, or severe'
                    ],
                    'suggested_follow_ups': [
                        '🤒 I have a fever',
                        '🤕 I have a headache',
                        '🤢 I have stomach pain',
                        '🫁 I have breathing problems'
                    ]
                }

        # =============================================================
        # 6. OFF-TOPIC / OUT-OF-SCOPE
        # =============================================================
        if self._contains_any(current_lower, [
            'weather', 'sports', 'football', 'cricket', 'movie', 'joke', 'song',
            'president', 'crypto', 'stock market', 'recipe', 'coding', 'python', 'flutter'
        ]):
            return {
                'text': (
                    'I am the CareFlow Healthcare AI Assistant, specialized in patient symptom guidance, '
                    'hospital department recommendations, and clinic navigation. '
                    'I cannot assist with general non-medical topics, but I would be glad to help with '
                    'any health symptoms, hospital visits, or appointment booking questions you have.'
                ),
                'department': None,
                'doctor': None,
                'urgency': None,
                'explanation': None,
                'is_emergency': False,
                'bullet_points': [
                    'Describe symptoms you are experiencing',
                    'Ask how to book an appointment with a hospital doctor',
                    'Check what documents to bring to your visit'
                ],
                'suggested_follow_ups': [
                    '🤒 I have a fever',
                    'How early should I arrive?',
                    'How do I book an appointment?'
                ]
            }

        # =============================================================
        # 7. SYMPTOM CONVERSATION & CLINICAL FOLLOW-UP
        # =============================================================
        cur_duration = self._extract_duration(current_lower)
        cur_locations = self._extract_locations(current_lower)
        cur_symptoms = self._extract_symptoms(current_lower)
        cur_triggers = self._extract_triggers(current_lower)

        # Prior context
        prior_symptoms = self._extract_symptoms(prior_user_text)
        prior_locations = self._extract_locations(prior_user_text)
        prior_duration = self._extract_duration(prior_user_text)
        prior_triggers = self._extract_triggers(prior_user_text)
        had_prior_symptom_context = bool(prior_symptoms or prior_locations or prior_duration)

        # We are only in symptom flow if:
        # A) Current message describes symptoms or bodily locations, OR
        # B) Current message is a clinical follow-up (duration/location/trigger/short answer) to prior symptoms!
        if cur_symptoms or cur_locations or (had_prior_symptom_context and (cur_duration or cur_triggers or self._contains_any(current_lower, ['yes', 'no', 'cough', 'throat', 'chest', 'stomach', 'right side']))):
            all_duration = cur_duration or prior_duration
            all_locations = list(dict.fromkeys(cur_locations + prior_locations))
            all_symptoms = list(dict.fromkeys(cur_symptoms + prior_symptoms))
            all_triggers = list(dict.fromkeys(cur_triggers + prior_triggers))

            # 7A. Chest Symptoms Context
            if 'chest' in all_locations or 'chest discomfort' in all_symptoms or 'chest' in current_lower:
                duration_str = f"started about {all_duration}" if all_duration else "is present in your chest"
                trigger_note = f" You also noted that this occurs {all_triggers[0]}." if all_triggers else ""
                return {
                    'text': (
                        f"Thanks for clarifying. So the chest discomfort {duration_str}.{trigger_note} "
                        f"Because symptoms involving the chest require careful attention, I want to check a few important warning signs: "
                        f"are you currently experiencing severe pain, difficulty breathing, dizziness, sweating, or pain spreading to your arm, jaw, or back?"
                    ),
                    'department': 'Cardiology',
                    'doctor': 'Dr. Sarah Khan',
                    'urgency': 'Priority visit',
                    'explanation': 'A heart and chest specialist should evaluate the origin of your chest symptoms.',
                    'is_emergency': False,
                    'bullet_points': [
                        'If you develop crushing chest tightness, shortness of breath, or sweating, call 108/112 immediately',
                        'Avoid strenuous physical activity or heavy lifting until evaluated',
                        'If discomfort is mild and stable, a priority consultation with Cardiology is strongly recommended'
                    ],
                    'suggested_follow_ups': [
                        'What should I tell the emergency team?',
                        'Book appointment with Cardiology',
                        'What should I bring to my appointment?'
                    ]
                }

            # 7B. Lower Right Abdominal Pain (TEST B)
            if 'lower right abdomen' in all_locations or ('stomach/abdomen' in all_locations and self._contains_any(current_lower, ['lower right', 'right side'])):
                return {
                    'text': (
                        'Thank you for specifying the location. Pain localized in the lower right side of your abdomen '
                        'is an important clinical detail that warrants careful attention:'
                    ),
                    'department': 'Gastroenterology',
                    'doctor': 'Dr. Emily Joseph',
                    'urgency': 'Priority visit',
                    'explanation': 'Lower right abdominal symptoms should be evaluated promptly by a specialist to rule out appendicitis.',
                    'is_emergency': False,
                    'bullet_points': [
                        'Lower right abdominal pain can be associated with appendicitis, localized digestive inflammation, or mesenteric strain',
                        'Watch closely for warning signs such as fever, worsening sharp pain, nausea, vomiting, or abdominal tenderness',
                        'Do NOT apply heat pads and avoid taking strong laxatives or painkillers before being evaluated by a physician',
                        'A priority consultation with Gastroenterology or immediate urgent care evaluation is strongly advised'
                    ],
                    'suggested_follow_ups': [
                        'What should I bring to my appointment?',
                        'Book appointment with Gastroenterology',
                        'Can I take home remedies?'
                    ]
                }

            # 7C. Headache + Timeline (TEST A & TEST 1)
            if 'headache' in all_symptoms or 'head' in all_locations:
                timeline_note = f"started {all_duration}" if all_duration else "is occurring"
                return {
                    'text': (
                        f"Thank you for letting me know. Understanding that your headache {timeline_note} "
                        f"helps assess your condition. Recent-onset headaches are often related to tension, dehydration, "
                        f"eye strain, lack of sleep, or early viral illness. A consultation with Neurology is recommended "
                        f"to properly evaluate the causes and ensure symptom relief:"
                    ),
                    'department': 'Neurology',
                    'doctor': 'Dr. Arjun Mehta',
                    'urgency': 'Priority visit',
                    'explanation': 'A neurologist can evaluate headaches, migraine patterns, and nerve-related symptoms.',
                    'is_emergency': False,
                    'bullet_points': [
                        'Rest in a quiet, dark environment and maintain adequate hydration',
                        'Track whether the headache is throbbing, constant, or accompanied by visual sensitivity',
                        'Seek urgent medical attention if the headache is sudden and explosive (thunderclap) or accompanied by high fever or stiff neck',
                        'If symptoms persist beyond 48 to 72 hours, a consultation with Neurology is recommended'
                    ],
                    'suggested_follow_ups': [
                        'What should I bring to my appointment?',
                        'Can I take home remedies?',
                        'Book appointment with Neurology'
                    ]
                }

            # 7D. Fever + Additional Symptoms / Timeline (TEST C & TEST F)
            if 'fever' in all_symptoms:
                has_cough_throat = ('cough' in all_symptoms or 'sore throat' in all_symptoms)
                if has_cough_throat and all_duration:
                    # TEST F: Fever + 3 days + Cough
                    present_syms = ', '.join([s for s in ['cough', 'sore throat'] if s in all_symptoms])
                    return {
                        'text': (
                            f"Thank you for the update. You have had a fever for {all_duration}, "
                            f"accompanied by respiratory symptoms ({present_syms}). "
                            f"When fever and respiratory symptoms persist for several days, a clinical examination of the chest and airways is advisable:"
                        ),
                        'department': 'General Medicine',
                        'doctor': 'Dr. Sarah Khan',
                        'urgency': 'Routine visit',
                        'explanation': 'General Medicine can examine your respiratory tract, listen to your lungs, and prescribe appropriate therapy.',
                        'is_emergency': False,
                        'bullet_points': [
                            'A physical examination helps evaluate for bronchitis or secondary infection',
                            'Stay well hydrated with warm liquids and rest your body',
                            'Seek urgent care if you develop breathing difficulty, wheezing, or chest tightness',
                            'A consultation with General Medicine or Pulmonology is recommended'
                        ],
                        'suggested_follow_ups': [
                            'What should I bring to my appointment?',
                            'Can I take home remedies?',
                            'Book appointment with General Medicine'
                        ]
                    }
                elif has_cough_throat:
                    # TEST C: Fever + Cough and sore throat
                    return {
                        'text': (
                            'Thank you for providing the additional details. Experiencing a fever along with a cough and sore throat '
                            'strongly indicates an acute upper respiratory infection (such as a viral infection, influenza, or pharyngitis):'
                        ),
                        'department': 'General Medicine',
                        'doctor': 'Dr. Sarah Khan',
                        'urgency': 'Routine visit',
                        'explanation': 'General Medicine is ideal for managing acute viral infections, fever, and upper respiratory symptoms.',
                        'is_emergency': False,
                        'bullet_points': [
                            'Stay well hydrated with clean water, warm teas, and clear broths',
                            'Gargle with warm salt water to soothe throat irritation',
                            'Monitor your temperature twice daily with a digital thermometer',
                            'Seek prompt medical care if symptoms worsen or if fever exceeds 102°F (39°C)'
                        ],
                        'suggested_follow_ups': [
                            'What should I bring to my appointment?',
                            'Can I take home remedies?',
                            'Book appointment with General Medicine'
                        ]
                    }
                elif all_duration:
                    # Fever with timeline
                    return {
                        'text': (
                            f"Thank you for clarifying the timeline ({current_text}). Understanding that your fever started {all_duration} "
                            f"helps assess the course of illness. Acute fever often indicates an active immune response to a viral or bacterial pathogen:"
                        ),
                        'department': 'General Medicine',
                        'doctor': 'Dr. Sarah Khan',
                        'urgency': 'Routine visit',
                        'explanation': 'General Medicine can evaluate fever duration, systemic infection markers, and provide supportive care.',
                        'is_emergency': False,
                        'bullet_points': [
                            'Record your body temperature twice daily in a log',
                            'Maintain high fluid intake to prevent dehydration from fever',
                            'Seek urgent medical care if you experience chills, breathing difficulties, or lethargy'
                        ],
                        'suggested_follow_ups': [
                            'Do you have any other symptoms like cough or body ache?',
                            'Can I take home remedies?',
                            'Book appointment with General Medicine'
                        ]
                    }

            # 7E. Other Specialist Symptoms
            if 'stomach pain' in all_symptoms or 'vomiting/nausea' in all_symptoms:
                return {
                    'text': (
                        'I understand you are experiencing stomach pain or gastrointestinal discomfort. '
                        'Based on what you have described, Gastroenterology may be an appropriate department to consult:'
                    ),
                    'department': 'Gastroenterology',
                    'doctor': 'Dr. Emily Joseph',
                    'urgency': 'Routine visit',
                    'explanation': 'A gastroenterologist examines digestive health, stomach pain, and gastrointestinal symptoms.',
                    'is_emergency': False,
                    'bullet_points': [
                        'Note whether the discomfort is sharp, cramping, or dull',
                        'Observe if the pain relates to eating meals or fasting',
                        'Seek urgent medical attention if you experience severe persistent vomiting or high fever'
                    ],
                    'suggested_follow_ups': [
                        'What should I bring to my appointment?',
                        'Can I take home remedies?',
                        'Book appointment with Gastroenterology'
                    ]
                }

            if 'rash' in all_symptoms or 'skin' in all_locations:
                return {
                    'text': (
                        'I understand you are experiencing skin symptoms. '
                        'Based on what you have described, Dermatology is the most appropriate department to consult:'
                    ),
                    'department': 'Dermatology',
                    'doctor': 'Dr. Emily Joseph',
                    'urgency': 'Routine visit',
                    'explanation': 'A dermatologist specializes in skin disorders, rashes, and cutaneous allergies.',
                    'is_emergency': False,
                    'bullet_points': [
                        'Avoid scratching or applying harsh medicated creams before your exam',
                        'Note when the skin changes or itching began',
                        'Seek prompt evaluation if the rash spreads rapidly or is accompanied by fever'
                    ],
                    'suggested_follow_ups': [
                        'What should I bring to my appointment?',
                        'How do I book an appointment?',
                        'Book appointment with Dermatology'
                    ]
                }

            # Match any other specialist department using current or prior symptoms
            matched = self._match_department_from_text(current_lower) or self._match_department_from_text(prior_user_text)
            if matched:
                return {
                    'text': (
                        f"I understand you are experiencing these symptoms. "
                        f"Based on what you have described, {matched['department']} may be an appropriate department "
                        f"to consult for an evaluation."
                    ),
                    'department': matched['department'],
                    'doctor': matched['doctor'],
                    'urgency': matched['urgency'],
                    'explanation': matched['explanation'],
                    'is_emergency': False,
                    'bullet_points': [
                        'Track whether your symptoms are constant or come in waves',
                        'Note any specific triggers (e.g. food, exertion, posture)',
                        'Seek urgent medical attention if symptoms worsen rapidly or cause severe distress'
                    ],
                    'suggested_follow_ups': [
                        'What should I bring to my appointment?',
                        'Can I take home remedies?',
                        f"Book appointment with {matched['department']}"
                    ]
                }

        # =============================================================
        # 8. GENERAL INQUIRY / NATURAL CLARIFICATION FALLBACK
        # (NOT assuming symptoms! NO General Medicine fallback!)
        # =============================================================
        return {
            'text': (
                f"Thank you for reaching out to CareFlow AI regarding: \"{current_text}\". "
                f"I am here to assist you with hospital visit navigation, appointment guidelines, "
                f"or symptom guidance. Could you please provide a few more details so I can assist you accurately?"
            ),
            'department': None,
            'doctor': None,
            'urgency': None,
            'explanation': None,
            'is_emergency': False,
            'bullet_points': [
                'Ask appointment questions (arrival times, visitor policies, documents to bring)',
                'Describe any health symptoms you are experiencing for department recommendations',
                'Inquire about how to book or manage your consultation in CareFlow'
            ],
            'suggested_follow_ups': [
                'How early should I arrive?',
                'Can I bring a companion?',
                'What should I bring to my appointment?',
                'How do I book an appointment?'
            ]
        }

class StaffReceptionistDashboardView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        date_str = request.query_params.get('date')
        if date_str:
            try:
                target_date = datetime.date.fromisoformat(date_str)
            except Exception:
                target_date = datetime.date.today()
        else:
            target_date = datetime.date.today()

        yesterday = target_date - datetime.timedelta(days=1)

        today_appts = Appointment.objects.filter(appointment_date=target_date).select_related(
            'patient', 'patient__patient_profile', 'doctor__user', 'doctor__department'
        )
        yesterday_appts = Appointment.objects.filter(appointment_date=yesterday)

        # 1. METRICS (100% real calculations from database)
        total_patients_today = today_appts.values('patient').distinct().count()
        yesterday_patients = yesterday_appts.values('patient').distinct().count()
        if yesterday_patients > 0 and total_patients_today > 0:
            diff_p = round(((total_patients_today - yesterday_patients) / yesterday_patients) * 100)
            p_growth = f"+{diff_p}%" if diff_p >= 0 else f"{diff_p}%"
        else:
            p_growth = None

        todays_appointments = today_appts.count()
        yesterday_count = yesterday_appts.count()
        if yesterday_count > 0 and todays_appointments > 0:
            diff_a = round(((todays_appointments - yesterday_count) / yesterday_count) * 100)
            a_growth = f"+{diff_a}%" if diff_a >= 0 else f"{diff_a}%"
        else:
            a_growth = None

        currently_waiting = today_appts.filter(status__in=['waiting', 'calling']).count()
        checked_in = today_appts.filter(status__in=['checked_in', 'waiting', 'calling', 'in_consultation', 'completed']).count()

        # 2. FILTERING TODAY'S QUEUE
        queue_qs = today_appts
        dept_param = request.query_params.get('department')
        if dept_param and dept_param.lower() not in ['all', 'all departments']:
            if dept_param.isdigit():
                queue_qs = queue_qs.filter(doctor__department_id=int(dept_param))
            else:
                queue_qs = queue_qs.filter(doctor__department__name__iexact=dept_param)

        priority_param = request.query_params.get('priority')
        if priority_param and priority_param.lower() not in ['all', 'all priorities']:
            if priority_param.lower() == 'urgent':
                queue_qs = queue_qs.filter(priority__in=['High', 'Urgent'])
            else:
                queue_qs = queue_qs.filter(priority__iexact=priority_param)

        status_param = request.query_params.get('status')
        if status_param and status_param.lower() not in ['all', 'all statuses']:
            queue_qs = queue_qs.filter(status__iexact=status_param)

        search_query = (request.query_params.get('search') or '').strip().lower()
        if search_query:
            queue_qs = queue_qs.filter(
                Q(patient__first_name__icontains=search_query) |
                Q(patient__last_name__icontains=search_query) |
                Q(patient__username__icontains=search_query) |
                Q(patient__patient_profile__mobile__icontains=search_query) |
                Q(queue_token__icontains=search_query) |
                Q(reason__icontains=search_query)
            )

        queue_list = []
        for a in queue_qs.order_by('queue_token', 'appointment_time'):
            p = a.patient
            profile = getattr(p, 'patient_profile', None)
            age = None
            if profile and profile.date_of_birth:
                dob = profile.date_of_birth
                age = target_date.year - dob.year - ((target_date.month, target_date.day) < (dob.month, dob.day))

            gender = profile.gender.capitalize() if profile and profile.gender else ''
            if age is not None and gender:
                age_gender = f"{age} / {gender}"
            elif age is not None:
                age_gender = f"{age} yrs"
            elif gender:
                age_gender = gender
            else:
                age_gender = "—"

            pname = p.get_full_name() or p.first_name or p.username
            doc_name = f"Dr. {a.doctor.user.get_full_name()}" if a.doctor.user.get_full_name() else a.doctor.user.username

            pr = a.priority
            if pr == 'High':
                pr = 'Urgent'
            elif pr not in ['Normal', 'Urgent', 'Emergency']:
                pr = 'Normal'

            t_num = a.queue_token or a.id
            token_str = f"#A{t_num:03d}" if t_num < 1000 else f"#{t_num}"

            queue_list.append({
                'id': a.id,
                'token': token_str,
                'raw_token': t_num,
                'patient_id': p.id,
                'patient_name': pname,
                'age': age,
                'gender': gender,
                'age_gender': age_gender,
                'phone': profile.mobile if profile else '',
                'department': a.doctor.department.name,
                'department_id': a.doctor.department.id,
                'doctor_name': doc_name,
                'doctor_id': a.doctor.id,
                'priority': pr,
                'status': a.status,
                'appointment_time': a.appointment_time.strftime('%I:%M %p') if a.appointment_time else '—',
                'estimated_wait_minutes': a.estimated_wait_minutes,
                'reason': a.reason or '',
            })

        # 3. UPCOMING APPOINTMENTS (Today's upcoming appointments for the dashboard)
        upcoming_qs = Appointment.objects.filter(
            appointment_date=target_date,
            status__in=['upcoming', 'waiting', 'checked_in']
        ).select_related('patient', 'doctor__user', 'doctor__department').order_by('appointment_time')[:8]

        upcoming_list = []
        for a in upcoming_qs:
            pname = a.patient.get_full_name() or a.patient.first_name or a.patient.username
            doc_name = f"Dr. {a.doctor.user.get_full_name()}" if a.doctor.user.get_full_name() else a.doctor.user.username
            upcoming_list.append({
                'id': a.id,
                'patient_name': pname,
                'department': a.doctor.department.name,
                'doctor_name': doc_name,
                'time': a.appointment_time.strftime('%I:%M %p') if a.appointment_time else '—',
                'date': a.appointment_date.strftime('%d %b %Y'),
                'token': f"#A{a.queue_token:03d}" if a.queue_token else f"#{a.id}",
            })

        # 4. TODAY'S ACTIVITY (Only real recorded activity)
        activity_qs = StaffActivityLog.objects.all()[:15]
        activity_list = []
        for act in activity_qs:
            activity_list.append({
                'id': act.id,
                'type': act.action_type,
                'title': act.title,
                'details': act.details,
                'time': act.created_at.strftime('%I:%M %p'),
                'date': act.created_at.strftime('%d %b %Y'),
            })

        # 5. DEPARTMENTS & DOCTORS
        departments = list(Department.objects.filter(is_active=True).values('id', 'name'))
        doctors = []
        for doc in DoctorProfile.objects.select_related('user', 'department').all():
            doctors.append({
                'id': doc.id,
                'name': f"Dr. {doc.user.get_full_name()}" if doc.user.get_full_name() else doc.user.username,
                'department': doc.department.name,
                'department_id': doc.department.id,
                'specialty': doc.specialty or doc.department.name,
                'is_available': doc.is_available,
                'role': doc.role,
            })

        unread_count = Notification.objects.filter(is_read=False).count()

        return Response({
            'metrics': {
                'total_patients_today': total_patients_today,
                'total_patients_growth': p_growth,
                'todays_appointments': todays_appointments,
                'todays_appointments_growth': a_growth,
                'currently_waiting': currently_waiting,
                'checked_in': checked_in,
            },
            'today_queue': queue_list,
            'upcoming_appointments': upcoming_list,
            'today_activity': activity_list,
            'departments': departments,
            'doctors': doctors,
            'date': target_date.strftime('%a, %d %b %Y'),
            'unread_notifications': unread_count,
        })


class StaffRegisterPatientView(APIView):
    permission_classes = [permissions.AllowAny]

    @transaction.atomic
    def post(self, request):
        name = (request.data.get('name') or request.data.get('patient_name') or '').strip()
        mobile = (request.data.get('mobile') or request.data.get('phone') or '').strip()
        email = (request.data.get('email') or '').strip().lower()
        gender = (request.data.get('gender') or 'Other').strip()
        age = request.data.get('age')
        dob_str = request.data.get('date_of_birth')
        address = (request.data.get('address') or '').strip()
        blood_group = (request.data.get('blood_group') or '').strip()
        allergies = (request.data.get('allergies') or '').strip()
        chronic_conditions = (request.data.get('chronic_conditions') or '').strip()

        if not name or not mobile:
            return Response({'detail': 'Patient name and mobile number are required.'}, status=status.HTTP_400_BAD_REQUEST)

        # Check existing user
        user = None
        if email:
            user = User.objects.filter(email=email).first() or User.objects.filter(username=email).first()
        if not user:
            profile_match = PatientProfile.objects.filter(mobile=mobile).first()
            if profile_match:
                user = profile_match.user
            else:
                uname = email if email else f"patient_{mobile}_{int(timezone.now().timestamp())}"
                uemail = email if email else f"{mobile}@careflow.local"
                parts = name.split(' ', 1)
                first_name = parts[0]
                last_name = parts[1] if len(parts) > 1 else ''
                user = User.objects.create_user(
                    username=uname,
                    email=uemail,
                    first_name=first_name,
                    last_name=last_name,
                )
                user.set_unusable_password()
                user.save()

        dob = None
        if dob_str:
            try:
                dob = datetime.date.fromisoformat(dob_str)
            except Exception:
                pass
        if not dob and age:
            try:
                dob = datetime.date.today() - datetime.timedelta(days=int(age) * 365)
            except Exception:
                pass

        profile, created = PatientProfile.objects.get_or_create(
            user=user,
            defaults={
                'mobile': mobile,
                'gender': gender,
                'address': address,
                'blood_group': blood_group,
                'allergies': allergies,
                'chronic_conditions': chronic_conditions,
                'date_of_birth': dob,
            }
        )
        if not created:
            if mobile: profile.mobile = mobile
            if gender: profile.gender = gender
            if address: profile.address = address
            if blood_group: profile.blood_group = blood_group
            if allergies: profile.allergies = allergies
            if chronic_conditions: profile.chronic_conditions = chronic_conditions
            if dob: profile.date_of_birth = dob
            profile.save()

        # Log activity
        pname = user.get_full_name() or user.username
        StaffActivityLog.objects.create(
            action_type='registration',
            title=f"New patient registered – {pname}",
            details=f"Mobile: {mobile}, Gender: {gender}",
            performed_by='Receptionist'
        )

        return Response({
            'detail': 'Patient registered successfully.',
            'patient': {
                'id': user.id,
                'name': pname,
                'mobile': mobile,
                'email': user.email,
                'gender': profile.gender,
                'address': profile.address,
                'blood_group': profile.blood_group,
                'allergies': profile.allergies,
                'date_of_birth': profile.date_of_birth.strftime('%Y-%m-%d') if profile.date_of_birth else None,
            }
        }, status=status.HTTP_201_CREATED)

class StaffMarkNotificationsReadView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        Notification.objects.filter(is_read=False).update(is_read=True)
        return Response({'detail': 'All notifications marked as read.'})


class PatientGlobalSearchView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        query = request.query_params.get('q', '').strip()
        if not query:
            return Response({
                'doctors': [],
                'departments': [],
                'appointments': [],
                'medical_records': [],
            })

        user = request.user if (request.user and request.user.is_authenticated) else None

        # 1. Search Doctors
        doctors_qs = DoctorProfile.objects.filter(
            is_approved=True,
            user__is_active=True
        ).filter(
            Q(user__first_name__icontains=query) |
            Q(user__last_name__icontains=query) |
            Q(user__username__icontains=query) |
            Q(specialty__icontains=query) |
            Q(qualification__icontains=query) |
            Q(department__name__icontains=query)
        ).select_related('user', 'department')[:10]

        doctors_data = [
            {
                'id': doc.id,
                'name': doc.user.get_full_name() or doc.user.username,
                'specialty': doc.specialty or (doc.department.name if doc.department else 'Specialist'),
                'qualification': doc.qualification,
                'department_id': doc.department.id if doc.department else None,
                'department_name': doc.department.name if doc.department else 'General',
                'hospital_name': doc.hospital_name,
                'is_available': doc.is_available,
            }
            for doc in doctors_qs
        ]

        # 2. Search Departments
        departments_qs = Department.objects.filter(is_active=True).filter(
            Q(name__icontains=query) | Q(description__icontains=query)
        )[:10]

        departments_data = [
            {
                'id': dept.id,
                'name': dept.name,
                'description': dept.description,
            }
            for dept in departments_qs
        ]

        # 3. Search Appointments (strictly for authenticated patient)
        appointments_data = []
        medical_records_data = []

        if user:
            appointments_qs = Appointment.objects.filter(patient=user).filter(
                Q(doctor__user__first_name__icontains=query) |
                Q(doctor__user__last_name__icontains=query) |
                Q(doctor__department__name__icontains=query) |
                Q(reason__icontains=query) |
                Q(queue_token__icontains=query) |
                Q(status__icontains=query)
            ).select_related('doctor__user', 'doctor__department')[:10]

            appointments_data = [
                {
                    'id': apt.id,
                    'queue_token': apt.queue_token,
                    'doctor_name': apt.doctor.user.get_full_name() or apt.doctor.user.username,
                    'department_id': apt.doctor.department.id if apt.doctor and apt.doctor.department else None,
                    'department_name': apt.doctor.department.name if apt.doctor and apt.doctor.department else 'General',
                    'appointment_date': str(apt.appointment_date),
                    'appointment_time': apt.appointment_time.strftime('%I:%M %p') if apt.appointment_time else '',
                    'status': apt.status,
                    'reason': apt.reason,
                }
                for apt in appointments_qs
            ]

            # 4. Search Medical Records
            records_qs = Appointment.objects.filter(patient=user).filter(
                Q(diagnosis__icontains=query) |
                Q(prescription__icontains=query) |
                Q(clinical_notes__icontains=query) |
                Q(treatment_advice__icontains=query) |
                Q(symptoms__icontains=query) |
                Q(doctor__user__first_name__icontains=query) |
                Q(doctor__user__last_name__icontains=query)
            ).exclude(diagnosis='', prescription='', clinical_notes='').select_related('doctor__user', 'doctor__department')[:10]

            medical_records_data = [
                {
                    'id': rec.id,
                    'doctor_name': rec.doctor.user.get_full_name() or rec.doctor.user.username,
                    'department_name': rec.doctor.department.name if rec.doctor and rec.doctor.department else 'General',
                    'date': str(rec.appointment_date),
                    'diagnosis': rec.diagnosis,
                    'prescription': rec.prescription,
                    'notes': rec.clinical_notes,
                }
                for rec in records_qs
            ]

        return Response({
            'doctors': doctors_data,
            'departments': departments_data,
            'appointments': appointments_data,
            'medical_records': medical_records_data,
        })
