
/// Complete Medical Record model representing a clinical visit,
/// consultation history, vital signs, prescriptions, and investigations.
class MedicalRecord {
  final int id;
  final String recordId;
  final int appointmentId;
  final MedicalRecordPatient patient;
  final MedicalRecordDoctor doctor;
  final String visitDate;
  final String visitDateFormatted;
  final String visitTime;
  final String reasonForVisit;
  final String recordType;
  final String diagnosis;
  final String additionalDiagnosis;
  final String symptoms;
  final String symptomDuration;
  final String symptomSeverity;
  final Map<String, String> vitalSigns;
  final String clinicalNotes;
  final String prescription;
  final List<MedicalPrescriptionItem> prescriptionItems;
  final String treatmentAdvice;
  final String investigations;
  final List<MedicalInvestigationItem> investigationItems;
  final String nextSteps;
  final String? followUpDate;
  final String? followUpDateFormatted;
  final String? followUpTime;
  final String? followUpNotes;
  final String status;
  final bool isDraft;
  final String? createdAt;

  const MedicalRecord({
    required this.id,
    required this.recordId,
    required this.appointmentId,
    required this.patient,
    required this.doctor,
    required this.visitDate,
    required this.visitDateFormatted,
    required this.visitTime,
    required this.reasonForVisit,
    required this.recordType,
    required this.diagnosis,
    required this.additionalDiagnosis,
    required this.symptoms,
    required this.symptomDuration,
    required this.symptomSeverity,
    required this.vitalSigns,
    required this.clinicalNotes,
    required this.prescription,
    required this.prescriptionItems,
    required this.treatmentAdvice,
    required this.investigations,
    required this.investigationItems,
    required this.nextSteps,
    this.followUpDate,
    this.followUpDateFormatted,
    this.followUpTime,
    this.followUpNotes,
    required this.status,
    required this.isDraft,
    this.createdAt,
  });

  factory MedicalRecord.fromJson(Map<String, dynamic> json) {
    // Vital signs map
    final vitalsRaw = json['vital_signs'] as Map<String, dynamic>? ?? {};
    final vitals = <String, String>{
      'bp': vitalsRaw['bp']?.toString() ?? '120/80',
      'pulse': vitalsRaw['pulse']?.toString() ?? '76',
      'temp': vitalsRaw['temp']?.toString() ?? '98.6',
      'spo2': vitalsRaw['spo2']?.toString() ?? '99',
      'weight': vitalsRaw['weight']?.toString() ?? '65',
      'height': vitalsRaw['height']?.toString() ?? '165',
    };

    // Prescription items
    final rxList = <MedicalPrescriptionItem>[];
    if (json['prescription_items'] is List) {
      for (final item in json['prescription_items'] as List) {
        if (item is Map<String, dynamic>) {
          rxList.add(MedicalPrescriptionItem.fromJson(item));
        }
      }
    }

    // Investigation items
    final invList = <MedicalInvestigationItem>[];
    if (json['investigation_items'] is List) {
      for (final item in json['investigation_items'] as List) {
        if (item is Map<String, dynamic>) {
          invList.add(MedicalInvestigationItem.fromJson(item));
        }
      }
    }

    return MedicalRecord(
      id: json['id'] is int ? json['id'] : int.tryParse(json['id'].toString()) ?? 0,
      recordId: json['record_id']?.toString() ?? 'MR-000',
      appointmentId: json['appointment_id'] is int ? json['appointment_id'] : int.tryParse(json['appointment_id'].toString()) ?? 0,
      patient: MedicalRecordPatient.fromJson(json['patient'] as Map<String, dynamic>? ?? {}),
      doctor: MedicalRecordDoctor.fromJson(json['doctor'] as Map<String, dynamic>? ?? {}),
      visitDate: json['visit_date']?.toString() ?? '',
      visitDateFormatted: json['visit_date_formatted']?.toString() ?? '',
      visitTime: json['visit_time']?.toString() ?? '10:00 AM',
      reasonForVisit: json['reason_for_visit']?.toString() ?? 'Consultation',
      recordType: json['record_type']?.toString() ?? 'Consultation',
      diagnosis: json['diagnosis']?.toString() ?? 'Clinical examination conducted',
      additionalDiagnosis: json['additional_diagnosis']?.toString() ?? '',
      symptoms: json['symptoms']?.toString() ?? '',
      symptomDuration: json['symptom_duration']?.toString() ?? '',
      symptomSeverity: json['symptom_severity']?.toString() ?? 'Normal',
      vitalSigns: vitals,
      clinicalNotes: json['clinical_notes']?.toString() ?? '',
      prescription: json['prescription']?.toString() ?? '',
      prescriptionItems: rxList,
      treatmentAdvice: json['treatment_advice']?.toString() ?? '',
      investigations: json['investigations']?.toString() ?? '',
      investigationItems: invList,
      nextSteps: json['next_steps']?.toString() ?? '',
      followUpDate: json['follow_up_date']?.toString(),
      followUpDateFormatted: json['follow_up_date_formatted']?.toString(),
      followUpTime: json['follow_up_time']?.toString(),
      followUpNotes: json['follow_up_notes']?.toString(),
      status: json['status']?.toString() ?? 'Completed',
      isDraft: json['is_draft'] == true,
      createdAt: json['created_at']?.toString(),
    );
  }
}

