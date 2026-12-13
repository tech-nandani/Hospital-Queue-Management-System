import 'dart:async';
import 'package:flutter/material.dart';
import '../../../services/patient_api_service.dart';

class PatientGlobalSearchBar extends StatefulWidget {
  final String? token;
  final ValueChanged<Map<String, dynamic>> onSelectDoctor;
  final ValueChanged<Map<String, dynamic>> onSelectDepartment;
  final ValueChanged<Map<String, dynamic>> onSelectAppointment;
  final ValueChanged<Map<String, dynamic>> onSelectMedicalRecord;

  const PatientGlobalSearchBar({
    super.key,
    this.token,
    required this.onSelectDoctor,
    required this.onSelectDepartment,
    required this.onSelectAppointment,
    required this.onSelectMedicalRecord,
  });

  @override
  State<PatientGlobalSearchBar> createState() => _PatientGlobalSearchBarState();
}

class _PatientGlobalSearchBarState extends State<PatientGlobalSearchBar> {
  final TextEditingController _controller = TextEditingController();
  final FocusNode _focusNode = FocusNode();
  final LayerLink _layerLink = LayerLink();

  Timer? _debounce;
  bool _isLoading = false;
  String? _errorMessage;

  List<Map<String, dynamic>> _doctors = [];
  List<Map<String, dynamic>> _departments = [];
  List<Map<String, dynamic>> _appointments = [];
  List<Map<String, dynamic>> _medicalRecords = [];

  OverlayEntry? _overlayEntry;

  @override
  void initState() {
    super.initState();
    _focusNode.addListener(_onFocusChanged);
  }

  void _onFocusChanged() {
    if (!mounted) return;
    setState(() {});
    if (!_focusNode.hasFocus) {
      Future.delayed(const Duration(milliseconds: 160), () {
        if (mounted && !_focusNode.hasFocus) {
          _hideOverlay();
        }
      });
    } else if (_controller.text.trim().isNotEmpty) {
      _showOverlay();
    }
  }

  @override
  void dispose() {
    _focusNode.removeListener(_onFocusChanged);
    _debounce?.cancel();
    _hideOverlay();
    _controller.dispose();
    _focusNode.dispose();
    super.dispose();
  }

  void _onQueryChanged(String query) {
    _debounce?.cancel();
    final trimmed = query.trim();
    if (trimmed.isEmpty) {
      setState(() {
        _isLoading = false;
        _errorMessage = null;
        _doctors.clear();
        _departments.clear();
        _appointments.clear();
        _medicalRecords.clear();
      });
      _hideOverlay();
      return;
    }

    _debounce = Timer(const Duration(milliseconds: 300), () => _performSearch(trimmed));
  }

