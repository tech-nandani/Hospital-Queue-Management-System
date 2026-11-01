import 'queue_patient.dart';

class DoctorPatientsSummary {
  final int totalPatients;
  final int todayPatients;
  final int newPatients;
  final int followUpPatients;

  const DoctorPatientsSummary({
    this.totalPatients = 0,
    this.todayPatients = 0,
    this.newPatients = 0,
    this.followUpPatients = 0,
  });

  factory DoctorPatientsSummary.fromJson(Map<String, dynamic> json) {
    return DoctorPatientsSummary(
      totalPatients: (json['total_patients'] as num?)?.toInt() ?? 0,
      todayPatients: (json['today_patients'] as num?)?.toInt() ?? 0,
      newPatients: (json['new_patients'] as num?)?.toInt() ?? 0,
      followUpPatients: (json['follow_up_patients'] as num?)?.toInt() ?? 0,
    );
  }
}

class PatientVisitHistory {
  final int id;
  final String date;
  final String time;
  final String reason;
  final String status;
  final String diagnosis;
  final String clinicalNotes;
  final String prescription;
  final String treatmentAdvice;
  final String? followUpDate;
  final String summary;

  const PatientVisitHistory({
    required this.id,
    required this.date,
    this.time = '',
    required this.reason,
    required this.status,
    this.diagnosis = '',
    this.clinicalNotes = '',
    this.prescription = '',
    this.treatmentAdvice = '',
    this.followUpDate,
    this.summary = '',
  });

  factory PatientVisitHistory.fromJson(Map<String, dynamic> json) {
    return PatientVisitHistory(
      id: (json['id'] as num?)?.toInt() ?? 0,
      date: json['date'] as String? ?? '—',
      time: json['time'] as String? ?? '',
      reason: json['reason'] as String? ?? 'General Consultation',
      status: json['status'] as String? ?? 'Completed',
      diagnosis: json['diagnosis'] as String? ?? '',
      clinicalNotes: json['clinical_notes'] as String? ?? '',
      prescription: json['prescription'] as String? ?? '',
      treatmentAdvice: json['treatment_advice'] as String? ?? '',
      followUpDate: json['follow_up_date'] as String?,
      summary: json['summary'] as String? ?? '',
    );
  }
}

class DoctorPatient {
  final int id;
  final String patientCode;
  final int userId;
  final String name;
  final String gender;
  final int? age;
  final String mobile;
  final String email;
  final String address;
  final String bloodGroup;
  final String allergies;
  final String chronicConditions;
  final String department;
  final String doctorName;
  final int? doctorId;
  final String status;
  final String patientType;
  final String lastVisit;
  final String? lastVisitRaw;
  final String nextAppointment;
  final String? nextAppointmentRaw;
  final int? activeAppointmentId;
  final int? activeToken;
  final String activeReason;
  final String activeStatus;
  final int appointmentsCount;
  final List<PatientVisitHistory> recentVisits;
  final List<PatientVisitHistory> allVisits;

  const DoctorPatient({
    required this.id,
    required this.patientCode,
    required this.userId,
    required this.name,
    required this.gender,
    this.age,
    required this.mobile,
    this.email = '',
    this.address = '',
    this.bloodGroup = '',
    this.allergies = '',
    this.chronicConditions = '',
    required this.department,
    required this.doctorName,
    this.doctorId,
    this.status = 'Active',
    this.patientType = 'Existing',
    this.lastVisit = '—',
    this.lastVisitRaw,
    this.nextAppointment = '—',
    this.nextAppointmentRaw,
    this.activeAppointmentId,
    this.activeToken,
    this.activeReason = '',
    this.activeStatus = '',
    this.appointmentsCount = 0,
    this.recentVisits = const [],
    this.allVisits = const [],
  });

  factory DoctorPatient.fromJson(Map<String, dynamic> json) {
    final recentList = <PatientVisitHistory>[];
    if (json['recent_visits'] is List) {
      for (final item in json['recent_visits'] as List) {
        if (item is Map<String, dynamic>) {
          recentList.add(PatientVisitHistory.fromJson(item));
        }
      }
    }

    final allList = <PatientVisitHistory>[];
    if (json['all_visits'] is List) {
      for (final item in json['all_visits'] as List) {
        if (item is Map<String, dynamic>) {
          allList.add(PatientVisitHistory.fromJson(item));
        }
      }
    }

    return DoctorPatient(
      id: (json['id'] as num?)?.toInt() ?? 0,
      patientCode: json['patient_code'] as String? ?? 'P-${json['id']}',
      userId: (json['user_id'] as num?)?.toInt() ?? ((json['id'] as num?)?.toInt() ?? 0),
      name: json['name'] as String? ?? 'Patient',
      gender: json['gender'] as String? ?? 'Other',
      age: (json['age'] as num?)?.toInt(),
      mobile: json['mobile'] as String? ?? '',
      email: json['email'] as String? ?? '',
      address: json['address'] as String? ?? '',
      bloodGroup: json['blood_group'] as String? ?? '',
      allergies: json['allergies'] as String? ?? '',
      chronicConditions: json['chronic_conditions'] as String? ?? '',
      department: json['department'] as String? ?? 'General Medicine',
      doctorName: json['doctor_name'] as String? ?? 'Doctor',
      doctorId: (json['doctor_id'] as num?)?.toInt(),
      status: json['status'] as String? ?? 'Active',
      patientType: json['patient_type'] as String? ?? 'Existing',
      lastVisit: json['last_visit'] as String? ?? '—',
      lastVisitRaw: json['last_visit_raw'] as String?,
      nextAppointment: json['next_appointment'] as String? ?? '—',
      nextAppointmentRaw: json['next_appointment_raw'] as String?,
      activeAppointmentId: (json['active_appointment_id'] as num?)?.toInt(),
      activeToken: (json['active_token'] as num?)?.toInt(),
      activeReason: json['active_reason'] as String? ?? '',
      activeStatus: json['active_status'] as String? ?? '',
      appointmentsCount: (json['appointments_count'] as num?)?.toInt() ?? 0,
      recentVisits: recentList,
      allVisits: allList,
    );
  }

  QueuePatient toQueuePatient() {
    return QueuePatient(
      id: (activeAppointmentId ?? id).toString(),
      token: activeToken ?? 1,
      name: name,
      age: age ?? 30,
      gender: gender,
      phone: mobile,
      email: email,
      address: address,
      reason: activeReason.isNotEmpty ? activeReason : 'Clinical Consultation',
      priority: 'Normal',
      time: '10:00 AM',
      date: nextAppointmentRaw?.split('T').first ?? lastVisitRaw,
      department: department,
      doctorName: doctorName,
      doctorId: doctorId,
      patientId: userId,
      status: activeStatus.isNotEmpty ? activeStatus : 'Waiting',
      diagnosis: recentVisits.isNotEmpty ? recentVisits.first.diagnosis : null,
      clinicalNotes: recentVisits.isNotEmpty ? recentVisits.first.clinicalNotes : null,
      prescription: recentVisits.isNotEmpty ? recentVisits.first.prescription : null,
      treatmentAdvice: recentVisits.isNotEmpty ? recentVisits.first.treatmentAdvice : null,
      followUpDate: recentVisits.isNotEmpty ? recentVisits.first.followUpDate : null,
    );
  }
}

