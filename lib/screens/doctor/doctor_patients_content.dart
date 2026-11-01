import 'dart:async';
import 'package:flutter/material.dart';

import '../../models/doctor_patient_model.dart';
import '../../models/queue_patient.dart';
import '../../services/patient_api_service.dart';
import '../../services/queue_service.dart';
import '../../services/verification_service.dart';
import '../../theme/app_colors.dart';

class DoctorPatientsContent extends StatefulWidget {
  final int? doctorId;
  final String? doctorName;
  final String? department;
  final void Function(QueuePatient patient)? onStartConsultation;
  final void Function(int tabIndex)? onNavigateToTab;
  final VoidCallback? onNavigateToDashboard;

  const DoctorPatientsContent({
    super.key,
    this.doctorId,
    this.doctorName,
    this.department,
    this.onStartConsultation,
    this.onNavigateToTab,
    this.onNavigateToDashboard,
  });

  @override
  State<DoctorPatientsContent> createState() => _DoctorPatientsContentState();
}

class _DoctorPatientsContentState extends State<DoctorPatientsContent> {
  // Doctor Context
  late int _effectiveDoctorId;
  late String _effectiveDoctorName;
  late String _effectiveDepartment;

  // Data State
  bool _isLoading = true;
  String? _errorMessage;
  DoctorPatientsSummary _summary = const DoctorPatientsSummary();
  List<DoctorPatient> _patients = [];
  DoctorPatient? _selectedPatient;
  List<String> _departments = ['All Departments'];

  // Filters State
  final TextEditingController _searchCtrl = TextEditingController();
  String _searchQuery = '';
  Timer? _searchDebounce;

  String _genderFilter = 'All Genders';
  String _ageGroupFilter = 'All Age Groups';
  String _statusFilter = 'All Statuses';
  String _departmentFilter = 'All Departments';
  String _patientTypeFilter = 'All Patient Types';

  // Pagination State
  int _currentPage = 1;
  int _pageSize = 10;
  int _totalCount = 0;
  int _totalPages = 1;