  Future<void> _performSearch(String query) async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });
    _showOverlay();

    try {
      final results = await PatientApiService.instance.searchGlobal(
        token: widget.token,
        query: query,
      );

      if (!mounted) return;

      setState(() {
        _isLoading = false;
        _doctors = List<Map<String, dynamic>>.from(results['doctors'] ?? []);
        _departments = List<Map<String, dynamic>>.from(results['departments'] ?? []);
        _appointments = List<Map<String, dynamic>>.from(results['appointments'] ?? []);
        _medicalRecords = List<Map<String, dynamic>>.from(results['medical_records'] ?? []);
      });
      _overlayEntry?.markNeedsBuild();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
        _errorMessage = 'Failed to load results. Please try again.';
      });
      _overlayEntry?.markNeedsBuild();
    }
  }

  void _showOverlay() {
    if (_overlayEntry == null) {
      _overlayEntry = _createOverlayEntry();
      Overlay.of(context).insert(_overlayEntry!);
    } else {
      _overlayEntry!.markNeedsBuild();
    }
  }

  void _hideOverlay() {
    _overlayEntry?.remove();
    _overlayEntry = null;
  }

  void _clearSearch() {
    _controller.clear();
    setState(() {
      _isLoading = false;
      _errorMessage = null;
      _doctors.clear();
      _departments.clear();
      _appointments.clear();
      _medicalRecords.clear();
    });
    _hideOverlay();
  }

  OverlayEntry _createOverlayEntry() {
    final renderBox = context.findRenderObject() as RenderBox?;
    final size = renderBox?.size ?? const Size(440, 42);

    return OverlayEntry(
      builder: (context) => Positioned(
        width: size.width.clamp(320.0, 560.0),
        child: CompositedTransformFollower(
          link: _layerLink,
          showWhenUnlinked: false,
          offset: Offset(0, size.height + 6),
          child: TextFieldTapRegion(
            child: Material(
              elevation: 12,
              shadowColor: Colors.black.withValues(alpha: 0.15),
              borderRadius: BorderRadius.circular(16),
              color: Colors.white,
              child: Container(
                constraints: const BoxConstraints(maxHeight: 460),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: const Color(0xFFE2E8F0)),
                ),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(16),
                  child: _buildOverlayContent(),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildOverlayContent() {
    if (_isLoading) {
      return Container(
        padding: const EdgeInsets.all(28),
        alignment: Alignment.center,
        child: const Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            SizedBox(
              width: 18,
              height: 18,
              child: CircularProgressIndicator(strokeWidth: 2, color: Color(0xFF7C5CFC)),
            ),
            SizedBox(width: 12),
            Text('Searching records...', style: TextStyle(fontSize: 13, color: Color(0xFF64748B))),
          ],
        ),
      );
    }

    if (_errorMessage != null) {
      return Container(
        padding: const EdgeInsets.all(24),
        alignment: Alignment.center,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline_rounded, color: Color(0xFFEF4444), size: 28),
            const SizedBox(height: 8),
            Text(
              _errorMessage!,
              style: const TextStyle(fontSize: 13, color: Color(0xFFEF4444), fontWeight: FontWeight.w600),
            ),
          ],
        ),
      );
    }

    final totalCount = _doctors.length + _departments.length + _appointments.length + _medicalRecords.length;

    if (totalCount == 0) {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 30),
        alignment: Alignment.center,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.search_off_rounded, color: Color(0xFF94A3B8), size: 36),
            const SizedBox(height: 10),
            Text(
              'No results found for "${_controller.text.trim()}"',
              style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: Color(0xFF1E293B)),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 4),
            const Text(
              'Try searching with doctor names, departments, symptoms or appointment reasons.',
              style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      );
    }

    return ListView(
      shrinkWrap: true,
      padding: const EdgeInsets.symmetric(vertical: 8),
      children: [
        if (_doctors.isNotEmpty) ...[
          _buildCategoryHeader('Doctors & Specialists', Icons.person_rounded, const Color(0xFF2563EB)),
          ..._doctors.map((doc) => _buildDoctorTile(doc)),
        ],
        if (_departments.isNotEmpty) ...[
          _buildCategoryHeader('Departments', Icons.local_hospital_rounded, const Color(0xFF7C5CFC)),
          ..._departments.map((dept) => _buildDepartmentTile(dept)),
        ],
        if (_appointments.isNotEmpty) ...[
          _buildCategoryHeader('My Appointments', Icons.calendar_today_rounded, const Color(0xFFD97706)),
          ..._appointments.map((apt) => _buildAppointmentTile(apt)),
        ],
        if (_medicalRecords.isNotEmpty) ...[
          _buildCategoryHeader('My Medical Records', Icons.description_rounded, const Color(0xFF16A34A)),
          ..._medicalRecords.map((rec) => _buildMedicalRecordTile(rec)),
        ],
      ],
    );
  }

  Widget _buildCategoryHeader(String title, IconData icon, Color color) {
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
      color: const Color(0xFFF8FAFC),
      child: Row(
        children: [
          Icon(icon, size: 14, color: color),
          const SizedBox(width: 6),
          Text(
            title.toUpperCase(),
            style: TextStyle(
              fontSize: 10.5,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.6,
              color: color,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildDoctorTile(Map<String, dynamic> doc) {
    final name = doc['name'] as String? ?? 'Doctor';
    final dept = doc['department_name'] as String? ?? '';
    final specialty = doc['specialty'] as String? ?? '';
    final sub = [specialty, dept].where((s) => s.isNotEmpty).join(' • ');

    return InkWell(
      onTap: () {
        _hideOverlay();
        widget.onSelectDoctor(doc);
      },
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        child: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: const Color(0xFFEFF6FF),
                borderRadius: BorderRadius.circular(8),
              ),
              child: const Icon(Icons.person_rounded, color: Color(0xFF2563EB), size: 18),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    name,
                    style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                  ),
                  if (sub.isNotEmpty)
                    Text(
                      sub,
                      style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B)),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                ],
              ),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: const Color(0xFFF1F5F9),
                borderRadius: BorderRadius.circular(6),
              ),
              child: const Text(
                'Book ➔',
                style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF2563EB)),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildDepartmentTile(Map<String, dynamic> dept) {
    final name = dept['name'] as String? ?? 'Department';
    final desc = dept['description'] as String? ?? '';

    return InkWell(
      onTap: () {
        _hideOverlay();
        widget.onSelectDepartment(dept);
      },
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        child: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: const Color(0xFFF3F0FF),
                borderRadius: BorderRadius.circular(8),
              ),
              child: const Icon(Icons.local_hospital_rounded, color: Color(0xFF7C5CFC), size: 18),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    name,
                    style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                  ),
                  if (desc.isNotEmpty)
                    Text(
                      desc,
                      style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B)),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                ],
              ),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: const Color(0xFFF1F5F9),
                borderRadius: BorderRadius.circular(6),
              ),
              child: const Text(
                'Select ➔',
                style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF7C5CFC)),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildAppointmentTile(Map<String, dynamic> apt) {
    final token = apt['queue_token'];
    final doctor = apt['doctor_name'] as String? ?? 'Doctor';
    final date = apt['appointment_date'] as String? ?? '';
    final time = apt['appointment_time'] as String? ?? '';
    final status = apt['status'] as String? ?? '';

    return InkWell(
      onTap: () {
        _hideOverlay();
        widget.onSelectAppointment(apt);
      },
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        child: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: const Color(0xFFFEF3C7),
                borderRadius: BorderRadius.circular(8),
              ),
              child: const Icon(Icons.confirmation_number_rounded, color: Color(0xFFD97706), size: 18),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Token #$token with $doctor',
                    style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                  ),
                  Text(
                    '$date $time • Status: $status',
                    style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B)),
                  ),
                ],
              ),
            ),
            const Icon(Icons.arrow_forward_ios_rounded, size: 12, color: Color(0xFF94A3B8)),
          ],
        ),
      ),
    );
  }

  Widget _buildMedicalRecordTile(Map<String, dynamic> rec) {
    final doctor = rec['doctor_name'] as String? ?? 'Doctor';
    final date = rec['date'] as String? ?? '';
    final diag = rec['diagnosis'] as String? ?? 'Consultation Record';

    return InkWell(
      onTap: () {
        _hideOverlay();
        widget.onSelectMedicalRecord(rec);
      },
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        child: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: const Color(0xFFDCFCE7),
                borderRadius: BorderRadius.circular(8),
              ),
              child: const Icon(Icons.description_rounded, color: Color(0xFF16A34A), size: 18),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    diag.isNotEmpty ? diag : 'Clinical Record',
                    style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  Text(
                    'Dr. $doctor • $date',
                    style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B)),
                  ),
                ],
              ),
            ),
            const Icon(Icons.arrow_forward_ios_rounded, size: 12, color: Color(0xFF94A3B8)),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return CompositedTransformTarget(
      link: _layerLink,
      child: Container(
        constraints: const BoxConstraints(maxWidth: 440),
        height: 42,
        decoration: BoxDecoration(
          color: const Color(0xFFF8FAFC),
          borderRadius: BorderRadius.circular(22),
          border: Border.all(
            color: _focusNode.hasFocus ? const Color(0xFF7C5CFC) : const Color(0xFFE2E8F0),
            width: _focusNode.hasFocus ? 1.5 : 1.0,
          ),
        ),
        child: Row(
          children: [
            const Padding(
              padding: EdgeInsets.only(left: 14, right: 10),
              child: Icon(
                Icons.search_rounded,
                color: Color(0xFF94A3B8),
                size: 20,
              ),
            ),
            Expanded(
              child: TextField(
                controller: _controller,
                focusNode: _focusNode,
                onChanged: _onQueryChanged,
                style: const TextStyle(fontSize: 13, color: Color(0xFF0F172A)),
                decoration: const InputDecoration(
                  hintText: 'Search doctors, appointments, medical records...',
                  hintStyle: TextStyle(
                    color: Color(0xFF94A3B8),
                    fontSize: 13,
                    overflow: TextOverflow.ellipsis,
                  ),
                  filled: false,
                  border: InputBorder.none,
                  enabledBorder: InputBorder.none,
                  focusedBorder: InputBorder.none,
                  isDense: true,
                  contentPadding: EdgeInsets.symmetric(vertical: 10),
                ),
              ),
            ),
            if (_isLoading)
              const Padding(
                padding: EdgeInsets.only(right: 12),
                child: SizedBox(
                  width: 14,
                  height: 14,
                  child: CircularProgressIndicator(strokeWidth: 2, color: Color(0xFF7C5CFC)),
                ),
              )
            else if (_controller.text.isNotEmpty)
              IconButton(
                icon: const Icon(Icons.close_rounded, size: 16, color: Color(0xFF94A3B8)),
                onPressed: _clearSearch,
                splashRadius: 16,
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
              ),
          ],
        ),
      ),
    );
  }
}

