import 'package:flutter/material.dart';

import '../../models/queue_patient.dart';
import 'doctor_dashboard_screen.dart';

/// Doctor's Consultation Screen.
/// Renders the complete CareFlow Doctor Workspace with "Consultation" active (tab 4),
/// connected directly to the real-time Django backend and MySQL database.
class DoctorConsultationScreen extends StatelessWidget {
  final int? doctorId;
  final String? doctorName;
  final String? department;
  final QueuePatient? initialPatient;

  const DoctorConsultationScreen({
    super.key,
    this.doctorId,
    this.doctorName,
    this.department,
    this.initialPatient,
  });

  @override
  Widget build(BuildContext context) {
    return DoctorDashboardScreen(
      initialIndex: 4,
      doctorId: doctorId,
      doctorName: doctorName,
      department: department,
      initialPatient: initialPatient,
    );
  }
}

