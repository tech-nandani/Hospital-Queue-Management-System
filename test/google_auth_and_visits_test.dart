import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:hospital_queue_management/screens/login/patient_login_screen.dart';
import 'package:hospital_queue_management/screens/patient/patient_dashboard_screen.dart';
import 'package:hospital_queue_management/services/patient_service.dart';
import 'package:hospital_queue_management/theme/app_theme.dart';
import 'package:hospital_queue_management/widgets/google_account_picker_dialog.dart';
import 'package:hospital_queue_management/widgets/google_sign_in_button.dart';

void main() {
  setUp(() {
    PatientService.instance.logout();
  });

  tearDown(() {
    PatientService.instance.logout();
  });

  testWidgets('PatientLoginScreen renders GoogleSignInButton and submits account picker without type errors', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: const PatientLoginScreen(),
      ),
    );
    await tester.pump(const Duration(milliseconds: 100));

    expect(find.byType(GoogleSignInButton), findsOneWidget);
    expect(find.text('Continue with Google'), findsOneWidget);

    await tester.tap(find.text('Continue with Google'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 250));

    expect(find.byType(GoogleAccountPickerDialog), findsOneWidget);
    expect(find.text('Sign in with Google'), findsOneWidget);

    // Enter a Google address and submit; verifies Map<String, String> pop works cleanly
    final dialogTextFields = find.descendant(
      of: find.byType(GoogleAccountPickerDialog),
      matching: find.byType(TextField),
    );
    await tester.enterText(dialogTextFields.first, 'patient.google@gmail.com');
    await tester.tap(find.text('Continue with this Account'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));

    expect(find.byType(GoogleAccountPickerDialog), findsNothing);
    expect(find.text('patient.google@gmail.com'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('My Visits filters, retention notice, and cancelled-visit removal work cleanly', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final service = PatientService.instance;
    final cancelled = service.bookAppointment(
      department: 'Cardiology',
      doctor: 'Dr. Vikram Sen',
      date: DateTime(2026, 12, 14),
      time: '09:00 AM',
    );
    service.cancelAppointment(cancelled.id);
    service.bookAppointment(
      department: 'Dermatology',
      doctor: 'Dr. Kavita Shukla',
      date: DateTime(2026, 12, 15),
      time: '10:00 AM',
    );

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: const PatientDashboardScreen(),
      ),
    );
    await tester.pump(const Duration(milliseconds: 150));

    // Switch to My Visits via left rail
    await tester.tap(find.text('My Visits'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 150));

    expect(find.text('All (2)'), findsOneWidget);
    expect(find.text('Upcoming (1)'), findsOneWidget);
    expect(find.text('Cancelled (1)'), findsOneWidget);
    expect(find.text('Clear cancelled (1)'), findsOneWidget);
    expect(
      find.textContaining('auto-clean after 7 days'),
      findsOneWidget,
    );

    // Filter to Cancelled and delete single cancelled visit
    await tester.tap(find.text('Cancelled (1)'));
    await tester.pump();
    expect(find.text('Cardiology'), findsOneWidget);
    expect(find.text('Dermatology'), findsNothing);

    await tester.tap(find.text('Remove'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 200));

    expect(find.text('Cancelled (0)'), findsOneWidget);
    expect(find.text('Cardiology'), findsNothing);
    expect(tester.takeException(), isNull);
  });
}
