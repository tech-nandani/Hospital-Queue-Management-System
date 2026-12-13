import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../models/doctor_schedule_model.dart';
import '../../services/patient_api_service.dart';
import '../../services/verification_service.dart';

/// CareFlow Doctor Schedule Workspace Content.
/// Displays live doctor availability, working hours, break schedules,
/// calendar event indicators, timeline slots, upcoming appointments,
/// recent schedule change audit, quick stats donut chart, and AI Assistant integration.
/// Strictly connects to the real-time Django backend and MySQL database.
class DoctorScheduleContent extends StatefulWidget {
  final int? doctorId;
  final String? doctorName;
  final String? department;
  final ValueChanged<int>? onNavigateToTab;
  final VoidCallback? onNavigateToDashboard;

  const DoctorScheduleContent({
    super.key,
    this.doctorId,
    this.doctorName,
    this.department,
    this.onNavigateToTab,
    this.onNavigateToDashboard,
  });

  @override
  State<DoctorScheduleContent> createState() => _DoctorScheduleContentState();
}

class _DoctorScheduleContentState extends State<DoctorScheduleContent> {
  // Doctor authentication context
  late int _effectiveDoctorId;
  late String _effectiveDoctorName;
  late String _effectiveDepartment;

  // Loading & error state
  bool _isLoading = true;
  String? _errorMessage;

  // Core Schedule Data from MySQL
  DoctorScheduleData? _scheduleData;

  // Selected date for schedule & calendar navigation
  DateTime _selectedDate = DateTime.now();
  DateTime _calendarMonth = DateTime(DateTime.now().year, DateTime.now().month, 1);
  String _calendarViewMode = 'Month'; // Month, Week, Day

  // Stats filter range
  String _statsRange = 'This Week'; // Today, This Week, This Month

  // AI Assistant state
  bool _isAILoading = false;

  @override
  void initState() {
    super.initState();
    _resolveDoctorContext();
    _fetchScheduleData();
  }

  void _resolveDoctorContext() {
    final staff = VerificationService.instance.currentStaff;
    if (staff != null && staff.role.toLowerCase() == 'doctor') {
      _effectiveDoctorName = staff.name;
      _effectiveDepartment = staff.department;
      _effectiveDoctorId = int.tryParse(staff.id) ?? widget.doctorId ?? 1;
    } else {
      _effectiveDoctorName = widget.doctorName ?? 'Doctor';
      _effectiveDepartment = widget.department ?? 'General Medicine';
      _effectiveDoctorId = widget.doctorId ?? 1;
    }
  }

  String _formatDateIso(DateTime dt) {
    return '${dt.year.toString().padLeft(4, '0')}-${dt.month.toString().padLeft(2, '0')}-${dt.day.toString().padLeft(2, '0')}';
  }

  Future<void> _fetchScheduleData({DateTime? forDate}) async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    final targetDate = forDate ?? _selectedDate;
    final dateStr = _formatDateIso(targetDate);

