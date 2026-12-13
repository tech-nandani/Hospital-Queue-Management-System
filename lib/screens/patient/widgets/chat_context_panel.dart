import 'package:flutter/material.dart';

import '../../../widgets/careflow_dialogs.dart';

class ChatContextPanel extends StatelessWidget {
  final VoidCallback? onClose;
  final VoidCallback? onOpenBooking;
  final VoidCallback? onOpenRecords;
  final VoidCallback? onOpenQueueBoard;

  const ChatContextPanel({
    super.key,
    this.onClose,
    this.onOpenBooking,
    this.onOpenRecords,
    this.onOpenQueueBoard,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 300,
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(
          left: BorderSide(color: Color(0xFFE5E0F5), width: 1),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header
          Container(
            padding: const EdgeInsets.fromLTRB(16, 14, 12, 14),
            decoration: const BoxDecoration(
              gradient: LinearGradient(
                colors: [Color(0xFFF8F6FF), Color(0xFFFFFFFF)],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              border: Border(
                bottom: BorderSide(color: Color(0xFFEDF2F7), width: 1),
              ),
            ),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(7),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF3F0FF),
                    borderRadius: BorderRadius.circular(9),
                  ),
                  child: const Icon(
                    Icons.shield_outlined,
                    size: 16,
                    color: Color(0xFF7C5CFC),
                  ),
                ),
                const SizedBox(width: 10),
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Care Guide',
                        style: TextStyle(
                          color: Color(0xFF0F172A),
                          fontSize: 14,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      Text(
                        'Hotlines & visit prep',
                        style: TextStyle(
                          color: Color(0xFF64748B),
                          fontSize: 11,
                        ),
                      ),
                    ],
                  ),
                ),
                if (onClose != null)
                  IconButton(
                    icon: const Icon(Icons.close_rounded, size: 18),
                    color: const Color(0xFF64748B),
                    onPressed: onClose,
                    tooltip: 'Close panel',
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(),
                  ),
              ],
            ),
          ),

          // Scrollable Info Items
          Expanded(
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                // Interactive Emergency Hotlines Card
                Container(
                  padding: const EdgeInsets.all(13),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFFF1F2),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: const Color(0xFFFECDD3)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Row(
                        children: [
                          Icon(
                            Icons.emergency_rounded,
                            size: 16,
                            color: Color(0xFFE11D48),
                          ),
                          SizedBox(width: 6),
                          Expanded(
                            child: Text(
                              'Emergency Hotlines',
                              style: TextStyle(
                                color: Color(0xFF9F1239),
                                fontSize: 12.5,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      _contactRow(
                        context,
                        label: 'Ambulance',
                        number: '108',
                      ),
                      _contactRow(
                        context,
                        label: 'National SOS',
                        number: '112',
                      ),
                      _contactRow(
                        context,
                        label: 'Hospital Desk',
                        number: '1800-419-7890',
                        isLast: true,
                      ),
                    ],
                  ),
                ),

                const SizedBox(height: 18),

                // Quick Portal Navigation
                const Text(
                  'QUICK ACTIONS',
                  style: TextStyle(
                    color: Color(0xFF64748B),
                    fontSize: 10.5,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 0.7,
                  ),
                ),
                const SizedBox(height: 8),
                if (onOpenBooking != null)
                  _quickLinkTile(
                    icon: Icons.calendar_month_rounded,
                    color: const Color(0xFF1D72FE),
                    bgColor: const Color(0xFFEFF6FF),
                    title: 'Schedule a Visit',
                    subtitle: 'Choose doctor & time slot',
                    onTap: onOpenBooking!,
                  ),
                if (onOpenQueueBoard != null)
                  _quickLinkTile(
                    icon: Icons.tv_rounded,
                    color: const Color(0xFF7C5CFC),
                    bgColor: const Color(0xFFF3F0FF),
                    title: 'Live OPD Queue',
                    subtitle: 'Check current token waits',
                    onTap: onOpenQueueBoard!,
                  ),
                if (onOpenRecords != null)
                  _quickLinkTile(
                    icon: Icons.folder_shared_outlined,
                    color: const Color(0xFF059669),
                    bgColor: const Color(0xFFECFDF5),
                    title: 'Medical Records',
                    subtitle: 'Open prescriptions & visits',
                    onTap: onOpenRecords!,
                  ),

                const SizedBox(height: 16),

                // Preparation Checklist
                const Text(
                  'BEFORE YOUR DOCTOR VISIT',
                  style: TextStyle(
                    color: Color(0xFF64748B),
                    fontSize: 10.5,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 0.7,
                  ),
                ),
                const SizedBox(height: 10),
                _tipItem(
                  Icons.timer_outlined,
                  'Track onset',
                  'Note the day and time your symptoms started.',
                ),
                _tipItem(
                  Icons.medication_outlined,
                  'Medication list',
                  'Keep active prescriptions and supplements handy.',
                ),
                _tipItem(
                  Icons.trending_up_rounded,
                  'Severity triggers',
                  'Share what worsens or relieves discomfort.',
                ),

                const SizedBox(height: 12),

                // Privacy Note
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: const Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Icon(
                        Icons.lock_outline_rounded,
                        size: 15,
                        color: Color(0xFF7C5CFC),
                      ),
                      SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          'Your health conversations are confidential and session-isolated.',
                          style: TextStyle(
                            color: Color(0xFF64748B),
                            fontSize: 11.5,
                            height: 1.4,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _contactRow(
    BuildContext context, {
    required String label,
    required String number,
    bool isLast = false,
  }) {
    return Padding(
      padding: EdgeInsets.only(bottom: isLast ? 0 : 6),
      child: InkWell(
        onTap: () => CareFlowActions.callOrCopyNumber(
          context,
          number,
          label: label,
        ),
        borderRadius: BorderRadius.circular(8),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
          decoration: BoxDecoration(
            color: Colors.white.withValues(alpha: 0.75),
            borderRadius: BorderRadius.circular(8),
          ),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  label,
                  style: const TextStyle(
                    color: Color(0xFF881337),
                    fontSize: 11.5,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              Text(
                number,
                style: const TextStyle(
                  color: Color(0xFFBE123C),
                  fontSize: 11.5,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(width: 4),
              const Icon(
                Icons.phone_rounded,
                size: 13,
                color: Color(0xFFE11D48),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _quickLinkTile({
    required IconData icon,
    required Color color,
    required Color bgColor,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
          decoration: BoxDecoration(
            color: const Color(0xFFFBFDFF),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: const Color(0xFFE2E8F0)),
          ),
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(7),
                decoration: BoxDecoration(
                  color: bgColor,
                  borderRadius: BorderRadius.circular(9),
                ),
                child: Icon(icon, size: 15, color: color),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        color: Color(0xFF0F172A),
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    Text(
                      subtitle,
                      style: const TextStyle(
                        color: Color(0xFF64748B),
                        fontSize: 10.5,
                      ),
                    ),
                  ],
                ),
              ),
              const Icon(
                Icons.chevron_right_rounded,
                size: 16,
                color: Color(0xFF94A3B8),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _tipItem(IconData icon, String title, String detail) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(
              color: const Color(0xFFF3F0FF),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Icon(icon, size: 14, color: const Color(0xFF7C5CFC)),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    color: Color(0xFF1E293B),
                    fontSize: 12.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  detail,
                  style: const TextStyle(
                    color: Color(0xFF64748B),
                    fontSize: 11.5,
                    height: 1.35,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
