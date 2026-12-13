import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';

import '../screens/role/role_selection_screen.dart';
import '../services/patient_service.dart';
import '../services/symptom_assistant_service.dart';
import '../services/verification_service.dart';

/// Shared interactive utility dialogs and contact launchers used across CareFlow.
class CareFlowActions {
  static Future<void> callOrCopyNumber(
    BuildContext context,
    String number, {
    String label = 'Emergency Helpline',
  }) async {
    final cleaned = number.replaceAll(RegExp(r'[^0-9+]'), '');
    final uri = Uri(scheme: 'tel', path: cleaned);
    var launched = false;
    try {
      launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {
      launched = false;
    }

    await Clipboard.setData(ClipboardData(text: number));
    if (!context.mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(
            launched
                ? 'Dialing $label ($number)...'
                : '$label ($number) copied to clipboard. Dial from your phone.',
            style: const TextStyle(fontWeight: FontWeight.w600),
          ),
          backgroundColor: const Color(0xFF0F172A),
          behavior: SnackBarBehavior.floating,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(10),
          ),
        ),
      );
  }

  static Future<void> emailOrCopy(BuildContext context, String email) async {
    final uri = Uri(
      scheme: 'mailto',
      path: email,
      queryParameters: const {'subject': 'CareFlow Support Request'},
    );
    var launched = false;
    try {
      launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {
      launched = false;
    }

    await Clipboard.setData(ClipboardData(text: email));
    if (!context.mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(
            launched
                ? 'Opening mail app for $email...'
                : 'Copied support email ($email) to clipboard.',
            style: const TextStyle(fontWeight: FontWeight.w600),
          ),
          backgroundColor: const Color(0xFF0F172A),
          behavior: SnackBarBehavior.floating,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(10),
          ),
        ),
      );
  }

  static void logoutToRoleSelection(
    BuildContext context, {
    bool isPatient = true,
  }) {
    if (isPatient) {
      PatientService.instance.logout();
      SymptomAssistantService.instance.resetForPatient(null, true);
    } else {
      VerificationService.instance.logout();
    }
    Navigator.of(context).pushAndRemoveUntil(
      MaterialPageRoute(builder: (_) => const RoleSelectionScreen()),
      (route) => false,
    );
  }

  static Future<void> showForgotPasswordDialog(
    BuildContext context, {
    String initialEmail = '',
    bool isStaff = false,
  }) async {
    await showDialog<void>(
      context: context,
      builder: (_) => _ForgotPasswordDialog(
        initialEmail: initialEmail,
        isStaff: isStaff,
      ),
    );
  }
}

class _ForgotPasswordDialog extends StatefulWidget {
  final String initialEmail;
  final bool isStaff;

  const _ForgotPasswordDialog({
    required this.initialEmail,
    required this.isStaff,
  });

  @override
  State<_ForgotPasswordDialog> createState() => _ForgotPasswordDialogState();
}

class _ForgotPasswordDialogState extends State<_ForgotPasswordDialog> {
  late final TextEditingController _emailCtrl;
  bool _submitted = false;

  @override
  void initState() {
    super.initState();
    _emailCtrl = TextEditingController(text: widget.initialEmail);
  }

  @override
  void dispose() {
    _emailCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      title: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: const Color(0xFFEFF6FF),
              borderRadius: BorderRadius.circular(10),
            ),
            child: const Icon(
              Icons.lock_reset_rounded,
              color: Color(0xFF1D72FE),
              size: 20,
            ),
          ),
          const SizedBox(width: 10),
          const Expanded(
            child: Text(
              'Account Recovery',
              style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
            ),
          ),
        ],
      ),
      content: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 400),
        child: _submitted
            ? Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: const Color(0xFFECFDF5),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: const Color(0xFFA7F3D0)),
                ),
                child: Row(
                  children: [
                    const Icon(
                      Icons.check_circle_rounded,
                      color: Color(0xFF059669),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        widget.isStaff
                            ? 'Recovery noted for ${_emailCtrl.text.trim()}. Please contact your Hospital Admin Desk or email support@hqm-health.org for a staff credential reset.'
                            : 'Recovery guidance prepared for ${_emailCtrl.text.trim()}. Contact CareFlow Desk (1800-419-7890) or email support@hqm-health.org to reset access.',
                        style: const TextStyle(
                          fontSize: 12.5,
                          color: Color(0xFF065F46),
                          height: 1.4,
                        ),
                      ),
                    ),
                  ],
                ),
              )
            : Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    widget.isStaff
                        ? 'Enter your registered staff email to request an Admin password reset.'
                        : 'Enter your registered email or mobile number to receive password recovery assistance from CareFlow Desk.',
                    style: const TextStyle(
                      fontSize: 13,
                      color: Color(0xFF475569),
                      height: 1.45,
                    ),
                  ),
                  const SizedBox(height: 14),
                  TextField(
                    controller: _emailCtrl,
                    keyboardType: TextInputType.emailAddress,
                    decoration: InputDecoration(
                      labelText: widget.isStaff
                          ? 'Staff Email'
                          : 'Email or Mobile Number',
                      hintText: 'name@example.com',
                      prefixIcon: const Icon(Icons.mail_outline_rounded),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                  ),
                ],
              ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: Text(_submitted ? 'Done' : 'Cancel'),
        ),
        if (!_submitted)
          FilledButton(
            onPressed: () {
              if (_emailCtrl.text.trim().isEmpty) return;
              setState(() => _submitted = true);
            },
            style: FilledButton.styleFrom(
              backgroundColor: const Color(0xFF1D72FE),
            ),
            child: const Text('Request Help'),
          ),
      ],
    );
  }
}
