import 'package:flutter/material.dart';

class DoctorAnalyticsData {
  final AnalyticsDoctorInfo doctor;
  final AnalyticsDateRange dateRange;
  final AnalyticsSummaryCards summaryCards;
  final AnalyticsCharts charts;
  final List<AnalyticsInsightItem> recentInsights;
  final List<AnalyticsDetailedReportItem> detailedReports;

  DoctorAnalyticsData({
    required this.doctor,
    required this.dateRange,
    required this.summaryCards,
    required this.charts,
    required this.recentInsights,
    required this.detailedReports,
  });

  factory DoctorAnalyticsData.fromJson(Map<String, dynamic> json) {
    final rawCharts = json['charts'] is Map<String, dynamic>
        ? json['charts'] as Map<String, dynamic>
        : json;

    final rawReports = json['detailed_reports'] ?? json['detailed_report'];

    return DoctorAnalyticsData(
      doctor: AnalyticsDoctorInfo.fromJson(json['doctor'] as Map<String, dynamic>? ?? {}),
      dateRange: AnalyticsDateRange.fromJson(json['date_range'] as Map<String, dynamic>? ?? json),
      summaryCards: AnalyticsSummaryCards.fromJson(json['summary_cards'] as Map<String, dynamic>? ?? {}),
      charts: AnalyticsCharts.fromJson(rawCharts),
      recentInsights: (json['recent_insights'] is List)
          ? (json['recent_insights'] as List)
              .map((e) => AnalyticsInsightItem.fromJson(e as Map<String, dynamic>))
              .toList()
          : [],
      detailedReports: (rawReports is List)
          ? rawReports
              .map((e) => AnalyticsDetailedReportItem.fromJson(e as Map<String, dynamic>))
              .toList()
          : [],
    );
  }
}

class AnalyticsDoctorInfo {
  final int id;
  final String name;
  final String department;
  final String specialty;

  AnalyticsDoctorInfo({
    required this.id,
    required this.name,
    required this.department,
    required this.specialty,
  });

  factory AnalyticsDoctorInfo.fromJson(Map<String, dynamic> json) {
    return AnalyticsDoctorInfo(
      id: json['id'] is int ? json['id'] as int : int.tryParse(json['id']?.toString() ?? '0') ?? 0,
      name: json['name']?.toString() ?? 'Doctor',
      department: json['department']?.toString() ?? 'General',
      specialty: json['specialty']?.toString() ?? '',
    );
  }
}

class AnalyticsDateRange {
  final String key;
  final String label;
  final String startDate;
  final String endDate;
  final String prevStartDate;
  final String prevEndDate;

  AnalyticsDateRange({
    required this.key,
    required this.label,
    required this.startDate,
    required this.endDate,
    required this.prevStartDate,
    required this.prevEndDate,
  });

  factory AnalyticsDateRange.fromJson(Map<String, dynamic> json) {
    return AnalyticsDateRange(
      key: json['key']?.toString() ?? json['range']?.toString() ?? '30_days',
      label: json['label']?.toString() ?? json['range_label']?.toString() ?? 'Last 30 Days',
      startDate: json['start_date']?.toString() ?? '',
      endDate: json['end_date']?.toString() ?? '',
      prevStartDate: json['prev_start_date']?.toString() ?? '',
      prevEndDate: json['prev_end_date']?.toString() ?? '',
    );
  }
}

class AnalyticsGrowthBadge {
  final int pct;
  final String formatted;
  final String direction; // 'up', 'down', 'neutral'
  final bool isFavorable;

  AnalyticsGrowthBadge({
    required this.pct,
    required this.formatted,
    required this.direction,
    required this.isFavorable,
  });

  factory AnalyticsGrowthBadge.fromJson(Map<String, dynamic> json) {
    return AnalyticsGrowthBadge(
      pct: json['pct'] is int ? json['pct'] as int : int.tryParse(json['pct']?.toString() ?? '0') ?? 0,
      formatted: json['formatted']?.toString() ?? '',
      direction: json['direction']?.toString() ?? 'neutral',
      isFavorable: json['is_favorable'] == true,
    );
  }
}

class AnalyticsSummaryCardItem {
  final String value;
  final int growthPct;
  final String growthFormatted;
  final String growthDirection;
  final bool isFavorable;