class MedicalRecordPatient {
  final int id;
  final String patientCode;
  final String name;
  final int? age;
  final String gender;
  final String mobile;
  final String email;
  final String address;
  final String bloodGroup;
  final String allergies;
  final String chronicConditions;
  final List<String> alerts;

  const MedicalRecordPatient({
    required this.id,
    required this.patientCode,
    required this.name,
    this.age,
    required this.gender,
    required this.mobile,
    required this.email,
    required this.address,
    required this.bloodGroup,
    required this.allergies,
    required this.chronicConditions,
    this.alerts = const [],
  });

  factory MedicalRecordPatient.fromJson(Map<String, dynamic> json) {
    final alertList = <String>[];
    if (json['alerts'] is List) {
      for (final a in json['alerts'] as List) {
        if (a != null && a.toString().isNotEmpty) {
          alertList.add(a.toString());
        }
      }
    }

    return MedicalRecordPatient(
      id: json['id'] is int ? json['id'] : int.tryParse(json['id'].toString()) ?? 0,
      patientCode: json['patient_code']?.toString() ?? 'P-1000',
      name: json['name']?.toString() ?? 'Patient',
      age: json['age'] is int ? json['age'] : int.tryParse(json['age']?.toString() ?? ''),
      gender: json['gender']?.toString() ?? 'Other',
      mobile: json['mobile']?.toString() ?? '',
      email: json['email']?.toString() ?? '',
      address: json['address']?.toString() ?? '',
      bloodGroup: json['blood_group']?.toString() ?? '',
      allergies: json['allergies']?.toString() ?? '',
      chronicConditions: json['chronic_conditions']?.toString() ?? '',
      alerts: alertList,
    );
  }

  String get initials {
    final parts = name.trim().split(RegExp(r'\s+'));
    if (parts.length >= 2) {
      return '${parts[0][0]}${parts[1][0]}'.toUpperCase();
    }
    return name.isNotEmpty ? name[0].toUpperCase() : 'PT';
  }
}

class MedicalRecordDoctor {
  final int? id;
  final String name;
  final String department;

  const MedicalRecordDoctor({
    this.id,
    required this.name,
    required this.department,
  });

  factory MedicalRecordDoctor.fromJson(Map<String, dynamic> json) {
    return MedicalRecordDoctor(
      id: json['id'] is int ? json['id'] : int.tryParse(json['id']?.toString() ?? ''),
      name: json['name']?.toString() ?? 'Dr. Staff',
      department: json['department']?.toString() ?? 'General',
    );
  }
}

class MedicalPrescriptionItem {
  final String medicine;
  final String dosage;
  final String frequency;
  final String duration;
  final String instructions;
  final String prescribedOn;
  final String doctorName;
  final String patientName;
  final String recordId;

