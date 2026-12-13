import datetime
from django.contrib.auth.models import User
from django.db import models


class PatientProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='patient_profile')
    mobile = models.CharField(max_length=20)
    date_of_birth = models.DateField(null=True, blank=True)
    gender = models.CharField(max_length=20, blank=True)
    address = models.TextField(blank=True, default='')
    allergies = models.TextField(blank=True)
    blood_group = models.CharField(max_length=10, blank=True, default='')
    chronic_conditions = models.TextField(blank=True, default='')

    def __str__(self):
        return self.user.get_full_name() or self.user.username


class Department(models.Model):
    name = models.CharField(max_length=120, unique=True)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return self.name


class DoctorProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='doctor_profile')
    department = models.ForeignKey(Department, on_delete=models.PROTECT, related_name='doctors')
    role = models.CharField(
        max_length=20,
        choices=[('Doctor', 'Doctor'), ('Nurse', 'Nurse'), ('Receptionist', 'Receptionist')],
        default='Doctor',
    )
    qualification = models.CharField(max_length=120, blank=True, default='MBBS, MD')
    specialty = models.CharField(max_length=120, blank=True, default='')
    hospital_name = models.CharField(max_length=160, blank=True, default='')
    city = models.CharField(max_length=100, blank=True, default='')
    is_approved = models.BooleanField(default=False)
    is_available = models.BooleanField(default=True)
    consultation_start = models.TimeField(null=True, blank=True)
    consultation_end = models.TimeField(null=True, blank=True)

    def __str__(self):
        return f'{self.user.get_full_name()} ({self.role})'


class Appointment(models.Model):
    PRIORITY_CHOICES = [
        ('Normal', 'Normal'),
        ('High', 'High'),
        ('Emergency', 'Emergency'),
    ]
    STATUS_CHOICES = [
        ('upcoming', 'Upcoming'),
        ('checked_in', 'Checked-in'),
        ('waiting', 'Waiting'),
        ('calling', 'Calling'),
        ('in_consultation', 'In consultation'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
        ('no_show', 'No show'),
    ]
    patient = models.ForeignKey(User, on_delete=models.CASCADE, related_name='appointments')
    doctor = models.ForeignKey(DoctorProfile, on_delete=models.PROTECT, related_name='appointments')
    appointment_date = models.DateField()
    appointment_time = models.TimeField()
    queue_token = models.PositiveIntegerField()
    estimated_wait_minutes = models.PositiveIntegerField(default=15)
    priority = models.CharField(max_length=20, choices=PRIORITY_CHOICES, default='Normal')
    reason = models.TextField(blank=True, default='')
    hospital_name = models.CharField(max_length=160, blank=True, default='')
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='upcoming')
    diagnosis = models.TextField(blank=True, default='')
    clinical_notes = models.TextField(blank=True, default='')
    prescription = models.TextField(blank=True, default='')
    treatment_advice = models.TextField(blank=True, default='')
    follow_up_date = models.DateField(null=True, blank=True)
    consultation_completed_at = models.DateTimeField(null=True, blank=True)

    # Detailed Clinical Consultation Fields
    symptoms = models.TextField(blank=True, default='')
    symptom_duration = models.CharField(max_length=100, blank=True, default='')
    symptom_severity = models.CharField(max_length=50, blank=True, default='')
    vital_bp = models.CharField(max_length=50, blank=True, default='')
    vital_pulse = models.CharField(max_length=50, blank=True, default='')
    vital_temp = models.CharField(max_length=50, blank=True, default='')
    vital_spo2 = models.CharField(max_length=50, blank=True, default='')
    vital_weight = models.CharField(max_length=50, blank=True, default='')
    vital_height = models.CharField(max_length=50, blank=True, default='')
    additional_diagnosis = models.TextField(blank=True, default='')
    investigations = models.TextField(blank=True, default='')
    prescription_items = models.TextField(blank=True, default='')
    next_steps = models.TextField(blank=True, default='')
    follow_up_time = models.CharField(max_length=50, blank=True, default='')
    follow_up_notes = models.TextField(blank=True, default='')
    is_draft = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['appointment_date', 'appointment_time', 'queue_token']


class Notification(models.Model):
    patient = models.ForeignKey(User, on_delete=models.CASCADE, related_name='patient_notifications')
    title = models.CharField(max_length=160)
    message = models.TextField()
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']