  AnalyticsSummaryCardItem({
    required this.value,
    required this.growthPct,
    required this.growthFormatted,
    required this.growthDirection,
    required this.isFavorable,
  });

  factory AnalyticsSummaryCardItem.fromJson(Map<String, dynamic> json) {
    final growth = json['growth'] as Map<String, dynamic>? ?? {};
    final pctVal = json['growth_pct'] ?? growth['pct'];

    return AnalyticsSummaryCardItem(
      value: json['value']?.toString() ?? '0',
      growthPct: pctVal is int ? pctVal : int.tryParse(pctVal?.toString() ?? '0') ?? 0,
      growthFormatted: json['growth_formatted']?.toString() ?? growth['formatted']?.toString() ?? '',
      growthDirection: json['growth_direction']?.toString() ?? growth['direction']?.toString() ?? 'neutral',
      isFavorable: json['is_favorable'] == true || growth['is_favorable'] == true,
    );
  }
}

class AnalyticsSummaryCards {
  final AnalyticsSummaryCardItem totalPatients;
  final AnalyticsSummaryCardItem totalAppointments;
  final AnalyticsSummaryCardItem completedConsultations;
  final AnalyticsSummaryCardItem averageWaitingTime;
  final AnalyticsSummaryCardItem noShowCancelled;

  AnalyticsSummaryCards({
    required this.totalPatients,
    required this.totalAppointments,
    required this.completedConsultations,
    required this.averageWaitingTime,
    required this.noShowCancelled,
  });

  factory AnalyticsSummaryCards.fromJson(Map<String, dynamic> json) {
    return AnalyticsSummaryCards(
      totalPatients: AnalyticsSummaryCardItem.fromJson(json['total_patients'] as Map<String, dynamic>? ?? {}),
      totalAppointments: AnalyticsSummaryCardItem.fromJson(json['total_appointments'] as Map<String, dynamic>? ?? {}),
      completedConsultations: AnalyticsSummaryCardItem.fromJson(json['completed_consultations'] as Map<String, dynamic>? ?? {}),
      averageWaitingTime: AnalyticsSummaryCardItem.fromJson(json['average_waiting_time'] as Map<String, dynamic>? ?? {}),
      noShowCancelled: AnalyticsSummaryCardItem.fromJson(json['no_show_cancelled'] as Map<String, dynamic>? ?? {}),
    );
  }
}

class AnalyticsCharts {
  final List<PatientOverTimePoint> patientsOverTime;
  final List<AppointmentOverviewCategory> appointmentOverview;
  final int appointmentOverviewTotal;
  final List<WaitingTimeTrendPoint> waitingTimeTrend;
  final List<QueuePerformanceItem> queuePerformance;
  final List<ConsultationByDayItem> consultationsByDay;
  final List<PatientPriorityCategory> patientsByPriority;
  final List<DepartmentAnalyticsItem> patientsByDepartment;
  final List<PrescriptionAnalyticsItem> prescriptionAnalytics;
  final List<PeakHourItem> peakHours;

  AnalyticsCharts({
    required this.patientsOverTime,
    required this.appointmentOverview,
    required this.appointmentOverviewTotal,
    required this.waitingTimeTrend,
    required this.queuePerformance,
    required this.consultationsByDay,
    required this.patientsByPriority,
    required this.patientsByDepartment,
    required this.prescriptionAnalytics,
    required this.peakHours,
  });