  const MedicalPrescriptionItem({
    required this.medicine,
    required this.dosage,
    required this.frequency,
    required this.duration,
    required this.instructions,
    required this.prescribedOn,
    required this.doctorName,
    required this.patientName,
    required this.recordId,
  });

  factory MedicalPrescriptionItem.fromJson(Map<String, dynamic> json) {
    return MedicalPrescriptionItem(
      medicine: json['medicine']?.toString() ?? json['name']?.toString() ?? '',
      dosage: json['dosage']?.toString() ?? '1 dose',
      frequency: json['frequency']?.toString() ?? '',
      duration: json['duration']?.toString() ?? '',
      instructions: json['instructions']?.toString() ?? '',
      prescribedOn: json['prescribed_on']?.toString() ?? '',
      doctorName: json['doctor_name']?.toString() ?? '',
      patientName: json['patient_name']?.toString() ?? '',
      recordId: json['record_id']?.toString() ?? '',
    );
  }
}

class MedicalInvestigationItem {
  final String testName;
  final String testDate;
  final String result;
  final String status;
  final String doctorName;
  final String patientName;
  final String recordId;

  const MedicalInvestigationItem({
    required this.testName,
    required this.testDate,
    required this.result,
    required this.status,
    required this.doctorName,
    required this.patientName,
    required this.recordId,
  });

  factory MedicalInvestigationItem.fromJson(Map<String, dynamic> json) {
    return MedicalInvestigationItem(
      testName: json['test_name']?.toString() ?? '',
      testDate: json['test_date']?.toString() ?? '',
      result: json['result']?.toString() ?? 'Normal',
      status: json['status']?.toString() ?? 'Completed',
      doctorName: json['doctor_name']?.toString() ?? '',
      patientName: json['patient_name']?.toString() ?? '',
      recordId: json['record_id']?.toString() ?? '',
    );
  }
}

class PatientTimelineItem {
  final String recordId;
  final int appointmentId;
  final String date;
  final String visitType;
  final String doctor;
  final String diagnosis;
  final String status;
  final String clinicalNotes;
  final String prescription;

  const PatientTimelineItem({
    required this.recordId,
    required this.appointmentId,
    required this.date,
    required this.visitType,
    required this.doctor,
    required this.diagnosis,
    required this.status,
    required this.clinicalNotes,
    required this.prescription,
  });

  factory PatientTimelineItem.fromJson(Map<String, dynamic> json) {
    return PatientTimelineItem(
      recordId: json['record_id']?.toString() ?? 'MR-000',
      appointmentId: json['appointment_id'] is int ? json['appointment_id'] : int.tryParse(json['appointment_id'].toString()) ?? 0,
      date: json['date']?.toString() ?? '',
      visitType: json['visit_type']?.toString() ?? 'Consultation',
      doctor: json['doctor']?.toString() ?? 'Dr. Staff',
      diagnosis: json['diagnosis']?.toString() ?? 'Clinical consultation',
      status: json['status']?.toString() ?? 'Completed',
      clinicalNotes: json['clinical_notes']?.toString() ?? '',
      prescription: json['prescription']?.toString() ?? '',
    );
  }
}

class MedicalRecordsSummary {
  final int totalRecords;
  final int todayRecords;
  final int recentVisits;
  final int followUpsDue;

  const MedicalRecordsSummary({
    this.totalRecords = 0,
    this.todayRecords = 0,
    this.recentVisits = 0,
    this.followUpsDue = 0,
  });

  factory MedicalRecordsSummary.fromJson(Map<String, dynamic> json) {
    return MedicalRecordsSummary(
      totalRecords: json['total_records'] is int ? json['total_records'] : int.tryParse(json['total_records']?.toString() ?? '0') ?? 0,
      todayRecords: json['today_records'] is int ? json['today_records'] : int.tryParse(json['today_records']?.toString() ?? '0') ?? 0,
      recentVisits: json['recent_visits'] is int ? json['recent_visits'] : int.tryParse(json['recent_visits']?.toString() ?? '0') ?? 0,
      followUpsDue: json['follow_ups_due'] is int ? json['follow_ups_due'] : int.tryParse(json['follow_ups_due']?.toString() ?? '0') ?? 0,
    );
  }
}
