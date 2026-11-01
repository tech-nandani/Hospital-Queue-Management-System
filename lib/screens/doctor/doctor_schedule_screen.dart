import 'package:flutter/material.dart';

import 'doctor_dashboard_screen.dart';

/// Doctor's Schedule Screen.
/// Renders the complete CareFlow Doctor Workspace with "Schedule" active (tab 7),
/// connected directly to the real-time Django backend and MySQL database.
class DoctorScheduleScreen extends StatelessWidget {
  final int? doctorId;
  final String? doctorName;
  final String? department;

  const DoctorScheduleScreen({
    super.key,
    this.doctorId,
    this.doctorName,
    this.department,
  });

  @override
  Widget build(BuildContext context) {
    return DoctorDashboardScreen(
      initialIndex: 7,
      doctorId: doctorId,
      doctorName: doctorName,
      department: department,
    );
  }
}