  factory AnalyticsCharts.fromJson(Map<String, dynamic> json) {
    // 1. patients_over_time
    final rawPatientsOverTime = json['patients_over_time'];
    final List<PatientOverTimePoint> patientsOverTime = (rawPatientsOverTime is List)
        ? rawPatientsOverTime.map((e) => PatientOverTimePoint.fromJson(e as Map<String, dynamic>)).toList()
        : [];

    // 2. appointment_overview (can be List or Map with 'categories')
    List rawApptList = [];
    int apptTotal = 0;
    final rawApptOverview = json['appointment_overview'];
    if (rawApptOverview is List) {
      rawApptList = rawApptOverview;
    } else if (rawApptOverview is Map) {
      rawApptList = rawApptOverview['categories'] as List? ?? [];
      apptTotal = rawApptOverview['total'] is int
          ? rawApptOverview['total'] as int
          : int.tryParse(rawApptOverview['total']?.toString() ?? '0') ?? 0;
    }
    if (apptTotal == 0 && json['appointment_overview_total'] != null) {
      final t = json['appointment_overview_total'];
      apptTotal = t is int ? t : int.tryParse(t.toString()) ?? 0;
    }
    final List<AppointmentOverviewCategory> appointmentOverview = rawApptList
        .map((e) => AppointmentOverviewCategory.fromJson(e as Map<String, dynamic>))
        .toList();

    // 3. waiting_time_trend
    final rawWaitTrend = json['waiting_time_trend'] ?? json['average_waiting_time'];
    final List<WaitingTimeTrendPoint> waitingTimeTrend = (rawWaitTrend is List)
        ? rawWaitTrend.map((e) => WaitingTimeTrendPoint.fromJson(e as Map<String, dynamic>)).toList()
        : [];

    // 4. queue_performance
    final rawQueue = json['queue_performance'];
    final List<QueuePerformanceItem> queuePerformance = (rawQueue is List)
        ? rawQueue.map((e) => QueuePerformanceItem.fromJson(e as Map<String, dynamic>)).toList()
        : [];

    // 5. consultations_by_day
    final rawConsultByDay = json['consultations_by_day'];
    final List<ConsultationByDayItem> consultationsByDay = (rawConsultByDay is List)
        ? rawConsultByDay.map((e) => ConsultationByDayItem.fromJson(e as Map<String, dynamic>)).toList()
        : [];

    // 6. patients_by_priority (can be List or Map with 'categories')
    List rawPriorityList = [];
    final rawPriority = json['patients_by_priority'];
    if (rawPriority is List) {
      rawPriorityList = rawPriority;
    } else if (rawPriority is Map) {
      rawPriorityList = rawPriority['categories'] as List? ?? [];
    }
    final List<PatientPriorityCategory> patientsByPriority = rawPriorityList
        .map((e) => PatientPriorityCategory.fromJson(e as Map<String, dynamic>))
        .toList();

    // 7. patients_by_department
    final rawDept = json['patients_by_department'];
    final List<DepartmentAnalyticsItem> patientsByDepartment = (rawDept is List)
        ? rawDept.map((e) => DepartmentAnalyticsItem.fromJson(e as Map<String, dynamic>)).toList()
        : [];

    // 8. prescription_analytics
    final rawRx = json['prescription_analytics'];
    final List<PrescriptionAnalyticsItem> prescriptionAnalytics = (rawRx is List)
        ? rawRx.map((e) => PrescriptionAnalyticsItem.fromJson(e as Map<String, dynamic>)).toList()
        : [];

    // 9. peak_hours
    final rawPeak = json['peak_hours'];
    final List<PeakHourItem> peakHours = (rawPeak is List)
        ? rawPeak.map((e) => PeakHourItem.fromJson(e as Map<String, dynamic>)).toList()
        : [];

    return AnalyticsCharts(
      patientsOverTime: patientsOverTime,
      appointmentOverview: appointmentOverview,
      appointmentOverviewTotal: apptTotal,
      waitingTimeTrend: waitingTimeTrend,
      queuePerformance: queuePerformance,
      consultationsByDay: consultationsByDay,
      patientsByPriority: patientsByPriority,
      patientsByDepartment: patientsByDepartment,
      prescriptionAnalytics: prescriptionAnalytics,
      peakHours: peakHours,
    );
  }
}

class PatientOverTimePoint {
  final String date;
  final String label;
  final int newPatients;
  final int returningPatients;
  final int total;

  PatientOverTimePoint({
    required this.date,
    required this.label,
    required this.newPatients,
    required this.returningPatients,
    required this.total,
  });

  factory PatientOverTimePoint.fromJson(Map<String, dynamic> json) {
    return PatientOverTimePoint(
      date: json['date']?.toString() ?? '',
      label: json['label']?.toString() ?? '',
      newPatients: json['new_patients'] is int ? json['new_patients'] as int : int.tryParse(json['new_patients']?.toString() ?? '0') ?? 0,
      returningPatients: json['returning_patients'] is int ? json['returning_patients'] as int : int.tryParse(json['returning_patients']?.toString() ?? '0') ?? 0,
      total: json['total'] is int ? json['total'] as int : int.tryParse(json['total']?.toString() ?? '0') ?? 0,
    );
  }
}

