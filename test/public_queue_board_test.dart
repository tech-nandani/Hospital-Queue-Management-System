import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:hospital_queue_management/screens/role/role_selection_screen.dart';
import 'package:hospital_queue_management/theme/app_theme.dart';
import 'package:hospital_queue_management/widgets/public_queue_board_dialog.dart';

void main() {
  testWidgets('RoleSelectionScreen exposes Live Queue button without overflow', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: const RoleSelectionScreen(),
      ),
    );
    await tester.pump(const Duration(milliseconds: 100));

    expect(find.text('CareFlow'), findsOneWidget);
    expect(find.text('Live Queue'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('PublicQueueBoardDialog renders header and department filters', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(1280, 800);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: const RoleSelectionScreen(),
      ),
    );
    await tester.pump(const Duration(milliseconds: 100));

    await tester.tap(find.text('Live Queue'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));

    expect(find.byType(PublicQueueBoardDialog), findsOneWidget);
    expect(find.text('Live OPD Queue Display'), findsOneWidget);
    expect(find.text('Cardiology'), findsOneWidget);
    expect(find.text('Dermatology'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
