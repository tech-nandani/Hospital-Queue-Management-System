import 'dart:convert';

import 'package:http/http.dart' as http;

class PatientApiService {
  PatientApiService._();

  static final PatientApiService instance = PatientApiService._();

  factory PatientApiService() => instance;

  List<Map<String, dynamic>>? mockStaffAppointmentsForTesting;

  // Android emulator uses 10.0.2.2; web and desktop use localhost.
  // Override via --dart-define=API_BASE_URL=http://127.0.0.1:8001/api/patient when port 8000 is busy.
  static const String baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://127.0.0.1:8000/api/patient',
  );
  String? staffAuthToken;

  Map<String, String> _staffHeaders() {
    final headers = <String, String>{'Content-Type': 'application/json'};
    if (staffAuthToken != null && staffAuthToken!.isNotEmpty) {
      headers['Authorization'] = 'Bearer $staffAuthToken';
    }
    return headers;
  }

  Future<Map<String, dynamic>> register({
    required String name,
    required String email,
    required String mobile,
    required String password,
    String? dateOfBirth,
    String? gender,
    String? address,
  }) async {
    final payload = <String, dynamic>{
      'name': name,
      'email': email,
      'mobile': mobile,
      'password': password,
    };
    if (dateOfBirth != null && dateOfBirth.isNotEmpty) {
      payload['date_of_birth'] = dateOfBirth;
    }
    if (gender != null && gender.isNotEmpty) {
      payload['gender'] = gender;
    }
    if (address != null && address.isNotEmpty) {
      payload['address'] = address;
    }

    final response = await http.post(
      Uri.parse('$baseUrl/auth/register/'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode(payload),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> login({
    required String email,
    required String password,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/auth/login/'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'email': email, 'password': password}),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> loginWithGoogle({
    required String email,
    String? name,
    String? googleId,
  }) async {
    final payload = <String, dynamic>{
      'email': email,
    };
    if (name != null && name.isNotEmpty) {
      payload['name'] = name;
    }
    if (googleId != null && googleId.isNotEmpty) {
      payload['google_id'] = googleId;
    }

    final response = await http.post(
      Uri.parse('$baseUrl/auth/google/'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode(payload),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> getGoogleOAuthConfig() async {
    final response = await http.get(
      Uri.parse('$baseUrl/auth/google/config/'),
      headers: {'Content-Type': 'application/json'},
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> getProfile(String token) async {
    final response = await http.get(
      Uri.parse('$baseUrl/profile/'),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> updateProfile({
    required String token,
    required String name,
    required String mobile,
    String? dateOfBirth,
    String? gender,
    String? address,
  }) async {
    final payload = <String, dynamic>{
      'name': name,
      'mobile': mobile,
    };
    if (dateOfBirth != null && dateOfBirth.isNotEmpty) {
      payload['date_of_birth'] = dateOfBirth;
    }
    if (gender != null && gender.isNotEmpty) {
      payload['gender'] = gender;
    }
    if (address != null) {
      payload['address'] = address;
    }

    final response = await http.patch(
      Uri.parse('$baseUrl/profile/'),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
      body: jsonEncode(payload),
    );
    return _decode(response);
  }

  Future<List<Map<String, dynamic>>> getDepartments({String? token}) async {
    final headers = <String, String>{'Content-Type': 'application/json'};
    final effectiveToken = (token != null && token.isNotEmpty) ? token : staffAuthToken;
    if (effectiveToken != null && effectiveToken.isNotEmpty) {
      headers['Authorization'] = 'Bearer $effectiveToken';
    }
    final response = await http.get(Uri.parse('$baseUrl/departments/'), headers: headers);
    final data = _decodeListOrMap(response);
    if (data is List) {
      return data.cast<Map<String, dynamic>>();
    }
    return [];
  }

  Future<List<Map<String, dynamic>>> getDoctors({String? token, int? departmentId}) async {
    final headers = <String, String>{'Content-Type': 'application/json'};
    final effectiveToken = (token != null && token.isNotEmpty) ? token : staffAuthToken;
    if (effectiveToken != null && effectiveToken.isNotEmpty) {
      headers['Authorization'] = 'Bearer $effectiveToken';
    }
    final url = departmentId != null
        ? '$baseUrl/doctors/?department=$departmentId'
        : '$baseUrl/doctors/';
    final response = await http.get(Uri.parse(url), headers: headers);
    final data = _decodeListOrMap(response);
    if (data is List) {
      return data.cast<Map<String, dynamic>>();
    }
    return [];
  }

  Future<List<Map<String, dynamic>>> getAppointments(String token) async {
    final response = await http.get(
      Uri.parse('$baseUrl/appointments/'),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
    );
    final data = _decodeListOrMap(response);
    if (data is List) {
      return data.cast<Map<String, dynamic>>();
    }
    return [];
  }

  Future<Map<String, dynamic>> bookAppointment({
    required String token,
    required int doctorId,
    required String date,
    required String time,
    String? reason,
  }) async {
    final payload = <String, dynamic>{
      'doctor': doctorId,
      'appointment_date': date,
      'appointment_time': time,
    };
    if (reason != null && reason.trim().isNotEmpty) {
      payload['reason'] = reason.trim();
    }
    final response = await http.post(
      Uri.parse('$baseUrl/appointments/'),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
      body: jsonEncode(payload),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> cancelAppointment({
    required String token,
    required int appointmentId,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/appointments/$appointmentId/cancel/'),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
    );
    return _decode(response);
  }

  Future<void> deleteAppointment({
    required String token,
    required int appointmentId,
  }) async {
    final response = await http.delete(
      Uri.parse('$baseUrl/appointments/$appointmentId/'),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
    );
    if (response.statusCode != 204 &&
        (response.statusCode < 200 || response.statusCode >= 300)) {
      _decode(response);
    }
  }

  Future<Map<String, dynamic>> clearCancelledAppointments({
    required String token,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/appointments/clear_cancelled/'),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> rescheduleAppointment({
    required String token,
    required int appointmentId,
    required String date,
    required String time,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/appointments/$appointmentId/reschedule/'),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
      body: jsonEncode({
        'appointment_date': date,
        'appointment_time': time,
      }),
    );
    return _decode(response);
  }

  Future<List<String>> getOccupiedSlots({
    String? token,
    int? doctorId,
    int? departmentId,
    required String date,
  }) async {
    final headers = <String, String>{'Content-Type': 'application/json'};
    final effectiveToken = (token != null && token.isNotEmpty) ? token : staffAuthToken;
    if (effectiveToken != null && effectiveToken.isNotEmpty) {
      headers['Authorization'] = 'Bearer $effectiveToken';
    }
    final params = <String, String>{'date': date};
    if (doctorId != null) params['doctor'] = doctorId.toString();
    if (departmentId != null) params['department'] = departmentId.toString();

    final uri = Uri.parse('$baseUrl/appointments/occupied_slots/').replace(queryParameters: params);
    try {
      final response = await http.get(uri, headers: headers);
      final data = _decodeListOrMap(response);
      if (data is Map && data['occupied_slots'] is List) {
        return (data['occupied_slots'] as List).map((e) => e.toString()).toList();
      }
    } catch (_) {}
    return [];
  }

  Future<Map<String, dynamic>> searchGlobal({
    String? token,
    required String query,
  }) async {
    final headers = <String, String>{'Content-Type': 'application/json'};
    final effectiveToken = (token != null && token.isNotEmpty) ? token : staffAuthToken;
    if (effectiveToken != null && effectiveToken.isNotEmpty) {
      headers['Authorization'] = 'Bearer $effectiveToken';
    }
    final uri = Uri.parse('$baseUrl/search/').replace(queryParameters: {'q': query});
    final response = await http.get(uri, headers: headers);
    final data = _decodeListOrMap(response);
    if (data is Map) {
      return Map<String, dynamic>.from(data);
    }
    return {'doctors': [], 'departments': [], 'appointments': [], 'medical_records': []};
  }

  Future<Map<String, dynamic>> aiChat({
    required String message,
    List<Map<String, dynamic>>? history,
    String? token,
    int? patientId,
    int? doctorId,
  }) {
    return chatWithAI(
      message: message,
      history: history,
      token: token,
      patientId: patientId,
      doctorId: doctorId,
    );
  }

  Future<Map<String, dynamic>> chatWithAI({
    required String message,
    List<Map<String, dynamic>>? history,
    String? token,
    int? patientId,
    int? doctorId,
  }) async {
    final headers = <String, String>{'Content-Type': 'application/json'};
    final effectiveToken = (token != null && token.isNotEmpty) ? token : staffAuthToken;
    if (effectiveToken != null && effectiveToken.isNotEmpty) {
      headers['Authorization'] = 'Bearer $effectiveToken';
    }
    final payload = <String, dynamic>{
      'message': message,
    };
    if (history != null) {
      payload['history'] = history;
    }
    if (patientId != null) {
      payload['patient_id'] = patientId;
    }
    if (doctorId != null) {
      payload['doctor_id'] = doctorId;
    }
    final response = await http.post(
      Uri.parse('$baseUrl/ai/chat/'),
      headers: headers,
      body: jsonEncode(payload),
    );
    return _decode(response);
  }

  // ============================================================
  // STAFF & QUEUE API ENDPOINTS
  // ============================================================

  Future<Map<String, dynamic>> staffLogin({
    required String email,
    required String password,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/auth/staff-login/'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'email': email, 'password': password}),
    );
    final data = _decode(response);
    if (data['access'] != null) {
      staffAuthToken = data['access'].toString();
    }
    return data;
  }

  Future<Map<String, dynamic>> staffRegister({
    required String name,
    required String email,
    required String password,
    required String role,
    required String department,
    String? mobile,
    String? medicalLicenseNumber,
    String? qualification,
    String? specialty,
    String? hospitalName,
    String? city,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/auth/staff-register/'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'name': name,
        'email': email,
        'password': password,
        'role': role,
        'department': department,
        'mobile': mobile ?? '',
        'medical_license': medicalLicenseNumber ?? '',
        'qualification': qualification ?? 'MBBS, MD',
        'specialty': specialty ?? department,
        'hospital_name': hospitalName ?? '',
        'city': city ?? '',
      }),
    );
    final data = _decode(response);
    if (data['access'] != null) {
      staffAuthToken = data['access'].toString();
    }
    return data;
  }

  Future<List<Map<String, dynamic>>> getStaffQueue({
    int? doctorId,
    String? department,
    String? status,
  }) async {
    final params = <String>[];
    if (doctorId != null) params.add('doctor=$doctorId');
    if (department != null && department.isNotEmpty) params.add('department=${Uri.encodeComponent(department)}');
    if (status != null && status.isNotEmpty) params.add('status=${Uri.encodeComponent(status)}');
    final query = params.isNotEmpty ? '?${params.join('&')}' : '';

    final response = await http.get(
      Uri.parse('$baseUrl/staff/queue/$query'),
      headers: _staffHeaders(),
    );
    final data = _decodeListOrMap(response);
    if (data is List) {
      return data.cast<Map<String, dynamic>>();
    }
    return [];
  }

  Future<Map<String, dynamic>> generateStaffToken({
    required String patientName,
    required String patientMobile,
    required int doctorId,
    String? patientGender,
    int? patientAge,
    String? patientEmail,
    String? patientAddress,
    String? reason,
    String priority = 'Normal',
    String? appointmentDate,
    String? appointmentTime,
    bool isWalkIn = false,
  }) async {
    final payload = <String, dynamic>{
      'patient_name': patientName,
      'patient_mobile': patientMobile,
      'doctor_id': doctorId,
      'priority': priority,
      'is_walk_in': isWalkIn,
    };
    if (patientGender != null) payload['patient_gender'] = patientGender;
    if (patientAge != null) payload['patient_age'] = patientAge;
    if (patientEmail != null) payload['patient_email'] = patientEmail;
    if (patientAddress != null) payload['patient_address'] = patientAddress;
    if (reason != null) payload['reason'] = reason;
    if (appointmentDate != null) payload['appointment_date'] = appointmentDate;
    if (appointmentTime != null) payload['appointment_time'] = appointmentTime;

    final response = await http.post(
      Uri.parse('$baseUrl/staff/generate-token/'),
      headers: _staffHeaders(),
      body: jsonEncode(payload),
    );
    return _decode(response);
  }

  Future<List<Map<String, dynamic>>> getDoctorAvailability() async {
    final response = await http.get(
      Uri.parse('$baseUrl/staff/doctor-availability/'),
      headers: _staffHeaders(),
    );
    final data = _decodeListOrMap(response);
    if (data is List) {
      return data.cast<Map<String, dynamic>>();
    }
    return [];
  }

  Future<Map<String, dynamic>> toggleDoctorAvailability(int doctorId, bool isAvailable) async {
    final response = await http.post(
      Uri.parse('$baseUrl/staff/doctors/$doctorId/toggle-availability/'),
      headers: _staffHeaders(),
      body: jsonEncode({'is_available': isAvailable}),
    );
    return _decode(response);
  }

  Future<List<Map<String, dynamic>>> getStaffAppointments({
    int? doctorId,
    String? department,
    String? date,
    String? status,
    String? startDate,
    String? endDate,
    String? priority,
    String? search,
  }) async {
    if (mockStaffAppointmentsForTesting != null) {
      return List.from(mockStaffAppointmentsForTesting!);
    }
    final params = <String>['for_staff=1'];
    if (doctorId != null) params.add('doctor=$doctorId');
    if (department != null && department.isNotEmpty && department != 'All Departments') {
      params.add('department=${Uri.encodeComponent(department)}');
    }
    if (date != null && date.isNotEmpty) params.add('date=${Uri.encodeComponent(date)}');
    if (startDate != null && startDate.isNotEmpty) params.add('start_date=${Uri.encodeComponent(startDate)}');
    if (endDate != null && endDate.isNotEmpty) params.add('end_date=${Uri.encodeComponent(endDate)}');
    if (status != null && status.isNotEmpty && status != 'All Statuses' && status != 'All') {
      params.add('status=${Uri.encodeComponent(status.toLowerCase().replaceAll(' ', '_'))}');
    }
    if (priority != null && priority.isNotEmpty && priority != 'All Priorities' && priority != 'All') {
      params.add('priority=${Uri.encodeComponent(priority)}');
    }
    if (search != null && search.trim().isNotEmpty) {
      params.add('search=${Uri.encodeComponent(search.trim())}');
    }
    final query = '?${params.join('&')}';

    final response = await http.get(
      Uri.parse('$baseUrl/appointments/$query'),
      headers: _staffHeaders(),
    );
    final data = _decodeListOrMap(response);
    if (data is List) {
      return data.cast<Map<String, dynamic>>();
    }
    return [];
  }

  Future<Map<String, dynamic>> callAppointment(int appointmentId) async {
    final response = await http.post(
      Uri.parse('$baseUrl/appointments/$appointmentId/call/'),
      headers: _staffHeaders(),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> startConsultation(int appointmentId) async {
    final response = await http.post(
      Uri.parse('$baseUrl/appointments/$appointmentId/start_consultation/'),
      headers: _staffHeaders(),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> getConsultationContext(int appointmentId) async {
    final response = await http.get(
      Uri.parse('$baseUrl/appointments/$appointmentId/consultation_context/'),
      headers: _staffHeaders(),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> saveConsultationDraft(
    int appointmentId, {
    String? diagnosis,
    String? additionalDiagnosis,
    String? symptoms,
    String? symptomDuration,
    String? symptomSeverity,
    String? vitalBp,
    String? vitalPulse,
    String? vitalTemp,
    String? vitalSpo2,
    String? vitalWeight,
    String? vitalHeight,
    String? clinicalNotes,
    String? prescription,
    String? prescriptionItems,
    String? treatmentAdvice,
    String? investigations,
    String? nextSteps,
    String? followUpDate,
    String? followUpTime,
    String? followUpNotes,
  }) async {
    final payload = <String, dynamic>{};
    if (diagnosis != null) payload['diagnosis'] = diagnosis;
    if (additionalDiagnosis != null) payload['additional_diagnosis'] = additionalDiagnosis;
    if (symptoms != null) payload['symptoms'] = symptoms;
    if (symptomDuration != null) payload['symptom_duration'] = symptomDuration;
    if (symptomSeverity != null) payload['symptom_severity'] = symptomSeverity;
    if (vitalBp != null) payload['vital_bp'] = vitalBp;
    if (vitalPulse != null) payload['vital_pulse'] = vitalPulse;
    if (vitalTemp != null) payload['vital_temp'] = vitalTemp;
    if (vitalSpo2 != null) payload['vital_spo2'] = vitalSpo2;
    if (vitalWeight != null) payload['vital_weight'] = vitalWeight;
    if (vitalHeight != null) payload['vital_height'] = vitalHeight;
    if (clinicalNotes != null) payload['clinical_notes'] = clinicalNotes;
    if (prescription != null) payload['prescription'] = prescription;
    if (prescriptionItems != null) payload['prescription_items'] = prescriptionItems;
    if (treatmentAdvice != null) payload['treatment_advice'] = treatmentAdvice;
    if (investigations != null) payload['investigations'] = investigations;
    if (nextSteps != null) payload['next_steps'] = nextSteps;
    if (followUpDate != null) payload['follow_up_date'] = followUpDate;
    if (followUpTime != null) payload['follow_up_time'] = followUpTime;
    if (followUpNotes != null) payload['follow_up_notes'] = followUpNotes;

    final response = await http.post(
      Uri.parse('$baseUrl/appointments/$appointmentId/save_draft/'),
      headers: _staffHeaders(),
      body: jsonEncode(payload),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> completeConsultation(
    int appointmentId, {
    String? diagnosis,
    String? additionalDiagnosis,
    String? symptoms,
    String? symptomDuration,
    String? symptomSeverity,
    String? vitalBp,
    String? vitalPulse,
    String? vitalTemp,
    String? vitalSpo2,
    String? vitalWeight,
    String? vitalHeight,
    String? clinicalNotes,
    String? prescription,
    String? prescriptionItems,
    String? treatmentAdvice,
    String? investigations,
    String? nextSteps,
    String? followUpDate,
    String? followUpTime,
    String? followUpNotes,
    bool scheduleFollowupAppointment = false,
  }) async {
    final payload = <String, dynamic>{
      'schedule_followup_appointment': scheduleFollowupAppointment,
    };
    if (diagnosis != null) payload['diagnosis'] = diagnosis;
    if (additionalDiagnosis != null) payload['additional_diagnosis'] = additionalDiagnosis;
    if (symptoms != null) payload['symptoms'] = symptoms;
    if (symptomDuration != null) payload['symptom_duration'] = symptomDuration;
    if (symptomSeverity != null) payload['symptom_severity'] = symptomSeverity;
    if (vitalBp != null) payload['vital_bp'] = vitalBp;
    if (vitalPulse != null) payload['vital_pulse'] = vitalPulse;
    if (vitalTemp != null) payload['vital_temp'] = vitalTemp;
    if (vitalSpo2 != null) payload['vital_spo2'] = vitalSpo2;
    if (vitalWeight != null) payload['vital_weight'] = vitalWeight;
    if (vitalHeight != null) payload['vital_height'] = vitalHeight;
    if (clinicalNotes != null) payload['clinical_notes'] = clinicalNotes;
    if (prescription != null) payload['prescription'] = prescription;
    if (prescriptionItems != null) payload['prescription_items'] = prescriptionItems;
    if (treatmentAdvice != null) payload['treatment_advice'] = treatmentAdvice;
    if (investigations != null) payload['investigations'] = investigations;
    if (nextSteps != null) payload['next_steps'] = nextSteps;
    if (followUpDate != null) payload['follow_up_date'] = followUpDate;
    if (followUpTime != null) payload['follow_up_time'] = followUpTime;
    if (followUpNotes != null) payload['follow_up_notes'] = followUpNotes;

    final response = await http.post(
      Uri.parse('$baseUrl/appointments/$appointmentId/complete_consultation/'),
      headers: _staffHeaders(),
      body: jsonEncode(payload),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> checkInAppointment(int appointmentId) async {
    final response = await http.post(
      Uri.parse('$baseUrl/appointments/$appointmentId/check_in/'),
      headers: _staffHeaders(),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> markAppointmentNoShow(int appointmentId) async {
    final response = await http.post(
      Uri.parse('$baseUrl/appointments/$appointmentId/no_show/'),
      headers: _staffHeaders(),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> staffCancelAppointment(int appointmentId) async {
    final response = await http.post(
      Uri.parse('$baseUrl/appointments/$appointmentId/cancel/'),
      headers: _staffHeaders(),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> getDoctorPatients({
    int? doctorId,
    String? search,
    String? gender,
    String? ageGroup,
    String? status,
    String? department,
    String? patientType,
    int page = 1,
    int pageSize = 10,
  }) async {
    final params = <String>[
      'page=$page',
      'page_size=$pageSize',
    ];
    if (doctorId != null) params.add('doctor_id=$doctorId');
    if (search != null && search.trim().isNotEmpty) {
      params.add('search=${Uri.encodeComponent(search.trim())}');
    }
    if (gender != null && gender.isNotEmpty && gender != 'All' && gender != 'All Genders') {
      params.add('gender=${Uri.encodeComponent(gender)}');
    }
    if (ageGroup != null && ageGroup.isNotEmpty && ageGroup != 'All' && ageGroup != 'All Age Groups') {
      params.add('age_group=${Uri.encodeComponent(ageGroup)}');
    }
    if (status != null && status.isNotEmpty && status != 'All' && status != 'All Statuses') {
      params.add('status=${Uri.encodeComponent(status)}');
    }
    if (department != null && department.isNotEmpty && department != 'All Departments') {
      params.add('department=${Uri.encodeComponent(department)}');
    }
    if (patientType != null && patientType.isNotEmpty && patientType != 'All' && patientType != 'All Patient Types') {
      params.add('patient_type=${Uri.encodeComponent(patientType)}');
    }
    final query = params.isNotEmpty ? '?${params.join('&')}' : '';

    final response = await http.get(
      Uri.parse('$baseUrl/staff/doctor-patients/$query'),
      headers: _staffHeaders(),
    );
    final data = _decode(response);
    return data;
  }

  Future<Map<String, dynamic>> addFollowUpAppointment({
    required int patientId,
    required int doctorId,
    required String date,
    required String time,
    String? reason,
  }) async {
    final payload = <String, dynamic>{
      'patient_id': patientId,
      'doctor_id': doctorId,
      'date': date,
      'time': time,
      'reason': reason ?? 'Follow-up consultation',
    };
    final response = await http.post(
      Uri.parse('$baseUrl/staff/doctor-patients/add-follow-up/'),
      headers: _staffHeaders(),
      body: jsonEncode(payload),
    );
    return _decode(response);
  }


  Future<Map<String, dynamic>> getMedicalRecords({
    int? doctorId,
    int? filterDoctorId,
    String? search,
    String? dateRange,
    String? startDate,
    String? endDate,
    String? department,
    String? recordType,
    String? status,
    int? selectedRecordId,
    int? selectedPatientId,
    int page = 1,
    int pageSize = 10,
  }) async {
    final params = <String>[
      'page=$page',
      'page_size=$pageSize',
    ];
    if (doctorId != null) params.add('doctor_id=$doctorId');
    if (filterDoctorId != null) params.add('filter_doctor_id=$filterDoctorId');
    if (search != null && search.trim().isNotEmpty) {
      params.add('search=${Uri.encodeComponent(search.trim())}');
    }
    if (dateRange != null && dateRange.isNotEmpty && dateRange != 'All') {
      params.add('date_range=${Uri.encodeComponent(dateRange)}');
    }
    if (startDate != null && startDate.isNotEmpty) {
      params.add('start_date=${Uri.encodeComponent(startDate)}');
    }
    if (endDate != null && endDate.isNotEmpty) {
      params.add('end_date=${Uri.encodeComponent(endDate)}');
    }
    if (department != null && department.isNotEmpty && department != 'All' && department != 'All Departments') {
      params.add('department=${Uri.encodeComponent(department)}');
    }
    if (recordType != null && recordType.isNotEmpty && recordType != 'All' && recordType != 'All Record Types') {
      params.add('record_type=${Uri.encodeComponent(recordType)}');
    }
    if (status != null && status.isNotEmpty && status != 'All' && status != 'All Statuses') {
      params.add('status=${Uri.encodeComponent(status)}');
    }
    if (selectedRecordId != null) {
      params.add('selected_record_id=$selectedRecordId');
    }
    if (selectedPatientId != null) {
      params.add('selected_patient_id=$selectedPatientId');
    }
    final query = params.isNotEmpty ? '?${params.join('&')}' : '';

    final response = await http.get(
      Uri.parse('$baseUrl/staff/medical-records/$query'),
      headers: _staffHeaders(),
    );
    return _decode(response);
  }

    Future<Map<String, dynamic>> getDoctorSchedule({
    int? doctorId,
    String? date,
  }) async {
    final params = <String>[];
    if (doctorId != null) {
      params.add('doctor_id=$doctorId');
    }
    if (date != null && date.isNotEmpty) {
      params.add('date=${Uri.encodeComponent(date)}');
    }
    final query = params.isNotEmpty ? '?${params.join('&')}' : '';

    final response = await http.get(
      Uri.parse('$baseUrl/staff/doctor-schedule/$query'),
      headers: _staffHeaders(),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> setDoctorWorkingHours({
    required int doctorId,
    required List<Map<String, dynamic>> workingHours,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/staff/doctor-schedule/'),
      headers: _staffHeaders(),
      body: jsonEncode({
        'action': 'set_working_hours',
        'doctor_id': doctorId,
        'working_hours': workingHours,
      }),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> addDoctorBreak({
    required int doctorId,
    String? date,
    int? dayOfWeek,
    required String startTime,
    required String endTime,
    required String reason,
    bool isRecurring = false,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/staff/doctor-schedule/'),
      headers: _staffHeaders(),
      body: jsonEncode({
        'action': 'add_break',
        'doctor_id': doctorId,
        'date': date,
        'day_of_week': dayOfWeek,
        'start_time': startTime,
        'end_time': endTime,
        'reason': reason,
        'is_recurring': isRecurring,
      }),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> markDoctorUnavailable({
    required int doctorId,
    required String startDate,
    String? endDate,
    required String reason,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/staff/doctor-schedule/'),
      headers: _staffHeaders(),
      body: jsonEncode({
        'action': 'mark_unavailable',
        'doctor_id': doctorId,
        'start_date': startDate,
        'end_date': endDate ?? startDate,
        'reason': reason,
      }),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> addDoctorAvailability({
    required int doctorId,
    String? date,
    int? dayOfWeek,
    required String startTime,
    required String endTime,
    int slotDuration = 30,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/staff/doctor-schedule/'),
      headers: _staffHeaders(),
      body: jsonEncode({
        'action': 'add_availability',
        'doctor_id': doctorId,
        'date': date,
        'day_of_week': dayOfWeek,
        'start_time': startTime,
        'end_time': endTime,
        'slot_duration': slotDuration,
      }),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> getDoctorAnalytics({
    int? doctorId,
    String? range,
    String? startDate,
    String? endDate,
  }) async {
    final params = <String>[];
    if (doctorId != null) {
      params.add('doctor_id=$doctorId');
    }
    if (range != null && range.isNotEmpty) {
      params.add('range=${Uri.encodeComponent(range)}');
    }
    if (startDate != null && startDate.isNotEmpty) {
      params.add('start_date=${Uri.encodeComponent(startDate)}');
    }
    if (endDate != null && endDate.isNotEmpty) {
      params.add('end_date=${Uri.encodeComponent(endDate)}');
    }
    final query = params.isNotEmpty ? '?${params.join('&')}' : '';

    final response = await http.get(
      Uri.parse('$baseUrl/staff/doctor-analytics/$query'),
      headers: _staffHeaders(),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> getReceptionistDashboardData({
    String? date,
    String? department,
    String? search,
    String? priority,
    String? status,
  }) async {
    final params = <String>[];
    if (date != null && date.isNotEmpty) {
      params.add('date=${Uri.encodeComponent(date)}');
    }
    if (department != null && department.isNotEmpty && department.toLowerCase() != 'all') {
      params.add('department=${Uri.encodeComponent(department)}');
    }
    if (search != null && search.isNotEmpty) {
      params.add('search=${Uri.encodeComponent(search)}');
    }
    if (priority != null && priority.isNotEmpty && priority.toLowerCase() != 'all') {
      params.add('priority=${Uri.encodeComponent(priority)}');
    }
    if (status != null && status.isNotEmpty && status.toLowerCase() != 'all') {
      params.add('status=${Uri.encodeComponent(status)}');
    }
    final query = params.isNotEmpty ? '?${params.join('&')}' : '';
    final response = await http.get(
      Uri.parse('$baseUrl/staff/receptionist-dashboard/$query'),
      headers: _staffHeaders(),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> registerPatientStaff({
    required String name,
    required String mobile,
    String? email,
    String? gender,
    int? age,
    String? dob,
    String? address,
    String? bloodGroup,
    String? allergies,
    String? chronicConditions,
  }) async {
    final payload = <String, dynamic>{
      'name': name,
      'mobile': mobile,
    };
    if (email != null && email.isNotEmpty) payload['email'] = email;
    if (gender != null && gender.isNotEmpty) payload['gender'] = gender;
    if (age != null) payload['age'] = age;
    if (dob != null && dob.isNotEmpty) payload['date_of_birth'] = dob;
    if (address != null && address.isNotEmpty) payload['address'] = address;
    if (bloodGroup != null && bloodGroup.isNotEmpty) payload['blood_group'] = bloodGroup;
    if (allergies != null && allergies.isNotEmpty) payload['allergies'] = allergies;
    if (chronicConditions != null && chronicConditions.isNotEmpty) {
      payload['chronic_conditions'] = chronicConditions;
    }

    final response = await http.post(
      Uri.parse('$baseUrl/staff/register-patient/'),
      headers: _staffHeaders(),
      body: jsonEncode(payload),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> bookAppointmentStaff({
    required int doctorId,
    required int patientId,
    required String appointmentDate,
    required String appointmentTime,
    String priority = 'Normal',
    String reason = '',
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/appointments/?for_staff=true'),
      headers: _staffHeaders(),
      body: jsonEncode({
        'doctor': doctorId,
        'patient': patientId,
        'appointment_date': appointmentDate,
        'appointment_time': appointmentTime,
        'priority': priority,
        'reason': reason,
      }),
    );
    return _decode(response);
  }

  Future<void> markAllNotificationsRead() async {
    try {
      await http.post(
        Uri.parse('$baseUrl/staff/mark-all-notifications-read/'),
        headers: _staffHeaders(),
      );
    } catch (_) {}
  }

  Future<Map<String, dynamic>> submitAiFeedback({
    required String queryText,
    String predictedIntent = '',
    String predictedDepartment = '',
    double confidence = 0.0,
    required bool helpful,
    String correctedDepartment = '',
    String notes = '',
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/ai/feedback/'),
      headers: _staffHeaders(),
      body: jsonEncode({
        'query_text': queryText,
        'predicted_intent': predictedIntent,
        'predicted_department': predictedDepartment,
        'confidence': confidence,
        'helpful': helpful,
        'corrected_department': correctedDepartment,
        'notes': notes,
      }),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> getAiMetrics() async {
    final response = await http.get(
      Uri.parse('$baseUrl/ai/metrics/'),
      headers: _staffHeaders(),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> getAppointmentQueueStatus({
    required int appointmentId,
    required String token,
  }) async {
    final response = await http.get(
      Uri.parse('$baseUrl/appointments/$appointmentId/queue_status/'),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> getPublicQueueBoard({String? department}) async {
    final query = (department != null && department.trim().isNotEmpty)
        ? '?department=${Uri.encodeComponent(department.trim())}'
        : '';
    final response = await http.get(
      Uri.parse('$baseUrl/queue-board/$query'),
      headers: {'Content-Type': 'application/json'},
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> recordAppointmentVitals({
    required int appointmentId,
    String vitalBp = '',
    String vitalPulse = '',
    String vitalTemp = '',
    String vitalSpo2 = '',
    String vitalWeight = '',
    String vitalHeight = '',
    bool autoEscalate = true,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/appointments/$appointmentId/record_vitals/'),
      headers: _staffHeaders(),
      body: jsonEncode({
        'vital_bp': vitalBp,
        'vital_pulse': vitalPulse,
        'vital_temp': vitalTemp,
        'vital_spo2': vitalSpo2,
        'vital_weight': vitalWeight,
        'vital_height': vitalHeight,
        'auto_escalate': autoEscalate,
      }),
    );
    return _decode(response);
  }

  Future<List<Map<String, dynamic>>> getStaffApplications({
    String statusFilter = 'all',
  }) async {
    final response = await http.get(
      Uri.parse('$baseUrl/staff/applications/?status=$statusFilter'),
      headers: _staffHeaders(),
    );
    final decoded = _decodeListOrMap(response);
    if (decoded is List) {
      return decoded.cast<Map<String, dynamic>>();
    }
    return [];
  }

  Future<Map<String, dynamic>> decideStaffApplication({
    required int profileId,
    required String action,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/staff/applications/$profileId/decision/'),
      headers: _staffHeaders(),
      body: jsonEncode({'action': action}),
    );
    return _decode(response);
  }

  dynamic _decodeListOrMap(http.Response response) {
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception('Server returned ${response.statusCode}');
    }
    return jsonDecode(response.body);
  }

  Map<String, dynamic> _decode(http.Response response) {
    dynamic data;
    try {
      data = jsonDecode(response.body);
    } catch (_) {
      if (response.body.contains('<title>')) {
        final match =
            RegExp(r'<title>(.*?)</title>', dotAll: true).firstMatch(response.body);
        if (match != null) {
          final cleanTitle = match.group(1)!.trim();
          throw Exception(cleanTitle);
        }
      }
      throw Exception(
          'Server returned an error (${response.statusCode}). Please try again.');
    }

    if (response.statusCode < 200 || response.statusCode >= 300) {
      if (data is Map<String, dynamic>) {
        if (data.containsKey('detail')) {
          throw Exception(data['detail'].toString());
        }
        final messages = <String>[];
        data.forEach((key, val) {
          if (val is List) {
            messages.add(val.join(', '));
          } else {
            messages.add(val.toString());
          }
        });
        if (messages.isNotEmpty) {
          throw Exception(messages.join(' '));
        }
        throw Exception(data.toString());
      }
      throw Exception('Request failed with status ${response.statusCode}');
    }

    if (data is! Map<String, dynamic>) {
      throw Exception('Unexpected response format from server');
    }
    return data;
  }
}
