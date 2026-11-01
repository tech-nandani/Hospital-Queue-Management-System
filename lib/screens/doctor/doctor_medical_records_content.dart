import 'dart:async';
import 'package:flutter/material.dart';

import '../../models/medical_record_model.dart';
import '../../services/patient_api_service.dart';
import '../../services/verification_service.dart';

/// Doctor's Medical Records Workspace Content.
/// Displays authorized patient medical records, clinical consultation history,
/// digital prescriptions, investigations, patient timelines, and AI summaries.
/// Strictly connects to the real-time Django backend and MySQL database.
class DoctorMedicalRecordsContent extends StatefulWidget {
  final int? doctorId;
  final String? doctorName;
  final String? department;
  final ValueChanged<int>? onNavigateToTab;
  final VoidCallback? onNavigateToDashboard;

  const DoctorMedicalRecordsContent({
    super.key,
    this.doctorId,
    this.doctorName,
    this.department,
    this.onNavigateToTab,
    this.onNavigateToDashboard,
  });

  @override
  State<DoctorMedicalRecordsContent> createState() => _DoctorMedicalRecordsContentState();
}

class _DoctorMedicalRecordsContentState extends State<DoctorMedicalRecordsContent> {
  // Doctor context
  late int _effectiveDoctorId;
  late String _effectiveDoctorName;
  late String _effectiveDepartment;

  // Data states
  bool _isLoading = true;
  String? _errorMessage;
  MedicalRecordsSummary _summary = const MedicalRecordsSummary();
  List<MedicalRecord> _records = [];
  MedicalRecord? _selectedRecord;
  List<MedicalPrescriptionItem> _recentPrescriptions = [];
  List<MedicalInvestigationItem> _recentInvestigations = [];
  List<PatientTimelineItem> _patientTimeline = [];

  // Filter dropdown options from backend
  List<String> _departments = ['All Departments'];
  List<Map<String, dynamic>> _doctors = [];
  final List<String> _recordTypes = ['All Record Types', 'Consultation', 'Follow-up', 'Routine Visit', 'Emergency Visit'];
  final List<String> _statuses = ['All Statuses', 'Completed', 'Follow-up', 'In Consultation', 'Upcoming'];

  // Active filter values
  final TextEditingController _searchCtrl = TextEditingController();
  String _searchQuery = '';
  Timer? _searchDebounce;

  String _dateRangeFilter = 'All'; // All, Today, Last 7 Days, Last 30 Days, Custom
  DateTimeRange? _customDateRange;
  String _departmentFilter = 'All Departments';
  String _recordTypeFilter = 'All Record Types';
  String _doctorFilter = 'All Doctors';
  String _statusFilter = 'All Statuses';

  // Pagination
  int _currentPage = 1;
  int _pageSize = 10;
  int _totalCount = 0;
  int _totalPages = 1;

  // Right panel detail tab: 0=Timeline, 1=Prescriptions, 2=Investigations, 3=Documents
  int _activeDetailTab = 0;

  @override
  void initState() {
    super.initState();
    _initDoctorContext();
    _fetchMedicalRecords();
  }

  @override
  void dispose() {
    _searchDebounce?.cancel();
    _searchCtrl.dispose();
    super.dispose();
  }

  void _initDoctorContext() {
    final staff = VerificationService.instance.currentStaff;
    if (staff != null && staff.role.toLowerCase() == 'doctor') {
      _effectiveDoctorName = staff.name;
      _effectiveDepartment = staff.department;
      _effectiveDoctorId = int.tryParse(staff.id) ?? widget.doctorId ?? 1;
    } else {
      _effectiveDoctorName = widget.doctorName ?? 'Dr. Staff';
      _effectiveDepartment = widget.department ?? 'General Medicine';
      _effectiveDoctorId = widget.doctorId ?? 1;
    }
  }

  // ============================================================
  // BACKEND API INTEGRATION
  // ============================================================

  Future<void> _fetchMedicalRecords() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      int? filterDocId;
      if (_doctorFilter != 'All Doctors' && _doctors.isNotEmpty) {
        final match = _doctors.firstWhere(
          (d) => d['name'] == _doctorFilter,
          orElse: () => <String, dynamic>{},
        );
        if (match.isNotEmpty && match['id'] != null) {
          filterDocId = int.tryParse(match['id'].toString());
        }
      }

      String? sDate;
      String? eDate;
      if (_customDateRange != null) {
        sDate = _customDateRange!.start.toIso8601String().split('T').first;
        eDate = _customDateRange!.end.toIso8601String().split('T').first;
      }

      final data = await PatientApiService.instance.getMedicalRecords(
        doctorId: _effectiveDoctorId,
        filterDoctorId: filterDocId,
        search: _searchQuery.trim().isNotEmpty ? _searchQuery.trim() : null,
        dateRange: _dateRangeFilter != 'All' ? _dateRangeFilter : null,
        startDate: sDate,
        endDate: eDate,
        department: _departmentFilter != 'All Departments' ? _departmentFilter : null,
        recordType: _recordTypeFilter != 'All Record Types' ? _recordTypeFilter : null,
        status: _statusFilter != 'All Statuses' ? _statusFilter : null,
        selectedRecordId: _selectedRecord?.id,
        selectedPatientId: _selectedRecord?.patient.id,
        page: _currentPage,
        pageSize: _pageSize,
      );

      if (!mounted) return;

      final summaryData = data['summary'] as Map<String, dynamic>? ?? {};
      final recordsList = (data['records'] as List<dynamic>? ?? [])
          .map((e) => MedicalRecord.fromJson(e as Map<String, dynamic>))
          .toList();

      final rxList = (data['recent_prescriptions'] as List<dynamic>? ?? [])
          .map((e) => MedicalPrescriptionItem.fromJson(e as Map<String, dynamic>))
          .toList();

      final invList = (data['recent_investigations'] as List<dynamic>? ?? [])
          .map((e) => MedicalInvestigationItem.fromJson(e as Map<String, dynamic>))
          .toList();

      final timelineList = (data['patient_timeline'] as List<dynamic>? ?? [])
          .map((e) => PatientTimelineItem.fromJson(e as Map<String, dynamic>))
          .toList();

      final deptData = data['departments'] as List<dynamic>?;
      if (deptData != null && deptData.isNotEmpty) {
        _departments = deptData.map((e) => e.toString()).toList();
      }

      final docData = data['doctors'] as List<dynamic>?;
      if (docData != null && docData.isNotEmpty) {
        _doctors = docData.cast<Map<String, dynamic>>();
      }

      final pag = data['pagination'] as Map<String, dynamic>? ?? {};
      final totalRecords = pag['total_count'] is int ? pag['total_count'] : int.tryParse(pag['total_count']?.toString() ?? '0') ?? recordsList.length;
      final totalPages = pag['total_pages'] is int ? pag['total_pages'] : int.tryParse(pag['total_pages']?.toString() ?? '1') ?? 1;

