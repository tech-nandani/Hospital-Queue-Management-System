import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:hospital_queue_management/screens/login/login_screen.dart';
import 'package:hospital_queue_management/screens/login/patient_login_screen.dart';
import 'package:hospital_queue_management/screens/patient/patient_dashboard_screen.dart';
import 'package:hospital_queue_management/screens/patient/symptom_assistant_screen.dart';
import 'package:hospital_queue_management/screens/patient/widgets/chat_context_panel.dart';
import 'package:hospital_queue_management/screens/role/role_selection_screen.dart';
import 'package:hospital_queue_management/services/symptom_assistant_service.dart';
import 'package:hospital_queue_management/theme/app_theme.dart';

void main() {
  setUp(() {
    SymptomAssistantService.instance.resetForPatient(null, true);
  });

  testWidgets('Desktop menu toggle collapses and re-expands patient sidebar', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(1280, 800);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: const PatientDashboardScreen(),
      ),
    );
    await tester.pump(const Duration(milliseconds: 100));

    expect(find.text('PATIENT SPACE'), findsOneWidget);
    await tester.tap(find.byTooltip('Collapse navigation'));
    await tester.pump();
    expect(find.text('PATIENT SPACE'), findsNothing);

    await tester.tap(find.byTooltip('Open menu'));
    await tester.pump();
    expect(find.text('PATIENT SPACE'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Patient account menu and Logout navigate cleanly to RoleSelectionScreen', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(1280, 800);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: const PatientDashboardScreen(),
      ),
    );
    await tester.pump(const Duration(milliseconds: 100));

    await tester.tap(find.byTooltip('Account options'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));

    expect(find.text('My Profile'), findsOneWidget);
    expect(find.text('Live OPD Queue'), findsOneWidget);
    expect(find.text('Logout'), findsWidgets);

    await tester.tap(find.text('Logout').hitTestable().last);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 600));

    expect(find.byType(RoleSelectionScreen), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Home Emergency Assistance dialog offers working 108 and 112 call actions', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(1280, 800);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: const PatientDashboardScreen(),
      ),
    );
    await tester.pump(const Duration(milliseconds: 100));

    await tester.tap(find.text('Emergency assistance'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 200));

    expect(find.text('Call 108'), findsOneWidget);
    expect(find.text('SOS — 112'), findsOneWidget);

    await tester.tap(find.text('Call 108'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 200));
    expect(tester.takeException(), isNull);
  });

  testWidgets('Forgot Password button opens Account Recovery dialog on Patient and Staff login', (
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

    await tester.tap(find.text('Forgot Password?'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 200));
    expect(find.text('Account Recovery'), findsOneWidget);
    await tester.tap(find.text('Cancel'));
    await tester.pump(const Duration(milliseconds: 200));

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: const LoginScreen(),
      ),
    );
    await tester.pump(const Duration(milliseconds: 100));

    await tester.tap(find.text('Forgot Password?'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 200));
    expect(find.text('Account Recovery'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Modern AI Care UI renders desktop Care Guide toggle and narrow mobile layout cleanly', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(1280, 820);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: Scaffold(
          body: SymptomAssistantScreen(
            onBookAppointment: (_) {},
            onOpenRecords: () {},
            onOpenQueueBoard: () {},
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('CareFlow ML Triage'), findsOneWidget);
    expect(find.text('NLP Triage'), findsOneWidget);
    expect(find.byType(ChatContextPanel), findsOneWidget);

    await tester.tap(find.byTooltip('Hide Care Guide'));
    await tester.pumpAndSettle();
    expect(find.byType(ChatContextPanel), findsNothing);

    await tester.tap(find.byTooltip('Show Care Guide'));
    await tester.pumpAndSettle();
    expect(find.byType(ChatContextPanel), findsOneWidget);

    // Narrow mobile viewport check (no overflow)
    tester.view.physicalSize = const Size(390, 844);
    await tester.pumpAndSettle();
    expect(find.text("Hi! I'm CareFlow AI."), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
