import 'package:flutter/material.dart';

import '../services/patient_api_service.dart';

class PublicQueueBoardDialog extends StatefulWidget {
  const PublicQueueBoardDialog({super.key});

  @override
  State<PublicQueueBoardDialog> createState() => _PublicQueueBoardDialogState();
}

class _PublicQueueBoardDialogState extends State<PublicQueueBoardDialog> {
  bool _loading = true;
  String? _error;
  String _selectedDepartment = 'All';
  List<Map<String, dynamic>> _nowServing = const [];
  List<Map<String, dynamic>> _waitingQueue = const [];
  int _totalActive = 0;

  static const List<String> _departments = [
    'All',
    'Cardiology',
    'Dermatology',
    'General Medicine',
    'Orthopedics',
    'Neurology',
    'ENT',
    'Pediatrics',
  ];

  @override
  void initState() {
    super.initState();
    _loadBoard();
  }

  Future<void> _loadBoard() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await PatientApiService.instance.getPublicQueueBoard(
        department: _selectedDepartment == 'All' ? null : _selectedDepartment,
      );
      if (!mounted) return;
      final serving = (res['now_serving'] as List?)
              ?.whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList() ??
          const <Map<String, dynamic>>[];
      final waiting = (res['waiting_queue'] as List?)
              ?.whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList() ??
          const <Map<String, dynamic>>[];
      setState(() {
        _nowServing = serving;
        _waitingQueue = waiting;
        _totalActive = (res['total_active'] as num?)?.toInt() ??
            (serving.length + waiting.length);
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Live queue board is currently unavailable offline.';
      });
    }
  }

  Color _priorityColor(String priority) {
    switch (priority.toLowerCase()) {
      case 'emergency':
        return const Color(0xFFDC2626);
      case 'high':
        return const Color(0xFFD97706);
      default:
        return const Color(0xFF1D72FE);
    }
  }

  @override
  Widget build(BuildContext context) {
    final maxWidth = MediaQuery.sizeOf(context).width >= 820 ? 780.0 : 480.0;
    return Dialog(
      insetPadding: const EdgeInsets.all(20),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: maxWidth, maxHeight: 620),
        child: Padding(
          padding: const EdgeInsets.all(22),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: const Color(0xFFEFF6FF),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Icon(
                      Icons.tv_rounded,
                      color: Color(0xFF1D72FE),
                      size: 22,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Live OPD Queue Display',
                          style: TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                            color: Color(0xFF0F172A),
                          ),
                        ),
                        Text(
                          'Anonymized token monitor • $_totalActive active token(s)',
                          style: const TextStyle(
                            fontSize: 12,
                            color: Color(0xFF64748B),
                          ),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    tooltip: 'Refresh queue',
                    onPressed: _loading ? null : _loadBoard,
                    icon: const Icon(Icons.refresh_rounded),
                  ),
                  IconButton(
                    tooltip: 'Close',
                    onPressed: () => Navigator.pop(context),
                    icon: const Icon(Icons.close_rounded),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              SizedBox(
                height: 36,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: _departments.length,
                  separatorBuilder: (_, _) => const SizedBox(width: 8),
                  itemBuilder: (context, index) {
                    final dept = _departments[index];
                    final selected = dept == _selectedDepartment;
                    return ChoiceChip(
                      label: Text(dept),
                      selected: selected,
                      onSelected: (_) {
                        setState(() => _selectedDepartment = dept);
                        _loadBoard();
                      },
                    );
                  },
                ),
              ),
              const SizedBox(height: 16),
              Expanded(
                child: _loading
                    ? const Center(child: CircularProgressIndicator())
                    : _error != null
                        ? Center(
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(Icons.cloud_off_rounded,
                                    size: 40, color: Color(0xFF94A3B8)),
                                const SizedBox(height: 10),
                                Text(
                                  _error!,
                                  style: const TextStyle(
                                    color: Color(0xFF64748B),
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ],
                            ),
                          )
                        : (_nowServing.isEmpty && _waitingQueue.isEmpty)
                            ? const Center(
                                child: Text(
                                  'No active tokens in queue right now.',
                                  style: TextStyle(
                                    color: Color(0xFF64748B),
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              )
                            : ListView(
                                children: [
                                  if (_nowServing.isNotEmpty) ...[
                                    const Text(
                                      'NOW SERVING',
                                      style: TextStyle(
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w800,
                                        color: Color(0xFF059669),
                                        letterSpacing: 0.7,
                                      ),
                                    ),
                                    const SizedBox(height: 8),
                                    Wrap(
                                      spacing: 10,
                                      runSpacing: 10,
                                      children: _nowServing.map((item) {
                                        return Container(
                                          width: 225,
                                          padding: const EdgeInsets.all(12),
                                          decoration: BoxDecoration(
                                            color: const Color(0xFFECFDF5),
                                            borderRadius:
                                                BorderRadius.circular(14),
                                            border: Border.all(
                                              color: const Color(0xFFA7F3D0),
                                            ),
                                          ),
                                          child: Column(
                                            crossAxisAlignment:
                                                CrossAxisAlignment.start,
                                            children: [
                                              Text(
                                                'Token #${item['queue_token']}',
                                                style: const TextStyle(
                                                  fontSize: 17,
                                                  fontWeight: FontWeight.w800,
                                                  color: Color(0xFF065F46),
                                                ),
                                              ),
                                              const SizedBox(height: 3),
                                              Text(
                                                '${item['department']} • ${item['doctor_name']}',
                                                style: const TextStyle(
                                                  fontSize: 12,
                                                  fontWeight: FontWeight.w600,
                                                  color: Color(0xFF047857),
                                                ),
                                              ),
                                            ],
                                          ),
                                        );
                                      }).toList(),
                                    ),
                                    const SizedBox(height: 18),
                                  ],
                                  if (_waitingQueue.isNotEmpty) ...[
                                    const Text(
                                      'WAITING QUEUE (ML WAIT ESTIMATES)',
                                      style: TextStyle(
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w800,
                                        color: Color(0xFF475569),
                                        letterSpacing: 0.7,
                                      ),
                                    ),
                                    const SizedBox(height: 8),
                                    ..._waitingQueue.map((item) {
                                      final prio =
                                          item['priority']?.toString() ??
                                              'Normal';
                                      final pColor = _priorityColor(prio);
                                      final wait =
                                          item['estimated_wait_minutes'] ?? 10;
                                      return Container(
                                        margin:
                                            const EdgeInsets.only(bottom: 8),
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: 14,
                                          vertical: 11,
                                        ),
                                        decoration: BoxDecoration(
                                          color: const Color(0xFFF8FAFC),
                                          borderRadius:
                                              BorderRadius.circular(12),
                                          border: Border.all(
                                            color: const Color(0xFFE2E8F0),
                                          ),
                                        ),
                                        child: Row(
                                          children: [
                                            CircleAvatar(
                                              radius: 17,
                                              backgroundColor:
                                                  pColor.withValues(alpha: 0.14),
                                              child: Text(
                                                '#${item['queue_token']}',
                                                style: TextStyle(
                                                  color: pColor,
                                                  fontSize: 12,
                                                  fontWeight: FontWeight.w800,
                                                ),
                                              ),
                                            ),
                                            const SizedBox(width: 12),
                                            Expanded(
                                              child: Column(
                                                crossAxisAlignment:
                                                    CrossAxisAlignment.start,
                                                children: [
                                                  Text(
                                                    '${item['department']} • ${item['doctor_name']}',
                                                    style: const TextStyle(
                                                      fontSize: 13.5,
                                                      fontWeight:
                                                          FontWeight.w700,
                                                      color: Color(0xFF0F172A),
                                                    ),
                                                  ),
                                                  Text(
                                                    'Priority: $prio',
                                                    style: TextStyle(
                                                      fontSize: 11.5,
                                                      fontWeight:
                                                          FontWeight.w600,
                                                      color: pColor,
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            ),
                                            Container(
                                              padding:
                                                  const EdgeInsets.symmetric(
                                                horizontal: 10,
                                                vertical: 5,
                                              ),
                                              decoration: BoxDecoration(
                                                color: Colors.white,
                                                borderRadius:
                                                    BorderRadius.circular(10),
                                                border: Border.all(
                                                  color:
                                                      const Color(0xFFCBD5E1),
                                                ),
                                              ),
                                              child: Text(
                                                '~$wait min',
                                                style: const TextStyle(
                                                  fontSize: 12,
                                                  fontWeight: FontWeight.w700,
                                                  color: Color(0xFF1E293B),
                                                ),
                                              ),
                                            ),
                                          ],
                                        ),
                                      );
                                    }),
                                  ],
                                ],
                              ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
