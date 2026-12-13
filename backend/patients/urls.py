from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AIChatView,
    AppointmentViewSet,
    DepartmentViewSet,
    DoctorAvailabilityView,
    DoctorViewSet,
    GoogleLoginView,
    GoogleOAuthConfigView,
    LoginView,
    MeView,
    NotificationViewSet,
    RegisterView,
    StaffDoctorPatientsView,
    StaffMedicalRecordsView,
    StaffDoctorScheduleView,
    StaffDoctorAnalyticsView,
    StaffLoginView,
    StaffRegisterView,
    StaffQueueView,
    StaffReceptionistDashboardView,
    StaffRegisterPatientView,
    StaffMarkNotificationsReadView,
    PatientGlobalSearchView,
    PublicQueueBoardView,
    AIFeedbackView,
    AIMetricsView,
    StaffApplicationsView,
    StaffApplicationDecisionView,
)

router = DefaultRouter()
router.register('departments', DepartmentViewSet, basename='department')
router.register('doctors', DoctorViewSet, basename='doctor')
router.register('appointments', AppointmentViewSet, basename='appointment')
router.register('notifications', NotificationViewSet, basename='notification')

urlpatterns = [
    path('auth/register/', RegisterView.as_view(), name='register'),
    path('auth/login/', LoginView.as_view(), name='login'),
    path('auth/google/', GoogleLoginView.as_view(), name='google-login'),
    path('auth/google/config/', GoogleOAuthConfigView.as_view(), name='google-oauth-config'),
    path('auth/staff-login/', StaffLoginView.as_view(), name='staff-login'),
    path('auth/staff-register/', StaffRegisterView.as_view(), name='staff-register'),
    path('staff/receptionist-dashboard/', StaffReceptionistDashboardView.as_view(), name='staff-receptionist-dashboard'),
    path('staff/register-patient/', StaffRegisterPatientView.as_view(), name='staff-register-patient'),
    path('staff/mark-all-notifications-read/', StaffMarkNotificationsReadView.as_view(), name='staff-mark-all-notifications-read'),
    path('staff/queue/', StaffQueueView.as_view(), name='staff-queue'),
    path('staff/generate-token/', StaffQueueView.as_view(), name='staff-generate-token'),
    path('staff/doctor-availability/', DoctorAvailabilityView.as_view(), name='doctor-availability'),
    path('staff/doctors/<int:pk>/toggle-availability/', DoctorAvailabilityView.as_view(), name='doctor-toggle-availability'),
    path('staff/doctor-patients/', StaffDoctorPatientsView.as_view(), name='staff-doctor-patients'),
    path('staff/medical-records/', StaffMedicalRecordsView.as_view(), name='staff-medical-records'),
    path('staff/doctor-schedule/', StaffDoctorScheduleView.as_view(), name='staff-doctor-schedule'),
    path('staff/doctor-analytics/', StaffDoctorAnalyticsView.as_view(), name='staff-doctor-analytics'),
    path('staff/doctor-patients/add-follow-up/', StaffDoctorPatientsView.as_view(), name='staff-doctor-patients-follow-up'),
    path('search/', PatientGlobalSearchView.as_view(), name='patient-global-search'),
    path('queue-board/', PublicQueueBoardView.as_view(), name='public-queue-board'),
    path('profile/', MeView.as_view(), name='profile'),
    path('ai/chat/', AIChatView.as_view(), name='ai-chat'),
    path('ai/feedback/', AIFeedbackView.as_view(), name='ai-feedback'),
    path('ai/metrics/', AIMetricsView.as_view(), name='ai-metrics'),
    path('staff/applications/', StaffApplicationsView.as_view(), name='staff-applications'),
    path('staff/applications/<int:pk>/decision/', StaffApplicationDecisionView.as_view(), name='staff-application-decision'),
    path('', include(router.urls)),
]
