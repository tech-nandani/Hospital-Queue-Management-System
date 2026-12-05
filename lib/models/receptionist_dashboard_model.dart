class ReceptionistDashboardData {
  final ReceptionistMetrics metrics;
  final List<ReceptionistQueueItem> todayQueue;
  final List<ReceptionistUpcomingItem> upcomingAppointments;
  final List<ReceptionistActivityItem> todayActivity;
  final List<ReceptionistDepartmentItem> departments;
  final List<ReceptionistDoctorItem> doctors;
  final String date;
  final int unreadNotifications;

  ReceptionistDashboardData({
    required this.metrics,
    required this.todayQueue,
    required this.upcomingAppointments,
    required this.todayActivity,
    required this.departments,
    required this.doctors,
    required this.date,
    required this.unreadNotifications,
  });

  factory ReceptionistDashboardData.fromJson(Map<String, dynamic> json) {
    return ReceptionistDashboardData(
      metrics: ReceptionistMetrics.fromJson(
        json['metrics'] is Map<String, dynamic> ? json['metrics'] : {},
      ),
      todayQueue: (json['today_queue'] as List<dynamic>? ?? [])
          .map((e) => ReceptionistQueueItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      upcomingAppointments: (json['upcoming_appointments'] as List<dynamic>? ?? [])
          .map((e) => ReceptionistUpcomingItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      todayActivity: (json['today_activity'] as List<dynamic>? ?? [])
          .map((e) => ReceptionistActivityItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      departments: (json['departments'] as List<dynamic>? ?? [])
          .map((e) => ReceptionistDepartmentItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      doctors: (json['doctors'] as List<dynamic>? ?? [])
          .map((e) => ReceptionistDoctorItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      date: json['date']?.toString() ?? '',
      unreadNotifications: json['unread_notifications'] is int
          ? json['unread_notifications']
          : int.tryParse(json['unread_notifications']?.toString() ?? '0') ?? 0,
    );
  }
}

class ReceptionistMetrics {
  final int totalPatientsToday;
  final String? totalPatientsGrowth;
  final int todaysAppointments;
  final String? todaysAppointmentsGrowth;
  final int currentlyWaiting;
  final int checkedIn;

  ReceptionistMetrics({
    required this.totalPatientsToday,
    this.totalPatientsGrowth,
    required this.todaysAppointments,
    this.todaysAppointmentsGrowth,
    required this.currentlyWaiting,
    required this.checkedIn,
  });

  factory ReceptionistMetrics.fromJson(Map<String, dynamic> json) {
    return ReceptionistMetrics(
      totalPatientsToday: json['total_patients_today'] is int
          ? json['total_patients_today']
          : int.tryParse(json['total_patients_today']?.toString() ?? '0') ?? 0,
      totalPatientsGrowth: json['total_patients_growth']?.toString(),
      todaysAppointments: json['todays_appointments'] is int
          ? json['todays_appointments']
          : int.tryParse(json['todays_appointments']?.toString() ?? '0') ?? 0,
      todaysAppointmentsGrowth: json['todays_appointments_growth']?.toString(),
      currentlyWaiting: json['currently_waiting'] is int
          ? json['currently_waiting']
          : int.tryParse(json['currently_waiting']?.toString() ?? '0') ?? 0,
      checkedIn: json['checked_in'] is int
          ? json['checked_in']
          : int.tryParse(json['checked_in']?.toString() ?? '0') ?? 0,
    );
  }
}

class ReceptionistQueueItem {
  final int id;
  final String token;
  final int rawToken;
  final int patientId;
  final String patientName;
  final int? age;
  final String gender;
  final String ageGender;
  final String phone;
  final String department;
  final int departmentId;
  final String doctorName;
  final int doctorId;
  final String priority;
  final String status;
  final String appointmentTime;
  final int estimatedWaitMinutes;
  final String reason;

  ReceptionistQueueItem({
    required this.id,
    required this.token,
    required this.rawToken,
    required this.patientId,
    required this.patientName,
    this.age,
    required this.gender,
    required this.ageGender,
    required this.phone,
    required this.department,
    required this.departmentId,
    required this.doctorName,
    required this.doctorId,
    required this.priority,
    required this.status,
    required this.appointmentTime,
    required this.estimatedWaitMinutes,
    required this.reason,
  });

  factory ReceptionistQueueItem.fromJson(Map<String, dynamic> json) {
    return ReceptionistQueueItem(
      id: json['id'] is int ? json['id'] : int.tryParse(json['id']?.toString() ?? '0') ?? 0,
      token: json['token']?.toString() ?? '',
      rawToken: json['raw_token'] is int ? json['raw_token'] : int.tryParse(json['raw_token']?.toString() ?? '0') ?? 0,
      patientId: json['patient_id'] is int ? json['patient_id'] : int.tryParse(json['patient_id']?.toString() ?? '0') ?? 0,
      patientName: json['patient_name']?.toString() ?? '',
      age: json['age'] != null ? int.tryParse(json['age'].toString()) : null,
      gender: json['gender']?.toString() ?? '',
      ageGender: json['age_gender']?.toString() ?? '—',
      phone: json['phone']?.toString() ?? '',
      department: json['department']?.toString() ?? '',
      departmentId: json['department_id'] is int ? json['department_id'] : int.tryParse(json['department_id']?.toString() ?? '0') ?? 0,
      doctorName: json['doctor_name']?.toString() ?? '',
      doctorId: json['doctor_id'] is int ? json['doctor_id'] : int.tryParse(json['doctor_id']?.toString() ?? '0') ?? 0,
      priority: json['priority']?.toString() ?? 'Normal',
      status: json['status']?.toString() ?? 'waiting',
      appointmentTime: json['appointment_time']?.toString() ?? '—',
      estimatedWaitMinutes: json['estimated_wait_minutes'] is int ? json['estimated_wait_minutes'] : 15,
      reason: json['reason']?.toString() ?? '',
    );
  }
}

class ReceptionistUpcomingItem {
  final int id;
  final String patientName;
  final String department;
  final String doctorName;
  final String time;
  final String date;
  final String token;

  ReceptionistUpcomingItem({
    required this.id,
    required this.patientName,
    required this.department,
    required this.doctorName,
    required this.time,
    required this.date,
    required this.token,
  });

  factory ReceptionistUpcomingItem.fromJson(Map<String, dynamic> json) {
    return ReceptionistUpcomingItem(
      id: json['id'] is int ? json['id'] : int.tryParse(json['id']?.toString() ?? '0') ?? 0,
      patientName: json['patient_name']?.toString() ?? '',
      department: json['department']?.toString() ?? '',
      doctorName: json['doctor_name']?.toString() ?? '',
      time: json['time']?.toString() ?? '—',
      date: json['date']?.toString() ?? '',
      token: json['token']?.toString() ?? '',
    );
  }
}

class ReceptionistActivityItem {
  final int id;
  final String type;
  final String title;
  final String details;
  final String time;
  final String date;

  ReceptionistActivityItem({
    required this.id,
    required this.type,
    required this.title,
    required this.details,
    required this.time,
    required this.date,
  });

  factory ReceptionistActivityItem.fromJson(Map<String, dynamic> json) {
    return ReceptionistActivityItem(
      id: json['id'] is int ? json['id'] : int.tryParse(json['id']?.toString() ?? '0') ?? 0,
      type: json['type']?.toString() ?? 'check_in',
      title: json['title']?.toString() ?? '',
      details: json['details']?.toString() ?? '',
      time: json['time']?.toString() ?? '',
      date: json['date']?.toString() ?? '',
    );
  }
}

class ReceptionistDepartmentItem {
  final int id;
  final String name;

  ReceptionistDepartmentItem({required this.id, required this.name});

  factory ReceptionistDepartmentItem.fromJson(Map<String, dynamic> json) {
    return ReceptionistDepartmentItem(
      id: json['id'] is int ? json['id'] : int.tryParse(json['id']?.toString() ?? '0') ?? 0,
      name: json['name']?.toString() ?? '',
    );
  }
}

class ReceptionistDoctorItem {
  final int id;
  final String name;
  final String department;
  final int departmentId;
  final String specialty;
  final bool isAvailable;
  final String role;

  ReceptionistDoctorItem({
    required this.id,
    required this.name,
    required this.department,
    required this.departmentId,
    required this.specialty,
    required this.isAvailable,
    required this.role,
  });

  factory ReceptionistDoctorItem.fromJson(Map<String, dynamic> json) {
    return ReceptionistDoctorItem(
      id: json['id'] is int ? json['id'] : int.tryParse(json['id']?.toString() ?? '0') ?? 0,
      name: json['name']?.toString() ?? '',
      department: json['department']?.toString() ?? '',
      departmentId: json['department_id'] is int ? json['department_id'] : int.tryParse(json['department_id']?.toString() ?? '0') ?? 0,
      specialty: json['specialty']?.toString() ?? '',
      isAvailable: json['is_available'] == true,
      role: json['role']?.toString() ?? 'Doctor',
    );
  }
}