class DoctorWorkingHour(models.Model):
    DAYS_OF_WEEK = [
        (0, 'Monday'),
        (1, 'Tuesday'),
        (2, 'Wednesday'),
        (3, 'Thursday'),
        (4, 'Friday'),
        (5, 'Saturday'),
        (6, 'Sunday'),
    ]
    doctor = models.ForeignKey(DoctorProfile, on_delete=models.CASCADE, related_name='working_hours')
    day_of_week = models.IntegerField(choices=DAYS_OF_WEEK)
    is_available = models.BooleanField(default=True)
    start_time = models.TimeField(default=datetime.time(9, 0))
    end_time = models.TimeField(default=datetime.time(17, 0))
    slot_duration = models.IntegerField(default=30)  # minutes
    buffer_time = models.IntegerField(default=0)  # minutes

    class Meta:
        unique_together = ('doctor', 'day_of_week')
        ordering = ['day_of_week']

    def __str__(self):
        day_name = dict(self.DAYS_OF_WEEK).get(self.day_of_week, 'Day')
        status = f"{self.start_time.strftime('%I:%M %p')} - {self.end_time.strftime('%I:%M %p')}" if self.is_available else "Unavailable"
        return f"{self.doctor.user.username} - {day_name}: {status}"


class DoctorBreak(models.Model):
    doctor = models.ForeignKey(DoctorProfile, on_delete=models.CASCADE, related_name='breaks')
    date = models.DateField(null=True, blank=True)  # specific date or recurring if null
    day_of_week = models.IntegerField(null=True, blank=True)  # 0=Monday, if recurring
    start_time = models.TimeField()
    end_time = models.TimeField()
    reason = models.CharField(max_length=100, default='Lunch Break')
    is_recurring = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-date', 'start_time']

    def __str__(self):
        return f"{self.doctor.user.username} - Break: {self.reason} ({self.start_time.strftime('%I:%M %p')} - {self.end_time.strftime('%I:%M %p')})"


class DoctorUnavailable(models.Model):
    doctor = models.ForeignKey(DoctorProfile, on_delete=models.CASCADE, related_name='unavailabilities')
    start_date = models.DateField()
    end_date = models.DateField()
    start_time = models.TimeField(null=True, blank=True)
    end_time = models.TimeField(null=True, blank=True)
    reason = models.CharField(max_length=160, default='Personal Leave')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-start_date', '-start_time']

    def __str__(self):
        return f"{self.doctor.user.username} - Unavailable: {self.reason} ({self.start_date} to {self.end_date})"


class DoctorScheduleChange(models.Model):
    doctor = models.ForeignKey(DoctorProfile, on_delete=models.CASCADE, related_name='schedule_changes')
    change_type = models.CharField(max_length=50)  # 'Working Hours', 'Break', 'Unavailable', 'Availability'
    details = models.CharField(max_length=255)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.doctor.user.username} - {self.change_type}: {self.details}"

class StaffActivityLog(models.Model):
    ACTION_TYPES = [
        ('check_in', 'Patient Checked In'),
        ('booking', 'Appointment Booked'),
        ('token', 'Token Generated'),
        ('registration', 'Patient Registered'),
        ('status_change', 'Status Changed'),
        ('cancellation', 'Appointment Cancelled'),
    ]
    action_type = models.CharField(max_length=50, choices=ACTION_TYPES, default='check_in')
    title = models.CharField(max_length=255)
    details = models.TextField(blank=True, default='')
    performed_by = models.CharField(max_length=120, blank=True, default='Receptionist')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.action_type}: {self.title} ({self.created_at})"


class AIFeedbackLog(models.Model):
    user = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True, related_name='ai_feedback_logs'
    )
    query_text = models.TextField()
    predicted_intent = models.CharField(max_length=120, blank=True, default='')
    predicted_department = models.CharField(max_length=120, blank=True, default='')
    confidence = models.FloatField(default=0.0)
    helpful = models.BooleanField(default=True)
    corrected_department = models.CharField(max_length=120, blank=True, default='')
    notes = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        label = self.corrected_department or self.predicted_department or self.predicted_intent
        return f"AI Feedback ({'Helpful' if self.helpful else 'NeedsFix'}): {label}"


