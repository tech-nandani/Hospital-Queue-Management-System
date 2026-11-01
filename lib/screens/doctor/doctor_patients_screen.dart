import 'package:flutter/material.dart';

import 'doctor_dashboard_screen.dart';

/// Doctor's authorized Patients Screen.
/// Renders the complete CareFlow Doctor Workspace with "Patients" active,
/// connected directly to the real-time Django backend and MySQL database.
class DoctorPatientsScreen extends StatelessWidget {
  final int? doctorId;
  final String? doctorName;
  final String? department;

  const DoctorPatientsScreen({
    super.key,
    this.doctorId,
    this.doctorName,
    this.department,
  });

  @override
  Widget build(BuildContext context) {
    return DoctorDashboardScreen(
      initialIndex: 3,
      doctorId: doctorId,
      doctorName: doctorName,
      department: department,
    );
  }
}

