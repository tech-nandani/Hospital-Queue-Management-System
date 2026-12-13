import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'screens/splash/splash_screen.dart';
import 'theme/app_theme.dart';

class CareFlowScrollBehavior extends MaterialScrollBehavior {
  const CareFlowScrollBehavior();

  @override
  Set<PointerDeviceKind> get dragDevices => const {
        PointerDeviceKind.touch,
        PointerDeviceKind.mouse,
        PointerDeviceKind.trackpad,
        PointerDeviceKind.stylus,
        PointerDeviceKind.unknown,
      };
}

void main() {
  runApp(const CareFlowApp());
}

class CareFlowApp extends StatelessWidget {
  const CareFlowApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      title: 'CareFlow — Hospital Queue Portal',
      scrollBehavior: const CareFlowScrollBehavior(),
      theme: AppTheme.lightTheme,
      home: const SplashScreen(),
    );
  }
}
