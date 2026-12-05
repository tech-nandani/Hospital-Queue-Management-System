import 'package:flutter/material.dart';

import 'doctor_dashboard_screen.dart';

/// Doctor's Reports & Analytics Screen.
/// Renders the complete CareFlow Doctor Workspace with "Reports & Analytics" active (tab 8),
/// connected directly to the real-time Django backend and MySQL database.
class DoctorReportsAnalyticsScreen extends StatelessWidget {
  final int? doctorId;
  final String? doctorName;
  final String? department;

  const DoctorReportsAnalyticsScreen({
    super.key,
    this.doctorId,
    this.doctorName,
    this.department,
  });

  @override
  Widget build(BuildContext context) {
    return DoctorDashboardScreen(
      initialIndex: 8,
      doctorId: doctorId,
      doctorName: doctorName,
      department: department,
    );
  }
}