  @override
  void initState() {
    super.initState();
    _initDoctorContext();
    _loadDepartments();
    _fetchPatientsData();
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
      _effectiveDoctorName = widget.doctorName ?? 'Doctor';
      _effectiveDepartment = widget.department ?? 'General Medicine';
      _effectiveDoctorId = widget.doctorId ?? 1;
    }
  }

  Future<void> _loadDepartments() async {
    try {
      final list = await PatientApiService.instance.getDepartments();
      if (mounted && list.isNotEmpty) {
        final names = <String>{'All Departments'};
        for (final item in list) {
          final name = item['name']?.toString();
          if (name != null && name.trim().isNotEmpty) {
            names.add(name.trim());
          }
        }
        setState(() {
          _departments = names.toList();
        });
      }
    } catch (_) {}
  }

  Future<void> _fetchPatientsData({bool resetPage = false}) async {
    if (resetPage) {
      _currentPage = 1;
    }
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final response = await PatientApiService.instance.getDoctorPatients(
        doctorId: _effectiveDoctorId,
        search: _searchQuery,
        gender: _genderFilter,
        ageGroup: _ageGroupFilter,
        status: _statusFilter,
        department: _departmentFilter,
        patientType: _patientTypeFilter,
        page: _currentPage,
        pageSize: _pageSize,
      );

      final summaryJson = response['summary'] as Map<String, dynamic>? ?? {};
      final patientsJson = response['patients'] as List<dynamic>? ?? [];
      final count = (response['count'] as num?)?.toInt() ?? patientsJson.length;
      final totalPages = (response['total_pages'] as num?)?.toInt() ?? 1;

      final parsedPatients = <DoctorPatient>[];
      for (final item in patientsJson) {
        if (item is Map<String, dynamic>) {
          parsedPatients.add(DoctorPatient.fromJson(item));
        }
      }

      DoctorPatient? newSelected;
      if (parsedPatients.isNotEmpty) {
        // Retain currently selected if still in list, else pick first
        if (_selectedPatient != null) {
          newSelected = parsedPatients.firstWhere(
            (p) => p.id == _selectedPatient!.id,
            orElse: () => parsedPatients.first,
          );
        } else {
          newSelected = parsedPatients.first;
        }
      }

      if (mounted) {
        setState(() {
          _summary = DoctorPatientsSummary.fromJson(summaryJson);
          _patients = parsedPatients;
          _selectedPatient = newSelected;
          _totalCount = count;
          _totalPages = totalPages;
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = 'Unable to load patients. ${e.toString().replaceAll('Exception:', '').trim()}';
          _isLoading = false;
        });
      }
    }
  }

  void _onSearchChanged(String query) {
    _searchDebounce?.cancel();
    _searchDebounce = Timer(const Duration(milliseconds: 350), () {
      if (_searchQuery != query) {
        _searchQuery = query;
        _fetchPatientsData(resetPage: true);
      }
    });
  }

  void _clearFilters() {
    _searchCtrl.clear();
    _searchQuery = '';
    _genderFilter = 'All Genders';
    _ageGroupFilter = 'All Age Groups';
    _statusFilter = 'All Statuses';
    _departmentFilter = 'All Departments';
    _patientTypeFilter = 'All Patient Types';
    _fetchPatientsData(resetPage: true);
  }

  // ============================================================
  // QUICK ACTIONS HANDLERS
  // ============================================================

  void _handleStartConsultation(DoctorPatient patient) {
    final queuePatient = patient.toQueuePatient();
    if (widget.onStartConsultation != null) {
      widget.onStartConsultation!(queuePatient);
    } else {
      _showConsultationModal(patient);
    }
  }

  void _handleViewMedicalHistory(DoctorPatient patient) {
    _showMedicalHistoryModal(patient);
  }

  void _handleWritePrescription(DoctorPatient patient) {
    _showPrescriptionModal(patient);
  }

  void _handleAddFollowUp(DoctorPatient patient) {
    _showAddFollowUpModal(patient);
  }

  void _handleAddNewPatient() {
    _showAddNewPatientModal();
  }

  // ============================================================
  // MAIN BUILD
  // ============================================================

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final isDesktop = constraints.maxWidth >= 1100;
        final isTablet = constraints.maxWidth >= 768 && constraints.maxWidth < 1100;

        return RefreshIndicator(
          onRefresh: () => _fetchPatientsData(),
          color: const Color(0xFF2563EB),
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // 1. PAGE HEADER (Title, Subtitle, Breadcrumb, Add Button)
                _buildPageHeader(isDesktop),

                const SizedBox(height: 20),

                // 2. 4 DYNAMIC PATIENT SUMMARY CARDS
                _buildSummaryCards(isDesktop, isTablet),

                const SizedBox(height: 20),

                // 3. SEARCH & FILTERS ROW
                _buildSearchAndFilters(isDesktop),

                const SizedBox(height: 20),

                // 4. MAIN CONTENT AREA (Left: Patient Table, Right: Patient Details & Actions)
                if (_isLoading && _patients.isEmpty)
                  _buildSkeletonLoading(isDesktop)
                else if (_errorMessage != null && _patients.isEmpty)
                  _buildErrorState()
                else if (_patients.isEmpty)
                  _buildEmptyState()
                else if (isDesktop)
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Left Column: Patient Table (65% width)
                      Expanded(
                        flex: 65,
                        child: _buildPatientTableCard(),
                      ),
                      const SizedBox(width: 20),
                      // Right Column: Patient Details, Quick Actions, Recent Visits (35% width)
                      Expanded(
                        flex: 35,
                        child: _buildRightSidebar(),
                      ),
                    ],
                  )
                else
                  Column(
                    children: [
                      _buildPatientTableCard(),
                      const SizedBox(height: 20),
                      _buildRightSidebar(),
                    ],
                  ),

                const SizedBox(height: 24),

                // 5. AI ASSISTANT BANNER & FLOATING CHAT ACCESS
                _buildAIAssistantBanner(),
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
        // Blue circular icon matching reference image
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
            Icons.people_alt_rounded,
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
                'Patients',
                style: TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFF0F172A),
                  letterSpacing: -0.3,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                'View and manage your patients and their medical information • $_effectiveDoctorName ($_effectiveDepartment)',
                style: const TextStyle(
                  fontSize: 13,
                  color: Color(0xFF64748B),
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ),
        ),
        // Right Controls: + Add New Patient & Breadcrumb
        Column(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                FilledButton.icon(
                  onPressed: _handleAddNewPatient,
                  style: FilledButton.styleFrom(
                    backgroundColor: const Color(0xFF2563EB),
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                    elevation: 0,
                  ),
                  icon: const Icon(Icons.add_rounded, size: 18),
                  label: const Text(
                    'Add New Patient',
                    style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),
            InkWell(
              onTap: widget.onNavigateToDashboard,
              child: const Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    'Dashboard',
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF2563EB),
                    ),
                  ),
                  Padding(
                    padding: EdgeInsets.symmetric(horizontal: 4),
                    child: Icon(Icons.chevron_right_rounded, size: 13, color: Color(0xFF94A3B8)),
                  ),
                  Text(
                    'Patients',
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF64748B),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ],
    );
  }

  // ============================================================
  // 2. SUMMARY CARDS
  // ============================================================

  Widget _buildSummaryCards(bool isDesktop, bool isTablet) {
    final cards = [
      _SummaryCardData(
        title: 'Total Patients',
        count: _summary.totalPatients,
        subtitle: 'All time patients',
        icon: Icons.people_alt_rounded,
        iconColor: const Color(0xFF2563EB),
        iconBg: const Color(0xFFEFF6FF),
      ),
      _SummaryCardData(
        title: "Today's Patients",
        count: _summary.todayPatients,
        subtitle: 'Visited today',
        icon: Icons.calendar_month_rounded,
        iconColor: const Color(0xFF10B981),
        iconBg: const Color(0xFFECFDF5),
      ),
      _SummaryCardData(
        title: 'New Patients',
        count: _summary.newPatients,
        subtitle: 'In this month',
        icon: Icons.person_add_alt_1_rounded,
        iconColor: const Color(0xFF8B5CF6),
        iconBg: const Color(0xFFF5F3FF),
      ),
      _SummaryCardData(
        title: 'Follow-up Patients',
        count: _summary.followUpPatients,
        subtitle: 'Scheduled follow-ups',
        icon: Icons.history_rounded,
        iconColor: const Color(0xFFF59E0B),
        iconBg: const Color(0xFFFFFBEB),
      ),
    ];

    if (isDesktop) {
      return Row(
        children: cards.map((c) => Expanded(child: Padding(padding: const EdgeInsets.symmetric(horizontal: 6), child: _buildSummaryCard(c)))).toList(),
      );
    } else if (isTablet) {
      return Column(
        children: [
          Row(
            children: [
              Expanded(child: _buildSummaryCard(cards[0])),
              const SizedBox(width: 12),
              Expanded(child: _buildSummaryCard(cards[1])),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(child: _buildSummaryCard(cards[2])),
              const SizedBox(width: 12),
              Expanded(child: _buildSummaryCard(cards[3])),
            ],
          ),
        ],
      );
    } else {
      return Column(
        children: cards.map((c) => Padding(padding: const EdgeInsets.only(bottom: 10), child: _buildSummaryCard(c))).toList(),
      );
    }
  }

  Widget _buildSummaryCard(_SummaryCardData data) {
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
              color: data.iconBg,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(data.icon, color: data.iconColor, size: 24),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  data.title,
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: Color(0xFF64748B),
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  '${data.count}',
                  style: const TextStyle(
                    fontSize: 22,
                    fontWeight: FontWeight.w800,
                    color: Color(0xFF0F172A),
                    height: 1.15,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  data.subtitle,
                  style: const TextStyle(
                    fontSize: 10.5,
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
  // 3. SEARCH & FILTERS
  // ============================================================

  Widget _buildSearchAndFilters(bool isDesktop) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        children: [
          // Top Row: Search Box + Gender + Age Group + Status
          Wrap(
            spacing: 10,
            runSpacing: 10,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              // Search Input
              ConstrainedBox(
                constraints: BoxConstraints(maxWidth: isDesktop ? 360 : double.infinity, minWidth: 220),
                child: SizedBox(
                  height: 40,
                  child: TextField(
                    controller: _searchCtrl,
                    onChanged: _onSearchChanged,
                    style: const TextStyle(fontSize: 13, color: Color(0xFF0F172A), fontWeight: FontWeight.w500),
                    decoration: InputDecoration(
                      hintText: 'Search by name, patient ID, mobile number or token...',
                      hintStyle: const TextStyle(fontSize: 12, color: Color(0xFF94A3B8)),
                      prefixIcon: const Icon(Icons.search_rounded, size: 19, color: Color(0xFF2563EB)),
                      suffixIcon: _searchCtrl.text.isNotEmpty
                          ? IconButton(
                              icon: const Icon(Icons.close_rounded, size: 16),
                              onPressed: () {
                                _searchCtrl.clear();
                                _onSearchChanged('');
                              },
                            )
                          : null,
                      filled: true,
                      fillColor: const Color(0xFFF8FAFC),
                      contentPadding: EdgeInsets.zero,
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(10),
                        borderSide: const BorderSide(color: Color(0xFFE2E8F0)),
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(10),
                        borderSide: const BorderSide(color: Color(0xFFE2E8F0)),
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(10),
                        borderSide: const BorderSide(color: Color(0xFF2563EB), width: 1.5),
                      ),
                    ),
                  ),
                ),
              ),

              // Gender Dropdown
              _buildDropdown(
                value: _genderFilter,
                items: const ['All Genders', 'Male', 'Female', 'Other'],
                onChanged: (val) {
                  if (val != null && val != _genderFilter) {
                    setState(() => _genderFilter = val);
                    _fetchPatientsData(resetPage: true);
                  }
                },
              ),

              // Age Group Dropdown
              _buildDropdown(
                value: _ageGroupFilter,
                items: const ['All Age Groups', 'Child', 'Adult', 'Senior'],
                onChanged: (val) {
                  if (val != null && val != _ageGroupFilter) {
                    setState(() => _ageGroupFilter = val);
                    _fetchPatientsData(resetPage: true);
                  }
                },
              ),

              // Status Dropdown
              _buildDropdown(
                value: _statusFilter,
                items: const ['All Statuses', 'Active', 'Follow-up', 'Inactive', 'New', 'Existing'],
                onChanged: (val) {
                  if (val != null && val != _statusFilter) {
                    setState(() => _statusFilter = val);
                    _fetchPatientsData(resetPage: true);
                  }
                },
              ),

              // Department Dropdown
              _buildDropdown(
                value: _departmentFilter,
                items: _departments,
                onChanged: (val) {
                  if (val != null && val != _departmentFilter) {
                    setState(() => _departmentFilter = val);
                    _fetchPatientsData(resetPage: true);
                  }
                },
              ),

              // Patient Type Dropdown
              _buildDropdown(
                value: _patientTypeFilter,
                items: const ['All Patient Types', 'New', 'Existing', 'Follow-up'],
                onChanged: (val) {
                  if (val != null && val != _patientTypeFilter) {
                    setState(() => _patientTypeFilter = val);
                    _fetchPatientsData(resetPage: true);
                  }
                },
              ),

              // Refresh Button
              OutlinedButton.icon(
                onPressed: () => _fetchPatientsData(),
                style: OutlinedButton.styleFrom(
                  foregroundColor: const Color(0xFF0F172A),
                  side: const BorderSide(color: Color(0xFFE2E8F0)),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                ),
                icon: const Icon(Icons.sync_rounded, size: 16, color: Color(0xFF2563EB)),
                label: const Text('Refresh', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600)),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildDropdown({
    required String value,
    required List<String> items,
    required ValueChanged<String?> onChanged,
  }) {
    final effectiveValue = items.contains(value) ? value : items.first;

    return Container(
      height: 40,
      padding: const EdgeInsets.symmetric(horizontal: 12),
      decoration: BoxDecoration(
        color: const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String>(
          value: effectiveValue,
          icon: const Icon(Icons.keyboard_arrow_down_rounded, size: 18, color: Color(0xFF64748B)),
          style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF334155)),
          onChanged: onChanged,
          items: items.map((item) {
            return DropdownMenuItem<String>(
              value: item,
              child: Text(item),
            );
          }).toList(),
        ),
      ),
    );
  }

  // ============================================================
  // 4. PATIENT TABLE CARD (LEFT SIDE)
  // ============================================================

  Widget _buildPatientTableCard() {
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
          // Table Layout with SingleChildScrollView for horizontal scroll on mobile
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minWidth: 800),
              child: DataTable(
                headingRowColor: WidgetStateProperty.all(const Color(0xFFF8FAFC)),
                dataRowMinHeight: 52,
                dataRowMaxHeight: 56,
                horizontalMargin: 16,
                columnSpacing: 16,
                dividerThickness: 1,
                border: const TableBorder(
                  bottom: BorderSide(color: Color(0xFFE2E8F0), width: 1),
                ),
                columns: const [
                  DataColumn(label: Text('#', style: _headerStyle)),
                  DataColumn(label: Text('Patient ID', style: _headerStyle)),
                  DataColumn(label: Text('Patient Name', style: _headerStyle)),
                  DataColumn(label: Text('Age / Gender', style: _headerStyle)),
                  DataColumn(label: Text('Contact', style: _headerStyle)),
                  DataColumn(label: Text('Last Visit', style: _headerStyle)),
                  DataColumn(label: Text('Next Appointment', style: _headerStyle)),
                  DataColumn(label: Text('Status', style: _headerStyle)),
                  DataColumn(label: Text('Action', style: _headerStyle)),
                ],
                rows: List.generate(_patients.length, (index) {
                  final p = _patients[index];
                  final isSelected = _selectedPatient?.id == p.id;
                  final rowNum = ((_currentPage - 1) * _pageSize) + (index + 1);

                  return DataRow(
                    selected: isSelected,
                    onSelectChanged: (_) {
                      setState(() => _selectedPatient = p);
                    },
                    color: WidgetStateProperty.resolveWith<Color?>((states) {
                      if (isSelected) {
                        return const Color(0xFFEFF6FF);
                      }
                      if (states.contains(WidgetState.hovered)) {
                        return const Color(0xFFF8FAFC);
                      }
                      return Colors.white;
                    }),
                    cells: [
                      // # Index
                      DataCell(Text('$rowNum', style: const TextStyle(fontSize: 12.5, color: Color(0xFF64748B), fontWeight: FontWeight.w600))),
                      // Patient ID
                      DataCell(Text(p.patientCode, style: const TextStyle(fontSize: 12.5, color: Color(0xFF475569), fontWeight: FontWeight.w700))),
                      // Patient Name
                      DataCell(
                        Text(
                          p.name,
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                            color: isSelected ? const Color(0xFF1D4ED8) : const Color(0xFF0F172A),
                          ),
                        ),
                      ),
                      // Age / Gender
                      DataCell(Text('${p.age != null ? "${p.age}" : "—"} / ${p.gender.isNotEmpty ? p.gender[0] : "—"}', style: const TextStyle(fontSize: 12.5, color: Color(0xFF334155)))),
                      // Contact
                      DataCell(Text(p.mobile.isNotEmpty ? p.mobile : '—', style: const TextStyle(fontSize: 12.5, color: Color(0xFF334155)))),
                      // Last Visit
                      DataCell(Text(p.lastVisit, style: const TextStyle(fontSize: 12, color: Color(0xFF475569)))),
                      // Next Appointment
                      DataCell(Text(p.nextAppointment, style: const TextStyle(fontSize: 12, color: Color(0xFF475569)))),
                      // Status Badge
                      DataCell(_buildStatusBadge(p.status)),
                      // Action (View button + 3 dots popup)
                      DataCell(
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            OutlinedButton.icon(
                              onPressed: () => setState(() => _selectedPatient = p),
                              style: OutlinedButton.styleFrom(
                                foregroundColor: const Color(0xFF2563EB),
                                side: const BorderSide(color: Color(0xFFBFDBFE)),
                                backgroundColor: isSelected ? Colors.white : Colors.transparent,
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                minimumSize: Size.zero,
                                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                              ),
                              icon: const Icon(Icons.visibility_outlined, size: 14),
                              label: const Text('View', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                            ),
                            const SizedBox(width: 4),
                            PopupMenuButton<String>(
                              icon: const Icon(Icons.more_vert_rounded, size: 18, color: Color(0xFF94A3B8)),
                              tooltip: 'More actions',
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                              onSelected: (action) {
                                setState(() => _selectedPatient = p);
                                if (action == 'consult') {
                                  _handleStartConsultation(p);
                                } else if (action == 'history') {
                                  _handleViewMedicalHistory(p);
                                } else if (action == 'rx') {
                                  _handleWritePrescription(p);
                                } else if (action == 'follow_up') {
                                  _handleAddFollowUp(p);
                                }
                              },
                              itemBuilder: (ctx) => [
                                const PopupMenuItem(
                                  value: 'consult',
                                  child: Row(
                                    children: [
                                      Icon(Icons.medical_services_outlined, size: 16, color: Color(0xFF2563EB)),
                                      SizedBox(width: 10),
                                      Text('Start Consultation', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600)),
                                    ],
                                  ),
                                ),
                                const PopupMenuItem(
                                  value: 'history',
                                  child: Row(
                                    children: [
                                      Icon(Icons.folder_shared_outlined, size: 16, color: Color(0xFF7C3AED)),
                                      SizedBox(width: 10),
                                      Text('View Medical History', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600)),
                                    ],
                                  ),
                                ),
                                const PopupMenuItem(
                                  value: 'rx',
                                  child: Row(
                                    children: [
                                      Icon(Icons.receipt_long_outlined, size: 16, color: Color(0xFF10B981)),
                                      SizedBox(width: 10),
                                      Text('Write Prescription', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600)),
                                    ],
                                  ),
                                ),
                                const PopupMenuItem(
                                  value: 'follow_up',
                                  child: Row(
                                    children: [
                                      Icon(Icons.event_available_outlined, size: 16, color: Color(0xFFF59E0B)),
                                      SizedBox(width: 10),
                                      Text('Add Follow-up', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600)),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                  );
                }),
              ),
            ),
          ),

          // Pagination Bar at Bottom
          _buildPaginationBar(),
        ],
      ),
    );
  }

  static const TextStyle _headerStyle = TextStyle(
    fontSize: 12,
    fontWeight: FontWeight.w700,
    color: Color(0xFF64748B),
    letterSpacing: 0.2,
  );

  Widget _buildStatusBadge(String status) {
    Color bg;
    Color fg;
    Color dot;
    final lower = status.toLowerCase();

    if (lower == 'new') {
      bg = const Color(0xFFECFDF5);
      fg = const Color(0xFF059669);
      dot = const Color(0xFF10B981);
    } else if (lower == 'follow-up' || lower == 'follow_up') {
      bg = const Color(0xFFF5F3FF);
      fg = const Color(0xFF7C3AED);
      dot = const Color(0xFF8B5CF6);
    } else if (lower == 'active') {
      bg = const Color(0xFFECFDF5);
      fg = const Color(0xFF047857);
      dot = const Color(0xFF10B981);
    } else if (lower == 'inactive') {
      bg = const Color(0xFFF1F5F9);
      fg = const Color(0xFF64748B);
      dot = const Color(0xFF94A3B8);
    } else {
      bg = const Color(0xFFEFF6FF);
      fg = const Color(0xFF1D4ED8);
      dot = const Color(0xFF2563EB);
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            height: 6,
            width: 6,
            decoration: BoxDecoration(color: dot, shape: BoxShape.circle),
          ),
          const SizedBox(width: 6),
          Text(
            status,
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w700,
              color: fg,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildPaginationBar() {
    final startItem = _patients.isEmpty ? 0 : ((_currentPage - 1) * _pageSize) + 1;
    final endItem = ((_currentPage - 1) * _pageSize) + _patients.length;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(top: BorderSide(color: Color(0xFFE2E8F0))),
        borderRadius: BorderRadius.vertical(bottom: Radius.circular(16)),
      ),
      child: Row(
        children: [
          Text(
            'Showing $startItem to $endItem of $_totalCount patients',
            style: const TextStyle(fontSize: 12, color: Color(0xFF64748B), fontWeight: FontWeight.w500),
          ),
          const Spacer(),
          // Pagination Buttons: < 1 2 >
          IconButton(
            icon: const Icon(Icons.chevron_left_rounded, size: 20),
            onPressed: _currentPage > 1
                ? () {
                    setState(() => _currentPage--);
                    _fetchPatientsData();
                  }
                : null,
            tooltip: 'Previous page',
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            decoration: BoxDecoration(
              color: const Color(0xFF2563EB),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Text(
              '$_currentPage',
              style: const TextStyle(fontSize: 12, color: Colors.white, fontWeight: FontWeight.w700),
            ),
          ),
          IconButton(
            icon: const Icon(Icons.chevron_right_rounded, size: 20),
            onPressed: _currentPage < _totalPages
                ? () {
                    setState(() => _currentPage++);
                    _fetchPatientsData();
                  }
                : null,
            tooltip: 'Next page',
          ),
          const SizedBox(width: 10),
          // Page size dropdown
          Container(
            height: 32,
            padding: const EdgeInsets.symmetric(horizontal: 8),
            decoration: BoxDecoration(
              border: Border.all(color: const Color(0xFFE2E8F0)),
              borderRadius: BorderRadius.circular(8),
            ),
            child: DropdownButtonHideUnderline(
              child: DropdownButton<int>(
                value: _pageSize,
                icon: const Icon(Icons.keyboard_arrow_down_rounded, size: 16),
                style: const TextStyle(fontSize: 11.5, color: Color(0xFF475569), fontWeight: FontWeight.w600),
                onChanged: (val) {
                  if (val != null && val != _pageSize) {
                    setState(() {
                      _pageSize = val;
                      _currentPage = 1;
                    });
                    _fetchPatientsData();
                  }
                },
                items: const [
                  DropdownMenuItem(value: 8, child: Text('8 / page')),
                  DropdownMenuItem(value: 10, child: Text('10 / page')),
                  DropdownMenuItem(value: 20, child: Text('20 / page')),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  // ============================================================
  // 5. RIGHT SIDEBAR (Patient Details, Quick Actions, Recent Visits)
  // ============================================================

  Widget _buildRightSidebar() {
    final patient = _selectedPatient;

    return Column(
      children: [
        // A. PATIENT DETAILS CARD
        _buildPatientDetailsCard(patient),

        const SizedBox(height: 16),

        // B. QUICK ACTIONS CARD
        _buildQuickActionsCard(patient),

        const SizedBox(height: 16),

        // C. RECENT VISITS CARD
        _buildRecentVisitsCard(patient),
      ],
    );
  }

  // ------------------------------------------------------------
  // A. PATIENT DETAILS CARD
  // ------------------------------------------------------------

  Widget _buildPatientDetailsCard(DoctorPatient? patient) {
    return Container(
      padding: const EdgeInsets.all(18),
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
      child: patient == null
          ? const Center(
              child: Padding(
                padding: EdgeInsets.all(20),
                child: Text('Select a patient to view details', style: TextStyle(color: Color(0xFF94A3B8))),
              ),
            )
          : Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Header with View Full Profile
                Row(
                  children: [
                    const Icon(Icons.folder_shared_outlined, size: 18, color: Color(0xFF2563EB)),
                    const SizedBox(width: 8),
                    const Text(
                      'Patient Details',
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w800,
                        color: Color(0xFF0F172A),
                      ),
                    ),
                    const Spacer(),
                    InkWell(
                      onTap: () => _showFullProfileModal(patient),
                      child: const Row(
                        children: [
                          Text(
                            'View Full Profile',
                            style: TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              color: Color(0xFF2563EB),
                            ),
                          ),
                          Icon(Icons.chevron_right_rounded, size: 16, color: Color(0xFF2563EB)),
                        ],
                      ),
                    ),
                  ],
                ),

                const SizedBox(height: 16),

                // Patient Profile Header (Avatar, Name, Status, ID, Age/Gender, Contact, Email, Location)
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    CircleAvatar(
                      radius: 30,
                      backgroundColor: const Color(0xFFEFF6FF),
                      child: Text(
                        patient.name.isNotEmpty ? patient.name[0].toUpperCase() : 'P',
                        style: const TextStyle(
                          fontSize: 24,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFF2563EB),
                        ),
                      ),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  patient.name,
                                  style: const TextStyle(
                                    fontSize: 15,
                                    fontWeight: FontWeight.w800,
                                    color: Color(0xFF0F172A),
                                  ),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                              _buildStatusBadge(patient.status),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Patient ID: ${patient.patientCode}',
                            style: const TextStyle(
                              fontSize: 11.5,
                              color: Color(0xFF64748B),
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          const SizedBox(height: 6),
                          Row(
                            children: [
                              const Icon(Icons.cake_outlined, size: 14, color: Color(0xFF94A3B8)),
                              const SizedBox(width: 6),
                              Text(
                                '${patient.age != null ? "${patient.age} years" : "Age not specified"} | ${patient.gender}',
                                style: const TextStyle(fontSize: 11.5, color: Color(0xFF475569), fontWeight: FontWeight.w500),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                ),

                const SizedBox(height: 12),

                // Contact details
                _buildInfoLine(Icons.phone_outlined, patient.mobile.isNotEmpty ? patient.mobile : 'Not available'),
                _buildInfoLine(Icons.mail_outline_rounded, patient.email.isNotEmpty ? patient.email : 'Not available'),
                _buildInfoLine(Icons.location_on_outlined, patient.address.isNotEmpty ? patient.address : 'Not available'),

                const SizedBox(height: 14),

                // 3 Mini Metric Boxes (Blood Group, Allergies, Chronic Conditions)
                Row(
                  children: [
                    Expanded(
                      child: _buildMiniMetricBox(
                        icon: Icons.water_drop_rounded,
                        iconColor: const Color(0xFFEF4444),
                        title: 'Blood Group',
                        value: patient.bloodGroup.isNotEmpty ? patient.bloodGroup : 'Not available',
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: _buildMiniMetricBox(
                        icon: Icons.coronavirus_outlined,
                        iconColor: const Color(0xFFF59E0B),
                        title: 'Allergies',
                        value: patient.allergies.isNotEmpty ? patient.allergies : 'None',
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: _buildMiniMetricBox(
                        icon: Icons.medical_information_outlined,
                        iconColor: const Color(0xFF8B5CF6),
                        title: 'Conditions',
                        value: patient.chronicConditions.isNotEmpty ? patient.chronicConditions : 'None',
                      ),
                    ),
                  ],
                ),

                const SizedBox(height: 14),

                // 2 Visit Summary Cards (Last Visit & Next Appointment)
                Row(
                  children: [
                    Expanded(
                      child: Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: const Color(0xFFF8FAFC),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: const Color(0xFFE2E8F0)),
                        ),
                        child: Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.all(8),
                              decoration: BoxDecoration(
                                color: const Color(0xFFEFF6FF),
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: const Icon(Icons.calendar_today_rounded, size: 16, color: Color(0xFF2563EB)),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  const Text('Last Visit', style: TextStyle(fontSize: 10.5, color: Color(0xFF64748B), fontWeight: FontWeight.w600)),
                                  const SizedBox(height: 2),
                                  Text(patient.lastVisit, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFF0F172A))),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: const Color(0xFFF8FAFC),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: const Color(0xFFE2E8F0)),
                        ),
                        child: Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.all(8),
                              decoration: BoxDecoration(
                                color: const Color(0xFFF5F3FF),
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: const Icon(Icons.event_note_rounded, size: 16, color: Color(0xFF7C3AED)),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  const Text('Next Appointment', style: TextStyle(fontSize: 10.5, color: Color(0xFF64748B), fontWeight: FontWeight.w600)),
                                  const SizedBox(height: 2),
                                  Text(patient.nextAppointment, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFF0F172A))),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
    );
  }

  Widget _buildInfoLine(IconData icon, String text) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Row(
        children: [
          Icon(icon, size: 14, color: const Color(0xFF94A3B8)),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              text,
              style: const TextStyle(fontSize: 12, color: Color(0xFF334155), fontWeight: FontWeight.w500),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildMiniMetricBox({
    required IconData icon,
    required Color iconColor,
    required String title,
    required String value,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
      decoration: BoxDecoration(
        color: const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Icon(icon, size: 16, color: iconColor),
          const SizedBox(height: 4),
          Text(
            title,
            style: const TextStyle(fontSize: 9.5, color: Color(0xFF64748B), fontWeight: FontWeight.w600),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          const SizedBox(height: 2),
          Text(
            value,
            style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ],
      ),
    );
  }

  // ------------------------------------------------------------
  // B. QUICK ACTIONS CARD
  // ------------------------------------------------------------

  Widget _buildQuickActionsCard(DoctorPatient? patient) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Row(
            children: [
              Icon(Icons.flash_on_rounded, size: 18, color: Color(0xFF2563EB)),
              SizedBox(width: 8),
              Text(
                'Quick Actions',
                style: TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFF0F172A),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          // 2x2 Action Grid
          Row(
            children: [
              Expanded(
                child: _buildQuickActionButton(
                  icon: Icons.medical_services_outlined,
                  iconColor: const Color(0xFF2563EB),
                  iconBg: const Color(0xFFEFF6FF),
                  label: 'Start\nConsultation',
                  onTap: patient != null ? () => _handleStartConsultation(patient) : null,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _buildQuickActionButton(
                  icon: Icons.folder_shared_outlined,
                  iconColor: const Color(0xFF7C3AED),
                  iconBg: const Color(0xFFF5F3FF),
                  label: 'View Medical\nHistory',
                  onTap: patient != null ? () => _handleViewMedicalHistory(patient) : null,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: _buildQuickActionButton(
                  icon: Icons.receipt_long_outlined,
                  iconColor: const Color(0xFF10B981),
                  iconBg: const Color(0xFFECFDF5),
                  label: 'Write\nPrescription',
                  onTap: patient != null ? () => _handleWritePrescription(patient) : null,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _buildQuickActionButton(
                  icon: Icons.event_available_outlined,
                  iconColor: const Color(0xFFF59E0B),
                  iconBg: const Color(0xFFFFFBEB),
                  label: 'Add\nFollow-up',
                  onTap: patient != null ? () => _handleAddFollowUp(patient) : null,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildQuickActionButton({
    required IconData icon,
    required Color iconColor,
    required Color iconBg,
    required String label,
    VoidCallback? onTap,
  }) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 12),
          decoration: BoxDecoration(
            color: const Color(0xFFF8FAFC),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: const Color(0xFFE2E8F0)),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                height: 38,
                width: 38,
                decoration: BoxDecoration(
                  color: iconBg,
                  shape: BoxShape.circle,
                ),
                child: Icon(icon, color: iconColor, size: 20),
              ),
              const SizedBox(height: 8),
              Text(
                label,
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 11.5,
                  fontWeight: FontWeight.w700,
                  color: onTap != null ? const Color(0xFF0F172A) : const Color(0xFF94A3B8),
                  height: 1.2,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  // ------------------------------------------------------------
  // C. RECENT VISITS CARD
  // ------------------------------------------------------------

  Widget _buildRecentVisitsCard(DoctorPatient? patient) {
    final visits = patient?.recentVisits ?? [];

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.history_rounded, size: 18, color: Color(0xFF2563EB)),
              const SizedBox(width: 8),
              const Text(
                'Recent Visits',
                style: TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFF0F172A),
                ),
              ),
              const Spacer(),
              if (patient != null && visits.isNotEmpty)
                InkWell(
                  onTap: () => _handleViewMedicalHistory(patient),
                  child: const Text(
                    'View All >',
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      color: Color(0xFF2563EB),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 14),
          if (visits.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 12),
              child: Center(
                child: Text(
                  'No previous visits available.',
                  style: TextStyle(fontSize: 12, color: Color(0xFF94A3B8), fontWeight: FontWeight.w500),
                ),
              ),
            )
          else
            ...visits.map((v) => _buildRecentVisitRow(v)),
        ],
      ),
    );
  }

  Widget _buildRecentVisitRow(PatientVisitHistory visit) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            margin: const EdgeInsets.only(top: 4),
            height: 8,
            width: 8,
            decoration: const BoxDecoration(
              color: Color(0xFF10B981),
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(
                      visit.date,
                      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        visit.reason,
                        style: const TextStyle(fontSize: 11.5, color: Color(0xFF475569), fontWeight: FontWeight.w600),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 2),
                Text(
                  visit.status,
                  style: const TextStyle(fontSize: 11, color: Color(0xFF64748B)),
                ),
                if (visit.summary.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text(
                      visit.summary,
                      style: const TextStyle(fontSize: 10.5, color: Color(0xFF94A3B8), fontStyle: FontStyle.italic),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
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
  // 6. AI ASSISTANT BANNER
  // ============================================================

  Widget _buildAIAssistantBanner() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [Color(0xFFEFF6FF), Color(0xFFFAF5FF)],
          begin: Alignment.centerLeft,
          end: Alignment.centerRight,
        ),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFDBEAFE)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                height: 42,
                width: 42,
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(12),
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF2563EB).withValues(alpha: 0.15),
                      blurRadius: 8,
                      offset: const Offset(0, 2),
                    ),
                  ],
                ),
                child: const Center(
                  child: Text('🤖', style: TextStyle(fontSize: 22)),
                ),
              ),
              const SizedBox(width: 14),
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Your AI Assistant is here! 🤖',
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w800,
                        color: Color(0xFF0F172A),
                      ),
                    ),
                    SizedBox(height: 2),
                    Text(
                      'Ask about patient history, summarize medical records, suggest next steps and more.',
                      style: TextStyle(
                        fontSize: 12,
                        color: Color(0xFF64748B),
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ],
                ),
              ),
              FilledButton.icon(
                onPressed: () => _openAIChatDialog(initialPrompt: "Summarize this patient's history"),
                style: FilledButton.styleFrom(
                  backgroundColor: const Color(0xFF7C3AED),
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
                ),
                icon: const Icon(Icons.auto_awesome_rounded, size: 16),
                label: const Text('AI Assistant', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700)),
              ),
            ],
          ),
          const SizedBox(height: 12),
          // Prompt Pills
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              _buildPromptPill("Summarize this patient's history"),
              _buildPromptPill("Show previous visits"),
              _buildPromptPill("Show current medications"),
              _buildPromptPill("When is the next appointment?"),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildPromptPill(String text) {
    return ActionChip(
      onPressed: () => _openAIChatDialog(initialPrompt: text),
      label: Text(text),
      labelStyle: const TextStyle(
        fontSize: 11.5,
        fontWeight: FontWeight.w600,
        color: Color(0xFF2563EB),
      ),
      backgroundColor: Colors.white,
      side: const BorderSide(color: Color(0xFFBFDBFE)),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
    );
  }

  // ============================================================
  // EMPTY, ERROR, AND LOADING SKELETON STATES
  // ============================================================

  Widget _buildEmptyState() {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 60, horizontal: 20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.all(20),
              decoration: const BoxDecoration(
                color: Color(0xFFEFF6FF),
                shape: BoxShape.circle,
              ),
              child: const Icon(
                Icons.people_outline_rounded,
                size: 48,
                color: Color(0xFF2563EB),
              ),
            ),
            const SizedBox(height: 18),
            const Text(
              'No patients found',
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.w800,
                color: Color(0xFF0F172A),
              ),
            ),
            const SizedBox(height: 6),
            const Text(
              'Patients associated with your care will appear here.',
              style: TextStyle(
                fontSize: 13,
                color: Color(0xFF64748B),
              ),
            ),
            if (_searchQuery.isNotEmpty || _statusFilter != 'All Statuses' || _genderFilter != 'All Genders') ...[
              const SizedBox(height: 16),
              OutlinedButton.icon(
                onPressed: _clearFilters,
                icon: const Icon(Icons.clear_all_rounded, size: 16),
                label: const Text('Clear Search & Filters'),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildErrorState() {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 60, horizontal: 20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Center(
        child: Column(
          children: [
            const Icon(Icons.error_outline_rounded, size: 48, color: Color(0xFFEF4444)),
            const SizedBox(height: 14),
            const Text(
              'Unable to load patients.',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
            ),
            const SizedBox(height: 6),
            Text(
              _errorMessage ?? 'Please check your connection and try again.',
              style: const TextStyle(fontSize: 12.5, color: Color(0xFF64748B)),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 18),
            FilledButton.icon(
              onPressed: () => _fetchPatientsData(),
              style: FilledButton.styleFrom(backgroundColor: const Color(0xFF2563EB)),
              icon: const Icon(Icons.refresh_rounded, size: 16),
              label: const Text('Retry'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSkeletonLoading(bool isDesktop) {
    return Container(
      height: 380,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: const Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            CircularProgressIndicator(strokeWidth: 2.5, color: Color(0xFF2563EB)),
            SizedBox(height: 16),
            Text(
              'Loading patient records from server...',
              style: TextStyle(fontSize: 13, color: Color(0xFF64748B), fontWeight: FontWeight.w600),
            ),
          ],
        ),
      ),
    );
  }

  // ============================================================
  // DIALOGS & MODALS: Consultation, Full Profile, Medical History, Rx, Follow-up, AI
  // ============================================================

  void _showConsultationModal(DoctorPatient patient) {
    final diagCtrl = TextEditingController(text: patient.recentVisits.isNotEmpty ? patient.recentVisits.first.diagnosis : '');
    final notesCtrl = TextEditingController(text: patient.recentVisits.isNotEmpty ? patient.recentVisits.first.clinicalNotes : '');
    final rxCtrl = TextEditingController(text: patient.recentVisits.isNotEmpty ? patient.recentVisits.first.prescription : '');
    final adviceCtrl = TextEditingController(text: patient.recentVisits.isNotEmpty ? patient.recentVisits.first.treatmentAdvice : '');
    final followUpCtrl = TextEditingController();

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlgState) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          title: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: const BoxDecoration(
                  color: Color(0xFFEFF6FF),
                  shape: BoxShape.circle,
                ),
                child: const Icon(Icons.medical_services_rounded, color: Color(0xFF2563EB), size: 20),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Consultation — ${patient.name}', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                    Text('Patient ID: ${patient.patientCode} • ${patient.gender}, ${patient.age ?? "Age N/A"}y', style: const TextStyle(fontSize: 12, color: Color(0xFF64748B))),
                  ],
                ),
              ),
            ],
          ),
          content: SizedBox(
            width: 500,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  TextField(
                    controller: diagCtrl,
                    decoration: const InputDecoration(labelText: 'Diagnosis *', hintText: 'Enter clinical diagnosis'),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: notesCtrl,
                    maxLines: 3,
                    decoration: const InputDecoration(labelText: 'Clinical Notes', hintText: 'Symptoms, observations, and assessment'),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: rxCtrl,
                    maxLines: 2,
                    decoration: const InputDecoration(labelText: 'Digital Prescription (Rx)', hintText: 'Medicine, dosage, frequency'),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: adviceCtrl,
                    decoration: const InputDecoration(labelText: 'Treatment Advice', hintText: 'Dietary or lifestyle recommendations'),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: followUpCtrl,
                    decoration: const InputDecoration(labelText: 'Follow-up Date (Optional)', hintText: 'YYYY-MM-DD'),
                  ),
                ],
              ),
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () async {
                Navigator.pop(ctx);
                final apptId = patient.activeAppointmentId;
                if (apptId != null) {
                  await QueueService.instance.completePatient(
                    apptId.toString(),
                    diagnosis: diagCtrl.text,
                    clinicalNotes: notesCtrl.text,
                    prescription: rxCtrl.text,
                    treatmentAdvice: adviceCtrl.text,
                    followUpDate: followUpCtrl.text.isNotEmpty ? followUpCtrl.text : null,
                  );
                  _fetchPatientsData();
                  if (mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('Consultation completed for ${patient.name}'), backgroundColor: AppColors.success),
                    );
                  }
                }
              },
              style: FilledButton.styleFrom(backgroundColor: const Color(0xFF2563EB)),
              child: const Text('Complete Consultation'),
            ),
          ],
        ),
      ),
    );
  }

  void _showFullProfileModal(DoctorPatient patient) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Row(
          children: [
            CircleAvatar(
              radius: 20,
              backgroundColor: const Color(0xFFEFF6FF),
              child: Text(patient.name.isNotEmpty ? patient.name[0] : 'P', style: const TextStyle(color: Color(0xFF2563EB), fontWeight: FontWeight.w800)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(patient.name, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                  Text('${patient.patientCode} • ${patient.gender}, ${patient.age ?? "Age N/A"} years', style: const TextStyle(fontSize: 12, color: Color(0xFF64748B))),
                ],
              ),
            ),
            _buildStatusBadge(patient.status),
          ],
        ),
        content: SizedBox(
          width: 550,
          child: SingleChildScrollView(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('PERSONAL INFORMATION', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Color(0xFF64748B), letterSpacing: 0.8)),
                const SizedBox(height: 8),
                _buildModalDetailRow('Mobile Number', patient.mobile.isNotEmpty ? patient.mobile : 'Not available'),
                _buildModalDetailRow('Email Address', patient.email.isNotEmpty ? patient.email : 'Not available'),
                _buildModalDetailRow('Residential Address', patient.address.isNotEmpty ? patient.address : 'Not available'),
                _buildModalDetailRow('Gender', patient.gender),
                _buildModalDetailRow('Age', patient.age != null ? '${patient.age} years' : 'Not available'),

                const Divider(height: 24),

                const Text('MEDICAL INFORMATION', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Color(0xFF64748B), letterSpacing: 0.8)),
                const SizedBox(height: 8),
                _buildModalDetailRow('Blood Group', patient.bloodGroup.isNotEmpty ? patient.bloodGroup : 'Not available'),
                _buildModalDetailRow('Allergies', patient.allergies.isNotEmpty ? patient.allergies : 'None recorded'),
                _buildModalDetailRow('Chronic Conditions', patient.chronicConditions.isNotEmpty ? patient.chronicConditions : 'None recorded'),

                const Divider(height: 24),

                const Text('APPOINTMENT & CARE INFORMATION', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Color(0xFF64748B), letterSpacing: 0.8)),
                const SizedBox(height: 8),
                _buildModalDetailRow('Assigned Doctor', patient.doctorName),
                _buildModalDetailRow('Department', patient.department),
                _buildModalDetailRow('Last Visit', patient.lastVisit),
                _buildModalDetailRow('Next Appointment', patient.nextAppointment),
                _buildModalDetailRow('Total Consultations', '${patient.appointmentsCount}'),
              ],
            ),
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
          FilledButton.icon(
            onPressed: () {
              Navigator.pop(ctx);
              _handleStartConsultation(patient);
            },
            style: FilledButton.styleFrom(backgroundColor: const Color(0xFF2563EB)),
            icon: const Icon(Icons.medical_services_outlined, size: 16),
            label: const Text('Start Consultation'),
          ),
        ],
      ),
    );
  }

  Widget _buildModalDetailRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 160,
            child: Text(label, style: const TextStyle(fontSize: 12, color: Color(0xFF64748B), fontWeight: FontWeight.w500)),
          ),
          Expanded(
            child: Text(value, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: Color(0xFF0F172A))),
          ),
        ],
      ),
    );
  }

  void _showMedicalHistoryModal(DoctorPatient patient) {
    final visits = patient.allVisits.isNotEmpty ? patient.allVisits : patient.recentVisits;

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Row(
          children: [
            const Icon(Icons.folder_shared_rounded, color: Color(0xFF7C3AED)),
            const SizedBox(width: 10),
            Expanded(
              child: Text('Clinical History — ${patient.name}', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
            ),
          ],
        ),
        content: SizedBox(
          width: 550,
          child: visits.isEmpty
              ? const Padding(
                  padding: EdgeInsets.all(24),
                  child: Center(child: Text('No medical records available.', style: TextStyle(color: Color(0xFF64748B)))),
                )
              : ListView.separated(
                  shrinkWrap: true,
                  itemCount: visits.length,
                  separatorBuilder: (_, _) => const Divider(height: 20),
                  itemBuilder: (ctx, i) {
                    final v = visits[i];
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                              decoration: BoxDecoration(
                                color: const Color(0xFFEFF6FF),
                                borderRadius: BorderRadius.circular(6),
                              ),
                              child: Text(v.date, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF2563EB))),
                            ),
                            const SizedBox(width: 8),
                            Text(v.time, style: const TextStyle(fontSize: 11, color: Color(0xFF64748B))),
                            const Spacer(),
                            Text(v.status, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF10B981))),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text('Reason: ${v.reason}', style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: Color(0xFF0F172A))),
                        if (v.diagnosis.isNotEmpty)
                          Padding(
                            padding: const EdgeInsets.only(top: 4),
                            child: Text('Diagnosis: ${v.diagnosis}', style: const TextStyle(fontSize: 12, color: Color(0xFF2563EB), fontWeight: FontWeight.w600)),
                          ),
                        if (v.clinicalNotes.isNotEmpty)
                          Padding(
                            padding: const EdgeInsets.only(top: 4),
                            child: Text('Notes: ${v.clinicalNotes}', style: const TextStyle(fontSize: 11.5, color: Color(0xFF475569))),
                          ),
                        if (v.prescription.isNotEmpty)
                          Padding(
                            padding: const EdgeInsets.only(top: 4),
                            child: Text('Prescription: ${v.prescription}', style: const TextStyle(fontSize: 11.5, color: Color(0xFF059669), fontWeight: FontWeight.w600)),
                          ),
                        if (v.followUpDate != null && v.followUpDate!.isNotEmpty)
                          Padding(
                            padding: const EdgeInsets.only(top: 4),
                            child: Text('Follow-up Date: ${v.followUpDate}', style: const TextStyle(fontSize: 11.5, color: Color(0xFFD97706), fontWeight: FontWeight.w600)),
                          ),
                      ],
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

  void _showPrescriptionModal(DoctorPatient patient) {
    final medCtrl = TextEditingController();
    final dosageCtrl = TextEditingController(text: '500mg');
    final freqCtrl = TextEditingController(text: '1-0-1 (Twice daily)');
    final durationCtrl = TextEditingController(text: '5 Days');
    final notesCtrl = TextEditingController(text: 'After meals with water');

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Row(
          children: [
            const Icon(Icons.receipt_long_rounded, color: Color(0xFF10B981)),
            const SizedBox(width: 10),
            Text('Prescription for ${patient.name}', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
          ],
        ),
        content: SizedBox(
          width: 480,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: medCtrl,
                decoration: const InputDecoration(labelText: 'Medicine Name *', hintText: 'e.g. Amoxicillin'),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: dosageCtrl,
                      decoration: const InputDecoration(labelText: 'Dosage', hintText: '500mg'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextField(
                      controller: durationCtrl,
                      decoration: const InputDecoration(labelText: 'Duration', hintText: '5 Days'),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              TextField(
                controller: freqCtrl,
                decoration: const InputDecoration(labelText: 'Frequency', hintText: '1-0-1 (Twice daily)'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: notesCtrl,
                decoration: const InputDecoration(labelText: 'Instructions', hintText: 'After food'),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          FilledButton(
            onPressed: () async {
              if (medCtrl.text.trim().isEmpty) return;
              Navigator.pop(ctx);
              final rxText = '${medCtrl.text.trim()} ${dosageCtrl.text.trim()} • ${freqCtrl.text.trim()} • ${durationCtrl.text.trim()} (${notesCtrl.text.trim()})';
              final apptId = patient.activeAppointmentId;
              if (apptId != null) {
                await QueueService.instance.completePatient(
                  apptId.toString(),
                  prescription: rxText,
                );
                _fetchPatientsData();
                if (mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text('Prescription recorded for ${patient.name}'), backgroundColor: AppColors.success),
                  );
                }
              }
            },
            style: FilledButton.styleFrom(backgroundColor: const Color(0xFF10B981)),
            child: const Text('Save Prescription'),
          ),
        ],
      ),
    );
  }

  void _showAddFollowUpModal(DoctorPatient patient) {
    DateTime selectedDate = DateTime.now().add(const Duration(days: 7));
    final reasonCtrl = TextEditingController(text: 'Routine clinical follow-up');
    final timeCtrl = TextEditingController(text: '10:30 AM');
    bool isSaving = false;

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlgState) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          title: Row(
            children: [
              const Icon(Icons.event_available_rounded, color: Color(0xFFF59E0B)),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Add Follow-up — ${patient.name}', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                    Text('Patient ID: ${patient.patientCode}', style: const TextStyle(fontSize: 12, color: Color(0xFF64748B))),
                  ],
                ),
              ),
            ],
          ),
          content: SizedBox(
            width: 440,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Select Follow-up Date *', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF334155))),
                const SizedBox(height: 6),
                InkWell(
                  onTap: () async {
                    final picked = await showDatePicker(
                      context: context,
                      initialDate: selectedDate,
                      firstDate: DateTime.now(),
                      lastDate: DateTime.now().add(const Duration(days: 180)),
                    );
                    if (picked != null) {
                      setDlgState(() => selectedDate = picked);
                    }
                  },
                  borderRadius: BorderRadius.circular(10),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                    decoration: BoxDecoration(
                      border: Border.all(color: const Color(0xFFCBD5E1)),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Row(
                      children: [
                        const Icon(Icons.calendar_month_rounded, size: 18, color: Color(0xFF2563EB)),
                        const SizedBox(width: 10),
                        Text(
                          '${selectedDate.year}-${selectedDate.month.toString().padLeft(2, '0')}-${selectedDate.day.toString().padLeft(2, '0')}',
                          style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: timeCtrl,
                  decoration: const InputDecoration(labelText: 'Follow-up Time', hintText: '10:30 AM'),
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: reasonCtrl,
                  decoration: const InputDecoration(labelText: 'Reason for Follow-up', hintText: 'e.g. Review blood test reports'),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            FilledButton(
              onPressed: isSaving
                  ? null
                  : () async {
                      setDlgState(() => isSaving = true);
                      try {
                        final dateStr = '${selectedDate.year}-${selectedDate.month.toString().padLeft(2, '0')}-${selectedDate.day.toString().padLeft(2, '0')}';
                        await PatientApiService.instance.addFollowUpAppointment(
                          patientId: patient.userId,
                          doctorId: _effectiveDoctorId,
                          date: dateStr,
                          time: timeCtrl.text.trim(),
                          reason: reasonCtrl.text.trim(),
                        );
                        if (ctx.mounted) Navigator.pop(ctx);
                        _fetchPatientsData();
                        if (mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text('Follow-up scheduled on $dateStr for ${patient.name}'),
                              backgroundColor: AppColors.success,
                            ),
                          );
                        }
                      } catch (e) {
                        setDlgState(() => isSaving = false);
                        if (ctx.mounted) {
                          ScaffoldMessenger.of(ctx).showSnackBar(
                            SnackBar(content: Text('Error: $e'), backgroundColor: AppColors.error),
                          );
                        }
                      }
                    },
              style: FilledButton.styleFrom(backgroundColor: const Color(0xFFF59E0B)),
              child: isSaving ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white)) : const Text('Schedule Follow-up'),
            ),
          ],
        ),
      ),
    );
  }

  void _showAddNewPatientModal() {
    final nameCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final ageCtrl = TextEditingController();
    final reasonCtrl = TextEditingController(text: 'General Consultation');
    String gender = 'Male';
    String priority = 'Normal';
    bool isSaving = false;

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlgState) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          title: const Row(
            children: [
              Icon(Icons.person_add_alt_1_rounded, color: Color(0xFF2563EB)),
              SizedBox(width: 10),
              Text('Add New Patient', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
            ],
          ),
          content: SizedBox(
            width: 460,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  TextField(
                    controller: nameCtrl,
                    decoration: const InputDecoration(labelText: 'Patient Full Name *', hintText: 'e.g. Rajesh Kumar'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: phoneCtrl,
                    keyboardType: TextInputType.phone,
                    decoration: const InputDecoration(labelText: 'Mobile Number *', hintText: '10-digit mobile number'),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: ageCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(labelText: 'Age', hintText: 'e.g. 35'),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          initialValue: gender,
                          decoration: const InputDecoration(labelText: 'Gender'),
                          items: const [
                            DropdownMenuItem(value: 'Male', child: Text('Male')),
                            DropdownMenuItem(value: 'Female', child: Text('Female')),
                            DropdownMenuItem(value: 'Other', child: Text('Other')),
                          ],
                          onChanged: (v) => setDlgState(() => gender = v ?? 'Male'),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: reasonCtrl,
                    decoration: const InputDecoration(labelText: 'Reason for Visit', hintText: 'e.g. Fever, cough, checkup'),
                  ),
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    initialValue: priority,
                    decoration: const InputDecoration(labelText: 'Priority'),
                    items: const [
                      DropdownMenuItem(value: 'Normal', child: Text('Normal')),
                      DropdownMenuItem(value: 'Urgent', child: Text('Urgent')),
                      DropdownMenuItem(value: 'Emergency', child: Text('Emergency')),
                    ],
                    onChanged: (v) => setDlgState(() => priority = v ?? 'Normal'),
                  ),
                ],
              ),
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            FilledButton(
              onPressed: isSaving
                  ? null
                  : () async {
                      if (nameCtrl.text.trim().isEmpty || phoneCtrl.text.trim().isEmpty) {
                        ScaffoldMessenger.of(ctx).showSnackBar(
                          const SnackBar(content: Text('Please enter name and mobile number.')),
                        );
                        return;
                      }
                      setDlgState(() => isSaving = true);
                      try {
                        await PatientApiService.instance.generateStaffToken(
                          patientName: nameCtrl.text.trim(),
                          patientMobile: phoneCtrl.text.trim(),
                          doctorId: _effectiveDoctorId,
                          patientGender: gender,
                          patientAge: int.tryParse(ageCtrl.text.trim()),
                          reason: reasonCtrl.text.trim(),
                          priority: priority,
                          isWalkIn: true,
                        );
                        if (ctx.mounted) Navigator.pop(ctx);
                        _fetchPatientsData();
                        if (mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text('Patient ${nameCtrl.text.trim()} added successfully.'),
                              backgroundColor: AppColors.success,
                            ),
                          );
                        }
                      } catch (e) {
                        setDlgState(() => isSaving = false);
                        if (ctx.mounted) {
                          ScaffoldMessenger.of(ctx).showSnackBar(
                            SnackBar(content: Text('Error: $e'), backgroundColor: AppColors.error),
                          );
                        }
                      }
                    },
              style: FilledButton.styleFrom(backgroundColor: const Color(0xFF2563EB)),
              child: isSaving
                  ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                  : const Text('Register & Add to Queue'),
            ),
          ],
        ),
      ),
    );
  }

  void _openAIChatDialog({required String initialPrompt}) async {
    final patient = _selectedPatient ?? (_patients.isNotEmpty ? _patients.first : null);
    final textCtrl = TextEditingController(text: initialPrompt);
    final messages = <Map<String, String>>[];
    bool isThinking = false;

    // Fetch initial AI response for this prompt
    Future<void> sendQuery(String prompt, StateSetter setModalState) async {
      messages.add({'sender': 'doctor', 'text': prompt});
      setModalState(() => isThinking = true);
      try {
        final resp = await PatientApiService.instance.chatWithAI(
          message: prompt,
          patientId: patient?.userId,
          doctorId: _effectiveDoctorId,
        );
        final aiText = resp['text']?.toString() ?? 'I have reviewed the patient information.';
        messages.add({'sender': 'assistant', 'text': aiText});
      } catch (e) {
        messages.add({'sender': 'assistant', 'text': 'Unable to complete AI inquiry: $e'});
      }
      setModalState(() => isThinking = false);
    }

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) {
          if (messages.isEmpty && !isThinking) {
            sendQuery(initialPrompt, setModalState);
          }

          return SafeArea(
            child: Padding(
              padding: EdgeInsets.only(
                left: 20,
                right: 20,
                top: 16,
                bottom: MediaQuery.of(ctx).viewInsets.bottom + 16,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color: const Color(0xFF7C3AED).withValues(alpha: 0.15),
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(Icons.auto_awesome_rounded, color: Color(0xFF7C3AED), size: 20),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text('CareFlow AI Clinical Assistant', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                            Text(
                              patient != null ? 'Patient Context: ${patient.name} (${patient.patientCode})' : 'Doctor Clinical Workspace',
                              style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                            ),
                          ],
                        ),
                      ),
                      IconButton(icon: const Icon(Icons.close_rounded), onPressed: () => Navigator.pop(ctx)),
                    ],
                  ),
                  const Divider(height: 20),

                  // Messages Area
                  ConstrainedBox(
                    constraints: const BoxConstraints(maxHeight: 340),
                    child: ListView.builder(
                      shrinkWrap: true,
                      itemCount: messages.length + (isThinking ? 1 : 0),
                      itemBuilder: (ctx, idx) {
                        if (idx == messages.length && isThinking) {
                          return const Padding(
                            padding: EdgeInsets.symmetric(vertical: 12),
                            child: Row(
                              children: [
                                SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: Color(0xFF7C3AED))),
                                SizedBox(width: 10),
                                Text('Consulting medical records...', style: TextStyle(fontSize: 12, color: Color(0xFF64748B), fontStyle: FontStyle.italic)),
                              ],
                            ),
                          );
                        }
                        final msg = messages[idx];
                        final isDoc = msg['sender'] == 'doctor';
                        return Align(
                          alignment: isDoc ? Alignment.centerRight : Alignment.centerLeft,
                          child: Container(
                            margin: const EdgeInsets.only(bottom: 10),
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: isDoc ? const Color(0xFF2563EB) : const Color(0xFFF1F5F9),
                              borderRadius: BorderRadius.circular(14),
                            ),
                            child: Text(
                              msg['text'] ?? '',
                              style: TextStyle(
                                fontSize: 13,
                                color: isDoc ? Colors.white : const Color(0xFF0F172A),
                                height: 1.3,
                              ),
                            ),
                          ),
                        );
                      },
                    ),
                  ),

                  const SizedBox(height: 10),

                  // Input box
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: textCtrl,
                          decoration: InputDecoration(
                            hintText: 'Ask about symptoms, history, medication...',
                            hintStyle: const TextStyle(fontSize: 12.5),
                            filled: true,
                            fillColor: const Color(0xFFF8FAFC),
                            contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                            border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: Color(0xFFCBD5E1))),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      IconButton.filled(
                        onPressed: () {
                          final text = textCtrl.text.trim();
                          if (text.isNotEmpty) {
                            textCtrl.clear();
                            sendQuery(text, setModalState);
                          }
                        },
                        style: IconButton.styleFrom(backgroundColor: const Color(0xFF7C3AED)),
                        icon: const Icon(Icons.send_rounded, size: 18),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

class _SummaryCardData {
  final String title;
  final int count;
  final String subtitle;
  final IconData icon;
  final Color iconColor;
  final Color iconBg;

  const _SummaryCardData({
    required this.title,
    required this.count,
    required this.subtitle,
    required this.icon,
    required this.iconColor,
    required this.iconBg,
  });
}