    try {
      final res = await PatientApiService.instance.getDoctorSchedule(
        doctorId: _effectiveDoctorId,
        date: dateStr,
      );

      final parsed = DoctorScheduleData.fromJson(res);

      if (mounted) {
        setState(() {
          _scheduleData = parsed;
          _selectedDate = targetDate;
          if (parsed.doctor.name.isNotEmpty && _effectiveDoctorName == 'Doctor') {
            _effectiveDoctorName = parsed.doctor.name;
          }
          if (parsed.doctor.department.isNotEmpty && _effectiveDepartment == 'General Medicine') {
            _effectiveDepartment = parsed.doctor.department;
          }
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = e.toString().replaceAll('Exception: ', '');
          _isLoading = false;
        });
      }
    }
  }

  // ============================================================
  // ACTIONS & MODALS
  // ============================================================

  void _showAddAvailabilityModal() {
    DateTime modalDate = _selectedDate;
    TimeOfDay startTime = const TimeOfDay(hour: 9, minute: 0);
    TimeOfDay endTime = const TimeOfDay(hour: 17, minute: 0);
    int slotDuration = 30;
    bool isSaving = false;

    showDialog(
      context: context,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (context, setModalState) {
            return Dialog(
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
              child: Container(
                width: 500,
                padding: const EdgeInsets.all(28),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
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
                          child: const Icon(Icons.add_circle_outline_rounded, color: Color(0xFF2563EB), size: 24),
                        ),
                        const SizedBox(width: 14),
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Add Availability',
                                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                              ),
                              SizedBox(height: 2),
                              Text(
                                'Enable consultation slots for this date or day',
                                style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          onPressed: () => Navigator.of(ctx).pop(),
                          icon: const Icon(Icons.close_rounded, color: Color(0xFF94A3B8)),
                        ),
                      ],
                    ),
                    const SizedBox(height: 24),
                    const Text('Target Date', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF475569))),
                    const SizedBox(height: 6),
                    InkWell(
                      onTap: () async {
                        final picked = await showDatePicker(
                          context: context,
                          initialDate: modalDate,
                          firstDate: DateTime.now().subtract(const Duration(days: 30)),
                          lastDate: DateTime.now().add(const Duration(days: 365)),
                        );
                        if (picked != null) {
                          setModalState(() => modalDate = picked);
                        }
                      },
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                        decoration: BoxDecoration(
                          border: Border.all(color: const Color(0xFFE2E8F0)),
                          borderRadius: BorderRadius.circular(10),
                          color: Colors.white,
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              '${modalDate.day} ${_monthName(modalDate.month)} ${modalDate.year}',
                              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Color(0xFF1E293B)),
                            ),
                            const Icon(Icons.calendar_today_rounded, size: 16, color: Color(0xFF2563EB)),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 18),
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('Start Time', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF475569))),
                              const SizedBox(height: 6),
                              InkWell(
                                onTap: () async {
                                  final t = await showTimePicker(context: context, initialTime: startTime);
                                  if (t != null) setModalState(() => startTime = t);
                                },
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                                  decoration: BoxDecoration(
                                    border: Border.all(color: const Color(0xFFE2E8F0)),
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  child: Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text(startTime.format(context), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                                      const Icon(Icons.access_time_rounded, size: 16, color: Color(0xFF64748B)),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('End Time', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF475569))),
                              const SizedBox(height: 6),
                              InkWell(
                                onTap: () async {
                                  final t = await showTimePicker(context: context, initialTime: endTime);
                                  if (t != null) setModalState(() => endTime = t);
                                },
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                                  decoration: BoxDecoration(
                                    border: Border.all(color: const Color(0xFFE2E8F0)),
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  child: Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text(endTime.format(context), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                                      const Icon(Icons.access_time_rounded, size: 16, color: Color(0xFF64748B)),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 18),
                    const Text('Slot Duration (minutes)', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF475569))),
                    const SizedBox(height: 6),
                    DropdownButtonFormField<int>(
                      initialValue: slotDuration,
                      decoration: InputDecoration(
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(10),
                          borderSide: const BorderSide(color: Color(0xFFE2E8F0)),
                        ),
                      ),
                      items: const [
                        DropdownMenuItem(value: 15, child: Text('15 Minutes')),
                        DropdownMenuItem(value: 20, child: Text('20 Minutes')),
                        DropdownMenuItem(value: 30, child: Text('30 Minutes (Recommended)')),
                        DropdownMenuItem(value: 45, child: Text('45 Minutes')),
                        DropdownMenuItem(value: 60, child: Text('60 Minutes')),
                      ],
                      onChanged: (val) {
                        if (val != null) setModalState(() => slotDuration = val);
                      },
                    ),
                    const SizedBox(height: 26),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        TextButton(
                          onPressed: () => Navigator.of(ctx).pop(),
                          child: const Text('Cancel', style: TextStyle(color: Color(0xFF64748B))),
                        ),
                        const SizedBox(width: 12),
                        ElevatedButton(
                          onPressed: isSaving
                              ? null
                              : () async {
                                  setModalState(() => isSaving = true);
                                  try {
                                    final stStr = '${startTime.hour.toString().padLeft(2, '0')}:${startTime.minute.toString().padLeft(2, '0')}';
                                    final etStr = '${endTime.hour.toString().padLeft(2, '0')}:${endTime.minute.toString().padLeft(2, '0')}';
                                    await PatientApiService.instance.addDoctorAvailability(
                                      doctorId: _effectiveDoctorId,
                                      date: _formatDateIso(modalDate),
                                      startTime: stStr,
                                      endTime: etStr,
                                      slotDuration: slotDuration,
                                    );
                                    if (ctx.mounted) Navigator.of(ctx).pop();
                                    _fetchScheduleData(forDate: modalDate);
                                    _showSuccessSnackBar('Availability added and slots generated successfully!');
                                  } catch (e) {
                                    setModalState(() => isSaving = false);
                                    _showErrorSnackBar(e.toString().replaceAll('Exception: ', ''));
                                  }
                                },
                          style: ElevatedButton.styleFrom(
                            backgroundColor: const Color(0xFF2563EB),
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 12),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                          ),
                          child: isSaving
                              ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                              : const Text('Save Availability', style: TextStyle(fontWeight: FontWeight.w600)),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  void _showSetWorkingHoursModal() {
    if (_scheduleData == null) return;

    // Clone working hours for editing
    final List<Map<String, dynamic>> editedHours = _scheduleData!.workingHours.map((wh) {
      return {
        'day_of_week': wh.dayOfWeek,
        'day_name': wh.dayName,
        'is_available': wh.isAvailable,
        'start_time': wh.startTime,
        'end_time': wh.endTime,
        'slot_duration': wh.slotDuration,
      };
    }).toList();

    bool isSaving = false;

    showDialog(
      context: context,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (context, setModalState) {
            return Dialog(
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
              child: Container(
                width: 650,
                padding: const EdgeInsets.all(28),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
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
                          child: const Icon(Icons.settings_rounded, color: Color(0xFF2563EB), size: 24),
                        ),
                        const SizedBox(width: 14),
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Set Working Hours',
                                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                              ),
                              SizedBox(height: 2),
                              Text(
                                'Configure weekly recurring clinic consultation hours (Mon - Sun)',
                                style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          onPressed: () => Navigator.of(ctx).pop(),
                          icon: const Icon(Icons.close_rounded, color: Color(0xFF94A3B8)),
                        ),
                      ],
                    ),
                    const SizedBox(height: 20),
                    Flexible(
                      child: ListView.separated(
                        shrinkWrap: true,
                        itemCount: editedHours.length,
                        separatorBuilder: (_, _) => const Divider(height: 16, color: Color(0xFFF1F5F9)),
                        itemBuilder: (context, index) {
                          final item = editedHours[index];
                          final isAvail = item['is_available'] as bool;

                          return Row(
                            children: [
                              SizedBox(
                                width: 110,
                                child: Text(
                                  item['day_name'].toString(),
                                  style: TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w600,
                                    color: isAvail ? const Color(0xFF1E293B) : const Color(0xFF94A3B8),
                                  ),
                                ),
                              ),
                              Switch(
                                value: isAvail,
                                activeThumbColor: const Color(0xFF2563EB),
                                onChanged: (val) {
                                  setModalState(() {
                                    item['is_available'] = val;
                                  });
                                },
                              ),
                              const SizedBox(width: 12),
                              if (isAvail) ...[
                                Expanded(
                                  child: Row(
                                    children: [
                                      Expanded(
                                        child: InkWell(
                                          onTap: () async {
                                            final current = _parseTimeString(item['start_time'].toString());
                                            final picked = await showTimePicker(context: context, initialTime: current);
                                            if (picked != null) {
                                              setModalState(() {
                                                item['start_time'] = picked.format(context);
                                              });
                                            }
                                          },
                                          child: Container(
                                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                                            decoration: BoxDecoration(
                                              border: Border.all(color: const Color(0xFFE2E8F0)),
                                              borderRadius: BorderRadius.circular(8),
                                            ),
                                            child: Text(
                                              item['start_time'].toString(),
                                              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                                              textAlign: TextAlign.center,
                                            ),
                                          ),
                                        ),
                                      ),
                                      const Padding(
                                        padding: EdgeInsets.symmetric(horizontal: 6),
                                        child: Text('–', style: TextStyle(color: Color(0xFF94A3B8))),
                                      ),
                                      Expanded(
                                        child: InkWell(
                                          onTap: () async {
                                            final current = _parseTimeString(item['end_time'].toString());
                                            final picked = await showTimePicker(context: context, initialTime: current);
                                            if (picked != null) {
                                              setModalState(() {
                                                item['end_time'] = picked.format(context);
                                              });
                                            }
                                          },
                                          child: Container(
                                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                                            decoration: BoxDecoration(
                                              border: Border.all(color: const Color(0xFFE2E8F0)),
                                              borderRadius: BorderRadius.circular(8),
                                            ),
                                            child: Text(
                                              item['end_time'].toString(),
                                              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                                              textAlign: TextAlign.center,
                                            ),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ] else ...[
                                const Expanded(
                                  child: Text(
                                    'Unavailable / Off Day',
                                    style: TextStyle(fontSize: 12, color: Color(0xFFEF4444), fontWeight: FontWeight.w500),
                                  ),
                                ),
                              ],
                            ],
                          );
                        },
                      ),
                    ),
                    const SizedBox(height: 24),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        TextButton(
                          onPressed: () => Navigator.of(ctx).pop(),
                          child: const Text('Cancel', style: TextStyle(color: Color(0xFF64748B))),
                        ),
                        const SizedBox(width: 12),
                        ElevatedButton(
                          onPressed: isSaving
                              ? null
                              : () async {
                                  setModalState(() => isSaving = true);
                                  try {
                                    await PatientApiService.instance.setDoctorWorkingHours(
                                      doctorId: _effectiveDoctorId,
                                      workingHours: editedHours,
                                    );
                                    if (ctx.mounted) Navigator.of(ctx).pop();
                                    _fetchScheduleData();
                                    _showSuccessSnackBar('Weekly working hours updated successfully!');
                                  } catch (e) {
                                    setModalState(() => isSaving = false);
                                    _showErrorSnackBar(e.toString().replaceAll('Exception: ', ''));
                                  }
                                },
                          style: ElevatedButton.styleFrom(
                            backgroundColor: const Color(0xFF2563EB),
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 12),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                          ),
                          child: isSaving
                              ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                              : const Text('Save Working Hours', style: TextStyle(fontWeight: FontWeight.w600)),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  void _showAddBreakModal() {
    DateTime modalDate = _selectedDate;
    TimeOfDay startTime = const TimeOfDay(hour: 10, minute: 30);
    TimeOfDay endTime = const TimeOfDay(hour: 11, minute: 0);
    final reasonCtrl = TextEditingController(text: 'Lunch Break');
    bool isRecurring = false;
    bool isSaving = false;

    showDialog(
      context: context,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (context, setModalState) {
            return Dialog(
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
              child: Container(
                width: 500,
                padding: const EdgeInsets.all(28),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: const Color(0xFFFFFBEB),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: const Icon(Icons.coffee_rounded, color: Color(0xFFF59E0B), size: 24),
                        ),
                        const SizedBox(width: 14),
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Add Break',
                                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                              ),
                              SizedBox(height: 2),
                              Text(
                                'Block clinic time for personal, lunch, or staff breaks',
                                style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          onPressed: () => Navigator.of(ctx).pop(),
                          icon: const Icon(Icons.close_rounded, color: Color(0xFF94A3B8)),
                        ),
                      ],
                    ),
                    const SizedBox(height: 20),
                    const Text('Break Reason', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF475569))),
                    const SizedBox(height: 6),
                    TextField(
                      controller: reasonCtrl,
                      decoration: InputDecoration(
                        hintText: 'e.g. Lunch Break, Clinic Meeting, Short Rest',
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(10),
                          borderSide: const BorderSide(color: Color(0xFFE2E8F0)),
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('Start Time', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF475569))),
                              const SizedBox(height: 6),
                              InkWell(
                                onTap: () async {
                                  final t = await showTimePicker(context: context, initialTime: startTime);
                                  if (t != null) setModalState(() => startTime = t);
                                },
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                                  decoration: BoxDecoration(
                                    border: Border.all(color: const Color(0xFFE2E8F0)),
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  child: Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text(startTime.format(context), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                                      const Icon(Icons.access_time_rounded, size: 16, color: Color(0xFF64748B)),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('End Time', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF475569))),
                              const SizedBox(height: 6),
                              InkWell(
                                onTap: () async {
                                  final t = await showTimePicker(context: context, initialTime: endTime);
                                  if (t != null) setModalState(() => endTime = t);
                                },
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                                  decoration: BoxDecoration(
                                    border: Border.all(color: const Color(0xFFE2E8F0)),
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  child: Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text(endTime.format(context), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                                      const Icon(Icons.access_time_rounded, size: 16, color: Color(0xFF64748B)),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    Row(
                      children: [
                        Checkbox(
                          value: isRecurring,
                          activeColor: const Color(0xFFF59E0B),
                          onChanged: (val) {
                            setModalState(() => isRecurring = val ?? false);
                          },
                        ),
                        const SizedBox(width: 4),
                        const Text(
                          'Repeat every week on this day',
                          style: TextStyle(fontSize: 13, fontWeight: FontWeight.w500, color: Color(0xFF334155)),
                        ),
                      ],
                    ),
                    const SizedBox(height: 24),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        TextButton(
                          onPressed: () => Navigator.of(ctx).pop(),
                          child: const Text('Cancel', style: TextStyle(color: Color(0xFF64748B))),
                        ),
                        const SizedBox(width: 12),
                        ElevatedButton(
                          onPressed: isSaving
                              ? null
                              : () async {
                                  setModalState(() => isSaving = true);
                                  try {
                                    final stStr = '${startTime.hour.toString().padLeft(2, '0')}:${startTime.minute.toString().padLeft(2, '0')}';
                                    final etStr = '${endTime.hour.toString().padLeft(2, '0')}:${endTime.minute.toString().padLeft(2, '0')}';
                                    await PatientApiService.instance.addDoctorBreak(
                                      doctorId: _effectiveDoctorId,
                                      date: _formatDateIso(modalDate),
                                      dayOfWeek: modalDate.weekday - 1,
                                      startTime: stStr,
                                      endTime: etStr,
                                      reason: reasonCtrl.text.trim().isEmpty ? 'Break' : reasonCtrl.text.trim(),
                                      isRecurring: isRecurring,
                                    );
                                    if (ctx.mounted) Navigator.of(ctx).pop();
                                    _fetchScheduleData(forDate: modalDate);
                                    _showSuccessSnackBar('Break added to schedule successfully!');
                                  } catch (e) {
                                    setModalState(() => isSaving = false);
                                    _showErrorSnackBar(e.toString().replaceAll('Exception: ', ''));
                                  }
                                },
                          style: ElevatedButton.styleFrom(
                            backgroundColor: const Color(0xFFF59E0B),
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 12),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                          ),
                          child: isSaving
                              ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                              : const Text('Save Break', style: TextStyle(fontWeight: FontWeight.w600)),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  void _showMarkUnavailableModal() {
    DateTime startDate = _selectedDate;
    DateTime endDate = _selectedDate;
    final reasonCtrl = TextEditingController(text: 'Personal Leave');
    bool isSaving = false;

    showDialog(
      context: context,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (context, setModalState) {
            return Dialog(
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
              child: Container(
                width: 500,
                padding: const EdgeInsets.all(28),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: const Color(0xFFFEF2F2),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: const Icon(Icons.event_busy_rounded, color: Color(0xFFEF4444), size: 24),
                        ),
                        const SizedBox(width: 14),
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Mark Unavailable',
                                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                              ),
                              SizedBox(height: 2),
                              Text(
                                'Block consultations for personal leave, holidays, or conferences',
                                style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          onPressed: () => Navigator.of(ctx).pop(),
                          icon: const Icon(Icons.close_rounded, color: Color(0xFF94A3B8)),
                        ),
                      ],
                    ),
                    const SizedBox(height: 20),
                    const Text('Reason for Absence', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF475569))),
                    const SizedBox(height: 6),
                    TextField(
                      controller: reasonCtrl,
                      decoration: InputDecoration(
                        hintText: 'e.g. Personal Leave, Medical Conference, Vacation',
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(10),
                          borderSide: const BorderSide(color: Color(0xFFE2E8F0)),
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('Start Date', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF475569))),
                              const SizedBox(height: 6),
                              InkWell(
                                onTap: () async {
                                  final p = await showDatePicker(
                                    context: context,
                                    initialDate: startDate,
                                    firstDate: DateTime.now().subtract(const Duration(days: 30)),
                                    lastDate: DateTime.now().add(const Duration(days: 365)),
                                  );
                                  if (p != null) {
                                    setModalState(() {
                                      startDate = p;
                                      if (endDate.isBefore(p)) endDate = p;
                                    });
                                  }
                                },
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                                  decoration: BoxDecoration(
                                    border: Border.all(color: const Color(0xFFE2E8F0)),
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  child: Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text('${startDate.day} ${_monthName(startDate.month)} ${startDate.year}', style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600)),
                                      const Icon(Icons.calendar_today_rounded, size: 16, color: Color(0xFF64748B)),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('End Date', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF475569))),
                              const SizedBox(height: 6),
                              InkWell(
                                onTap: () async {
                                  final p = await showDatePicker(
                                    context: context,
                                    initialDate: endDate,
                                    firstDate: startDate,
                                    lastDate: DateTime.now().add(const Duration(days: 365)),
                                  );
                                  if (p != null) setModalState(() => endDate = p);
                                },
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                                  decoration: BoxDecoration(
                                    border: Border.all(color: const Color(0xFFE2E8F0)),
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  child: Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text('${endDate.day} ${_monthName(endDate.month)} ${endDate.year}', style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600)),
                                      const Icon(Icons.calendar_today_rounded, size: 16, color: Color(0xFF64748B)),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 24),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        TextButton(
                          onPressed: () => Navigator.of(ctx).pop(),
                          child: const Text('Cancel', style: TextStyle(color: Color(0xFF64748B))),
                        ),
                        const SizedBox(width: 12),
                        ElevatedButton(
                          onPressed: isSaving
                              ? null
                              : () async {
                                  setModalState(() => isSaving = true);
                                  try {
                                    await PatientApiService.instance.markDoctorUnavailable(
                                      doctorId: _effectiveDoctorId,
                                      startDate: _formatDateIso(startDate),
                                      endDate: _formatDateIso(endDate),
                                      reason: reasonCtrl.text.trim().isEmpty ? 'Personal Leave' : reasonCtrl.text.trim(),
                                    );
                                    if (ctx.mounted) Navigator.of(ctx).pop();
                                    _fetchScheduleData(forDate: startDate);
                                    _showSuccessSnackBar('Absence recorded and calendar updated successfully!');
                                  } catch (e) {
                                    setModalState(() => isSaving = false);
                                    _showErrorSnackBar(e.toString().replaceAll('Exception: ', ''));
                                  }
                                },
                          style: ElevatedButton.styleFrom(
                            backgroundColor: const Color(0xFFEF4444),
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 12),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                          ),
                          child: isSaving
                              ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                              : const Text('Confirm Absence', style: TextStyle(fontWeight: FontWeight.w600)),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  void _showManageRecurringModal() {
    _showSetWorkingHoursModal();
  }

  // ============================================================
  // AI ASSISTANT MODAL
  // ============================================================

  void _sendAIPrompt(String prompt) async {
    setState(() {
      _isAILoading = true;
    });

    try {
      final res = await PatientApiService.instance.chatWithAI(
        message: prompt,
        doctorId: _effectiveDoctorId,
      );

      if (mounted) {
        setState(() {
          _isAILoading = false;
        });
        _showAIDialog(prompt, res);
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isAILoading = false;
        });
        _showErrorSnackBar('AI Assistant error: ${e.toString().replaceAll('Exception: ', '')}');
      }
    }
  }

  void _showAIDialog(String prompt, Map<String, dynamic> responseData) {
    final text = responseData['text']?.toString() ?? responseData['response']?.toString() ?? 'No response generated.';
    final bullets = (responseData['bullet_points'] as List? ?? []).map((e) => e.toString()).toList();
    final followUps = (responseData['suggested_follow_ups'] as List? ?? []).map((e) => e.toString()).toList();

    showDialog(
      context: context,
      builder: (ctx) {
        return Dialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          child: Container(
            width: 580,
            padding: const EdgeInsets.all(28),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(colors: [Color(0xFF7C5CFC), Color(0xFF6366F1)]),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Icon(Icons.smart_toy_rounded, color: Colors.white, size: 22),
                    ),
                    const SizedBox(width: 14),
                    const Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('CareFlow Schedule AI Assistant', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: Color(0xFF0F172A))),
                          SizedBox(height: 2),
                          Text('Clinical Schedule Analysis & Guidance', style: TextStyle(fontSize: 12, color: Color(0xFF64748B))),
                        ],
                      ),
                    ),
                    IconButton(
                      onPressed: () => Navigator.of(ctx).pop(),
                      icon: const Icon(Icons.close_rounded, color: Color(0xFF94A3B8)),
                    ),
                  ],
                ),
                const SizedBox(height: 18),
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.help_outline_rounded, size: 18, color: Color(0xFF7C5CFC)),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          prompt,
                          style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: Color(0xFF1E293B)),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 18),
                Container(
                  constraints: const BoxConstraints(maxHeight: 260),
                  child: SingleChildScrollView(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          text,
                          style: const TextStyle(fontSize: 13, height: 1.5, color: Color(0xFF334155)),
                        ),
                        if (bullets.isNotEmpty) ...[
                          const SizedBox(height: 14),
                          ...bullets.map((b) => Padding(
                                padding: const EdgeInsets.only(bottom: 6),
                                child: Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    const Text('• ', style: TextStyle(fontWeight: FontWeight.w900, color: Color(0xFF2563EB))),
                                    Expanded(
                                      child: Text(b, style: const TextStyle(fontSize: 12.5, color: Color(0xFF1E293B), fontWeight: FontWeight.w500)),
                                    ),
                                  ],
                                ),
                              )),
                        ],
                      ],
                    ),
                  ),
                ),
                if (followUps.isNotEmpty) ...[
                  const SizedBox(height: 18),
                  const Text('Suggested Inquiries', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: Color(0xFF64748B))),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: followUps.map((fu) {
                      return InkWell(
                        onTap: () {
                          Navigator.of(ctx).pop();
                          _sendAIPrompt(fu);
                        },
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                          decoration: BoxDecoration(
                            color: const Color(0xFFF1F5F9),
                            borderRadius: BorderRadius.circular(20),
                            border: Border.all(color: const Color(0xFFE2E8F0)),
                          ),
                          child: Text(
                            fu,
                            style: const TextStyle(fontSize: 11.5, color: Color(0xFF2563EB), fontWeight: FontWeight.w500),
                          ),
                        ),
                      );
                    }).toList(),
                  ),
                ],
                const SizedBox(height: 20),
                Align(
                  alignment: Alignment.centerRight,
                  child: ElevatedButton(
                    onPressed: () => Navigator.of(ctx).pop(),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF2563EB),
                      foregroundColor: Colors.white,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                    ),
                    child: const Text('Close'),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  void _showAppointmentDetailsModal(DoctorUpcomingAppointmentItem item) {
    showDialog(
      context: context,
      builder: (ctx) {
        return Dialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          child: Container(
            width: 440,
            padding: const EdgeInsets.all(26),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'Appointment ${item.tokenNo}',
                      style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                    ),
                    IconButton(
                      onPressed: () => Navigator.of(ctx).pop(),
                      icon: const Icon(Icons.close_rounded, color: Color(0xFF94A3B8)),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                _buildInfoRow('Patient Name', item.patientName),
                _buildInfoRow('Scheduled Time', '${item.date} at ${item.time}'),
                _buildInfoRow('Type', item.type),
                _buildInfoRow('Status', item.status),
                const SizedBox(height: 24),
                Row(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    TextButton(
                      onPressed: () => Navigator.of(ctx).pop(),
                      child: const Text('Close', style: TextStyle(color: Color(0xFF64748B))),
                    ),
                    const SizedBox(width: 12),
                    ElevatedButton(
                      onPressed: () {
                        Navigator.of(ctx).pop();
                        widget.onNavigateToTab?.call(4); // Consultation tab
                      },
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF2563EB),
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                      ),
                      child: const Text('Start Consultation'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildInfoRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(fontSize: 12.5, color: Color(0xFF64748B))),
          Text(value, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Color(0xFF1E293B))),
        ],
      ),
    );
  }

  // ============================================================
  // SNACKBAR HELPERS
  // ============================================================

  void _showSuccessSnackBar(String msg) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(msg),
        backgroundColor: const Color(0xFF10B981),
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  void _showErrorSnackBar(String msg) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(msg),
        backgroundColor: const Color(0xFFEF4444),
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  TimeOfDay _parseTimeString(String t) {
    try {
      final clean = t.trim().toUpperCase();
      final isPM = clean.contains('PM');
      final isAM = clean.contains('AM');
      final parts = clean.replaceAll('AM', '').replaceAll('PM', '').trim().split(':');
      int h = int.parse(parts[0]);
      int m = int.parse(parts[1]);
      if (isPM && h < 12) h += 12;
      if (isAM && h == 12) h = 0;
      return TimeOfDay(hour: h, minute: m);
    } catch (_) {
      return const TimeOfDay(hour: 9, minute: 0);
    }
  }

  String _monthName(int month) {
    const m = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return m[(month - 1).clamp(0, 11)];
  }

  // ============================================================
  // MAIN BUILD
  // ============================================================

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            CircularProgressIndicator(strokeWidth: 3, color: Color(0xFF2563EB)),
            SizedBox(height: 16),
            Text(
              'Loading Doctor Schedule & Availability...',
              style: TextStyle(fontSize: 14, color: Color(0xFF64748B), fontWeight: FontWeight.w500),
            ),
          ],
        ),
      );
    }

    if (_errorMessage != null && _scheduleData == null) {
      return Center(
        child: Container(
          padding: const EdgeInsets.all(28),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: const Color(0xFFE2E8F0)),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.cloud_off_rounded, size: 48, color: Color(0xFFEF4444)),
              const SizedBox(height: 14),
              const Text('Failed to load Schedule', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: Color(0xFF0F172A))),
              const SizedBox(height: 6),
              Text(_errorMessage!, textAlign: TextAlign.center, style: const TextStyle(fontSize: 13, color: Color(0xFF64748B))),
              const SizedBox(height: 20),
              ElevatedButton.icon(
                onPressed: () => _fetchScheduleData(),
                icon: const Icon(Icons.refresh_rounded, size: 18),
                label: const Text('Retry'),
                style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF2563EB), foregroundColor: Colors.white),
              ),
            ],
          ),
        ),
      );
    }

    final data = _scheduleData!;

    return SingleChildScrollView(
      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // 1. PAGE HEADER
          _buildPageHeader(),
          const SizedBox(height: 20),

          // 2. SUMMARY CARDS ROW (4 cards)
          _buildSummaryCards(data.summary),
          const SizedBox(height: 24),

          // 3. MIDDLE SECTION (3 COLUMNS: Calendar, Timeline, Manage/Working Hours)
          _buildMiddleSection(data),
          const SizedBox(height: 24),

          // 4. LOWER SECTION (Upcoming Appointments, Recent Changes, Quick Stats)
          _buildLowerSection(data),
          const SizedBox(height: 24),

          // 5. BOTTOM AI ASSISTANT BANNER
          _buildAIAssistantBanner(),
          const SizedBox(height: 32),
        ],
      ),
    );
  }

  // ============================================================
  // 1. PAGE HEADER
  // ============================================================

  Widget _buildPageHeader() {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Container(
          width: 48,
          height: 48,
          decoration: BoxDecoration(
            color: const Color(0xFF2563EB),
            borderRadius: BorderRadius.circular(14),
            boxShadow: [
              BoxShadow(
                color: const Color(0xFF2563EB).withValues(alpha: 0.25),
                blurRadius: 10,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: const Icon(Icons.calendar_month_rounded, color: Colors.white, size: 26),
        ),
        const SizedBox(width: 16),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Schedule',
                style: TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFF0F172A),
                  letterSpacing: -0.5,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                'Manage your availability, working hours, breaks and appointments • $_effectiveDoctorName ($_effectiveDepartment)',
                style: const TextStyle(
                  fontSize: 12.5,
                  color: Color(0xFF64748B),
                  fontWeight: FontWeight.w400,
                ),
              ),
            ],
          ),
        ),
        Column(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Row(
              children: [
                InkWell(
                  onTap: widget.onNavigateToDashboard,
                  child: const Text('Dashboard', style: TextStyle(fontSize: 12, color: Color(0xFF64748B), fontWeight: FontWeight.w500)),
                ),
                const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 6),
                  child: Icon(Icons.chevron_right_rounded, size: 14, color: Color(0xFF94A3B8)),
                ),
                const Text('Schedule', style: TextStyle(fontSize: 12, color: Color(0xFF2563EB), fontWeight: FontWeight.w600)),
              ],
            ),
            const SizedBox(height: 10),
            ElevatedButton.icon(
              onPressed: _showAddAvailabilityModal,
              icon: const Icon(Icons.add_rounded, size: 18),
              label: const Text('+ Add Availability', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF2563EB),
                foregroundColor: Colors.white,
                elevation: 0,
                padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 11),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
              ),
            ),
          ],
        ),
      ],
    );
  }

  // ============================================================
  // 2. SUMMARY CARDS (4 CARDS)
  // ============================================================

  Widget _buildSummaryCards(DoctorScheduleSummary summary) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final isDesktop = constraints.maxWidth > 950;
        final itemWidth = isDesktop ? (constraints.maxWidth - 48) / 4 : (constraints.maxWidth - 16) / 2;

        return Wrap(
          spacing: 16,
          runSpacing: 16,
          children: [
            SizedBox(
              width: itemWidth,
              child: _buildSingleSummaryCard(
                icon: Icons.people_outline_rounded,
                iconColor: const Color(0xFF2563EB),
                iconBg: const Color(0xFFEFF6FF),
                title: "Today's Appointments",
                value: summary.todayAppointments.toString(),
                subtitle: 'View all appointments',
                showArrow: true,
                onTap: () => widget.onNavigateToTab?.call(1), // Today's Queue
              ),
            ),
            SizedBox(
              width: itemWidth,
              child: _buildSingleSummaryCard(
                icon: Icons.access_time_rounded,
                iconColor: const Color(0xFF10B981),
                iconBg: const Color(0xFFECFDF5),
                title: 'Available Hours',
                value: summary.availableHours,
                subtitle: summary.availableHoursSubtitle,
                showArrow: true,
                onTap: _showSetWorkingHoursModal,
              ),
            ),
            SizedBox(
              width: itemWidth,
              child: _buildSingleSummaryCard(
                icon: Icons.calendar_today_rounded,
                iconColor: const Color(0xFF7C5CFC),
                iconBg: const Color(0xFFF5F3FF),
                title: 'Booked Slots',
                value: summary.bookedSlots.toString(),
                subtitle: 'Today',
                showArrow: true,
                onTap: () => widget.onNavigateToTab?.call(2), // Appointments
              ),
            ),
            SizedBox(
              width: itemWidth,
              child: _buildSingleSummaryCard(
                icon: Icons.hourglass_bottom_rounded,
                iconColor: const Color(0xFFF59E0B),
                iconBg: const Color(0xFFFFFBEB),
                title: 'Available Slots',
                value: summary.availableSlots.toString(),
                subtitle: summary.availableSlotsSubtitle,
                showArrow: true,
                onTap: _showAddAvailabilityModal,
              ),
            ),
          ],
        );
      },
    );
  }

  Widget _buildSingleSummaryCard({
    required IconData icon,
    required Color iconColor,
    required Color iconBg,
    required String title,
    required String value,
    required String subtitle,
    bool showArrow = false,
    VoidCallback? onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 18),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: const Color(0xFFE2E8F0)),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFF0F172A).withValues(alpha: 0.02),
              blurRadius: 8,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            Container(
              width: 48,
              height: 48,
              decoration: BoxDecoration(
                color: iconBg,
                shape: BoxShape.circle,
              ),
              child: Icon(icon, color: iconColor, size: 24),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    title,
                    style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w500, color: Color(0xFF64748B)),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    value,
                    style: const TextStyle(
                      fontSize: 22,
                      fontWeight: FontWeight.w800,
                      color: Color(0xFF0F172A),
                      letterSpacing: -0.5,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Row(
                    children: [
                      Flexible(
                        child: Text(
                          subtitle,
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w500,
                            color: showArrow ? const Color(0xFF64748B) : const Color(0xFF94A3B8),
                          ),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      if (showArrow) ...[
                        const SizedBox(width: 4),
                        const Icon(Icons.arrow_forward_ios_rounded, size: 9, color: Color(0xFF64748B)),
                      ],
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ============================================================
  // 3. MIDDLE SECTION (3 COLUMNS)
  // ============================================================

  Widget _buildMiddleSection(DoctorScheduleData data) {
    return LayoutBuilder(
      builder: (context, constraints) {
        if (constraints.maxWidth > 1150) {
          return Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Column 1: Interactive Calendar Card
              Expanded(
                flex: 4,
                child: _buildCalendarCard(data.calendarEvents),
              ),
              const SizedBox(width: 20),

              // Column 2: Today's Schedule Timeline
              Expanded(
                flex: 4,
                child: _buildTimelineCard(data),
              ),
              const SizedBox(width: 20),

              // Column 3: Manage Your Schedule + Working Hours
              Expanded(
                flex: 4,
                child: Column(
                  children: [
                    _buildManageScheduleCard(),
                    const SizedBox(height: 18),
                    _buildWorkingHoursCard(data.workingHours),
                  ],
                ),
              ),
            ],
          );
        } else {
          return Column(
            children: [
              _buildCalendarCard(data.calendarEvents),
              const SizedBox(height: 20),
              _buildTimelineCard(data),
              const SizedBox(height: 20),
              _buildManageScheduleCard(),
              const SizedBox(height: 20),
              _buildWorkingHoursCard(data.workingHours),
            ],
          );
        }
      },
    );
  }

  // ------------------------------------------------------------
  // COLUMN 1: INTERACTIVE CALENDAR CARD
  // ------------------------------------------------------------

  Widget _buildCalendarCard(Map<String, CalendarDayEventStatus> calendarEvents) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0F172A).withValues(alpha: 0.02),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header Row
          Row(
            children: [
              const Icon(Icons.calendar_today_rounded, size: 18, color: Color(0xFF2563EB)),
              const SizedBox(width: 8),
              const Text(
                'Calendar',
                style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
              ),
              const Spacer(),
              // Month/Week/Day toggle
              Container(
                decoration: BoxDecoration(
                  color: const Color(0xFFF1F5F9),
                  borderRadius: BorderRadius.circular(8),
                ),
                padding: const EdgeInsets.all(2),
                child: Row(
                  children: ['Month', 'Week', 'Day'].map((mode) {
                    final isSel = _calendarViewMode == mode;
                    return InkWell(
                      onTap: () {
                        setState(() => _calendarViewMode = mode);
                      },
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: isSel ? const Color(0xFF2563EB) : Colors.transparent,
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: Text(
                          mode,
                          style: TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w600,
                            color: isSel ? Colors.white : const Color(0xFF64748B),
                          ),
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),

          // Month controls row: Today, <, >, Month Year
          Row(
            children: [
              OutlinedButton(
                onPressed: () {
                  final now = DateTime.now();
                  setState(() {
                    _calendarMonth = DateTime(now.year, now.month, 1);
                    _selectedDate = now;
                  });
                  _fetchScheduleData(forDate: now);
                },
                style: OutlinedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  side: const BorderSide(color: Color(0xFFE2E8F0)),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                  minimumSize: Size.zero,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                ),
                child: const Text('Today', style: TextStyle(fontSize: 12, color: Color(0xFF475569), fontWeight: FontWeight.w600)),
              ),
              const SizedBox(width: 8),
              IconButton(
                onPressed: () {
                  setState(() {
                    _calendarMonth = DateTime(_calendarMonth.year, _calendarMonth.month - 1, 1);
                  });
                },
                icon: const Icon(Icons.chevron_left_rounded, size: 20, color: Color(0xFF475569)),
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(minWidth: 28, minHeight: 28),
              ),
              IconButton(
                onPressed: () {
                  setState(() {
                    _calendarMonth = DateTime(_calendarMonth.year, _calendarMonth.month + 1, 1);
                  });
                },
                icon: const Icon(Icons.chevron_right_rounded, size: 20, color: Color(0xFF475569)),
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(minWidth: 28, minHeight: 28),
              ),
              const SizedBox(width: 8),
              Text(
                '${_monthName(_calendarMonth.month)} ${_calendarMonth.year}',
                style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
              ),
            ],
          ),
          const SizedBox(height: 16),

          // Days of week header
          Row(
            children: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) {
              return Expanded(
                child: Center(
                  child: Text(
                    d,
                    style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: Color(0xFF94A3B8)),
                  ),
                ),
              );
            }).toList(),
          ),
          const SizedBox(height: 10),

          // 42-Day Calendar Grid
          _buildMonthCalendarGrid(calendarEvents),
          const SizedBox(height: 18),

          // Legend at bottom
          const Divider(height: 1, color: Color(0xFFF1F5F9)),
          const SizedBox(height: 14),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: [
              _buildLegendItem(const Color(0xFF10B981), 'Available'),
              _buildLegendItem(const Color(0xFF2563EB), 'Booked'),
              _buildLegendItem(const Color(0xFFF59E0B), 'Break'),
              _buildLegendItem(const Color(0xFFEF4444), 'Unavailable'),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildLegendItem(Color color, String label) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(width: 7, height: 7, decoration: BoxDecoration(color: color, shape: BoxShape.circle)),
        const SizedBox(width: 5),
        Text(label, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w500, color: Color(0xFF64748B))),
      ],
    );
  }

  Widget _buildMonthCalendarGrid(Map<String, CalendarDayEventStatus> calendarEvents) {
    // 1st of calendarMonth
    final firstDay = DateTime(_calendarMonth.year, _calendarMonth.month, 1);
    final int weekdayOffset = firstDay.weekday % 7; // Sunday=0, Monday=1, ...
    final gridStartDate = firstDay.subtract(Duration(days: weekdayOffset));

    final List<Widget> dayCells = [];

    for (int i = 0; i < 35; i++) {
      final cellDate = gridStartDate.add(Duration(days: i));
      final isCurrentMonth = cellDate.month == _calendarMonth.month;
      final isSelected = cellDate.year == _selectedDate.year && cellDate.month == _selectedDate.month && cellDate.day == _selectedDate.day;
      final now = DateTime.now();
      final todayMidnight = DateTime(now.year, now.month, now.day);
      final cellMidnight = DateTime(cellDate.year, cellDate.month, cellDate.day);
      final isPastDay = cellMidnight.isBefore(todayMidnight);
      final dateKey = _formatDateIso(cellDate);
      final eventStatus = calendarEvents[dateKey];

      dayCells.add(
        InkWell(
          onTap: () {
            _fetchScheduleData(forDate: cellDate);
          },
          borderRadius: BorderRadius.circular(10),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Container(
                width: 28,
                height: 28,
                decoration: BoxDecoration(
                  color: isSelected ? const Color(0xFF2563EB) : Colors.transparent,
                  shape: BoxShape.circle,
                ),
                alignment: Alignment.center,
                child: Text(
                  cellDate.day.toString(),
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: isSelected ? FontWeight.w700 : (isCurrentMonth ? FontWeight.w600 : FontWeight.w400),
                    color: isSelected
                        ? Colors.white
                        : (isCurrentMonth ? const Color(0xFF1E293B) : const Color(0xFFCBD5E1)),
                  ),
                ),
              ),
              const SizedBox(height: 3),
              // Dots row
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  if (eventStatus?.hasAvailable == true && !isPastDay) ...[
                    Container(width: 4, height: 4, margin: const EdgeInsets.symmetric(horizontal: 1), decoration: const BoxDecoration(color: Color(0xFF10B981), shape: BoxShape.circle)),
                  ],
                  if (eventStatus?.hasBooked == true) ...[
                    Container(width: 4, height: 4, margin: const EdgeInsets.symmetric(horizontal: 1), decoration: const BoxDecoration(color: Color(0xFF2563EB), shape: BoxShape.circle)),
                  ],
                  if (eventStatus?.hasBreak == true) ...[
                    Container(width: 4, height: 4, margin: const EdgeInsets.symmetric(horizontal: 1), decoration: const BoxDecoration(color: Color(0xFFF59E0B), shape: BoxShape.circle)),
                  ],
                  if (eventStatus?.hasUnavailable == true) ...[
                    Container(width: 4, height: 4, margin: const EdgeInsets.symmetric(horizontal: 1), decoration: const BoxDecoration(color: Color(0xFFEF4444), shape: BoxShape.circle)),
                  ],
                  if (eventStatus == null && !isSelected) ...[
                    const SizedBox(height: 4),
                  ],
                ],
              ),
            ],
          ),
        ),
      );
    }

    return GridView.count(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      crossAxisCount: 7,
      mainAxisSpacing: 4,
      crossAxisSpacing: 4,
      childAspectRatio: 1.1,
      children: dayCells,
    );
  }

  // ------------------------------------------------------------
  // COLUMN 2: TODAY'S SCHEDULE TIMELINE
  // ------------------------------------------------------------

  Widget _buildTimelineCard(DoctorScheduleData data) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0F172A).withValues(alpha: 0.02),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.view_timeline_rounded, size: 18, color: Color(0xFF2563EB)),
              const SizedBox(width: 8),
              const Text(
                "Today's Schedule",
                style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            data.selectedDateFormatted.isNotEmpty ? data.selectedDateFormatted : 'Daily Schedule',
            style: const TextStyle(fontSize: 12, color: Color(0xFF64748B), fontWeight: FontWeight.w500),
          ),
          const SizedBox(height: 12),
          if (DateTime(_selectedDate.year, _selectedDate.month, _selectedDate.day)
              .isBefore(DateTime(DateTime.now().year, DateTime.now().month, DateTime.now().day))) ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              margin: const EdgeInsets.only(bottom: 12),
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAFC),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: const Color(0xFFE2E8F0)),
              ),
              child: const Row(
                children: [
                  Icon(Icons.history_rounded, size: 15, color: Color(0xFF64748B)),
                  SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Past Date: Active consultation slots have concluded. Only current and upcoming slots can be booked.',
                      style: TextStyle(fontSize: 11, color: Color(0xFF64748B), fontWeight: FontWeight.w500),
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 6),

          // Timeline slots list
          if (data.timelineSlots.isEmpty) ...[
            Container(
              padding: const EdgeInsets.symmetric(vertical: 40),
              alignment: Alignment.center,
              child: const Column(
                children: [
                  Icon(Icons.event_busy_rounded, size: 36, color: Color(0xFF94A3B8)),
                  SizedBox(height: 10),
                  Text('No slots scheduled for this day', style: TextStyle(fontSize: 13, color: Color(0xFF64748B))),
                  SizedBox(height: 4),
                  Text('Use "+ Add Availability" to configure hours', style: TextStyle(fontSize: 11.5, color: Color(0xFF94A3B8))),
                ],
              ),
            ),
          ] else ...[
            ListView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: math.min(data.timelineSlots.length, 8),
              itemBuilder: (context, index) {
                final slot = data.timelineSlots[index];
                return _buildTimelineSlotItem(slot);
              },
            ),
          ],

          const SizedBox(height: 14),
          const Divider(height: 1, color: Color(0xFFF1F5F9)),
          const SizedBox(height: 10),
          Center(
            child: InkWell(
              onTap: () {
                _showFullDayScheduleDialog(data);
              },
              child: const Padding(
                padding: EdgeInsets.symmetric(vertical: 4),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      'View Full Day Schedule',
                      style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF2563EB)),
                    ),
                    SizedBox(width: 4),
                    Icon(Icons.arrow_forward_rounded, size: 14, color: Color(0xFF2563EB)),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTimelineSlotItem(DoctorTimelineSlot slot) {
    Color dotColor = const Color(0xFF10B981);
    if (slot.slotType == 'Appointment') {
      dotColor = slot.isPast ? const Color(0xFF64748B) : const Color(0xFF2563EB);
    } else if (slot.slotType == 'Break') {
      dotColor = const Color(0xFFF59E0B);
    } else if (slot.slotType == 'Unavailable') {
      dotColor = const Color(0xFFEF4444);
    } else if (slot.slotType == 'Past Slot' || slot.isPast) {
      dotColor = const Color(0xFF94A3B8);
    }

    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Time range column
          SizedBox(
            width: 130,
            child: Text(
              slot.timeRange,
              style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w500, color: Color(0xFF64748B)),
            ),
          ),
          // Vertical timeline line + dot
          Column(
            children: [
              Container(
                width: 9,
                height: 9,
                decoration: BoxDecoration(color: dotColor, shape: BoxShape.circle),
              ),
              Expanded(
                child: Container(
                  width: 1.5,
                  color: const Color(0xFFE2E8F0),
                ),
              ),
            ],
          ),
          const SizedBox(width: 12),
          // Content
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(bottom: 14),
              child: _buildSlotContentWidget(slot),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSlotContentWidget(DoctorTimelineSlot slot) {
    if (slot.slotType == 'Past Slot' || (slot.isPast && slot.slotType != 'Appointment' && slot.slotType != 'Break' && slot.slotType != 'Unavailable')) {
      return Align(
        alignment: Alignment.centerLeft,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
          decoration: BoxDecoration(
            color: const Color(0xFFF1F5F9),
            borderRadius: BorderRadius.circular(6),
            border: Border.all(color: const Color(0xFFE2E8F0)),
          ),
          child: const Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.history_toggle_off_rounded, size: 13, color: Color(0xFF94A3B8)),
              SizedBox(width: 5),
              Text(
                'Past Slot (Concluded)',
                style: TextStyle(fontSize: 11, fontWeight: FontWeight.w500, color: Color(0xFF94A3B8)),
              ),
            ],
          ),
        ),
      );
    } else if (slot.slotType == 'Available Slot') {
      return Align(
        alignment: Alignment.centerLeft,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
          decoration: BoxDecoration(
            color: const Color(0xFFECFDF5),
            borderRadius: BorderRadius.circular(6),
            border: Border.all(color: const Color(0xFFA7F3D0)),
          ),
          child: Text(
            slot.isCurrent ? 'Available Now' : 'Available Slot',
            style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF10B981)),
          ),
        ),
      );
    } else if (slot.slotType == 'Break') {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: const Color(0xFFFFFBEB),
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: const Color(0xFFFED7AA)),
        ),
        child: Row(
          children: [
            const Icon(Icons.coffee_rounded, size: 14, color: Color(0xFFF59E0B)),
            const SizedBox(width: 6),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Break', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFFB45309))),
                Text(slot.reason ?? 'Lunch Break', style: const TextStyle(fontSize: 10, color: Color(0xFFD97706))),
              ],
            ),
          ],
        ),
      );
    } else if (slot.slotType == 'Unavailable') {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: const Color(0xFFFEF2F2),
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: const Color(0xFFFECACA)),
        ),
        child: Row(
          children: [
            const Icon(Icons.block_rounded, size: 14, color: Color(0xFFEF4444)),
            const SizedBox(width: 6),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Unavailable', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFFB91C1C))),
                Text(slot.reason ?? 'Absence', style: const TextStyle(fontSize: 10, color: Color(0xFFDC2626))),
              ],
            ),
          ],
        ),
      );
    } else {
      // Appointment
      final isFollowUp = slot.appointmentType == 'Follow-up';
      final isGeneral = slot.appointmentType == 'General Visit';

      Color badgeBg = const Color(0xFFEFF6FF);
      Color badgeColor = const Color(0xFF2563EB);
      if (isFollowUp) {
        badgeBg = const Color(0xFFF5F3FF);
        badgeColor = const Color(0xFF7C5CFC);
      } else if (isGeneral) {
        badgeBg = const Color(0xFFF0FDFA);
        badgeColor = const Color(0xFF0D9488);
      }

      return Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Patient: ${slot.patientName ?? "Patient"}',
                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF1E293B)),
                  overflow: TextOverflow.ellipsis,
                ),
                Text(
                  slot.tokenNo ?? '#A-1',
                  style: const TextStyle(fontSize: 10.5, color: Color(0xFF64748B)),
                ),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
            decoration: BoxDecoration(
              color: badgeBg,
              borderRadius: BorderRadius.circular(6),
            ),
            child: Text(
              slot.appointmentType ?? 'Consultation',
              style: TextStyle(fontSize: 10, fontWeight: FontWeight.w600, color: badgeColor),
            ),
          ),
        ],
      );
    }
  }

  void _showFullDayScheduleDialog(DoctorScheduleData data) {
    showDialog(
      context: context,
      builder: (ctx) {
        return Dialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          child: Container(
            width: 600,
            padding: const EdgeInsets.all(26),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('Full Day Schedule', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: Color(0xFF0F172A))),
                        Text(data.selectedDateFormatted, style: const TextStyle(fontSize: 12, color: Color(0xFF64748B))),
                      ],
                    ),
                    IconButton(
                      onPressed: () => Navigator.of(ctx).pop(),
                      icon: const Icon(Icons.close_rounded, color: Color(0xFF94A3B8)),
                    ),
                  ],
                ),
                const SizedBox(height: 18),
                Container(
                  constraints: const BoxConstraints(maxHeight: 400),
                  child: ListView.builder(
                    shrinkWrap: true,
                    itemCount: data.timelineSlots.length,
                    itemBuilder: (context, i) {
                      return _buildTimelineSlotItem(data.timelineSlots[i]);
                    },
                  ),
                ),
                const SizedBox(height: 18),
                Align(
                  alignment: Alignment.centerRight,
                  child: ElevatedButton(
                    onPressed: () => Navigator.of(ctx).pop(),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF2563EB),
                      foregroundColor: Colors.white,
                    ),
                    child: const Text('Close'),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  // ------------------------------------------------------------
  // COLUMN 3: MANAGE SCHEDULE & WORKING HOURS
  // ------------------------------------------------------------

  Widget _buildManageScheduleCard() {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0F172A).withValues(alpha: 0.02),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.tune_rounded, size: 18, color: Color(0xFF2563EB)),
              const SizedBox(width: 8),
              const Text(
                'Manage Your Schedule',
                style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
              ),
            ],
          ),
          const SizedBox(height: 16),

          // 2x2 Grid of Actions
          Row(
            children: [
              Expanded(
                child: _buildManageActionItem(
                  icon: Icons.settings_rounded,
                  iconColor: const Color(0xFF2563EB),
                  iconBg: const Color(0xFFEFF6FF),
                  title: 'Set Working Hours',
                  subtitle: 'Set your regular availability',
                  onTap: _showSetWorkingHoursModal,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _buildManageActionItem(
                  icon: Icons.coffee_rounded,
                  iconColor: const Color(0xFFF59E0B),
                  iconBg: const Color(0xFFFFFBEB),
                  title: 'Add Break',
                  subtitle: 'Add personal or lunch break',
                  onTap: _showAddBreakModal,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: _buildManageActionItem(
                  icon: Icons.event_busy_rounded,
                  iconColor: const Color(0xFFEF4444),
                  iconBg: const Color(0xFFFEF2F2),
                  title: 'Mark Unavailable',
                  subtitle: 'Block time or take leave',
                  onTap: _showMarkUnavailableModal,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _buildManageActionItem(
                  icon: Icons.repeat_rounded,
                  iconColor: const Color(0xFF0284C7),
                  iconBg: const Color(0xFFF0F9FF),
                  title: 'Manage Recurring',
                  subtitle: 'Set weekly schedule',
                  onTap: _showManageRecurringModal,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildManageActionItem({
    required IconData icon,
    required Color iconColor,
    required Color iconBg,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: const Color(0xFFF8FAFC),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: const Color(0xFFE2E8F0)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(color: iconBg, borderRadius: BorderRadius.circular(8)),
              child: Icon(icon, size: 18, color: iconColor),
            ),
            const SizedBox(height: 10),
            Text(
              title,
              style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
            ),
            const SizedBox(height: 2),
            Text(
              subtitle,
              style: const TextStyle(fontSize: 10.5, color: Color(0xFF64748B)),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildWorkingHoursCard(List<DoctorWorkingHourItem> workingHours) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0F172A).withValues(alpha: 0.02),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Row(
                children: [
                  Icon(Icons.schedule_rounded, size: 18, color: Color(0xFF2563EB)),
                  SizedBox(width: 8),
                  Text(
                    'Working Hours',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                  ),
                ],
              ),
              InkWell(
                onTap: _showSetWorkingHoursModal,
                child: const Row(
                  children: [
                    Icon(Icons.edit_rounded, size: 14, color: Color(0xFF2563EB)),
                    SizedBox(width: 4),
                    Text('Edit', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF2563EB))),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),

          // 7 days list
          ...workingHours.map((wh) {
            final isOff = !wh.isAvailable;
            return Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    wh.dayName,
                    style: TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                      color: isOff ? const Color(0xFFEF4444) : const Color(0xFF1E293B),
                    ),
                  ),
                  Text(
                    wh.formattedTime,
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: isOff ? FontWeight.w600 : FontWeight.w500,
                      color: isOff ? const Color(0xFFEF4444) : const Color(0xFF475569),
                    ),
                  ),
                ],
              ),
            );
          }),
        ],
      ),
    );
  }

  // ============================================================
  // 4. LOWER SECTION (3 CARDS)
  // ============================================================

  Widget _buildLowerSection(DoctorScheduleData data) {
    return LayoutBuilder(
      builder: (context, constraints) {
        if (constraints.maxWidth > 1150) {
          return Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Card 1: Upcoming Appointments
              Expanded(
                flex: 4,
                child: _buildUpcomingAppointmentsCard(data.upcomingAppointments),
              ),
              const SizedBox(width: 20),

              // Card 2: Recent Schedule Changes
              Expanded(
                flex: 4,
                child: _buildRecentChangesCard(data.recentChanges),
              ),
              const SizedBox(width: 20),

              // Card 3: Quick Stats (Donut Chart)
              Expanded(
                flex: 4,
                child: _buildQuickStatsCard(data.quickStats),
              ),
            ],
          );
        } else {
          return Column(
            children: [
              _buildUpcomingAppointmentsCard(data.upcomingAppointments),
              const SizedBox(height: 20),
              _buildRecentChangesCard(data.recentChanges),
              const SizedBox(height: 20),
              _buildQuickStatsCard(data.quickStats),
            ],
          );
        }
      },
    );
  }

  // ------------------------------------------------------------
  // LOWER CARD 1: UPCOMING APPOINTMENTS
  // ------------------------------------------------------------

  Widget _buildUpcomingAppointmentsCard(List<DoctorUpcomingAppointmentItem> appointments) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0F172A).withValues(alpha: 0.02),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Row(
                children: [
                  Icon(Icons.schedule_send_rounded, size: 18, color: Color(0xFF2563EB)),
                  SizedBox(width: 8),
                  Text('Upcoming Appointments', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: Color(0xFF0F172A))),
                ],
              ),
              InkWell(
                onTap: () => widget.onNavigateToTab?.call(2), // Appointments
                child: const Row(
                  children: [
                    Text('View All', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF2563EB))),
                    SizedBox(width: 2),
                    Icon(Icons.arrow_forward_rounded, size: 14, color: Color(0xFF2563EB)),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),

          if (appointments.isEmpty) ...[
            Container(
              padding: const EdgeInsets.symmetric(vertical: 36),
              alignment: Alignment.center,
              child: const Text('No upcoming appointments scheduled', style: TextStyle(fontSize: 12.5, color: Color(0xFF94A3B8))),
            ),
          ] else ...[
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: DataTable(
                headingRowHeight: 36,
                dataRowMinHeight: 40,
                dataRowMaxHeight: 46,
                horizontalMargin: 8,
                columnSpacing: 14,
                columns: const [
                  DataColumn(label: Text('Time', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF64748B)))),
                  DataColumn(label: Text('Patient Name', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF64748B)))),
                  DataColumn(label: Text('Token No.', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF64748B)))),
                  DataColumn(label: Text('Type', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF64748B)))),
                  DataColumn(label: Text('Status', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF64748B)))),
                  DataColumn(label: Text('Action', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF64748B)))),
                ],
                rows: appointments.take(5).map((appt) {
                  return DataRow(
                    cells: [
                      DataCell(Text(appt.time, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w500, color: Color(0xFF475569)))),
                      DataCell(Text(appt.patientName, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF1E293B)))),
                      DataCell(Text(appt.tokenNo, style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B)))),
                      DataCell(_buildTypePill(appt.type)),
                      DataCell(_buildStatusPill(appt.status)),
                      DataCell(
                        IconButton(
                          onPressed: () => _showAppointmentDetailsModal(appt),
                          icon: const Icon(Icons.remove_red_eye_outlined, size: 16, color: Color(0xFF2563EB)),
                          padding: EdgeInsets.zero,
                          constraints: const BoxConstraints(minWidth: 28, minHeight: 28),
                        ),
                      ),
                    ],
                  );
                }).toList(),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildTypePill(String type) {
    Color bg = const Color(0xFFEFF6FF);
    Color fg = const Color(0xFF2563EB);
    if (type == 'Follow-up') {
      bg = const Color(0xFFF5F3FF);
      fg = const Color(0xFF7C5CFC);
    } else if (type == 'General Visit') {
      bg = const Color(0xFFF0FDFA);
      fg = const Color(0xFF0D9488);
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(6)),
      child: Text(type, style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w600, color: fg)),
    );
  }

  Widget _buildStatusPill(String status) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(color: const Color(0xFFECFDF5), borderRadius: BorderRadius.circular(6)),
      child: Text(status, style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w600, color: Color(0xFF10B981))),
    );
  }

  // ------------------------------------------------------------
  // LOWER CARD 2: RECENT SCHEDULE CHANGES
  // ------------------------------------------------------------

  Widget _buildRecentChangesCard(List<DoctorScheduleChangeItem> changes) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0F172A).withValues(alpha: 0.02),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Row(
                children: [
                  Icon(Icons.history_rounded, size: 18, color: Color(0xFF2563EB)),
                  SizedBox(width: 8),
                  Text('Recent Schedule Changes', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: Color(0xFF0F172A))),
                ],
              ),
              InkWell(
                onTap: () {
                  _showRecentChangesDialog(changes);
                },
                child: const Row(
                  children: [
                    Text('View All', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF2563EB))),
                    SizedBox(width: 2),
                    Icon(Icons.arrow_forward_rounded, size: 14, color: Color(0xFF2563EB)),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),

          if (changes.isEmpty) ...[
            Container(
              padding: const EdgeInsets.symmetric(vertical: 36),
              alignment: Alignment.center,
              child: const Text('No recent schedule modifications recorded', style: TextStyle(fontSize: 12.5, color: Color(0xFF94A3B8))),
            ),
          ] else ...[
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: DataTable(
                headingRowHeight: 36,
                dataRowMinHeight: 40,
                dataRowMaxHeight: 46,
                horizontalMargin: 8,
                columnSpacing: 14,
                columns: const [
                  DataColumn(label: Text('Date & Time', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF64748B)))),
                  DataColumn(label: Text('Type', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF64748B)))),
                  DataColumn(label: Text('Details', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF64748B)))),
                  DataColumn(label: Text('Action', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF64748B)))),
                ],
                rows: changes.take(5).map((ch) {
                  return DataRow(
                    cells: [
                      DataCell(Text(ch.dateTime, style: const TextStyle(fontSize: 11.5, color: Color(0xFF475569)))),
                      DataCell(_buildChangeTypeBadge(ch.type)),
                      DataCell(Text(ch.details, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w500, color: Color(0xFF1E293B)))),
                      DataCell(
                        PopupMenuButton<String>(
                          tooltip: 'Row actions',
                          padding: EdgeInsets.zero,
                          icon: const Icon(
                            Icons.more_vert_rounded,
                            size: 16,
                            color: Color(0xFF64748B),
                          ),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                          onSelected: (action) {
                            if (action == 'copy') {
                              Clipboard.setData(
                                ClipboardData(
                                  text:
                                      '${ch.dateTime} [${ch.type}] ${ch.details}',
                                ),
                              );
                              ScaffoldMessenger.of(context)
                                ..hideCurrentSnackBar()
                                ..showSnackBar(
                                  const SnackBar(
                                    content: Text('Schedule change copied.'),
                                  ),
                                );
                            } else if (action == 'details') {
                              showDialog<void>(
                                context: context,
                                builder: (ctx) => AlertDialog(
                                  title: Text(ch.type),
                                  content: Text(
                                    'Time: ${ch.dateTime}\n\n${ch.details}',
                                  ),
                                  actions: [
                                    TextButton(
                                      onPressed: () => Navigator.pop(ctx),
                                      child: const Text('Close'),
                                    ),
                                  ],
                                ),
                              );
                            }
                          },
                          itemBuilder: (_) => const [
                            PopupMenuItem(
                              value: 'details',
                              child: Text('View details'),
                            ),
                            PopupMenuItem(
                              value: 'copy',
                              child: Text('Copy note'),
                            ),
                          ],
                        ),
                      ),
                    ],
                  );
                }).toList(),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildChangeTypeBadge(String type) {
    Color dot = const Color(0xFF2563EB);
    if (type == 'Break') {
      dot = const Color(0xFFF59E0B);
    } else if (type == 'Unavailable') {
      dot = const Color(0xFFEF4444);
    } else if (type == 'Availability') {
      dot = const Color(0xFF10B981);
    }

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(width: 6, height: 6, decoration: BoxDecoration(color: dot, shape: BoxShape.circle)),
        const SizedBox(width: 6),
        Text(type, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w500, color: Color(0xFF334155))),
      ],
    );
  }

  void _showRecentChangesDialog(List<DoctorScheduleChangeItem> changes) {
    showDialog(
      context: context,
      builder: (ctx) {
        return Dialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          child: Container(
            width: 600,
            padding: const EdgeInsets.all(26),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text('Schedule Audit History', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: Color(0xFF0F172A))),
                    IconButton(
                      onPressed: () => Navigator.of(ctx).pop(),
                      icon: const Icon(Icons.close_rounded, color: Color(0xFF94A3B8)),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                Container(
                  constraints: const BoxConstraints(maxHeight: 350),
                  child: ListView.separated(
                    shrinkWrap: true,
                    itemCount: changes.length,
                    separatorBuilder: (_, _) => const Divider(height: 16, color: Color(0xFFF1F5F9)),
                    itemBuilder: (context, i) {
                      final c = changes[i];
                      return Row(
                        children: [
                          _buildChangeTypeBadge(c.type),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(c.details, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF1E293B))),
                                Text(c.dateTime, style: const TextStyle(fontSize: 11, color: Color(0xFF64748B))),
                              ],
                            ),
                          ),
                        ],
                      );
                    },
                  ),
                ),
                const SizedBox(height: 18),
                Align(
                  alignment: Alignment.centerRight,
                  child: ElevatedButton(
                    onPressed: () => Navigator.of(ctx).pop(),
                    style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF2563EB), foregroundColor: Colors.white),
                    child: const Text('Close'),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  // ------------------------------------------------------------
  // LOWER CARD 3: QUICK STATS (DONUT CHART)
  // ------------------------------------------------------------

  Widget _buildQuickStatsCard(DoctorQuickStats stats) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0F172A).withValues(alpha: 0.02),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Row(
                children: [
                  Icon(Icons.pie_chart_rounded, size: 18, color: Color(0xFF2563EB)),
                  SizedBox(width: 8),
                  Text('Quick Stats', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: Color(0xFF0F172A))),
                ],
              ),
              DropdownButtonHideUnderline(
                child: DropdownButton<String>(
                  value: _statsRange,
                  icon: const Icon(Icons.keyboard_arrow_down_rounded, size: 18, color: Color(0xFF64748B)),
                  items: const [
                    DropdownMenuItem(value: 'This Week', child: Text('This Week', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w500))),
                    DropdownMenuItem(value: 'Today', child: Text('Today', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w500))),
                    DropdownMenuItem(value: 'This Month', child: Text('This Month', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w500))),
                  ],
                  onChanged: (val) {
                    if (val != null) setState(() => _statsRange = val);
                  },
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),

          // Donut Chart & Legend Row
          Row(
            children: [
              // Donut Chart with Center Text
              SizedBox(
                width: 130,
                height: 130,
                child: CustomPaint(
                  painter: _DonutChartPainter(
                    bookedPct: stats.bookedPct,
                    availPct: stats.availablePct,
                    breakPct: stats.breakPct,
                    unavailPct: stats.unavailablePct,
                  ),
                  child: Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          stats.totalSlots.toString(),
                          style: const TextStyle(
                            fontSize: 22,
                            fontWeight: FontWeight.w800,
                            color: Color(0xFF0F172A),
                            height: 1.0,
                          ),
                        ),
                        const SizedBox(height: 3),
                        const Text(
                          'Total Slots',
                          style: TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.w500,
                            color: Color(0xFF64748B),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 20),

              // Legend Column
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _buildStatsLegendRow(const Color(0xFF2563EB), 'Booked', '${stats.bookedCount} (${stats.bookedPct}%)'),
                    const SizedBox(height: 8),
                    _buildStatsLegendRow(const Color(0xFF10B981), 'Available', '${stats.availableCount} (${stats.availablePct}%)'),
                    const SizedBox(height: 8),
                    _buildStatsLegendRow(const Color(0xFFF59E0B), 'Break', '${stats.breakCount} (${stats.breakPct}%)'),
                    const SizedBox(height: 8),
                    _buildStatsLegendRow(const Color(0xFFEF4444), 'Unavailable', '${stats.unavailableCount} (${stats.unavailablePct}%)'),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildStatsLegendRow(Color color, String label, String value) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Row(
          children: [
            Container(width: 8, height: 8, decoration: BoxDecoration(color: color, shape: BoxShape.circle)),
            const SizedBox(width: 8),
            Text(label, style: const TextStyle(fontSize: 12, color: Color(0xFF64748B), fontWeight: FontWeight.w500)),
          ],
        ),
        Text(value, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF1E293B))),
      ],
    );
  }

  // ============================================================
  // 5. BOTTOM AI ASSISTANT BANNER
  // ============================================================

  Widget _buildAIAssistantBanner() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0F172A).withValues(alpha: 0.02),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final isDesktop = constraints.maxWidth > 900;

          final promptPills = [
            "What's my next appointment?",
            "Show today's schedule",
            "Find available slots",
            "Suggest best break time",
          ];

          return Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  gradient: const LinearGradient(colors: [Color(0xFF7C5CFC), Color(0xFF4F46E5)]),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: const Icon(Icons.smart_toy_rounded, color: Colors.white, size: 22),
              ),
              const SizedBox(width: 14),
              if (isDesktop) ...[
                const Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'CareFlow AI Assistant ✨',
                      style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                    ),
                    SizedBox(height: 2),
                    Text(
                      'Get insights about your schedule, suggest optimal timings, or help manage your availability.',
                      style: TextStyle(fontSize: 11, color: Color(0xFF64748B)),
                    ),
                  ],
                ),
                const SizedBox(width: 18),
              ],
              Expanded(
                child: Wrap(
                  alignment: WrapAlignment.end,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    ...promptPills.map((prompt) {
                      return InkWell(
                        onTap: () => _sendAIPrompt(prompt),
                        borderRadius: BorderRadius.circular(20),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                          decoration: BoxDecoration(
                            color: const Color(0xFFF8FAFC),
                            borderRadius: BorderRadius.circular(20),
                            border: Border.all(color: const Color(0xFFE2E8F0)),
                          ),
                          child: Text(
                            prompt,
                            style: const TextStyle(fontSize: 11.5, color: Color(0xFF334155), fontWeight: FontWeight.w500),
                          ),
                        ),
                      );
                    }),
                    ElevatedButton.icon(
                      onPressed: _isAILoading ? null : () => _sendAIPrompt("Show today's schedule"),
                      icon: _isAILoading
                          ? const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                          : const Icon(Icons.auto_awesome_rounded, size: 15),
                      label: Text(_isAILoading ? 'Thinking...' : 'AI Assistant', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF7C5CFC),
                        foregroundColor: Colors.white,
                        elevation: 0,
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

/// Custom Donut Chart Painter for Quick Stats
class _DonutChartPainter extends CustomPainter {
  final int bookedPct;
  final int availPct;
  final int breakPct;
  final int unavailPct;

  _DonutChartPainter({
    required this.bookedPct,
    required this.availPct,
    required this.breakPct,
    required this.unavailPct,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = (size.width - 24) / 2;
    const strokeWidth = 14.0;

    final paintBg = Paint()
      ..color = const Color(0xFFF1F5F9)
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth;

    canvas.drawCircle(center, radius, paintBg);

    double total = (bookedPct + availPct + breakPct + unavailPct).toDouble();
    if (total == 0) total = 1;

    double startAngle = -math.pi / 2;

    void drawSegment(double pct, Color color) {
      if (pct <= 0) return;
      final sweepAngle = (pct / total) * 2 * math.pi;
      final paint = Paint()
        ..color = color
        ..style = PaintingStyle.stroke
        ..strokeWidth = strokeWidth
        ..strokeCap = StrokeCap.round;

      canvas.drawArc(
        Rect.fromCircle(center: center, radius: radius),
        startAngle,
        sweepAngle,
        false,
        paint,
      );
      startAngle += sweepAngle;
    }

    // Draw arcs
    drawSegment(bookedPct.toDouble(), const Color(0xFF2563EB));
    drawSegment(availPct.toDouble(), const Color(0xFF10B981));
    drawSegment(breakPct.toDouble(), const Color(0xFFF59E0B));
    drawSegment(unavailPct.toDouble(), const Color(0xFFEF4444));
  }

  @override
  bool shouldRepaint(covariant _DonutChartPainter oldDelegate) {
    return oldDelegate.bookedPct != bookedPct ||
        oldDelegate.availPct != availPct ||
        oldDelegate.breakPct != breakPct ||
        oldDelegate.unavailPct != unavailPct;
  }
}

