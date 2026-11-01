class DoctorScheduleData {
  final DoctorScheduleDoctorInfo doctor;
  final String selectedDate;
  final String selectedDateFormatted;
  final DoctorScheduleSummary summary;
  final List<DoctorWorkingHourItem> workingHours;
  final List<DoctorTimelineSlot> timelineSlots;
  final Map<String, CalendarDayEventStatus> calendarEvents;
  final List<DoctorUpcomingAppointmentItem> upcomingAppointments;
  final List<DoctorScheduleChangeItem> recentChanges;
  final DoctorQuickStats quickStats;

  DoctorScheduleData({
    required this.doctor,
    required this.selectedDate,
    required this.selectedDateFormatted,
    required this.summary,
    required this.workingHours,
    required this.timelineSlots,
    required this.calendarEvents,
    required this.upcomingAppointments,
    required this.recentChanges,
    required this.quickStats,
  });

  factory DoctorScheduleData.fromJson(Map<String, dynamic> json) {
    final rawCalendar = json['calendar_events'] as Map<String, dynamic>? ?? {};
    final parsedCalendar = <String, CalendarDayEventStatus>{};
    rawCalendar.forEach((key, val) {
      if (val is Map<String, dynamic>) {
        parsedCalendar[key] = CalendarDayEventStatus.fromJson(val);
      }
    });

    return DoctorScheduleData(
      doctor: DoctorScheduleDoctorInfo.fromJson(json['doctor'] as Map<String, dynamic>? ?? {}),
      selectedDate: json['selected_date']?.toString() ?? '',
      selectedDateFormatted: json['selected_date_formatted']?.toString() ?? '',
      summary: DoctorScheduleSummary.fromJson(json['summary'] as Map<String, dynamic>? ?? {}),
      workingHours: (json['working_hours'] as List? ?? [])
          .map((e) => DoctorWorkingHourItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      timelineSlots: (json['timeline_slots'] as List? ?? [])
          .map((e) => DoctorTimelineSlot.fromJson(e as Map<String, dynamic>))
          .toList(),
      calendarEvents: parsedCalendar,
      upcomingAppointments: (json['upcoming_appointments'] as List? ?? [])
          .map((e) => DoctorUpcomingAppointmentItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      recentChanges: (json['recent_changes'] as List? ?? [])
          .map((e) => DoctorScheduleChangeItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      quickStats: DoctorQuickStats.fromJson(json['quick_stats'] as Map<String, dynamic>? ?? {}),
    );
  }
}

class DoctorScheduleDoctorInfo {
  final int id;
  final String name;
  final String department;

  DoctorScheduleDoctorInfo({
    required this.id,
    required this.name,
    required this.department,
  });

  factory DoctorScheduleDoctorInfo.fromJson(Map<String, dynamic> json) {
    return DoctorScheduleDoctorInfo(
      id: json['id'] is int ? json['id'] as int : int.tryParse(json['id']?.toString() ?? '0') ?? 0,
      name: json['name']?.toString() ?? 'Doctor',
      department: json['department']?.toString() ?? 'General Medicine',
    );
  }
}

class DoctorScheduleSummary {
  final int todayAppointments;
  final String availableHours;
  final String availableHoursSubtitle;
  final int bookedSlots;
  final int availableSlots;
  final String availableSlotsSubtitle;

  DoctorScheduleSummary({
    required this.todayAppointments,
    required this.availableHours,
    required this.availableHoursSubtitle,
    required this.bookedSlots,
    required this.availableSlots,
    required this.availableSlotsSubtitle,
  });

  factory DoctorScheduleSummary.fromJson(Map<String, dynamic> json) {
    return DoctorScheduleSummary(
      todayAppointments: json['today_appointments'] is int
          ? json['today_appointments'] as int
          : int.tryParse(json['today_appointments']?.toString() ?? '0') ?? 0,
      availableHours: json['available_hours']?.toString() ?? '0 hrs',
      availableHoursSubtitle: json['available_hours_subtitle']?.toString() ?? '',
      bookedSlots: json['booked_slots'] is int
          ? json['booked_slots'] as int
          : int.tryParse(json['booked_slots']?.toString() ?? '0') ?? 0,
      availableSlots: json['available_slots'] is int
          ? json['available_slots'] as int
          : int.tryParse(json['available_slots']?.toString() ?? '0') ?? 0,
      availableSlotsSubtitle: json['available_slots_subtitle']?.toString() ?? '',
    );
  }
}

class DoctorWorkingHourItem {
  final int dayOfWeek;
  final String dayName;
  final bool isAvailable;
  final String startTime;
  final String endTime;
  final int slotDuration;
  final int bufferTime;
  final String formattedTime;

  DoctorWorkingHourItem({
    required this.dayOfWeek,
    required this.dayName,
    required this.isAvailable,
    required this.startTime,
    required this.endTime,
    required this.slotDuration,
    required this.bufferTime,
    required this.formattedTime,
  });

  factory DoctorWorkingHourItem.fromJson(Map<String, dynamic> json) {
    return DoctorWorkingHourItem(
      dayOfWeek: json['day_of_week'] is int ? json['day_of_week'] as int : int.tryParse(json['day_of_week']?.toString() ?? '0') ?? 0,
      dayName: json['day_name']?.toString() ?? '',
      isAvailable: json['is_available'] == true || json['is_available']?.toString().toLowerCase() == 'true',
      startTime: json['start_time']?.toString() ?? '09:00 AM',
      endTime: json['end_time']?.toString() ?? '05:00 PM',
      slotDuration: json['slot_duration'] is int ? json['slot_duration'] as int : int.tryParse(json['slot_duration']?.toString() ?? '30') ?? 30,
      bufferTime: json['buffer_time'] is int ? json['buffer_time'] as int : int.tryParse(json['buffer_time']?.toString() ?? '0') ?? 0,
      formattedTime: json['formatted_time']?.toString() ?? (json['is_available'] == true ? '09:00 AM - 05:00 PM' : 'Unavailable'),
    );
  }
}

class DoctorTimelineSlot {
  final String timeRange;
  final String startTime;
  final String endTime;
  final String slotType; // 'Appointment', 'Break', 'Unavailable', 'Available Slot', 'Past Slot'
  final bool isPast;
  final bool isCurrent;
  final String? patientName;
  final String? tokenNo;
  final int? appointmentId;
  final String? appointmentType; // 'Consultation', 'Follow-up', 'General Visit'
  final String? status;
  final String? reason;

  DoctorTimelineSlot({
    required this.timeRange,
    required this.startTime,
    required this.endTime,
    required this.slotType,
    this.isPast = false,
    this.isCurrent = false,
    this.patientName,
    this.tokenNo,
    this.appointmentId,
    this.appointmentType,
    this.status,
    this.reason,
  });

  factory DoctorTimelineSlot.fromJson(Map<String, dynamic> json) {
    return DoctorTimelineSlot(
      timeRange: json['time_range']?.toString() ?? '',
      startTime: json['start_time']?.toString() ?? '',
      endTime: json['end_time']?.toString() ?? '',
      slotType: json['slot_type']?.toString() ?? 'Available Slot',
      isPast: json['is_past'] == true || json['slot_type'] == 'Past Slot',
      isCurrent: json['is_current'] == true,
      patientName: json['patient_name']?.toString(),
      tokenNo: json['token_no']?.toString(),
      appointmentId: json['appointment_id'] is int ? json['appointment_id'] as int : int.tryParse(json['appointment_id']?.toString() ?? ''),
      appointmentType: json['appointment_type']?.toString(),
      status: json['status']?.toString(),
      reason: json['reason']?.toString(),
    );
  }
}

class CalendarDayEventStatus {
  final bool hasAvailable;
  final bool hasBooked;
  final bool hasBreak;
  final bool hasUnavailable;

  CalendarDayEventStatus({
    required this.hasAvailable,
    required this.hasBooked,
    required this.hasBreak,
    required this.hasUnavailable,
  });

  factory CalendarDayEventStatus.fromJson(Map<String, dynamic> json) {
    return CalendarDayEventStatus(
      hasAvailable: json['has_available'] == true,
      hasBooked: json['has_booked'] == true,
      hasBreak: json['has_break'] == true,
      hasUnavailable: json['has_unavailable'] == true,
    );
  }
}

class DoctorUpcomingAppointmentItem {
  final int id;
  final String time;
  final String date;
  final String patientName;
  final String tokenNo;
  final String type;
  final String status;

  DoctorUpcomingAppointmentItem({
    required this.id,
    required this.time,
    required this.date,
    required this.patientName,
    required this.tokenNo,
    required this.type,
    required this.status,
  });

  factory DoctorUpcomingAppointmentItem.fromJson(Map<String, dynamic> json) {
    return DoctorUpcomingAppointmentItem(
      id: json['id'] is int ? json['id'] as int : int.tryParse(json['id']?.toString() ?? '0') ?? 0,
      time: json['time']?.toString() ?? '',
      date: json['date']?.toString() ?? '',
      patientName: json['patient_name']?.toString() ?? 'Patient',
      tokenNo: json['token_no']?.toString() ?? '#A-1',
      type: json['type']?.toString() ?? 'Consultation',
      status: json['status']?.toString() ?? 'Scheduled',
    );
  }
}

class DoctorScheduleChangeItem {
  final int id;
  final String dateTime;
  final String type; // 'Break', 'Unavailable', 'Working Hours', 'Availability'
  final String details;

  DoctorScheduleChangeItem({
    required this.id,
    required this.dateTime,
    required this.type,
    required this.details,
  });

  factory DoctorScheduleChangeItem.fromJson(Map<String, dynamic> json) {
    return DoctorScheduleChangeItem(
      id: json['id'] is int ? json['id'] as int : int.tryParse(json['id']?.toString() ?? '0') ?? 0,
      dateTime: json['date_time']?.toString() ?? '',
      type: json['type']?.toString() ?? 'Working Hours',
      details: json['details']?.toString() ?? '',
    );
  }
}

class DoctorQuickStats {
  final int totalSlots;
  final int bookedCount;
  final int bookedPct;
  final int availableCount;
  final int availablePct;
  final int breakCount;
  final int breakPct;
  final int unavailableCount;
  final int unavailablePct;

  DoctorQuickStats({
    required this.totalSlots,
    required this.bookedCount,
    required this.bookedPct,
    required this.availableCount,
    required this.availablePct,
    required this.breakCount,
    required this.breakPct,
    required this.unavailableCount,
    required this.unavailablePct,
  });

  factory DoctorQuickStats.fromJson(Map<String, dynamic> json) {
    return DoctorQuickStats(
      totalSlots: json['total_slots'] is int ? json['total_slots'] as int : int.tryParse(json['total_slots']?.toString() ?? '0') ?? 0,
      bookedCount: json['booked_count'] is int ? json['booked_count'] as int : int.tryParse(json['booked_count']?.toString() ?? '0') ?? 0,
      bookedPct: json['booked_pct'] is int ? json['booked_pct'] as int : int.tryParse(json['booked_pct']?.toString() ?? '0') ?? 0,
      availableCount: json['available_count'] is int ? json['available_count'] as int : int.tryParse(json['available_count']?.toString() ?? '0') ?? 0,
      availablePct: json['available_pct'] is int ? json['available_pct'] as int : int.tryParse(json['available_pct']?.toString() ?? '0') ?? 0,
      breakCount: json['break_count'] is int ? json['break_count'] as int : int.tryParse(json['break_count']?.toString() ?? '0') ?? 0,
      breakPct: json['break_pct'] is int ? json['break_pct'] as int : int.tryParse(json['break_pct']?.toString() ?? '0') ?? 0,
      unavailableCount: json['unavailable_count'] is int ? json['unavailable_count'] as int : int.tryParse(json['unavailable_count']?.toString() ?? '0') ?? 0,
      unavailablePct: json['unavailable_pct'] is int ? json['unavailable_pct'] as int : int.tryParse(json['unavailable_pct']?.toString() ?? '0') ?? 0,
    );
  }
}