class AppointmentOverviewCategory {
  final String label;
  final int count;
  final int pct;
  final Color color;

  AppointmentOverviewCategory({
    required this.label,
    required this.count,
    required this.pct,
    required this.color,
  });

  factory AppointmentOverviewCategory.fromJson(Map<String, dynamic> json) {
    return AppointmentOverviewCategory(
      label: json['label']?.toString() ?? json['name']?.toString() ?? '',
      count: json['count'] is int ? json['count'] as int : int.tryParse(json['count']?.toString() ?? '0') ?? 0,
      pct: json['pct'] is int ? json['pct'] as int : int.tryParse(json['pct']?.toString() ?? '0') ?? 0,
      color: _parseHexColor(json['color']?.toString(), const Color(0xFF2563EB)),
    );
  }
}

class WaitingTimeTrendPoint {
  final String date;
  final String label;
  final int avgMinutes;

  WaitingTimeTrendPoint({
    required this.date,
    required this.label,
    required this.avgMinutes,
  });

  factory WaitingTimeTrendPoint.fromJson(Map<String, dynamic> json) {
    final mins = json['avg_minutes'] ?? json['wait_minutes'];
    return WaitingTimeTrendPoint(
      date: json['date']?.toString() ?? '',
      label: json['label']?.toString() ?? '',
      avgMinutes: mins is int ? mins : int.tryParse(mins?.toString() ?? '0') ?? 0,
    );
  }
}

class QueuePerformanceItem {
  final String key;
  final String label;
  final int count;
  final Color color;

  QueuePerformanceItem({
    required this.key,
    required this.label,
    required this.count,
    required this.color,
  });

  factory QueuePerformanceItem.fromJson(Map<String, dynamic> json) {
    return QueuePerformanceItem(
      key: json['key']?.toString() ?? json['status']?.toString() ?? '',
      label: json['label']?.toString() ?? json['status']?.toString() ?? '',
      count: json['count'] is int ? json['count'] as int : int.tryParse(json['count']?.toString() ?? '0') ?? 0,
      color: _parseHexColor(json['color']?.toString(), const Color(0xFF2563EB)),
    );
  }
}

class ConsultationByDayItem {
  final int dayIndex;
  final String dayShort;
  final int count;

  ConsultationByDayItem({
    required this.dayIndex,
    required this.dayShort,
    required this.count,
  });

  factory ConsultationByDayItem.fromJson(Map<String, dynamic> json) {
    return ConsultationByDayItem(
      dayIndex: json['day_index'] is int ? json['day_index'] as int : int.tryParse(json['day_index']?.toString() ?? '0') ?? 0,
      dayShort: json['day_short']?.toString() ?? json['day']?.toString() ?? '',
      count: json['count'] is int ? json['count'] as int : int.tryParse(json['count']?.toString() ?? '0') ?? 0,
    );
  }
}

class PatientPriorityCategory {
  final String priority;
  final int count;
  final int pct;
  final Color color;

  PatientPriorityCategory({
    required this.priority,
    required this.count,
    required this.pct,
    required this.color,
  });

  factory PatientPriorityCategory.fromJson(Map<String, dynamic> json) {
    return PatientPriorityCategory(
      priority: json['priority']?.toString() ?? '',
      count: json['count'] is int ? json['count'] as int : int.tryParse(json['count']?.toString() ?? '0') ?? 0,
      pct: json['pct'] is int ? json['pct'] as int : int.tryParse(json['pct']?.toString() ?? '0') ?? 0,
      color: _parseHexColor(json['color']?.toString(), const Color(0xFF2563EB)),
    );
  }
}

class DepartmentAnalyticsItem {
  final String name;
  final int count;
  final int pct;
  final Color color;

  DepartmentAnalyticsItem({
    required this.name,
    required this.count,
    required this.pct,
    required this.color,
  });