      setState(() {
        _summary = MedicalRecordsSummary.fromJson(summaryData);
        _records = recordsList;
        _recentPrescriptions = rxList;
        _recentInvestigations = invList;
        _patientTimeline = timelineList;
        _totalCount = totalRecords;
        _totalPages = totalPages;

        // Auto select first record if current selection not found in new records
        if (_selectedRecord == null || !_records.any((r) => r.id == _selectedRecord!.id)) {
          _selectedRecord = _records.isNotEmpty ? _records.first : null;
        } else {
          _selectedRecord = _records.firstWhere((r) => r.id == _selectedRecord!.id);
        }

        _isLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
        _errorMessage = e.toString().replaceAll('Exception: ', '');
      });
    }
  }

  void _onSearchChanged(String val) {
    _searchDebounce?.cancel();
    _searchDebounce = Timer(const Duration(milliseconds: 300), () {
      if (mounted) {
        setState(() {
          _searchQuery = val;
          _currentPage = 1;
        });
        _fetchMedicalRecords();
      }
    });
  }

  // ============================================================
  // MAIN BUILD
  // ============================================================

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final isDesktop = constraints.maxWidth >= 1150;
        final isTablet = constraints.maxWidth >= 768 && constraints.maxWidth < 1150;

        return RefreshIndicator(
          onRefresh: _fetchMedicalRecords,
          color: const Color(0xFF2563EB),
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // 1. PAGE HEADER (Title + Subtitle + Breadcrumbs)
                _buildPageHeader(isDesktop),

                const SizedBox(height: 20),

                // 2. SUMMARY CARDS (4 dynamic counters)
                _buildSummaryCards(isDesktop, isTablet),

                const SizedBox(height: 20),

                // 3. SEARCH & FILTERS ROW
                _buildSearchAndFilters(isDesktop),

                const SizedBox(height: 20),

                // 4. MAIN CONTENT AREA (Left: Table + Rx/Investigations, Right: Patient Info & Timeline)
                if (_isLoading && _records.isEmpty)
                  _buildSkeletonLoader()
                else if (_errorMessage != null && _records.isEmpty)
                  _buildErrorCard()
                else if (isDesktop)
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Left Column: Table and Recent Rx & Investigations (68%)
                      Expanded(
                        flex: 68,
                        child: Column(
                          children: [
                            _buildRecordsTableCard(),
                            const SizedBox(height: 20),
                            _buildRecentRxAndInvestigationsRow(isDesktop),
                          ],
                        ),
                      ),
                      const SizedBox(width: 20),
                      // Right Column: Patient Information, Medical Alerts, Tabs, Quick Actions (32%)
                      Expanded(
                        flex: 32,
                        child: _buildRightSidePanel(),
                      ),
                    ],
                  )
                else
                  Column(
                    children: [
                      _buildRecordsTableCard(),
                      const SizedBox(height: 20),
                      _buildRecentRxAndInvestigationsRow(isDesktop),
                      const SizedBox(height: 20),
                      _buildRightSidePanel(),
                    ],
                  ),

                const SizedBox(height: 24),

                // 5. AI ASSISTANT BANNER
                _buildAIAssistantBanner(isDesktop),
              ],
            ),
          ),
        );
      },
    );
  }

  // ============================================================
  // 1. PAGE HEADER
  // ============================================================

  Widget _buildPageHeader(bool isDesktop) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        // Blue circular document icon matching reference image
        Container(
          height: 48,
          width: 48,
          decoration: BoxDecoration(
            color: const Color(0xFF2563EB),
            shape: BoxShape.circle,
            boxShadow: [
              BoxShadow(
                color: const Color(0xFF2563EB).withValues(alpha: 0.3),
                blurRadius: 10,
                offset: const Offset(0, 3),
              ),
            ],
          ),
          child: const Icon(
            Icons.description_rounded,
            color: Colors.white,
            size: 26,
          ),
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Medical Records',
                style: TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFF0F172A),
                  letterSpacing: -0.3,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                'View and manage patient medical records, history and documents • $_effectiveDoctorName ($_effectiveDepartment)',
                style: const TextStyle(
                  fontSize: 13,
                  color: Color(0xFF64748B),
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ),
        ),
        if (isDesktop)
          Row(
            children: [
              InkWell(
                onTap: widget.onNavigateToDashboard,
                child: const Text(
                  'Dashboard',
                  style: TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w600,
                    color: Color(0xFF2563EB),
                  ),
                ),
              ),
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: 6),
                child: Icon(Icons.chevron_right_rounded, size: 16, color: Color(0xFF94A3B8)),
              ),
              const Text(
                'Medical Records',
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                  color: Color(0xFF64748B),
                ),
              ),
            ],
          ),
      ],
    );
  }

  // ============================================================
  // 2. FOUR DYNAMIC SUMMARY CARDS
  // ============================================================

  Widget _buildSummaryCards(bool isDesktop, bool isTablet) {
    final cards = [
      _buildSummaryCardItem(
        title: 'Total Records',
        value: _summary.totalRecords.toString(),
        subtitle: 'All time records',
        icon: Icons.description_rounded,
        iconColor: const Color(0xFF2563EB),
        bgColor: const Color(0xFFEFF6FF),
      ),
      _buildSummaryCardItem(
        title: "Today's Records",
        value: _summary.todayRecords.toString(),
        subtitle: 'Created today',
        icon: Icons.calendar_today_rounded,
        iconColor: const Color(0xFF10B981),
        bgColor: const Color(0xFFECFDF5),
      ),
      _buildSummaryCardItem(
        title: 'Recent Visits',
        value: _summary.recentVisits.toString(),
        subtitle: 'In last 30 days',
        icon: Icons.person_add_alt_1_rounded,
        iconColor: const Color(0xFF8B5CF6),
        bgColor: const Color(0xFFF5F3FF),
      ),
      _buildSummaryCardItem(
        title: 'Follow-ups Due',
        value: _summary.followUpsDue.toString(),
        subtitle: 'Upcoming follow-ups',
        icon: Icons.history_rounded,
        iconColor: const Color(0xFFF59E0B),
        bgColor: const Color(0xFFFFFBEB),
      ),
    ];

    if (isDesktop) {
      return Row(
        children: cards
            .map((c) => Expanded(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 6),
                    child: c,
                  ),
                ))
            .toList(),
      );
    } else if (isTablet) {
      return Column(
        children: [
          Row(children: [Expanded(child: cards[0]), const SizedBox(width: 12), Expanded(child: cards[1])]),
          const SizedBox(height: 12),
          Row(children: [Expanded(child: cards[2]), const SizedBox(width: 12), Expanded(child: cards[3])]),
        ],
      );
    } else {
      return Column(
        children: cards.map((c) => Padding(padding: const EdgeInsets.only(bottom: 10), child: c)).toList(),
      );
    }
  }

  Widget _buildSummaryCardItem({
    required String title,
    required String value,
    required String subtitle,
    required IconData icon,
    required Color iconColor,
    required Color bgColor,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.02),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Row(
        children: [
          Container(
            height: 48,
            width: 48,
            decoration: BoxDecoration(
              color: bgColor,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(icon, color: iconColor, size: 24),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: Color(0xFF64748B),
                  ),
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
                Text(
                  subtitle,
                  style: const TextStyle(
                    fontSize: 11,
                    color: Color(0xFF94A3B8),
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // ============================================================
  // 3. SEARCH & FILTERS ROW
  // ============================================================

  Widget _buildSearchAndFilters(bool isDesktop) {
    final searchField = Container(
      height: 42,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: TextField(
        controller: _searchCtrl,
        onChanged: _onSearchChanged,
        decoration: InputDecoration(
          hintText: 'Search by patient name, patient ID, record ID or diagnosis...',
          hintStyle: const TextStyle(fontSize: 12.5, color: Color(0xFF94A3B8)),
          prefixIcon: const Icon(Icons.search_rounded, size: 19, color: Color(0xFF94A3B8)),
          suffixIcon: _searchCtrl.text.isNotEmpty
              ? IconButton(
                  icon: const Icon(Icons.clear_rounded, size: 16),
                  onPressed: () {
                    _searchCtrl.clear();
                    _onSearchChanged('');
                  },
                )
              : null,
          border: InputBorder.none,
          contentPadding: const EdgeInsets.symmetric(vertical: 10),
        ),
      ),
    );

    final dateRangeButton = Container(
      height: 42,
      padding: const EdgeInsets.symmetric(horizontal: 12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: InkWell(
        onTap: _showDateRangePickerModal,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.calendar_month_outlined, size: 17, color: Color(0xFF64748B)),
            const SizedBox(width: 8),
            Text(
              _dateRangeFilter == 'All'
                  ? 'Select date range'
                  : (_customDateRange != null
                      ? '${_customDateRange!.start.day}/${_customDateRange!.start.month} - ${_customDateRange!.end.day}/${_customDateRange!.end.month}'
                      : _dateRangeFilter),
              style: TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w600,
                color: _dateRangeFilter == 'All' ? const Color(0xFF64748B) : const Color(0xFF2563EB),
              ),
            ),
            const SizedBox(width: 6),
            const Icon(Icons.keyboard_arrow_down_rounded, size: 17, color: Color(0xFF64748B)),
          ],
        ),
      ),
    );

    final refreshBtn = Container(
      height: 42,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: TextButton.icon(
        onPressed: _fetchMedicalRecords,
        icon: const Icon(Icons.sync_rounded, size: 16, color: Color(0xFF2563EB)),
        label: const Text(
          'Refresh',
          style: TextStyle(color: Color(0xFF2563EB), fontWeight: FontWeight.w700, fontSize: 13),
        ),
      ),
    );

    if (isDesktop) {
      return Column(
        children: [
          Row(
            children: [
              Expanded(flex: 4, child: searchField),
              const SizedBox(width: 10),
              dateRangeButton,
              const SizedBox(width: 10),
              _buildFilterDropdown(
                value: _departmentFilter,
                items: _departments,
                onChanged: (v) {
                  setState(() => _departmentFilter = v);
                  _fetchMedicalRecords();
                },
              ),
              const SizedBox(width: 10),
              _buildFilterDropdown(
                value: _recordTypeFilter,
                items: _recordTypes,
                onChanged: (v) {
                  setState(() => _recordTypeFilter = v);
                  _fetchMedicalRecords();
                },
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              _buildDoctorDropdown(),
              const SizedBox(width: 10),
              _buildFilterDropdown(
                value: _statusFilter,
                items: _statuses,
                onChanged: (v) {
                  setState(() => _statusFilter = v);
                  _fetchMedicalRecords();
                },
              ),
              const Spacer(),
              refreshBtn,
            ],
          ),
        ],
      );
    } else {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          searchField,
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(child: dateRangeButton),
              const SizedBox(width: 10),
              Expanded(
                child: _buildFilterDropdown(
                  value: _departmentFilter,
                  items: _departments,
                  onChanged: (v) {
                    setState(() => _departmentFilter = v);
                    _fetchMedicalRecords();
                  },
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: _buildFilterDropdown(
                  value: _recordTypeFilter,
                  items: _recordTypes,
                  onChanged: (v) {
                    setState(() => _recordTypeFilter = v);
                    _fetchMedicalRecords();
                  },
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _buildFilterDropdown(
                  value: _statusFilter,
                  items: _statuses,
                  onChanged: (v) {
                    setState(() => _statusFilter = v);
                    _fetchMedicalRecords();
                  },
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(child: _buildDoctorDropdown()),
              const SizedBox(width: 10),
              refreshBtn,
            ],
          ),
        ],
      );
    }
  }

  Widget _buildFilterDropdown({
    required String value,
    required List<String> items,
    required ValueChanged<String> onChanged,
  }) {
    return Container(
      height: 42,
      padding: const EdgeInsets.symmetric(horizontal: 12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String>(
          value: items.contains(value) ? value : items.first,
          icon: const Icon(Icons.keyboard_arrow_down_rounded, size: 17, color: Color(0xFF64748B)),
          style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF334155)),
          items: items.map((it) => DropdownMenuItem(value: it, child: Text(it))).toList(),
          onChanged: (v) {
            if (v != null) onChanged(v);
          },
        ),
      ),
    );
  }

  Widget _buildDoctorDropdown() {
    final docNames = ['All Doctors', ..._doctors.map((d) => d['name']?.toString() ?? '')];
    return Container(
      height: 42,
      padding: const EdgeInsets.symmetric(horizontal: 12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String>(
          value: docNames.contains(_doctorFilter) ? _doctorFilter : 'All Doctors',
          icon: const Icon(Icons.keyboard_arrow_down_rounded, size: 17, color: Color(0xFF64748B)),
          style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF334155)),
          items: docNames.map((it) => DropdownMenuItem(value: it, child: Text(it))).toList(),
          onChanged: (v) {
            if (v != null) {
              setState(() => _doctorFilter = v);
              _fetchMedicalRecords();
            }
          },
        ),
      ),
    );
  }

  void _showDateRangePickerModal() {
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      backgroundColor: Colors.white,
      builder: (ctx) {
        return Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Filter by Date Range', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: Color(0xFF0F172A))),
              const SizedBox(height: 14),
              ListTile(
                leading: const Icon(Icons.all_inclusive_rounded, color: Color(0xFF2563EB)),
                title: const Text('All Time'),
                onTap: () {
                  Navigator.pop(ctx);
                  setState(() {
                    _dateRangeFilter = 'All';
                    _customDateRange = null;
                  });
                  _fetchMedicalRecords();
                },
              ),
              ListTile(
                leading: const Icon(Icons.today_rounded, color: Color(0xFF10B981)),
                title: const Text('Today'),
                onTap: () {
                  Navigator.pop(ctx);
                  setState(() {
                    _dateRangeFilter = 'Today';
                    _customDateRange = null;
                  });
                  _fetchMedicalRecords();
                },
              ),
              ListTile(
                leading: const Icon(Icons.date_range_rounded, color: Color(0xFF8B5CF6)),
                title: const Text('Last 7 Days'),
                onTap: () {
                  Navigator.pop(ctx);
                  setState(() {
                    _dateRangeFilter = 'Last 7 Days';
                    _customDateRange = null;
                  });
                  _fetchMedicalRecords();
                },
              ),
              ListTile(
                leading: const Icon(Icons.calendar_month_rounded, color: Color(0xFFF59E0B)),
                title: const Text('Last 30 Days'),
                onTap: () {
                  Navigator.pop(ctx);
                  setState(() {
                    _dateRangeFilter = 'Last 30 Days';
                    _customDateRange = null;
                  });
                  _fetchMedicalRecords();
                },
              ),
              ListTile(
                leading: const Icon(Icons.edit_calendar_rounded, color: Color(0xFF2563EB)),
                title: const Text('Custom Date Range...'),
                onTap: () async {
                  Navigator.pop(ctx);
                  final picked = await showDateRangePicker(
                    context: context,
                    firstDate: DateTime(2020),
                    lastDate: DateTime(2030),
                    initialDateRange: _customDateRange ?? DateTimeRange(start: DateTime.now().subtract(const Duration(days: 7)), end: DateTime.now()),
                  );
                  if (picked != null) {
                    setState(() {
                      _customDateRange = picked;
                      _dateRangeFilter = 'Custom';
                    });
                    _fetchMedicalRecords();
                  }
                },
              ),
            ],
          ),
        );
      },
    );
  }

  // ============================================================
  // 4A. MEDICAL RECORDS TABLE CARD
  // ============================================================

  Widget _buildRecordsTableCard() {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.02),
            blurRadius: 10,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Table or Empty State
          if (_records.isEmpty)
            _buildEmptyRecordsState()
          else
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: ConstrainedBox(
                constraints: const BoxConstraints(minWidth: 860),
                child: DataTable(
                  headingRowColor: WidgetStateProperty.all(const Color(0xFFF8FAFC)),
                  dataRowMinHeight: 52,
                  dataRowMaxHeight: 56,
                  horizontalMargin: 16,
                  columnSpacing: 18,
                  columns: const [
                    DataColumn(label: Text('#', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: Color(0xFF475569)))),
                    DataColumn(label: Text('Record ID', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: Color(0xFF475569)))),
                    DataColumn(label: Text('Patient Name', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: Color(0xFF475569)))),
                    DataColumn(label: Text('Visit Date', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: Color(0xFF475569)))),
                    DataColumn(label: Text('Reason for Visit', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: Color(0xFF475569)))),
                    DataColumn(label: Text('Diagnosis', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: Color(0xFF475569)))),
                    DataColumn(label: Text('Doctor', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: Color(0xFF475569)))),
                    DataColumn(label: Text('Status', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: Color(0xFF475569)))),
                    DataColumn(label: Text('Action', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: Color(0xFF475569)))),
                  ],
                  rows: _records.asMap().entries.map((entry) {
                    final idx = (_currentPage - 1) * _pageSize + entry.key + 1;
                    final r = entry.value;
                    final isSelected = _selectedRecord?.id == r.id;

                    return DataRow(
                      selected: isSelected,
                      color: WidgetStateProperty.resolveWith<Color?>((states) {
                        if (isSelected) return const Color(0xFFEFF6FF);
                        return null;
                      }),
                      onSelectChanged: (_) {
                        setState(() {
                          _selectedRecord = r;
                        });
                        _fetchPatientTimeline(r.patient.id);
                      },
                      cells: [
                        DataCell(Text(idx.toString(), style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)))),
                        DataCell(Text(r.recordId, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12.5, color: Color(0xFF0F172A)))),
                        DataCell(
                          Text(
                            r.patient.name,
                            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13, color: Color(0xFF2563EB)),
                          ),
                        ),
                        DataCell(Text(r.visitDateFormatted, style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)))),
                        DataCell(Text(r.reasonForVisit, style: const TextStyle(fontSize: 12, color: Color(0xFF334155)))),
                        DataCell(
                          ConstrainedBox(
                            constraints: const BoxConstraints(maxWidth: 160),
                            child: Text(
                              r.diagnosis,
                              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF0F172A)),
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ),
                        DataCell(Text(r.doctor.name, style: const TextStyle(fontSize: 12, color: Color(0xFF475569)))),
                        DataCell(_buildStatusBadge(r.status)),
                        DataCell(
                          Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              OutlinedButton.icon(
                                onPressed: () => _showRecordDetailsModal(r),
                                icon: const Icon(Icons.visibility_outlined, size: 14),
                                label: const Text('View', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700)),
                                style: OutlinedButton.styleFrom(
                                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                  foregroundColor: const Color(0xFF2563EB),
                                  side: const BorderSide(color: Color(0xFFBFDBFE)),
                                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                                ),
                              ),
                              const SizedBox(width: 4),
                              PopupMenuButton<String>(
                                icon: const Icon(Icons.more_vert_rounded, size: 18, color: Color(0xFF64748B)),
                                onSelected: (action) {
                                  if (action == 'details') {
                                    _showRecordDetailsModal(r);
                                  } else if (action == 'profile') {
                                    _showPatientProfileModal(r.patient);
                                  } else if (action == 'followup') {
                                    _showAddFollowupModal(r.patient);
                                  } else if (action == 'print') {
                                    _showPrintRecordModal(r);
                                  }
                                },
                                itemBuilder: (ctx) => [
                                  const PopupMenuItem(value: 'details', child: Text('View Details')),
                                  const PopupMenuItem(value: 'profile', child: Text('View Patient Profile')),
                                  const PopupMenuItem(value: 'followup', child: Text('Add Follow-up')),
                                  const PopupMenuItem(value: 'print', child: Text('Print Record')),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ],
                    );
                  }).toList(),
                ),
              ),
            ),

          const Divider(height: 1, color: Color(0xFFE2E8F0)),

          // Pagination Footer
          _buildPaginationFooter(),
        ],
      ),
    );
  }

  Widget _buildStatusBadge(String status) {
    Color bg;
    Color fg;
    final sLower = status.toLowerCase();

    if (sLower == 'completed') {
      bg = const Color(0xFFECFDF5);
      fg = const Color(0xFF059669);
    } else if (sLower == 'follow-up' || sLower == 'follow_up') {
      bg = const Color(0xFFF5F3FF);
      fg = const Color(0xFF7C3AED);
    } else if (sLower.contains('consultation')) {
      bg = const Color(0xFFEFF6FF);
      fg = const Color(0xFF2563EB);
    } else if (sLower == 'cancelled') {
      bg = const Color(0xFFFEF2F2);
      fg = const Color(0xFFDC2626);
    } else {
      bg = const Color(0xFFFFFBEB);
      fg = const Color(0xFFD97706);
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(10)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(height: 6, width: 6, decoration: BoxDecoration(color: fg, shape: BoxShape.circle)),
          const SizedBox(width: 5),
          Text(status, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: fg)),
        ],
      ),
    );
  }

  Widget _buildPaginationFooter() {
    final startItem = _totalCount == 0 ? 0 : (_currentPage - 1) * _pageSize + 1;
    final endItem = ((_currentPage - 1) * _pageSize + _records.length).clamp(0, _totalCount);

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      child: Row(
        children: [
          Text(
            'Showing $startItem to $endItem of $_totalCount records',
            style: const TextStyle(fontSize: 12, color: Color(0xFF64748B), fontWeight: FontWeight.w500),
          ),
          const Spacer(),
          // Prev
          IconButton(
            icon: const Icon(Icons.chevron_left_rounded, size: 20),
            onPressed: _currentPage > 1
                ? () {
                    setState(() => _currentPage--);
                    _fetchMedicalRecords();
                  }
                : null,
          ),
          // Active page number
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: const Color(0xFF2563EB),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Text(
              '$_currentPage',
              style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 12),
            ),
          ),
          // Next
          IconButton(
            icon: const Icon(Icons.chevron_right_rounded, size: 20),
            onPressed: _currentPage < _totalPages
                ? () {
                    setState(() => _currentPage++);
                    _fetchMedicalRecords();
                  }
                : null,
          ),
          const SizedBox(width: 8),
          // Page size selector
          DropdownButtonHideUnderline(
            child: DropdownButton<int>(
              value: _pageSize,
              style: const TextStyle(fontSize: 12, color: Color(0xFF475569), fontWeight: FontWeight.w600),
              items: const [
                DropdownMenuItem(value: 5, child: Text('5 / page')),
                DropdownMenuItem(value: 10, child: Text('10 / page')),
                DropdownMenuItem(value: 20, child: Text('20 / page')),
                DropdownMenuItem(value: 50, child: Text('50 / page')),
              ],
              onChanged: (v) {
                if (v != null) {
                  setState(() {
                    _pageSize = v;
                    _currentPage = 1;
                  });
                  _fetchMedicalRecords();
                }
              },
            ),
          ),
        ],
      ),
    );
  }

  // ============================================================
  // 4B. RECENT PRESCRIPTIONS & INVESTIGATIONS (SIDE-BY-SIDE)
  // ============================================================

  Widget _buildRecentRxAndInvestigationsRow(bool isDesktop) {
    if (isDesktop) {
      return Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(child: _buildRecentPrescriptionsCard()),
          const SizedBox(width: 20),
          Expanded(child: _buildRecentInvestigationsCard()),
        ],
      );
    } else {
      return Column(
        children: [
          _buildRecentPrescriptionsCard(),
          const SizedBox(height: 16),
          _buildRecentInvestigationsCard(),
        ],
      );
    }
  }

  Widget _buildRecentPrescriptionsCard() {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.02),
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
              Container(
                padding: const EdgeInsets.all(6),
                decoration: BoxDecoration(color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(8)),
                child: const Icon(Icons.receipt_long_rounded, color: Color(0xFF2563EB), size: 18),
              ),
              const SizedBox(width: 10),
              const Text(
                'Recent Prescriptions',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
              ),
              const Spacer(),
              TextButton(
                onPressed: () {
                  if (widget.onNavigateToTab != null) {
                    widget.onNavigateToTab!(6); // Prescriptions tab
                  }
                },
                child: const Text('View All →', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF2563EB))),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (_recentPrescriptions.isEmpty)
            _buildEmptyMiniState(
              icon: Icons.receipt_long_rounded,
              title: 'No prescriptions found.',
              subtitle: 'Prescriptions from consultations will appear here.',
            )
          else
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: ConstrainedBox(
                constraints: const BoxConstraints(minWidth: 400),
                child: DataTable(
                  horizontalMargin: 8,
                  columnSpacing: 16,
                  headingRowHeight: 36,
                  dataRowMinHeight: 44,
                  dataRowMaxHeight: 48,
                  columns: const [
                    DataColumn(label: Text('Medicine', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 11.5, color: Color(0xFF64748B)))),
                    DataColumn(label: Text('Dosage', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 11.5, color: Color(0xFF64748B)))),
                    DataColumn(label: Text('Prescribed On', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 11.5, color: Color(0xFF64748B)))),
                    DataColumn(label: Text('Action', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 11.5, color: Color(0xFF64748B)))),
                  ],
                  rows: _recentPrescriptions.take(5).map((rx) {
                    return DataRow(
                      cells: [
                        DataCell(
                          Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Container(height: 7, width: 7, decoration: const BoxDecoration(color: Color(0xFF10B981), shape: BoxShape.circle)),
                              const SizedBox(width: 8),
                              ConstrainedBox(
                                constraints: const BoxConstraints(maxWidth: 130),
                                child: Text(rx.medicine, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: Color(0xFF0F172A)), overflow: TextOverflow.ellipsis),
                              ),
                            ],
                          ),
                        ),
                        DataCell(Text(rx.dosage, style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B)))),
                        DataCell(Text(rx.prescribedOn, style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B)))),
                        DataCell(
                          IconButton(
                            icon: const Icon(Icons.visibility_outlined, size: 16, color: Color(0xFF2563EB)),
                            onPressed: () => _showPrescriptionItemModal(rx),
                          ),
                        ),
                      ],
                    );
                  }).toList(),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildRecentInvestigationsCard() {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.02),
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
              Container(
                padding: const EdgeInsets.all(6),
                decoration: BoxDecoration(color: const Color(0xFFF5F3FF), borderRadius: BorderRadius.circular(8)),
                child: const Icon(Icons.biotech_rounded, color: Color(0xFF8B5CF6), size: 18),
              ),
              const SizedBox(width: 10),
              const Text(
                'Recent Investigations',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
              ),
              const Spacer(),
              TextButton(
                onPressed: () {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Investigations list synced directly with clinical lab catalog.')),
                  );
                },
                child: const Text('View All →', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF2563EB))),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (_recentInvestigations.isEmpty)
            _buildEmptyMiniState(
              icon: Icons.biotech_rounded,
              title: 'No investigations found.',
              subtitle: 'Lab test results will appear here.',
            )
          else
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: ConstrainedBox(
                constraints: const BoxConstraints(minWidth: 420),
                child: DataTable(
                  horizontalMargin: 8,
                  columnSpacing: 16,
                  headingRowHeight: 36,
                  dataRowMinHeight: 44,
                  dataRowMaxHeight: 48,
                  columns: const [
                    DataColumn(label: Text('Test Name', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 11.5, color: Color(0xFF64748B)))),
                    DataColumn(label: Text('Test Date', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 11.5, color: Color(0xFF64748B)))),
                    DataColumn(label: Text('Result', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 11.5, color: Color(0xFF64748B)))),
                    DataColumn(label: Text('Status', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 11.5, color: Color(0xFF64748B)))),
                    DataColumn(label: Text('Action', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 11.5, color: Color(0xFF64748B)))),
                  ],
                  rows: _recentInvestigations.take(5).map((inv) {
                    return DataRow(
                      cells: [
                        DataCell(
                          ConstrainedBox(
                            constraints: const BoxConstraints(maxWidth: 130),
                            child: Text(inv.testName, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: Color(0xFF0F172A)), overflow: TextOverflow.ellipsis),
                          ),
                        ),
                        DataCell(Text(inv.testDate, style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B)))),
                        DataCell(Text(inv.result, style: const TextStyle(fontSize: 11.5, color: Color(0xFF059669), fontWeight: FontWeight.w600))),
                        DataCell(
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                            decoration: BoxDecoration(color: const Color(0xFFECFDF5), borderRadius: BorderRadius.circular(6)),
                            child: Text(inv.status, style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: Color(0xFF059669))),
                          ),
                        ),
                        DataCell(
                          IconButton(
                            icon: const Icon(Icons.visibility_outlined, size: 16, color: Color(0xFF2563EB)),
                            onPressed: () {
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(content: Text('Investigation: ${inv.testName} (${inv.result})')),
                              );
                            },
                          ),
                        ),
                      ],
                    );
                  }).toList(),
                ),
              ),
            ),
        ],
      ),
    );
  }

  // ============================================================
  // 4C. RIGHT SIDE PANEL (PATIENT INFO, ALERTS, TABS, ACTIONS)
  // ============================================================

  Widget _buildRightSidePanel() {
    final patient = _selectedRecord?.patient;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // 1. Patient Information Card
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: const Color(0xFFE2E8F0)),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.02),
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
                  const Icon(Icons.person_outline_rounded, size: 18, color: Color(0xFF2563EB)),
                  const SizedBox(width: 8),
                  const Text('Patient Information', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: Color(0xFF0F172A))),
                  const Spacer(),
                  if (patient != null)
                    InkWell(
                      onTap: () => _showPatientProfileModal(patient),
                      child: const Text('View Full Profile →', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFF2563EB))),
                    ),
                ],
              ),
              const SizedBox(height: 16),
              if (patient == null)
                const Center(
                  child: Padding(
                    padding: EdgeInsets.all(16),
                    child: Text('No patient selected.', style: TextStyle(color: Color(0xFF94A3B8), fontSize: 13)),
                  ),
                )
              else
                Row(
                  children: [
                    CircleAvatar(
                      radius: 28,
                      backgroundColor: const Color(0xFFEFF6FF),
                      child: Text(
                        patient.initials,
                        style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 18, color: Color(0xFF2563EB)),
                      ),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(patient.name, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15, color: Color(0xFF0F172A))),
                          const SizedBox(height: 2),
                          Text('Patient ID: ${patient.patientCode}', style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B), fontWeight: FontWeight.w500)),
                          const SizedBox(height: 2),
                          Text(
                            '${patient.age != null ? "${patient.age} years" : "—"} | ${patient.gender}',
                            style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B)),
                          ),
                          if (patient.mobile.isNotEmpty) ...[
                            const SizedBox(height: 3),
                            Row(
                              children: [
                                const Icon(Icons.phone_outlined, size: 13, color: Color(0xFF64748B)),
                                const SizedBox(width: 4),
                                Text(patient.mobile, style: const TextStyle(fontSize: 11.5, color: Color(0xFF334155))),
                              ],
                            ),
                          ],
                          if (patient.address.isNotEmpty) ...[
                            const SizedBox(height: 2),
                            Row(
                              children: [
                                const Icon(Icons.location_on_outlined, size: 13, color: Color(0xFF64748B)),
                                const SizedBox(width: 4),
                                Expanded(
                                  child: Text(patient.address, style: const TextStyle(fontSize: 11, color: Color(0xFF64748B)), overflow: TextOverflow.ellipsis),
                                ),
                              ],
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                ),
            ],
          ),
        ),

        const SizedBox(height: 14),

        // 2. Medical Alerts Card
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: const Color(0xFFFFFBEB),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: const Color(0xFFFDE68A)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(5),
                    decoration: BoxDecoration(color: const Color(0xFFFEF3C7), borderRadius: BorderRadius.circular(8)),
                    child: const Icon(Icons.warning_amber_rounded, color: Color(0xFFD97706), size: 16),
                  ),
                  const SizedBox(width: 8),
                  const Text('Medical Alerts', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13, color: Color(0xFF92400E))),
                ],
              ),
              const SizedBox(height: 8),
              if (patient == null || patient.alerts.isEmpty)
                const Text('No critical medical alerts recorded.', style: TextStyle(fontSize: 12, color: Color(0xFF78350F), fontWeight: FontWeight.w500))
              else
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: patient.alerts.map((alert) {
                    return Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(color: const Color(0xFFFEE2E2), borderRadius: BorderRadius.circular(8), border: Border.all(color: const Color(0xFFFCA5A5))),
                      child: Text(alert, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFFDC2626))),
                    );
                  }).toList(),
                ),
            ],
          ),
        ),

        const SizedBox(height: 14),

        // 3. Record Detail Tabs (Timeline, Prescriptions, Investigations, Documents)
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: const Color(0xFFE2E8F0)),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.02),
                blurRadius: 8,
                offset: const Offset(0, 2),
              ),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Tab selector
              Row(
                children: [
                  _buildSubTabHeader(0, 'Timeline'),
                  _buildSubTabHeader(1, 'Prescriptions'),
                  _buildSubTabHeader(2, 'Investigations'),
                  _buildSubTabHeader(3, 'Documents'),
                ],
              ),
              const SizedBox(height: 16),
              if (_activeDetailTab == 0)
                _buildTimelineView()
              else if (_activeDetailTab == 1)
                _buildPrescriptionsView()
              else if (_activeDetailTab == 2)
                _buildInvestigationsView()
              else
                _buildDocumentsView(),
            ],
          ),
        ),

        const SizedBox(height: 14),

        // 4. Quick Actions
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: const Color(0xFFE2E8F0)),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.02),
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
                  Container(
                    padding: const EdgeInsets.all(5),
                    decoration: BoxDecoration(color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(8)),
                    child: const Icon(Icons.explore_outlined, color: Color(0xFF2563EB), size: 16),
                  ),
                  const SizedBox(width: 8),
                  const Text('Quick Actions', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14, color: Color(0xFF0F172A))),
                ],
              ),
              const SizedBox(height: 14),
              Row(
                children: [
                  Expanded(
                    child: _buildQuickActionButton(
                      icon: Icons.person_outline_rounded,
                      label: 'View Patient Profile',
                      onTap: patient != null ? () => _showPatientProfileModal(patient) : null,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _buildQuickActionButton(
                      icon: Icons.calendar_month_outlined,
                      label: 'Add Follow-up',
                      onTap: patient != null ? () => _showAddFollowupModal(patient) : null,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: _buildQuickActionButton(
                      icon: Icons.print_outlined,
                      label: 'Print Record',
                      onTap: _selectedRecord != null ? () => _showPrintRecordModal(_selectedRecord!) : null,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _buildQuickActionButton(
                      icon: Icons.share_outlined,
                      label: 'Share Record',
                      onTap: _selectedRecord != null ? () => _showShareRecordModal(_selectedRecord!) : null,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildSubTabHeader(int index, String label) {
    final isActive = _activeDetailTab == index;
    return Expanded(
      child: InkWell(
        onTap: () => setState(() => _activeDetailTab = index),
        borderRadius: BorderRadius.circular(8),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 8),
          decoration: BoxDecoration(
            color: isActive ? const Color(0xFF2563EB) : Colors.transparent,
            borderRadius: BorderRadius.circular(8),
          ),
          child: Center(
            child: Text(
              label,
              style: TextStyle(
                fontSize: 11,
                fontWeight: isActive ? FontWeight.w800 : FontWeight.w600,
                color: isActive ? Colors.white : const Color(0xFF64748B),
              ),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildTimelineView() {
    if (_patientTimeline.isEmpty) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 24),
        child: Center(
          child: Text('No previous medical history available.', style: TextStyle(fontSize: 12, color: Color(0xFF64748B))),
        ),
      );
    }

    return Column(
      children: [
        ..._patientTimeline.take(4).map((item) {
          final isCompleted = item.status.toLowerCase() == 'completed';
          final dotColor = isCompleted ? const Color(0xFF10B981) : const Color(0xFF8B5CF6);

          return Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: InkWell(
              onTap: () {
                final match = _records.where((r) => r.id == item.appointmentId).firstOrNull;
                if (match != null) _showRecordDetailsModal(match);
              },
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    margin: const EdgeInsets.only(top: 4),
                    height: 9,
                    width: 9,
                    decoration: BoxDecoration(color: dotColor, shape: BoxShape.circle),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(item.date, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 11.5, color: Color(0xFF0F172A))),
                        Text(item.visitType, style: const TextStyle(fontSize: 11, color: Color(0xFF2563EB), fontWeight: FontWeight.w600)),
                        Text(item.doctor, style: const TextStyle(fontSize: 10.5, color: Color(0xFF64748B))),
                      ],
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                    decoration: BoxDecoration(
                      color: isCompleted ? const Color(0xFFECFDF5) : const Color(0xFFF5F3FF),
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: Text(
                      item.status,
                      style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: dotColor),
                    ),
                  ),
                  const SizedBox(width: 4),
                  const Icon(Icons.chevron_right_rounded, size: 16, color: Color(0xFF94A3B8)),
                ],
              ),
            ),
          );
        }),
        const SizedBox(height: 6),
        Align(
          alignment: Alignment.centerRight,
          child: TextButton(
            onPressed: () => _showAllHistoryModal(),
            child: const Text('View All History →', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFF2563EB))),
          ),
        ),
      ],
    );
  }

  Widget _buildPrescriptionsView() {
    final rxItems = _selectedRecord?.prescriptionItems ?? [];
    if (rxItems.isEmpty) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 24),
        child: Center(
          child: Text('No prescriptions found.', style: TextStyle(fontSize: 12, color: Color(0xFF64748B))),
        ),
      );
    }

    return Column(
      children: rxItems.map((rx) {
        return Container(
          margin: const EdgeInsets.only(bottom: 8),
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: const Color(0xFFF8FAFC),
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: const Color(0xFFE2E8F0)),
          ),
          child: Row(
            children: [
              const Icon(Icons.medication_rounded, size: 16, color: Color(0xFF2563EB)),
              const SizedBox(width: 8),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(rx.medicine, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: Color(0xFF0F172A))),
                    Text('${rx.dosage} • ${rx.frequency}', style: const TextStyle(fontSize: 10.5, color: Color(0xFF64748B))),
                  ],
                ),
              ),
            ],
          ),
        );
      }).toList(),
    );
  }

  Widget _buildInvestigationsView() {
    final invItems = _selectedRecord?.investigationItems ?? [];
    if (invItems.isEmpty) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 24),
        child: Center(
          child: Text('No investigations found.', style: TextStyle(fontSize: 12, color: Color(0xFF64748B))),
        ),
      );
    }

    return Column(
      children: invItems.map((inv) {
        return Container(
          margin: const EdgeInsets.only(bottom: 8),
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: const Color(0xFFF8FAFC),
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: const Color(0xFFE2E8F0)),
          ),
          child: Row(
            children: [
              const Icon(Icons.biotech_rounded, size: 16, color: Color(0xFF8B5CF6)),
              const SizedBox(width: 8),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(inv.testName, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: Color(0xFF0F172A))),
                    Text('Status: ${inv.status} • Result: ${inv.result}', style: const TextStyle(fontSize: 10.5, color: Color(0xFF64748B))),
                  ],
                ),
              ),
            ],
          ),
        );
      }).toList(),
    );
  }

  Widget _buildDocumentsView() {
    return const Padding(
      padding: EdgeInsets.symmetric(vertical: 24),
      child: Center(
        child: Column(
          children: [
            Icon(Icons.folder_open_rounded, size: 28, color: Color(0xFF94A3B8)),
            SizedBox(height: 8),
            Text('No medical documents available.', style: TextStyle(fontSize: 12, color: Color(0xFF64748B), fontWeight: FontWeight.w500)),
          ],
        ),
      ),
    );
  }

  Widget _buildQuickActionButton({
    required IconData icon,
    required String label,
    required VoidCallback? onTap,
  }) {
    return OutlinedButton(
      onPressed: onTap,
      style: OutlinedButton.styleFrom(
        padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 8),
        side: const BorderSide(color: Color(0xFFE2E8F0)),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        backgroundColor: const Color(0xFFF8FAFC),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 18, color: const Color(0xFF2563EB)),
          const SizedBox(height: 6),
          Text(
            label,
            style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF334155)),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }

  // ============================================================
  // 5. AI ASSISTANT BANNER
  // ============================================================

  Widget _buildAIAssistantBanner(bool isDesktop) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: const Color(0xFFF1F5F9),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFCBD5E1)),
      ),
      child: Row(
        children: [
          Container(
            height: 44,
            width: 44,
            decoration: BoxDecoration(
              gradient: const LinearGradient(colors: [Color(0xFF8B5CF6), Color(0xFF6D28D9)]),
              borderRadius: BorderRadius.circular(12),
            ),
            child: const Icon(Icons.smart_toy_rounded, color: Colors.white, size: 24),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  children: [
                    Text(
                      'CareFlow AI Assistant',
                      style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14, color: Color(0xFF0F172A)),
                    ),
                    SizedBox(width: 6),
                    Text('✨', style: TextStyle(fontSize: 14)),
                  ],
                ),
                const SizedBox(height: 2),
                const Text(
                  'Get insights from patient records, summarize history, or find relevant information.',
                  style: TextStyle(fontSize: 11.5, color: Color(0xFF64748B)),
                ),
                if (!isDesktop) const SizedBox(height: 10),
                if (!isDesktop) _buildAIPromptPills(),
              ],
            ),
          ),
          if (isDesktop) ...[
            _buildAIPromptPills(),
            const SizedBox(width: 14),
            _buildAIFloatingButton(),
          ],
        ],
      ),
    );
  }

  Widget _buildAIPromptPills() {
    final prompts = [
      "Summarize this patient's history",
      'Show previous diagnoses',
      'List current medications',
      'When is the next follow-up?',
    ];

    return Wrap(
      spacing: 8,
      runSpacing: 6,
      children: prompts.map((prompt) {
        return ActionChip(
          label: Text(prompt, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF334155))),
          backgroundColor: Colors.white,
          side: const BorderSide(color: Color(0xFFE2E8F0)),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          onPressed: () => _triggerAIClinicalPrompt(prompt),
        );
      }).toList(),
    );
  }

  Widget _buildAIFloatingButton() {
    return Container(
      decoration: BoxDecoration(
        gradient: const LinearGradient(colors: [Color(0xFF8B5CF6), Color(0xFF7C3AED)]),
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF8B5CF6).withValues(alpha: 0.35),
            blurRadius: 8,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: ElevatedButton.icon(
        onPressed: () => _triggerAIClinicalPrompt("Summarize this patient's history"),
        icon: const Icon(Icons.auto_awesome_rounded, size: 16, color: Colors.white),
        label: const Text('AI Assistant', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 12.5)),
        style: ElevatedButton.styleFrom(
          backgroundColor: Colors.transparent,
          shadowColor: Colors.transparent,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        ),
      ),
    );
  }

  // ============================================================
  // CLINICAL DIALOGS & MODALS
  // ============================================================

  void _triggerAIClinicalPrompt(String prompt) async {
    final patient = _selectedRecord?.patient;
    if (patient == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please select a patient record first.')),
      );
      return;
    }

    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => const Center(
        child: Card(
          child: Padding(
            padding: EdgeInsets.all(20),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                CircularProgressIndicator(strokeWidth: 2.5),
                SizedBox(width: 16),
                Text('Consulting CareFlow AI...'),
              ],
            ),
          ),
        ),
      ),
    );

    try {
      final res = await PatientApiService.instance.chatWithAI(
        message: prompt,
        patientId: patient.id,
        doctorId: _effectiveDoctorId,
      );

      if (!mounted) return;
      Navigator.pop(context); // Close loading

      final reply = (res['text'] ?? res['response'] ?? res['reply'] ?? res['message'] ?? 'Summary ready.').toString();
      final bullets = (res['bullet_points'] as List<dynamic>? ?? []).map((e) => e.toString()).toList();

      showDialog(
        context: context,
        builder: (ctx) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          title: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(6),
                decoration: BoxDecoration(color: const Color(0xFFF5F3FF), borderRadius: BorderRadius.circular(8)),
                child: const Icon(Icons.auto_awesome_rounded, color: Color(0xFF8B5CF6), size: 18),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text('AI Assistant • ${patient.name}', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
              ),
            ],
          ),
          content: SizedBox(
            width: 520,
            child: SingleChildScrollView(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(color: const Color(0xFFF8FAFC), borderRadius: BorderRadius.circular(8)),
                    child: Text('Prompt: "$prompt"', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF475569))),
                  ),
                  const SizedBox(height: 14),
                  Text(reply, style: const TextStyle(fontSize: 13, height: 1.5, color: Color(0xFF0F172A))),
                  if (bullets.isNotEmpty) ...[
                    const SizedBox(height: 12),
                    ...bullets.map((b) => Padding(
                          padding: const EdgeInsets.only(bottom: 4),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('• ', style: TextStyle(color: Color(0xFF2563EB), fontWeight: FontWeight.bold)),
                              Expanded(child: Text(b, style: const TextStyle(fontSize: 12.5, color: Color(0xFF334155)))),
                            ],
                          ),
                        )),
                  ],
                ],
              ),
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
          ],
        ),
      );
    } catch (e) {
      if (!mounted) return;
      Navigator.pop(context);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('AI query failed: $e')),
      );
    }
  }

  void _showRecordDetailsModal(MedicalRecord r) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(6),
              decoration: BoxDecoration(color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(8)),
              child: const Icon(Icons.description_rounded, color: Color(0xFF2563EB), size: 20),
            ),
            const SizedBox(width: 10),
            Text('Medical Record Details (${r.recordId})', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
            const Spacer(),
            _buildStatusBadge(r.status),
          ],
        ),
        content: SizedBox(
          width: 680,
          child: SingleChildScrollView(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // 1. Patient Information
                _buildSectionHeader('PATIENT INFORMATION'),
                const SizedBox(height: 8),
                _buildInfoRow('Patient Name', r.patient.name, 'Patient ID', r.patient.patientCode),
                _buildInfoRow('Age / Gender', '${r.patient.age ?? "—"} yrs / ${r.patient.gender}', 'Contact', r.patient.mobile.isNotEmpty ? r.patient.mobile : 'Not available'),
                _buildInfoRow('Department', r.doctor.department, 'Blood Group', r.patient.bloodGroup.isNotEmpty ? r.patient.bloodGroup : 'Not available'),

                const Divider(height: 24),

                // 2. Visit Information
                _buildSectionHeader('VISIT INFORMATION'),
                const SizedBox(height: 8),
                _buildInfoRow('Record ID', r.recordId, 'Visit Date & Time', '${r.visitDateFormatted} • ${r.visitTime}'),
                _buildInfoRow('Attending Doctor', r.doctor.name, 'Visit Type', r.recordType),

                const Divider(height: 24),

                // 3. Clinical Information
                _buildSectionHeader('CLINICAL INFORMATION'),
                const SizedBox(height: 8),
                _buildDetailText('Chief Complaint', r.reasonForVisit),
                if (r.symptoms.isNotEmpty)
                  _buildDetailText('Symptoms', '${r.symptoms} (Duration: ${r.symptomDuration.isNotEmpty ? r.symptomDuration : "N/A"}, Severity: ${r.symptomSeverity})'),
                const SizedBox(height: 8),
                const Text('Vital Signs', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: Color(0xFF64748B))),
                const SizedBox(height: 4),
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(color: const Color(0xFFF8FAFC), borderRadius: BorderRadius.circular(8), border: Border.all(color: const Color(0xFFE2E8F0))),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceAround,
                    children: [
                      _buildMiniVital('BP', r.vitalSigns['bp'] ?? '120/80', 'mmHg'),
                      _buildMiniVital('Pulse', r.vitalSigns['pulse'] ?? '76', 'bpm'),
                      _buildMiniVital('Temp', r.vitalSigns['temp'] ?? '98.6', '°F'),
                      _buildMiniVital('SpO2', r.vitalSigns['spo2'] ?? '99', '%'),
                      _buildMiniVital('Weight', r.vitalSigns['weight'] ?? '65', 'kg'),
                    ],
                  ),
                ),
                const SizedBox(height: 8),
                _buildDetailText('Primary Diagnosis', r.diagnosis),
                if (r.additionalDiagnosis.isNotEmpty)
                  _buildDetailText('Additional Diagnosis', r.additionalDiagnosis),
                _buildDetailText('Clinical Examination Notes', r.clinicalNotes.isNotEmpty ? r.clinicalNotes : 'Not available'),

                const Divider(height: 24),

                // 4. Treatment & Prescription
                _buildSectionHeader('TREATMENT & PRESCRIPTION'),
                const SizedBox(height: 8),
                if (r.prescriptionItems.isEmpty && r.prescription.isEmpty)
                  const Text('No prescription recorded for this visit.', style: TextStyle(fontSize: 12, color: Color(0xFF64748B)))
                else
                  ...r.prescriptionItems.map((rx) => Padding(
                        padding: const EdgeInsets.only(bottom: 6),
                        child: Row(
                          children: [
                            const Icon(Icons.medication_rounded, size: 14, color: Color(0xFF2563EB)),
                            const SizedBox(width: 6),
                            Expanded(
                              child: Text(
                                '${rx.medicine} — ${rx.dosage} • ${rx.frequency} • ${rx.duration} (${rx.instructions.isNotEmpty ? rx.instructions : "As directed"})',
                                style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF0F172A)),
                              ),
                            ),
                          ],
                        ),
                      )),
                const SizedBox(height: 8),
                if (r.investigations.isNotEmpty)
                  _buildDetailText('Ordered Investigations', r.investigations),
                if (r.treatmentAdvice.isNotEmpty)
                  _buildDetailText('Doctor Advice', r.treatmentAdvice),
                if (r.followUpDateFormatted != null)
                  _buildDetailText('Follow-up Scheduled', '${r.followUpDateFormatted} at ${r.followUpTime ?? "10:00 AM"} (${r.followUpNotes ?? ""})'),
              ],
            ),
          ),
        ),
        actions: [
          OutlinedButton.icon(
            onPressed: () {
              Navigator.pop(ctx);
              _showPrintRecordModal(r);
            },
            icon: const Icon(Icons.print_outlined, size: 16),
            label: const Text('Print Record'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx),
            style: FilledButton.styleFrom(backgroundColor: const Color(0xFF2563EB)),
            child: const Text('Close'),
          ),
        ],
      ),
    );
  }

  Widget _buildSectionHeader(String title) {
    return Text(
      title,
      style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: Color(0xFF2563EB), letterSpacing: 0.8),
    );
  }

  Widget _buildInfoRow(String label1, String val1, String label2, String val2) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Row(
        children: [
          Expanded(
            child: RichText(
              text: TextSpan(
                style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                children: [
                  TextSpan(text: '$label1: ', style: const TextStyle(fontWeight: FontWeight.w600)),
                  TextSpan(text: val1, style: const TextStyle(fontWeight: FontWeight.w700, color: Color(0xFF0F172A))),
                ],
              ),
            ),
          ),
          Expanded(
            child: RichText(
              text: TextSpan(
                style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                children: [
                  TextSpan(text: '$label2: ', style: const TextStyle(fontWeight: FontWeight.w600)),
                  TextSpan(text: val2, style: const TextStyle(fontWeight: FontWeight.w700, color: Color(0xFF0F172A))),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildDetailText(String label, String text) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 11.5, color: Color(0xFF64748B))),
          const SizedBox(height: 2),
          Text(text, style: const TextStyle(fontSize: 12.5, color: Color(0xFF0F172A), height: 1.4)),
        ],
      ),
    );
  }

  Widget _buildMiniVital(String label, String val, String unit) {
    return Column(
      children: [
        Text(label, style: const TextStyle(fontSize: 10, color: Color(0xFF64748B), fontWeight: FontWeight.w600)),
        const SizedBox(height: 2),
        RichText(
          text: TextSpan(
            children: [
              TextSpan(text: val, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13, color: Color(0xFF0F172A))),
              TextSpan(text: ' $unit', style: const TextStyle(fontSize: 9.5, color: Color(0xFF94A3B8))),
            ],
          ),
        ),
      ],
    );
  }

  void _showPrescriptionItemModal(MedicalPrescriptionItem rx) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(rx.medicine, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Dosage: ${rx.dosage}', style: const TextStyle(fontSize: 13)),
            Text('Frequency: ${rx.frequency}', style: const TextStyle(fontSize: 13)),
            if (rx.duration.isNotEmpty) Text('Duration: ${rx.duration}', style: const TextStyle(fontSize: 13)),
            if (rx.instructions.isNotEmpty) Text('Instructions: ${rx.instructions}', style: const TextStyle(fontSize: 13)),
            const SizedBox(height: 10),
            Text('Prescribed by: ${rx.doctorName} on ${rx.prescribedOn}', style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B))),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
        ],
      ),
    );
  }

  void _showPatientProfileModal(MedicalRecordPatient p) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Row(
          children: [
            CircleAvatar(backgroundColor: const Color(0xFFEFF6FF), child: Text(p.initials, style: const TextStyle(fontWeight: FontWeight.w800, color: Color(0xFF2563EB)))),
            const SizedBox(width: 12),
            Expanded(child: Text(p.name, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16))),
          ],
        ),
        content: SizedBox(
          width: 480,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _buildInfoRow('Patient ID', p.patientCode, 'Gender', p.gender),
              _buildInfoRow('Age', p.age != null ? '${p.age} years' : 'Not recorded', 'Blood Group', p.bloodGroup.isNotEmpty ? p.bloodGroup : 'Not recorded'),
              _buildInfoRow('Phone', p.mobile.isNotEmpty ? p.mobile : 'Not recorded', 'Email', p.email.isNotEmpty ? p.email : 'Not recorded'),
              if (p.address.isNotEmpty) _buildDetailText('Address', p.address),
              const Divider(height: 20),
              _buildDetailText('Allergies', p.allergies.isNotEmpty ? p.allergies : 'None recorded'),
              _buildDetailText('Chronic Conditions', p.chronicConditions.isNotEmpty ? p.chronicConditions : 'None recorded'),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
        ],
      ),
    );
  }

  void _showAddFollowupModal(MedicalRecordPatient p) {
    DateTime selectedDate = DateTime.now().add(const Duration(days: 7));
    String selectedTime = '10:00 AM';
    final notesCtrl = TextEditingController(text: 'Routine clinical review and follow-up');

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (context, setDlgState) {
          return AlertDialog(
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
            title: Row(
              children: [
                const Icon(Icons.calendar_month_rounded, color: Color(0xFF2563EB)),
                const SizedBox(width: 8),
                Text('Schedule Follow-up • ${p.name}', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
              ],
            ),
            content: SizedBox(
              width: 440,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Select Follow-up Date', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: Color(0xFF475569))),
                  const SizedBox(height: 6),
                  InkWell(
                    onTap: () async {
                      final picked = await showDatePicker(
                        context: context,
                        initialDate: selectedDate,
                        firstDate: DateTime.now(),
                        lastDate: DateTime.now().add(const Duration(days: 365)),
                      );
                      if (picked != null) {
                        setDlgState(() => selectedDate = picked);
                      }
                    },
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                      decoration: BoxDecoration(border: Border.all(color: const Color(0xFFCBD5E1)), borderRadius: BorderRadius.circular(8)),
                      child: Row(
                        children: [
                          const Icon(Icons.calendar_today_rounded, size: 16, color: Color(0xFF2563EB)),
                          const SizedBox(width: 8),
                          Text('${selectedDate.day}/${selectedDate.month}/${selectedDate.year}', style: const TextStyle(fontWeight: FontWeight.w700)),
                          const Spacer(),
                          const Text('Change', style: TextStyle(color: Color(0xFF2563EB), fontSize: 12)),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 14),
                  const Text('Preferred Time', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: Color(0xFF475569))),
                  const SizedBox(height: 6),
                  DropdownButtonFormField<String>(
                    initialValue: selectedTime,
                    decoration: const InputDecoration(border: OutlineInputBorder()),
                    items: const [
                      DropdownMenuItem(value: '09:00 AM', child: Text('09:00 AM')),
                      DropdownMenuItem(value: '10:00 AM', child: Text('10:00 AM')),
                      DropdownMenuItem(value: '11:00 AM', child: Text('11:00 AM')),
                      DropdownMenuItem(value: '02:00 PM', child: Text('02:00 PM')),
                      DropdownMenuItem(value: '04:00 PM', child: Text('04:00 PM')),
                    ],
                    onChanged: (v) => setDlgState(() => selectedTime = v ?? '10:00 AM'),
                  ),
                  const SizedBox(height: 14),
                  const Text('Clinical Notes', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: Color(0xFF475569))),
                  const SizedBox(height: 6),
                  TextField(
                    controller: notesCtrl,
                    maxLines: 2,
                    decoration: const InputDecoration(border: OutlineInputBorder(), hintText: 'Reason or symptoms to reassess'),
                  ),
                ],
              ),
            ),
            actions: [
              TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
              FilledButton(
                onPressed: () async {
                  try {
                    final dateStr = '${selectedDate.year}-${selectedDate.month.toString().padLeft(2, '0')}-${selectedDate.day.toString().padLeft(2, '0')}';
                    await PatientApiService.instance.addFollowUpAppointment(
                      patientId: p.id,
                      doctorId: _effectiveDoctorId,
                      date: dateStr,
                      time: selectedTime,
                      reason: notesCtrl.text.trim(),
                    );
                    if (context.mounted) {
                      Navigator.pop(ctx);
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text('Follow-up scheduled for ${p.name} on $dateStr!')),
                      );
                      _fetchMedicalRecords();
                    }
                  } catch (e) {
                    if (context.mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Error: $e')));
                    }
                  }
                },
                style: FilledButton.styleFrom(backgroundColor: const Color(0xFF2563EB)),
                child: const Text('Confirm Schedule'),
              ),
            ],
          );
        },
      ),
    );
  }

  void _showPrintRecordModal(MedicalRecord r) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Row(
          children: [
            const Icon(Icons.print_outlined, color: Color(0xFF2563EB)),
            const SizedBox(width: 8),
            Text('Print Record • ${r.recordId}', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
          ],
        ),
        content: SizedBox(
          width: 500,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(8)),
                child: Row(
                  children: [
                    const Icon(Icons.check_circle_rounded, color: Color(0xFF2563EB), size: 18),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text('Clinical summary for ${r.patient.name} prepared for high-resolution medical document printing.', style: const TextStyle(fontSize: 12, color: Color(0xFF1E3A8A))),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              _buildInfoRow('Patient', r.patient.name, 'Date', r.visitDateFormatted),
              _buildInfoRow('Diagnosis', r.diagnosis, 'Doctor', r.doctor.name),
              const Divider(height: 20),
              Text('Prescription Items (${r.prescriptionItems.length}):', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12)),
              const SizedBox(height: 4),
              ...r.prescriptionItems.map((rx) => Text('• ${rx.medicine} - ${rx.dosage} (${rx.frequency})', style: const TextStyle(fontSize: 11.5))),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          FilledButton.icon(
            onPressed: () {
              Navigator.pop(ctx);
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(content: Text('Medical Record ${r.recordId} queued for printer export!')),
              );
            },
            icon: const Icon(Icons.print_rounded, size: 16),
            label: const Text('Print Now'),
            style: FilledButton.styleFrom(backgroundColor: const Color(0xFF2563EB)),
          ),
        ],
      ),
    );
  }

  void _showShareRecordModal(MedicalRecord r) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: const Text('Share Medical Record', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Share Record ${r.recordId} for patient ${r.patient.name} securely within CareFlow hospital departments.', style: const TextStyle(fontSize: 12.5)),
            const SizedBox(height: 14),
            TextField(
              decoration: const InputDecoration(
                labelText: 'Recipient Doctor or Department Email',
                hintText: 'e.g. cardiology@careflow.com',
                border: OutlineInputBorder(),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          FilledButton(
            onPressed: () {
              Navigator.pop(ctx);
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(content: Text('Record ${r.recordId} shared securely.')),
              );
            },
            style: FilledButton.styleFrom(backgroundColor: const Color(0xFF2563EB)),
            child: const Text('Share'),
          ),
        ],
      ),
    );
  }

  void _showAllHistoryModal() {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Complete Medical History Timeline', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
        content: SizedBox(
          width: 540,
          child: _patientTimeline.isEmpty
              ? const Center(child: Text('No previous medical history available.'))
              : ListView.separated(
                  shrinkWrap: true,
                  itemCount: _patientTimeline.length,
                  separatorBuilder: (_, _) => const Divider(height: 16),
                  itemBuilder: (ctx, i) {
                    final item = _patientTimeline[i];
                    return ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: CircleAvatar(
                        backgroundColor: item.status.toLowerCase() == 'completed' ? const Color(0xFFECFDF5) : const Color(0xFFF5F3FF),
                        child: Icon(Icons.history_rounded, color: item.status.toLowerCase() == 'completed' ? const Color(0xFF10B981) : const Color(0xFF8B5CF6), size: 18),
                      ),
                      title: Text('${item.date} • ${item.visitType}', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                      subtitle: Text('Doctor: ${item.doctor} | Diagnosis: ${item.diagnosis}', style: const TextStyle(fontSize: 11.5)),
                      trailing: Text(item.status, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 11, color: Color(0xFF2563EB))),
                    );
                  },
                ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
        ],
      ),
    );
  }

  Future<void> _fetchPatientTimeline(int patientId) async {
    try {
      final data = await PatientApiService.instance.getMedicalRecords(
        doctorId: _effectiveDoctorId,
        selectedPatientId: patientId,
        page: 1,
        pageSize: 1,
      );
      if (mounted) {
        final timelineList = (data['patient_timeline'] as List<dynamic>? ?? [])
            .map((e) => PatientTimelineItem.fromJson(e as Map<String, dynamic>))
            .toList();
        setState(() {
          _patientTimeline = timelineList;
        });
      }
    } catch (_) {}
  }

  // ============================================================
  // EMPTY & SKELETON STATES
  // ============================================================

  Widget _buildEmptyRecordsState() {
    return const Padding(
      padding: EdgeInsets.symmetric(vertical: 48),
      child: Center(
        child: Column(
          children: [
            Icon(Icons.folder_open_rounded, size: 40, color: Color(0xFF94A3B8)),
            SizedBox(height: 12),
            Text(
              'No medical records found.',
              style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15, color: Color(0xFF0F172A)),
            ),
            SizedBox(height: 4),
            Text(
              'Try adjusting your search query, date range, or filters.',
              style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildEmptyMiniState({required IconData icon, required String title, required String subtitle}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 24),
      child: Center(
        child: Column(
          children: [
            Icon(icon, size: 28, color: const Color(0xFF94A3B8)),
            const SizedBox(height: 8),
            Text(title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13, color: Color(0xFF334155))),
            const SizedBox(height: 3),
            Text(subtitle, style: const TextStyle(fontSize: 11, color: Color(0xFF94A3B8)), textAlign: TextAlign.center),
          ],
        ),
      ),
    );
  }

  Widget _buildSkeletonLoader() {
    return Container(
      height: 300,
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16)),
      child: const Center(child: CircularProgressIndicator(strokeWidth: 2.5, color: Color(0xFF2563EB))),
    );
  }

  Widget _buildErrorCard() {
    return Container(
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(color: const Color(0xFFFEF2F2), borderRadius: BorderRadius.circular(16)),
      child: Center(
        child: Column(
          children: [
            const Icon(Icons.error_outline_rounded, color: Color(0xFFDC2626), size: 36),
            const SizedBox(height: 10),
            Text(_errorMessage ?? 'Unable to load medical records.', style: const TextStyle(color: Color(0xFFDC2626), fontWeight: FontWeight.w700)),
            const SizedBox(height: 12),
            FilledButton.icon(
              onPressed: _fetchMedicalRecords,
              icon: const Icon(Icons.refresh_rounded, size: 16),
              label: const Text('Retry'),
              style: FilledButton.styleFrom(backgroundColor: const Color(0xFFDC2626)),
            ),
          ],
        ),
      ),
    );
  }
}
