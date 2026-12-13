import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hospital_queue_management/models/queue_patient.dart';
import 'package:hospital_queue_management/screens/nurse/nurse_dashboard_screen.dart';
import 'package:hospital_queue_management/services/queue_service.dart';

void main() {
  testWidgets('NurseDashboardScreen Triage page renders all 4 vitals inputs and alerts on low SpO2', (tester) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(QueueService.instance.clearForTesting);

    QueueService.instance.setPatientsForTesting([
      QueuePatient(
        id: '101',
        token: 1,
        name: 'Riya Patient',
        age: 29,
        gender: 'Female',
        phone: '9876543210',
        reason: 'Fever and shortness of breath',
        priority: 'Normal',
        time: '10:00 AM',
        department: 'Cardiology',
        doctorId: 1,
        status: 'Waiting',
      ),
    ]);

    await tester.pumpWidget(
      const MaterialApp(
        home: NurseDashboardScreen(
          nurseName: 'Nurse Meera',
          department: 'Cardiology',
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Open Triage tab in desktop navigation rail
    await tester.tap(find.text('Triage & Vitals'));
    await tester.pumpAndSettle();

    expect(find.text('Triage & vitals'), findsOneWidget);
    expect(find.text('Riya Patient'), findsOneWidget);
    expect(find.text('SpO2'), findsAtLeastNWidgets(1));

    // Enter critical SpO2 (< 94%) in the 4th TextField (Temp, BP, Pulse, SpO2)
    final fields = find.byType(TextField);
    expect(fields, findsNWidgets(4));
    await tester.enterText(fields.at(0), '39.5');
    await tester.enterText(fields.at(3), '88');
    await tester.tap(find.text('Save vitals').first);
    await tester.pumpAndSettle();

    expect(find.textContaining('Low SpO2'), findsAtLeastNWidgets(1));
  });
}