  factory DepartmentAnalyticsItem.fromJson(Map<String, dynamic> json) {
    return DepartmentAnalyticsItem(
      name: json['name']?.toString() ?? '',
      count: json['count'] is int ? json['count'] as int : int.tryParse(json['count']?.toString() ?? '0') ?? 0,
      pct: json['pct'] is int ? json['pct'] as int : int.tryParse(json['pct']?.toString() ?? '0') ?? 0,
      color: _parseHexColor(json['color']?.toString(), const Color(0xFF2563EB)),
    );
  }
}

class PrescriptionAnalyticsItem {
  final String category;
  final int count;
  final Color color;

  PrescriptionAnalyticsItem({
    required this.category,
    required this.count,
    required this.color,
  });

  factory PrescriptionAnalyticsItem.fromJson(Map<String, dynamic> json) {
    return PrescriptionAnalyticsItem(
      category: json['category']?.toString() ?? '',
      count: json['count'] is int ? json['count'] as int : int.tryParse(json['count']?.toString() ?? '0') ?? 0,
      color: _parseHexColor(json['color']?.toString(), const Color(0xFF6366F1)),
    );
  }
}

class PeakHourItem {
  final int hour;
  final String label;
  final int count;

  PeakHourItem({
    required this.hour,
    required this.label,
    required this.count,
  });

  factory PeakHourItem.fromJson(Map<String, dynamic> json) {
    return PeakHourItem(
      hour: json['hour'] is int ? json['hour'] as int : int.tryParse(json['hour']?.toString() ?? '0') ?? 0,
      label: json['label']?.toString() ?? '',
      count: json['count'] is int ? json['count'] as int : int.tryParse(json['count']?.toString() ?? '0') ?? 0,
    );
  }
}

class AnalyticsInsightItem {
  final Color color;
  final String title;
  final String timeAgo;

  AnalyticsInsightItem({
    required this.color,
    required this.title,
    required this.timeAgo,
  });

  factory AnalyticsInsightItem.fromJson(Map<String, dynamic> json) {
    return AnalyticsInsightItem(
      color: _parseHexColor(json['color']?.toString(), const Color(0xFF2563EB)),
      title: json['title']?.toString() ?? '',
      timeAgo: json['time_ago']?.toString() ?? '',
    );
  }
}

class AnalyticsDetailedReportItem {
  final String date;
  final String dateFormatted;
  final int totalPatients;
  final int appointments;
  final int completed;
  final int cancelled;
  final int noShow;
  final String avgWaitTime;
  final String avgConsultationTime;

  AnalyticsDetailedReportItem({
    required this.date,
    required this.dateFormatted,
    required this.totalPatients,
    required this.appointments,
    required this.completed,
    required this.cancelled,
    required this.noShow,
    required this.avgWaitTime,
    required this.avgConsultationTime,
  });

  factory AnalyticsDetailedReportItem.fromJson(Map<String, dynamic> json) {
    return AnalyticsDetailedReportItem(
      date: json['date']?.toString() ?? '',
      dateFormatted: json['date_formatted']?.toString() ?? '',
      totalPatients: json['total_patients'] is int ? json['total_patients'] as int : int.tryParse(json['total_patients']?.toString() ?? '0') ?? 0,
      appointments: json['appointments'] is int ? json['appointments'] as int : int.tryParse(json['appointments']?.toString() ?? '0') ?? 0,
      completed: json['completed'] is int ? json['completed'] as int : int.tryParse(json['completed']?.toString() ?? '0') ?? 0,
      cancelled: json['cancelled'] is int ? json['cancelled'] as int : int.tryParse(json['cancelled']?.toString() ?? '0') ?? 0,
      noShow: json['no_show'] is int ? json['no_show'] as int : int.tryParse(json['no_show']?.toString() ?? '0') ?? 0,
      avgWaitTime: json['avg_wait_time']?.toString() ?? '15 mins',
      avgConsultationTime: json['avg_consultation_time']?.toString() ?? '12 mins',
    );
  }
}

Color _parseHexColor(String? hexString, Color fallback) {
  if (hexString == null || hexString.isEmpty) return fallback;
  final hex = hexString.replaceAll('#', '').trim();
  if (hex.length == 6) {
    return Color(int.parse('FF$hex', radix: 16));
  } else if (hex.length == 8) {
    return Color(int.parse(hex, radix: 16));
  }
  return fallback;
}
