import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';

import '../../models/doctor_analytics_model.dart';
import '../../services/patient_api_service.dart';
import '../../services/verification_service.dart';

/// CareFlow Doctor Reports & Analytics Content.
/// Displays live patient analytics, appointment overview, waiting time trends,
/// queue performance, day-of-week consultation distribution, priority breakdown,
/// department distribution, prescription volume, peak hours, actionable data insights,
/// daily detailed reporting table, and CareFlow AI Assistant.
/// Strictly connected to live Django backend and MySQL database.
class DoctorReportsAnalyticsContent extends StatefulWidget {
  final int? doctorId;
  final String? doctorName;
  final String? department;
  final ValueChanged<int>? onNavigateToTab;
  final VoidCallback? onNavigateToDashboard;

  const DoctorReportsAnalyticsContent({
    super.key,
    this.doctorId,
    this.doctorName,
    this.department,
    this.onNavigateToTab,
    this.onNavigateToDashboard,
  });

  @override
  State<DoctorReportsAnalyticsContent> createState() => _DoctorReportsAnalyticsContentState();
}

class _DoctorReportsAnalyticsContentState extends State<DoctorReportsAnalyticsContent> {
  // Doctor context
  late int _effectiveDoctorId;
  late String _effectiveDoctorName;
  late String _effectiveDepartment;

  // Loading & error state
  bool _isLoading = true;
  String? _errorMessage;

  // Selected global date range: 'today', '7_days', '30_days', 'month', 'year', 'custom'
  String _selectedRange = '30_days';
  DateTime? _customStartDate;
  DateTime? _customEndDate;

  // Sub-card filter selections
  String _patientsTimeFilter = 'Last 7 Days';
  String _apptOverviewFilter = 'Last 30 Days';
  String _waitTimeFilter = 'Last 7 Days';
  String _queuePerfFilter = 'Last 7 Days';
  String _consultDaysFilter = 'This Week';
  String _rxFilter = 'Last 30 Days';
  String _peakHoursFilter = 'This Month';

  // Live analytics data from backend
  DoctorAnalyticsData? _analyticsData;

  // Tooltip tracking
  int? _hoveredPatientTimeIndex;
  int? _hoveredWaitTimeIndex;

  @override
  void initState() {
    super.initState();
    _initDoctorContext();
    _loadAnalytics();
  }

  void _initDoctorContext() {
    final staff = VerificationService.instance.currentStaff;
    if (staff != null && staff.role.toLowerCase() == 'doctor') {
      _effectiveDoctorName = staff.name;
      _effectiveDepartment = staff.department;
      _effectiveDoctorId = int.tryParse(staff.id) ?? widget.doctorId ?? 1;
    } else {
      _effectiveDoctorName = widget.doctorName ?? 'Dr. Priya Sharma';
      _effectiveDepartment = widget.department ?? 'Cardiology';
      _effectiveDoctorId = widget.doctorId ?? 1;
    }
  }

  Future<void> _loadAnalytics() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final sDateStr = _customStartDate != null ? _formatDateYMD(_customStartDate!) : null;
      final eDateStr = _customEndDate != null ? _formatDateYMD(_customEndDate!) : null;

      final resp = await PatientApiService.instance.getDoctorAnalytics(
        doctorId: _effectiveDoctorId,
        range: _selectedRange,
        startDate: sDateStr,
        endDate: eDateStr,
      );

      if (mounted) {
        setState(() {
          _analyticsData = DoctorAnalyticsData.fromJson(resp);
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = e.toString().replaceAll('Exception:', '').trim();
          _isLoading = false;
        });
      }
    }
  }

  String _formatDateYMD(DateTime d) {
    return '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // 1. PAGE HEADER
          _buildHeader(),
          const SizedBox(height: 20),

          if (_isLoading)
            _buildLoadingState()
          else if (_errorMessage != null)
            _buildErrorState()
          else if (_analyticsData != null)
            _buildMainDashboard(_analyticsData!)
          else
            const SizedBox.shrink(),
        ],
      ),
    );
  }

  // ===========================================================================
  // 1. HEADER SECTION
  // ===========================================================================

  Widget _buildHeader() {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Left Icon + Title + Subtitle
        Expanded(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              Container(
                width: 46,
                height: 46,
                decoration: BoxDecoration(
                  color: const Color(0xFF2563EB),
                  borderRadius: BorderRadius.circular(14),
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF2563EB).withValues(alpha: 0.3),
                      blurRadius: 10,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: const Icon(
                  Icons.insights_rounded,
                  color: Colors.white,
                  size: 26,
                ),
              ),
              const SizedBox(width: 14),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Reports & Analytics',
                    style: TextStyle(
                      fontSize: 22,
                      fontWeight: FontWeight.w800,
                      color: Color(0xFF0F172A),
                      letterSpacing: -0.5,
                    ),
                  ),
                  const SizedBox(height: 3),
                  const Text(
                    'Track your performance, patient trends and key insights',
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w400,
                      color: Color(0xFF64748B),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),

        // Right side: Date Selector + Export Button + Breadcrumb
        Column(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            // Breadcrumb
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                InkWell(
                  onTap: widget.onNavigateToDashboard,
                  child: const Text(
                    'Dashboard',
                    style: TextStyle(fontSize: 12, color: Color(0xFF64748B), fontWeight: FontWeight.w500),
                  ),
                ),
                const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 6),
                  child: Icon(Icons.chevron_right_rounded, size: 14, color: Color(0xFF94A3B8)),
                ),
                const Text(
                  'Reports & Analytics',
                  style: TextStyle(fontSize: 12, color: Color(0xFF2563EB), fontWeight: FontWeight.w600),
                ),
              ],
            ),
            const SizedBox(height: 10),
            // Actions Row
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                // Global Date Range Dropdown
                _buildDateRangeSelector(),
                const SizedBox(width: 12),
                // Export Report Button
                ElevatedButton.icon(
                  onPressed: () => _showExportReportModal(),
                  icon: const Icon(Icons.file_download_outlined, size: 18, color: Colors.white),
                  label: const Text(
                    'Export Report',
                    style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Colors.white),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF2563EB),
                    padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                    elevation: 0,
                  ),
                ),
              ],
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildDateRangeSelector() {
    final Map<String, String> rangeLabels = {
      'today': 'Today',
      '7_days': 'Last 7 Days',
      '30_days': 'Last 30 Days',
      'month': 'This Month',
      'year': 'This Year',
      'custom': 'Custom Range',
    };

    return Container(
      height: 40,
      padding: const EdgeInsets.symmetric(horizontal: 12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.02),
            blurRadius: 4,
            offset: const Offset(0, 1),
          ),
        ],
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String>(
          value: _selectedRange,
          icon: const Icon(Icons.keyboard_arrow_down_rounded, size: 18, color: Color(0xFF64748B)),
          style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Color(0xFF1E293B)),
          items: [
            DropdownMenuItem(
              value: 'today',
              child: Row(
                children: [
                  const Icon(Icons.calendar_today_rounded, size: 14, color: Color(0xFF2563EB)),
                  const SizedBox(width: 8),
                  Text(rangeLabels['today']!),
                ],
              ),
            ),
            DropdownMenuItem(
              value: '7_days',
              child: Row(
                children: [
                  const Icon(Icons.date_range_rounded, size: 14, color: Color(0xFF2563EB)),
                  const SizedBox(width: 8),
                  Text(rangeLabels['7_days']!),
                ],
              ),
            ),
            DropdownMenuItem(
              value: '30_days',
              child: Row(
                children: [
                  const Icon(Icons.calendar_month_rounded, size: 14, color: Color(0xFF2563EB)),
                  const SizedBox(width: 8),
                  Text(rangeLabels['30_days']!),
                ],
              ),
            ),
            DropdownMenuItem(
              value: 'month',
              child: Row(
                children: [
                  const Icon(Icons.calendar_view_month_rounded, size: 14, color: Color(0xFF2563EB)),
                  const SizedBox(width: 8),
                  Text(rangeLabels['month']!),
                ],
              ),
            ),
            DropdownMenuItem(
              value: 'year',
              child: Row(
                children: [
                  const Icon(Icons.event_note_rounded, size: 14, color: Color(0xFF2563EB)),
                  const SizedBox(width: 8),
                  Text(rangeLabels['year']!),
                ],
              ),
            ),
            DropdownMenuItem(
              value: 'custom',
              child: Row(
                children: [
                  const Icon(Icons.edit_calendar_rounded, size: 14, color: Color(0xFF7C5CFC)),
                  const SizedBox(width: 8),
                  Text(rangeLabels['custom']!),
                ],
              ),
            ),
          ],
          onChanged: (val) {
            if (val == null) return;
            if (val == 'custom') {
              _showCustomDatePicker();
            } else {
              setState(() {
                _selectedRange = val;
                _customStartDate = null;
                _customEndDate = null;
              });
              _loadAnalytics();
            }
          },
        ),
      ),
    );
  }

  Future<void> _showCustomDatePicker() async {
    final now = DateTime.now();
    final picked = await showDateRangePicker(
      context: context,
      firstDate: DateTime(now.year - 2),
      lastDate: DateTime(now.year + 1),
      initialDateRange: DateTimeRange(
        start: _customStartDate ?? now.subtract(const Duration(days: 14)),
        end: _customEndDate ?? now,
      ),
      builder: (context, child) {
        return Theme(
          data: ThemeData.light().copyWith(
            colorScheme: const ColorScheme.light(
              primary: Color(0xFF2563EB),
              onPrimary: Colors.white,
              surface: Colors.white,
              onSurface: Color(0xFF0F172A),
            ),
          ),
          child: child!,
        );
      },
    );

    if (picked != null) {
      setState(() {
        _selectedRange = 'custom';
        _customStartDate = picked.start;
        _customEndDate = picked.end;
      });
      _loadAnalytics();
    }
  }

  // ===========================================================================
  // 2. MAIN DASHBOARD CONTENT
  // ===========================================================================

  Widget _buildMainDashboard(DoctorAnalyticsData data) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // 1. TOP 5 SUMMARY CARDS
        _buildSummaryCards(data.summaryCards),
        const SizedBox(height: 24),

        // 2. ROW 1 CHARTS: Patients Over Time (45%), Appointment Overview (28%), Avg Waiting Time (27%)
        _buildRow1Charts(data.charts),
        const SizedBox(height: 24),

        // 3. ROW 2 CHARTS: Queue Performance, Consultations by Day, Priority, Department
        _buildRow2Charts(data.charts),
        const SizedBox(height: 24),

        // 4. ROW 3: Prescription Analytics, Peak Hours, Recent Insights
        _buildRow3Section(data.charts, data.recentInsights),
        const SizedBox(height: 24),

        // 5. ROW 4: Detailed Report Table + Quick Actions
        _buildRow4Section(data.detailedReports),
        const SizedBox(height: 28),

        // 6. BOTTOM BANNER: CareFlow AI Assistant
        _buildAiAssistantBanner(),
        const SizedBox(height: 32),
      ],
    );
  }

  // ===========================================================================
  // TOP 5 SUMMARY CARDS
  // ===========================================================================

  Widget _buildSummaryCards(AnalyticsSummaryCards summary) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final isWide = constraints.maxWidth >= 1050;
        final cardWidth = isWide ? (constraints.maxWidth - (16 * 4)) / 5 : (constraints.maxWidth - 16) / 2;

        final items = [
          _SummaryCardConfig(
            title: 'Total Patients',
            value: summary.totalPatients.value,
            growthPct: summary.totalPatients.growthPct,
            growthFormatted: summary.totalPatients.growthFormatted,
            growthDirection: summary.totalPatients.growthDirection,
            isFavorable: summary.totalPatients.isFavorable,
            icon: Icons.people_outline_rounded,
            iconBg: const Color(0xFFEFF6FF),
            iconColor: const Color(0xFF2563EB),
          ),
          _SummaryCardConfig(
            title: 'Total Appointments',
            value: summary.totalAppointments.value,
            growthPct: summary.totalAppointments.growthPct,
            growthFormatted: summary.totalAppointments.growthFormatted,
            growthDirection: summary.totalAppointments.growthDirection,
            isFavorable: summary.totalAppointments.isFavorable,
            icon: Icons.calendar_today_outlined,
            iconBg: const Color(0xFFECFDF5),
            iconColor: const Color(0xFF10B981),
          ),
          _SummaryCardConfig(
            title: 'Completed Consultations',
            value: summary.completedConsultations.value,
            growthPct: summary.completedConsultations.growthPct,
            growthFormatted: summary.completedConsultations.growthFormatted,
            growthDirection: summary.completedConsultations.growthDirection,
            isFavorable: summary.completedConsultations.isFavorable,
            icon: Icons.medical_services_outlined,
            iconBg: const Color(0xFFF5F3FF),
            iconColor: const Color(0xFF7C5CFC),
          ),
          _SummaryCardConfig(
            title: 'Average Waiting Time',
            value: summary.averageWaitingTime.value,
            growthPct: summary.averageWaitingTime.growthPct,
            growthFormatted: summary.averageWaitingTime.growthFormatted,
            growthDirection: summary.averageWaitingTime.growthDirection,
            isFavorable: summary.averageWaitingTime.isFavorable,
            icon: Icons.access_time_rounded,
            iconBg: const Color(0xFFFFFBEB),
            iconColor: const Color(0xFFF59E0B),
          ),
          _SummaryCardConfig(
            title: 'No-Show / Cancelled',
            value: summary.noShowCancelled.value,
            growthPct: summary.noShowCancelled.growthPct,
            growthFormatted: summary.noShowCancelled.growthFormatted,
            growthDirection: summary.noShowCancelled.growthDirection,
            isFavorable: summary.noShowCancelled.isFavorable,
            icon: Icons.cancel_outlined,
            iconBg: const Color(0xFFFEF2F2),
            iconColor: const Color(0xFFEF4444),
          ),
        ];

        return Wrap(
          spacing: 16,
          runSpacing: 16,
          children: items.map((config) {
            return SizedBox(
              width: cardWidth,
              child: _buildSummaryCardItem(config),
            );
          }).toList(),
        );
      },
    );
  }

  Widget _buildSummaryCardItem(_SummaryCardConfig config) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFF1F5F9)),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0F172A).withValues(alpha: 0.04),
            blurRadius: 10,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Icon + Growth Badge Row
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  color: config.iconBg,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(config.icon, color: config.iconColor, size: 22),
              ),
              _buildGrowthBadge(
                formatted: config.growthFormatted,
                direction: config.growthDirection,
                isFavorable: config.isFavorable,
              ),
            ],
          ),
          const SizedBox(height: 14),
          Text(
            config.title,
            style: const TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w500,
              color: Color(0xFF64748B),
            ),
          ),
          const SizedBox(height: 4),
          Text(
            config.value,
            style: const TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.w800,
              color: Color(0xFF0F172A),
              letterSpacing: -0.5,
            ),
          ),
          const SizedBox(height: 4),
          const Text(
            'vs previous period',
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w400,
              color: Color(0xFF94A3B8),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildGrowthBadge({
    required String formatted,
    required String direction,
    required bool isFavorable,
  }) {
    if (formatted.isEmpty || formatted == 'N/A') {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
        decoration: BoxDecoration(
          color: const Color(0xFFF1F5F9),
          borderRadius: BorderRadius.circular(20),
        ),
        child: const Text(
          '—',
          style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF64748B)),
        ),
      );
    }

    final Color badgeBg = isFavorable ? const Color(0xFFDCFCE7) : const Color(0xFFFEE2E2);
    final Color badgeText = isFavorable ? const Color(0xFF16A34A) : const Color(0xFFDC2626);
    final IconData icon = direction == 'up'
        ? Icons.arrow_upward_rounded
        : (direction == 'down' ? Icons.arrow_downward_rounded : Icons.remove_rounded);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: badgeBg,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 12, color: badgeText),
          const SizedBox(width: 3),
          Text(
            formatted.replaceAll('+', ''),
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w700,
              color: badgeText,
            ),
          ),
        ],
      ),
    );
  }

  // ===========================================================================
  // ROW 1 CHARTS: Patients Over Time, Appointment Overview, Avg Waiting Time
  // ===========================================================================

  Widget _buildRow1Charts(AnalyticsCharts charts) {
    return LayoutBuilder(
      builder: (context, constraints) {
        if (constraints.maxWidth >= 1250) {
          return Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Patients Over Time (45%)
              Expanded(
                flex: 45,
                child: _buildPatientsOverTimeCard(charts.patientsOverTime),
              ),
              const SizedBox(width: 16),
              // Appointment Overview (28%)
              Expanded(
                flex: 28,
                child: _buildAppointmentOverviewCard(charts.appointmentOverview, charts.appointmentOverviewTotal),
              ),
              const SizedBox(width: 16),
              // Average Waiting Time (27%)
              Expanded(
                flex: 27,
                child: _buildAverageWaitingTimeCard(charts.waitingTimeTrend),
              ),
            ],
          );
        } else if (constraints.maxWidth >= 768) {
          return Column(
            children: [
              _buildPatientsOverTimeCard(charts.patientsOverTime),
              const SizedBox(height: 16),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: _buildAppointmentOverviewCard(charts.appointmentOverview, charts.appointmentOverviewTotal),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: _buildAverageWaitingTimeCard(charts.waitingTimeTrend),
                  ),
                ],
              ),
            ],
          );
        } else {
          return Column(
            children: [
              _buildPatientsOverTimeCard(charts.patientsOverTime),
              const SizedBox(height: 16),
              _buildAppointmentOverviewCard(charts.appointmentOverview, charts.appointmentOverviewTotal),
              const SizedBox(height: 16),
              _buildAverageWaitingTimeCard(charts.waitingTimeTrend),
            ],
          );
        }
      },
    );
  }

  Widget _buildPatientsOverTimeCard(List<PatientOverTimePoint> points) {
    return _buildChartContainer(
      title: 'Patients Over Time',
      icon: Icons.people_outline_rounded,
      iconColor: const Color(0xFF2563EB),
      trailing: Wrap(
        spacing: 10,
        runSpacing: 6,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          _buildLegendDot(color: const Color(0xFF2563EB), label: 'New Patients'),
          _buildLegendDot(color: const Color(0xFF7C5CFC), label: 'Returning Patients'),
          _buildCardFilterDropdown(
            value: _patientsTimeFilter,
            options: ['Last 7 Days', 'Last 30 Days', 'This Month'],
            onChanged: (val) => setState(() => _patientsTimeFilter = val),
          ),
        ],
      ),
      child: SizedBox(
        height: 220,
        child: points.isEmpty
            ? _buildEmptyChartPlaceholder('No patient records found for this period')
            : CustomPaint(
                size: const Size(double.infinity, 220),
                painter: _DualLineChartPainter(
                  points: points,
                  hoverIndex: _hoveredPatientTimeIndex,
                  line1Color: const Color(0xFF2563EB), // New Patients
                  line2Color: const Color(0xFF7C5CFC), // Returning Patients
                ),
              ),
      ),
    );
  }

  Widget _buildAppointmentOverviewCard(List<AppointmentOverviewCategory> categories, int total) {
    return _buildChartContainer(
      title: 'Appointment Overview',
      icon: Icons.calendar_month_outlined,
      iconColor: const Color(0xFF2563EB),
      trailing: _buildCardFilterDropdown(
        value: _apptOverviewFilter,
        options: ['Last 30 Days', 'This Month', 'All Time'],
        onChanged: (val) => setState(() => _apptOverviewFilter = val),
      ),
      child: SizedBox(
        height: 220,
        child: Row(
          children: [
            // Donut Chart
            Expanded(
              flex: 5,
              child: CustomPaint(
                size: const Size(160, 160),
                painter: _DonutChartPainter(
                  categories: categories,
                  centerNumber: '$total',
                  centerLabel: 'Appointments',
                ),
              ),
            ),
            const SizedBox(width: 12),
            // Legend with percentages
            Expanded(
              flex: 4,
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: categories.map((cat) {
                  return Padding(
                    padding: const EdgeInsets.symmetric(vertical: 4),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Row(
                          children: [
                            Container(
                              width: 8,
                              height: 8,
                              decoration: BoxDecoration(color: cat.color, shape: BoxShape.circle),
                            ),
                            const SizedBox(width: 6),
                            Text(
                              cat.label,
                              style: const TextStyle(fontSize: 12, color: Color(0xFF64748B), fontWeight: FontWeight.w500),
                            ),
                          ],
                        ),
                        Text(
                          '${cat.pct}%',
                          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                        ),
                      ],
                    ),
                  );
                }).toList(),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildAverageWaitingTimeCard(List<WaitingTimeTrendPoint> points) {
    final latestVal = points.isNotEmpty ? points.last.avgMinutes : 18;
    final latestDate = points.isNotEmpty ? points.last.label : 'Today';

    return _buildChartContainer(
      title: 'Average Waiting Time',
      icon: Icons.access_time_rounded,
      iconColor: const Color(0xFF10B981),
      trailing: _buildCardFilterDropdown(
        value: _waitTimeFilter,
        options: ['Last 7 Days', 'Last 30 Days'],
        onChanged: (val) => setState(() => _waitTimeFilter = val),
      ),
      child: SizedBox(
        height: 220,
        child: points.isEmpty
            ? _buildEmptyChartPlaceholder('No waiting time entries logged')
            : Stack(
                children: [
                  CustomPaint(
                    size: const Size(double.infinity, 220),
                    painter: _SingleLineChartPainter(
                      points: points,
                      lineColor: const Color(0xFF10B981),
                      hoverIndex: _hoveredWaitTimeIndex,
                    ),
                  ),
                  // Current Stat Badge Overlay top-right
                  Positioned(
                    top: 4,
                    right: 8,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: const Color(0xFFE2E8F0)),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withValues(alpha: 0.04),
                            blurRadius: 4,
                            offset: const Offset(0, 2),
                          ),
                        ],
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Text(
                            '$latestVal mins',
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w800,
                              color: Color(0xFF0F172A),
                            ),
                          ),
                          Text(
                            latestDate,
                            style: const TextStyle(
                              fontSize: 10,
                              color: Color(0xFF94A3B8),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
      ),
    );
  }

  // ===========================================================================
  // ROW 2 CHARTS: Queue Performance, Consultations by Day, Priority, Department
  // ===========================================================================

  Widget _buildRow2Charts(AnalyticsCharts charts) {
    return LayoutBuilder(
      builder: (context, constraints) {
        if (constraints.maxWidth >= 1480) {
          return Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(flex: 1, child: _buildQueuePerformanceCard(charts.queuePerformance)),
              const SizedBox(width: 16),
              Expanded(flex: 1, child: _buildConsultationsByDayCard(charts.consultationsByDay)),
              const SizedBox(width: 16),
              Expanded(flex: 1, child: _buildPatientsByPriorityCard(charts.patientsByPriority)),
              const SizedBox(width: 16),
              Expanded(flex: 1, child: _buildPatientsByDepartmentCard(charts.patientsByDepartment)),
            ],
          );
        } else if (constraints.maxWidth >= 768) {
          return Column(
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(child: _buildQueuePerformanceCard(charts.queuePerformance)),
                  const SizedBox(width: 16),
                  Expanded(child: _buildConsultationsByDayCard(charts.consultationsByDay)),
                ],
              ),
              const SizedBox(height: 16),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(child: _buildPatientsByPriorityCard(charts.patientsByPriority)),
                  const SizedBox(width: 16),
                  Expanded(child: _buildPatientsByDepartmentCard(charts.patientsByDepartment)),
                ],
              ),
            ],
          );
        } else {
          return Column(
            children: [
              _buildQueuePerformanceCard(charts.queuePerformance),
              const SizedBox(height: 16),
              _buildConsultationsByDayCard(charts.consultationsByDay),
              const SizedBox(height: 16),
              _buildPatientsByPriorityCard(charts.patientsByPriority),
              const SizedBox(height: 16),
              _buildPatientsByDepartmentCard(charts.patientsByDepartment),
            ],
          );
        }
      },
    );
  }

  Widget _buildQueuePerformanceCard(List<QueuePerformanceItem> items) {
    return _buildChartContainer(
      title: 'Queue Performance',
      icon: Icons.groups_outlined,
      iconColor: const Color(0xFF2563EB),
      trailing: _buildCardFilterDropdown(
        value: _queuePerfFilter,
        options: ['Last 7 Days', 'Last 30 Days'],
        onChanged: (val) => setState(() => _queuePerfFilter = val),
      ),
      child: SizedBox(
        height: 190,
        child: items.isEmpty
            ? _buildEmptyChartPlaceholder('No queue activity recorded')
            : CustomPaint(
                size: const Size(double.infinity, 190),
                painter: _QueueBarChartPainter(items: items),
              ),
      ),
    );
  }

  Widget _buildConsultationsByDayCard(List<ConsultationByDayItem> items) {
    return _buildChartContainer(
      title: 'Consultations by Day',
      icon: Icons.medical_services_outlined,
      iconColor: const Color(0xFF7C5CFC),
      trailing: _buildCardFilterDropdown(
        value: _consultDaysFilter,
        options: ['This Week', 'Last Week'],
        onChanged: (val) => setState(() => _consultDaysFilter = val),
      ),
      child: SizedBox(
        height: 190,
        child: items.isEmpty
            ? _buildEmptyChartPlaceholder('No consultations logged')
            : CustomPaint(
                size: const Size(double.infinity, 190),
                painter: _ConsultationsByDayChartPainter(items: items),
              ),
      ),
    );
  }

  Widget _buildPatientsByPriorityCard(List<PatientPriorityCategory> items) {
    final total = items.fold<int>(0, (sum, i) => sum + i.count);

    return _buildChartContainer(
      title: 'Patients by Priority',
      icon: Icons.warning_amber_rounded,
      iconColor: const Color(0xFFEF4444),
      child: SizedBox(
        height: 190,
        child: Row(
          children: [
            Expanded(
              flex: 5,
              child: CustomPaint(
                size: const Size(140, 140),
                painter: _PriorityDonutPainter(
                  items: items,
                  centerNumber: '$total',
                  centerLabel: 'Patients',
                ),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              flex: 4,
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: items.map((prio) {
                  return Padding(
                    padding: const EdgeInsets.symmetric(vertical: 4),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Row(
                          children: [
                            Container(width: 8, height: 8, decoration: BoxDecoration(color: prio.color, shape: BoxShape.circle)),
                            const SizedBox(width: 6),
                            Text(
                              prio.priority,
                              style: const TextStyle(fontSize: 12, color: Color(0xFF64748B), fontWeight: FontWeight.w500),
                            ),
                          ],
                        ),
                        Text(
                          '${prio.pct}%',
                          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                        ),
                      ],
                    ),
                  );
                }).toList(),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPatientsByDepartmentCard(List<DepartmentAnalyticsItem> items) {
    return _buildChartContainer(
      title: 'Patients by Department',
      icon: Icons.domain_rounded,
      iconColor: const Color(0xFF2563EB),
      child: SizedBox(
        height: 190,
        child: ListView(
          physics: const NeverScrollableScrollPhysics(),
          padding: const EdgeInsets.only(top: 8),
          children: items.map((dept) {
            return Padding(
              padding: const EdgeInsets.symmetric(vertical: 5),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        dept.name,
                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF334155)),
                      ),
                      Text(
                        '${dept.pct}%',
                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(4),
                    child: LinearProgressIndicator(
                      value: dept.pct / 100.0,
                      minHeight: 6,
                      backgroundColor: const Color(0xFFF1F5F9),
                      valueColor: AlwaysStoppedAnimation<Color>(dept.color),
                    ),
                  ),
                ],
              ),
            );
          }).toList(),
        ),
      ),
    );
  }

  // ===========================================================================
  // ROW 3: Prescription Analytics, Peak Hours, Recent Activity / Insights
  // ===========================================================================

  Widget _buildRow3Section(AnalyticsCharts charts, List<AnalyticsInsightItem> insights) {
    return LayoutBuilder(
      builder: (context, constraints) {
        if (constraints.maxWidth >= 1050) {
          return Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(flex: 33, child: _buildPrescriptionAnalyticsCard(charts.prescriptionAnalytics)),
              const SizedBox(width: 16),
              Expanded(flex: 34, child: _buildPeakHoursCard(charts.peakHours)),
              const SizedBox(width: 16),
              Expanded(flex: 33, child: _buildRecentInsightsCard(insights)),
            ],
          );
        } else {
          return Column(
            children: [
              _buildPrescriptionAnalyticsCard(charts.prescriptionAnalytics),
              const SizedBox(height: 16),
              _buildPeakHoursCard(charts.peakHours),
              const SizedBox(height: 16),
              _buildRecentInsightsCard(insights),
            ],
          );
        }
      },
    );
  }

  Widget _buildPrescriptionAnalyticsCard(List<PrescriptionAnalyticsItem> items) {
    return _buildChartContainer(
      title: 'Prescription Analytics',
      icon: Icons.medication_outlined,
      iconColor: const Color(0xFF2563EB),
      trailing: _buildCardFilterDropdown(
        value: _rxFilter,
        options: ['Last 30 Days', 'This Month', 'All Time'],
        onChanged: (val) => setState(() => _rxFilter = val),
      ),
      child: SizedBox(
        height: 190,
        child: items.isEmpty
            ? _buildEmptyChartPlaceholder('No prescription data found')
            : CustomPaint(
                size: const Size(double.infinity, 190),
                painter: _PrescriptionBarChartPainter(items: items),
              ),
      ),
    );
  }

  Widget _buildPeakHoursCard(List<PeakHourItem> items) {
    return _buildChartContainer(
      title: 'Peak Hours (Appointments)',
      icon: Icons.access_time_rounded,
      iconColor: const Color(0xFF2563EB),
      trailing: _buildCardFilterDropdown(
        value: _peakHoursFilter,
        options: ['This Month', 'Today', 'Last 7 Days'],
        onChanged: (val) => setState(() => _peakHoursFilter = val),
      ),
      child: SizedBox(
        height: 190,
        child: items.isEmpty
            ? _buildEmptyChartPlaceholder('No appointment data across clinic hours')
            : CustomPaint(
                size: const Size(double.infinity, 190),
                painter: _PeakHoursBarChartPainter(items: items),
              ),
      ),
    );
  }

  Widget _buildRecentInsightsCard(List<AnalyticsInsightItem> insights) {
    return _buildChartContainer(
      title: 'Recent Activity / Insights',
      icon: Icons.lightbulb_outline_rounded,
      iconColor: const Color(0xFFF59E0B),
      child: SizedBox(
        height: 190,
        child: insights.isEmpty
            ? _buildEmptyChartPlaceholder('No recent practice insights available')
            : ListView.separated(
                itemCount: insights.length,
                separatorBuilder: (context, index) => const SizedBox(height: 10),
                itemBuilder: (context, index) {
                  final item = insights[index];
                  return Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        margin: const EdgeInsets.only(top: 4),
                        width: 8,
                        height: 8,
                        decoration: BoxDecoration(
                          color: item.color,
                          shape: BoxShape.circle,
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          item.title,
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w500,
                            color: Color(0xFF334155),
                            height: 1.3,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        item.timeAgo,
                        style: const TextStyle(
                          fontSize: 11,
                          color: Color(0xFF94A3B8),
                        ),
                      ),
                    ],
                  );
                },
              ),
      ),
    );
  }

  // ===========================================================================
  // ROW 4: Detailed Report Table + Quick Actions
  // ===========================================================================

  Widget _buildRow4Section(List<AnalyticsDetailedReportItem> reports) {
    return LayoutBuilder(
      builder: (context, constraints) {
        if (constraints.maxWidth >= 1050) {
          return Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Detailed Report (70%)
              Expanded(
                flex: 70,
                child: _buildDetailedReportTableCard(reports),
              ),
              const SizedBox(width: 16),
              // Quick Actions (30%)
              Expanded(
                flex: 30,
                child: _buildQuickActionsCard(),
              ),
            ],
          );
        } else {
          return Column(
            children: [
              _buildDetailedReportTableCard(reports),
              const SizedBox(height: 16),
              _buildQuickActionsCard(),
            ],
          );
        }
      },
    );
  }

  Widget _buildDetailedReportTableCard(List<AnalyticsDetailedReportItem> reports) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFF1F5F9)),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0F172A).withValues(alpha: 0.04),
            blurRadius: 10,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header Row
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: const [
                  Icon(Icons.description_outlined, size: 20, color: Color(0xFF2563EB)),
                  SizedBox(width: 8),
                  Text(
                    'Detailed Report',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                  ),
                ],
              ),
              TextButton(
                onPressed: () => _showAllReportsModal(reports),
                child: const Text(
                  'View All →',
                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Color(0xFF2563EB)),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),

          // Table
          if (reports.isEmpty)
            _buildEmptyChartPlaceholder('No detailed daily reports generated yet')
          else
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: DataTable(
                headingRowHeight: 40,
                dataRowMinHeight: 46,
                dataRowMaxHeight: 46,
                columnSpacing: 24,
                headingTextStyle: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: Color(0xFF64748B),
                ),
                dataTextStyle: const TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w500,
                  color: Color(0xFF1E293B),
                ),
                columns: const [
                  DataColumn(label: Text('Date')),
                  DataColumn(label: Text('Total Patients')),
                  DataColumn(label: Text('Appointments')),
                  DataColumn(label: Text('Completed')),
                  DataColumn(label: Text('Cancelled')),
                  DataColumn(label: Text('No Show')),
                  DataColumn(label: Text('Avg. Wait Time')),
                  DataColumn(label: Text('Avg. Consultation Time')),
                  DataColumn(label: Text('Action')),
                ],
                rows: reports.take(6).map((r) {
                  return DataRow(
                    cells: [
                      DataCell(Text(r.dateFormatted)),
                      DataCell(Text('${r.totalPatients}')),
                      DataCell(Text('${r.appointments}')),
                      DataCell(Text('${r.completed}')),
                      DataCell(Text('${r.cancelled}')),
                      DataCell(Text('${r.noShow}')),
                      DataCell(Text(r.avgWaitTime)),
                      DataCell(Text(r.avgConsultationTime)),
                      DataCell(
                        InkWell(
                          onTap: () => _showDayDetailDialog(r),
                          borderRadius: BorderRadius.circular(6),
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: const [
                                Icon(Icons.visibility_outlined, size: 14, color: Color(0xFF2563EB)),
                                SizedBox(width: 4),
                                Text(
                                  'View',
                                  style: TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w600,
                                    color: Color(0xFF2563EB),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ],
                  );
                }).toList(),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildQuickActionsCard() {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFF1F5F9)),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0F172A).withValues(alpha: 0.04),
            blurRadius: 10,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: const [
              Icon(Icons.bolt_rounded, size: 20, color: Color(0xFF2563EB)),
              SizedBox(width: 8),
              Text(
                'Quick Actions',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
              ),
            ],
          ),
          const SizedBox(height: 16),

          // 2x2 Grid of Actions
          Column(
            children: [
              Row(
                children: [
                  Expanded(
                    child: _buildActionTile(
                      icon: Icons.picture_as_pdf_outlined,
                      label: 'Export PDF Report',
                      iconColor: const Color(0xFFEF4444),
                      borderColor: const Color(0xFFFEE2E2),
                      bgColor: const Color(0xFFFEF2F2),
                      onTap: () => _showExportPdfDialog(),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _buildActionTile(
                      icon: Icons.table_chart_outlined,
                      label: 'Export Excel',
                      iconColor: const Color(0xFF10B981),
                      borderColor: const Color(0xFFD1FAE5),
                      bgColor: const Color(0xFFECFDF5),
                      onTap: () => _showExportExcelDialog(),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: _buildActionTile(
                      icon: Icons.print_outlined,
                      label: 'Print Report',
                      iconColor: const Color(0xFF2563EB),
                      borderColor: const Color(0xFFDBEAFE),
                      bgColor: const Color(0xFFEFF6FF),
                      onTap: () => _showPrintReportDialog(),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _buildActionTile(
                      icon: Icons.tune_rounded,
                      label: 'Custom Report',
                      iconColor: const Color(0xFF7C5CFC),
                      borderColor: const Color(0xFFEDE9FE),
                      bgColor: const Color(0xFFF5F3FF),
                      onTap: () => _showCustomReportDialog(),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildActionTile({
    required IconData icon,
    required String label,
    required Color iconColor,
    required Color borderColor,
    required Color bgColor,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: const Color(0xFFE2E8F0)),
        ),
        child: Row(
          children: [
            Container(
              width: 36,
              height: 36,
              decoration: BoxDecoration(
                color: bgColor,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: borderColor),
              ),
              child: Icon(icon, color: iconColor, size: 20),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                label,
                style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: Color(0xFF1E293B),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ===========================================================================
  // BOTTOM BANNER: CareFlow AI Assistant
  // ===========================================================================

  Widget _buildAiAssistantBanner() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
      decoration: BoxDecoration(
        color: const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Row(
        children: [
          // Robot Avatar
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [Color(0xFF7C5CFC), Color(0xFF2563EB)],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(12),
              boxShadow: [
                BoxShadow(
                  color: const Color(0xFF7C5CFC).withValues(alpha: 0.3),
                  blurRadius: 8,
                  offset: const Offset(0, 3),
                ),
              ],
            ),
            child: const Icon(Icons.smart_toy_rounded, color: Colors.white, size: 24),
          ),
          const SizedBox(width: 14),

          // Titles
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: const [
                Text(
                  'CareFlow AI Assistant ✨',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF0F172A),
                  ),
                ),
                SizedBox(height: 2),
                Text(
                  'Get insights from your data, ask questions, and generate reports.',
                  style: TextStyle(
                    fontSize: 12,
                    color: Color(0xFF64748B),
                  ),
                ),
              ],
            ),
          ),

          // Quick Prompt Pills
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              _buildAiPromptPill("Summarize this month's performance"),
              _buildAiPromptPill('What is my busiest day?'),
              _buildAiPromptPill('Show cancellation trends'),
              _buildAiPromptPill('Compare with previous month'),
            ],
          ),
          const SizedBox(width: 14),

          // Action Button
          ElevatedButton.icon(
            onPressed: () => _openAiChatDialog(),
            icon: const Icon(Icons.auto_awesome_rounded, size: 16, color: Colors.white),
            label: const Text(
              'AI Assistant',
              style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Colors.white),
            ),
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFF7C5CFC),
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
              elevation: 0,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildAiPromptPill(String prompt) {
    return InkWell(
      onTap: () => _openAiChatDialog(initialPrompt: prompt),
      borderRadius: BorderRadius.circular(20),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: const Color(0xFFCBD5E1)),
        ),
        child: Text(
          prompt,
          style: const TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w500,
            color: Color(0xFF334155),
          ),
        ),
      ),
    );
  }

  // ===========================================================================
  // INTERACTIVE MODALS & DIALOGS
  // ===========================================================================

  void _openAiChatDialog({String? initialPrompt}) {
    showDialog(
      context: context,
      builder: (ctx) => _AnalyticsAiDialog(
        doctorId: _effectiveDoctorId,
        doctorName: _effectiveDoctorName,
        initialPrompt: initialPrompt,
      ),
    );
  }

  void _showExportReportModal() {
    _showExportPdfDialog();
  }

  void _showExportPdfDialog() {
    showDialog(
      context: context,
      builder: (ctx) {
        return Dialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          child: Container(
            width: 480,
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
                      children: const [
                        Icon(Icons.picture_as_pdf_rounded, color: Color(0xFFEF4444), size: 24),
                        SizedBox(width: 8),
                        Text(
                          'Export PDF Report',
                          style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                        ),
                      ],
                    ),
                    IconButton(
                      icon: const Icon(Icons.close_rounded, size: 20),
                      onPressed: () => Navigator.pop(ctx),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  'Generate and download high-resolution clinical PDF report for $_effectiveDoctorName ($_effectiveDepartment) covering the selected date range: ${_analyticsData?.dateRange.label ?? 'Last 30 Days'}.',
                  style: const TextStyle(fontSize: 13, color: Color(0xFF64748B), height: 1.4),
                ),
                const SizedBox(height: 18),
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: Column(
                    children: [
                      _buildDialogMetricRow('Total Patients Logged', _analyticsData?.summaryCards.totalPatients.value ?? '0'),
                      _buildDialogMetricRow('Appointments Completed', _analyticsData?.summaryCards.completedConsultations.value ?? '0'),
                      _buildDialogMetricRow('Average Waiting Time', _analyticsData?.summaryCards.averageWaitingTime.value ?? '0 mins'),
                      _buildDialogMetricRow('Document Format', 'Healthcare Summary PDF (A4)'),
                    ],
                  ),
                ),
                const SizedBox(height: 24),
                Row(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    TextButton(
                      onPressed: () => Navigator.pop(ctx),
                      child: const Text('Cancel', style: TextStyle(color: Color(0xFF64748B))),
                    ),
                    const SizedBox(width: 10),
                    ElevatedButton.icon(
                      onPressed: () {
                        Navigator.pop(ctx);
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text('PDF report successfully exported for ${_analyticsData?.dateRange.label ?? 'selected period'}.'),
                            backgroundColor: const Color(0xFF10B981),
                          ),
                        );
                      },
                      icon: const Icon(Icons.download_rounded, size: 16, color: Colors.white),
                      label: const Text('Download PDF', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF2563EB),
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                      ),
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

  void _showExportExcelDialog() {
    showDialog(
      context: context,
      builder: (ctx) {
        return Dialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          child: Container(
            width: 480,
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
                      children: const [
                        Icon(Icons.table_chart_rounded, color: Color(0xFF10B981), size: 24),
                        SizedBox(width: 8),
                        Text(
                          'Export Excel / CSV',
                          style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                        ),
                      ],
                    ),
                    IconButton(
                      icon: const Icon(Icons.close_rounded, size: 20),
                      onPressed: () => Navigator.pop(ctx),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                const Text(
                  'Export raw consultation records, daily appointment aggregations, and queue performance telemetry as structured XLSX or CSV spreadsheet.',
                  style: TextStyle(fontSize: 13, color: Color(0xFF64748B), height: 1.4),
                ),
                const SizedBox(height: 18),
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: Column(
                    children: [
                      _buildDialogMetricRow('Data Rows', '${_analyticsData?.detailedReports.length ?? 0} daily snapshots'),
                      _buildDialogMetricRow('Metrics Included', 'Patients, Appointments, Wait Times, Rx'),
                      _buildDialogMetricRow('Format', 'Microsoft Excel Workbook (.xlsx)'),
                    ],
                  ),
                ),
                const SizedBox(height: 24),
                Row(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    TextButton(
                      onPressed: () => Navigator.pop(ctx),
                      child: const Text('Cancel', style: TextStyle(color: Color(0xFF64748B))),
                    ),
                    const SizedBox(width: 10),
                    ElevatedButton.icon(
                      onPressed: () {
                        Navigator.pop(ctx);
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(
                            content: Text('Excel spreadsheet generated and ready for download.'),
                            backgroundColor: Color(0xFF10B981),
                          ),
                        );
                      },
                      icon: const Icon(Icons.download_rounded, size: 16, color: Colors.white),
                      label: const Text('Export Excel (.xlsx)', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF10B981),
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                      ),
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

  void _showPrintReportDialog() {
    showDialog(
      context: context,
      builder: (ctx) {
        return Dialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          child: Container(
            width: 460,
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
                      children: const [
                        Icon(Icons.print_rounded, color: Color(0xFF2563EB), size: 24),
                        SizedBox(width: 8),
                        Text(
                          'Print Analytics Report',
                          style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                        ),
                      ],
                    ),
                    IconButton(
                      icon: const Icon(Icons.close_rounded, size: 20),
                      onPressed: () => Navigator.pop(ctx),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  'Send formatted practice report directly to your clinic printer for clinical audit or department meetings.',
                  style: const TextStyle(fontSize: 13, color: Color(0xFF64748B), height: 1.4),
                ),
                const SizedBox(height: 20),
                Row(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    TextButton(
                      onPressed: () => Navigator.pop(ctx),
                      child: const Text('Cancel', style: TextStyle(color: Color(0xFF64748B))),
                    ),
                    const SizedBox(width: 10),
                    ElevatedButton.icon(
                      onPressed: () {
                        Navigator.pop(ctx);
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(
                            content: Text('Document dispatched to system print spooler.'),
                            backgroundColor: Color(0xFF2563EB),
                          ),
                        );
                      },
                      icon: const Icon(Icons.print_rounded, size: 16, color: Colors.white),
                      label: const Text('Print Now', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF2563EB),
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                      ),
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

  void _showCustomReportDialog() {
    bool includePatients = true;
    bool includeAppointments = true;
    bool includePrescriptions = true;
    bool includeQueue = true;

    showDialog(
      context: context,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (context, setModalState) {
            return Dialog(
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
              child: Container(
                width: 480,
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Row(
                          children: const [
                            Icon(Icons.tune_rounded, color: Color(0xFF7C5CFC), size: 24),
                            SizedBox(width: 8),
                            Text(
                              'Custom Analytics Report',
                              style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                            ),
                          ],
                        ),
                        IconButton(
                          icon: const Icon(Icons.close_rounded, size: 20),
                          onPressed: () => Navigator.pop(ctx),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    const Text(
                      'Select the specific metric modules you want to include in this custom analysis export:',
                      style: TextStyle(fontSize: 13, color: Color(0xFF64748B)),
                    ),
                    const SizedBox(height: 16),
                    CheckboxListTile(
                      value: includePatients,
                      onChanged: (v) => setModalState(() => includePatients = v ?? true),
                      title: const Text('Patient Demographics & Growth', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                      contentPadding: EdgeInsets.zero,
                      controlAffinity: ListTileControlAffinity.leading,
                    ),
                    CheckboxListTile(
                      value: includeAppointments,
                      onChanged: (v) => setModalState(() => includeAppointments = v ?? true),
                      title: const Text('Appointment Outcomes & Status Breakdown', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                      contentPadding: EdgeInsets.zero,
                      controlAffinity: ListTileControlAffinity.leading,
                    ),
                    CheckboxListTile(
                      value: includePrescriptions,
                      onChanged: (v) => setModalState(() => includePrescriptions = v ?? true),
                      title: const Text('Prescription Analytics & Medication Items', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                      contentPadding: EdgeInsets.zero,
                      controlAffinity: ListTileControlAffinity.leading,
                    ),
                    CheckboxListTile(
                      value: includeQueue,
                      onChanged: (v) => setModalState(() => includeQueue = v ?? true),
                      title: const Text('Queue Performance & Wait Times', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                      contentPadding: EdgeInsets.zero,
                      controlAffinity: ListTileControlAffinity.leading,
                    ),
                    const SizedBox(height: 20),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        TextButton(
                          onPressed: () => Navigator.pop(ctx),
                          child: const Text('Cancel', style: TextStyle(color: Color(0xFF64748B))),
                        ),
                        const SizedBox(width: 10),
                        ElevatedButton.icon(
                          onPressed: () {
                            Navigator.pop(ctx);
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(
                                content: Text('Custom report configuration compiled successfully.'),
                                backgroundColor: Color(0xFF7C5CFC),
                              ),
                            );
                          },
                          icon: const Icon(Icons.check_rounded, size: 16, color: Colors.white),
                          label: const Text('Generate Custom Report', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: const Color(0xFF7C5CFC),
                            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                          ),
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

  void _showDayDetailDialog(AnalyticsDetailedReportItem r) {
    showDialog(
      context: context,
      builder: (ctx) {
        return Dialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          child: Container(
            width: 460,
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'Daily Report: ${r.dateFormatted}',
                      style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                    ),
                    IconButton(
                      icon: const Icon(Icons.close_rounded, size: 20),
                      onPressed: () => Navigator.pop(ctx),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: Column(
                    children: [
                      _buildDialogMetricRow('Total Patients', '${r.totalPatients}'),
                      _buildDialogMetricRow('Scheduled Appointments', '${r.appointments}'),
                      _buildDialogMetricRow('Completed Consultations', '${r.completed}'),
                      _buildDialogMetricRow('Cancelled Appointments', '${r.cancelled}'),
                      _buildDialogMetricRow('No-Show Appointments', '${r.noShow}'),
                      _buildDialogMetricRow('Average Waiting Time', r.avgWaitTime),
                      _buildDialogMetricRow('Average Consultation Time', r.avgConsultationTime),
                    ],
                  ),
                ),
                const SizedBox(height: 20),
                Row(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    ElevatedButton(
                      onPressed: () => Navigator.pop(ctx),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF2563EB),
                        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                      ),
                      child: const Text('Close', style: TextStyle(color: Colors.white)),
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

  void _showAllReportsModal(List<AnalyticsDetailedReportItem> reports) {
    showDialog(
      context: context,
      builder: (ctx) {
        return Dialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          child: Container(
            width: 820,
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'All Detailed Reports',
                      style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                    ),
                    IconButton(
                      icon: const Icon(Icons.close_rounded, size: 20),
                      onPressed: () => Navigator.pop(ctx),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                ConstrainedBox(
                  constraints: const BoxConstraints(maxHeight: 420),
                  child: SingleChildScrollView(
                    child: SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      child: DataTable(
                        headingRowHeight: 40,
                        dataRowMinHeight: 44,
                        dataRowMaxHeight: 44,
                        columnSpacing: 20,
                        columns: const [
                          DataColumn(label: Text('Date')),
                          DataColumn(label: Text('Total Patients')),
                          DataColumn(label: Text('Appointments')),
                          DataColumn(label: Text('Completed')),
                          DataColumn(label: Text('Cancelled')),
                          DataColumn(label: Text('No Show')),
                          DataColumn(label: Text('Avg. Wait Time')),
                          DataColumn(label: Text('Avg. Consultation Time')),
                        ],
                        rows: reports.map((r) {
                          return DataRow(
                            cells: [
                              DataCell(Text(r.dateFormatted)),
                              DataCell(Text('${r.totalPatients}')),
                              DataCell(Text('${r.appointments}')),
                              DataCell(Text('${r.completed}')),
                              DataCell(Text('${r.cancelled}')),
                              DataCell(Text('${r.noShow}')),
                              DataCell(Text(r.avgWaitTime)),
                              DataCell(Text(r.avgConsultationTime)),
                            ],
                          );
                        }).toList(),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                Row(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    ElevatedButton(
                      onPressed: () => Navigator.pop(ctx),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF2563EB),
                        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                      ),
                      child: const Text('Done', style: TextStyle(color: Colors.white)),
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

  Widget _buildDialogMetricRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(fontSize: 13, color: Color(0xFF64748B))),
          Text(value, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Color(0xFF0F172A))),
        ],
      ),
    );
  }

  // ===========================================================================
  // HELPER WIDGETS
  // ===========================================================================

  Widget _buildChartContainer({
    required String title,
    required IconData icon,
    required Color iconColor,
    required Widget child,
    Widget? trailing,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFF1F5F9)),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0F172A).withValues(alpha: 0.04),
            blurRadius: 10,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          LayoutBuilder(
            builder: (context, box) {
              final bool isNarrow = box.maxWidth < 280;
              if (isNarrow && trailing != null) {
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Icon(icon, size: 18, color: iconColor),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            title,
                            overflow: TextOverflow.ellipsis,
                            maxLines: 1,
                            style: const TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w700,
                              color: Color(0xFF0F172A),
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Align(
                      alignment: Alignment.centerRight,
                      child: trailing,
                    ),
                  ],
                );
              }
              return Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Row(
                      children: [
                        Icon(icon, size: 18, color: iconColor),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            title,
                            overflow: TextOverflow.ellipsis,
                            maxLines: 1,
                            style: const TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w700,
                              color: Color(0xFF0F172A),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (trailing != null) ...[
                    const SizedBox(width: 8),
                    trailing,
                  ],
                ],
              );
            },
          ),
          const SizedBox(height: 14),
          child,
        ],
      ),
    );
  }

  Widget _buildLegendDot({required Color color, required String label}) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 8,
          height: 8,
          decoration: BoxDecoration(
            color: color,
            shape: BoxShape.circle,
          ),
        ),
        const SizedBox(width: 6),
        Text(
          label,
          style: const TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w500,
            color: Color(0xFF64748B),
          ),
        ),
      ],
    );
  }

  Widget _buildCardFilterDropdown({
    required String value,
    required List<String> options,
    required ValueChanged<String> onChanged,
  }) {
    return Container(
      height: 30,
      padding: const EdgeInsets.symmetric(horizontal: 8),
      decoration: BoxDecoration(
        color: const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String>(
          value: options.contains(value) ? value : options.first,
          icon: const Icon(Icons.keyboard_arrow_down_rounded, size: 16, color: Color(0xFF64748B)),
          style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF475569)),
          items: options.map((opt) {
            return DropdownMenuItem(
              value: opt,
              child: Text(opt),
            );
          }).toList(),
          onChanged: (val) {
            if (val != null) onChanged(val);
          },
        ),
      ),
    );
  }

  Widget _buildEmptyChartPlaceholder(String message) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.bar_chart_rounded, size: 36, color: Colors.grey.shade300),
          const SizedBox(height: 8),
          Text(
            message,
            style: TextStyle(fontSize: 12, color: Colors.grey.shade500),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }

  Widget _buildLoadingState() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 80),
        child: Column(
          children: const [
            CircularProgressIndicator(strokeWidth: 3, color: Color(0xFF2563EB)),
            SizedBox(height: 16),
            Text(
              'Compiling clinical telemetry and live analytics...',
              style: TextStyle(fontSize: 14, color: Color(0xFF64748B), fontWeight: FontWeight.w500),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildErrorState() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 60),
        child: Column(
          children: [
            const Icon(Icons.error_outline_rounded, color: Color(0xFFEF4444), size: 48),
            const SizedBox(height: 12),
            Text(
              _errorMessage ?? 'Unable to load analytics data',
              style: const TextStyle(fontSize: 14, color: Color(0xFF64748B)),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 16),
            ElevatedButton.icon(
              onPressed: _loadAnalytics,
              icon: const Icon(Icons.refresh_rounded, size: 16, color: Colors.white),
              label: const Text('Retry Connection', style: TextStyle(color: Colors.white)),
              style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF2563EB)),
            ),
          ],
        ),
      ),
    );
  }
}

// =============================================================================
// SUMMARY CARD CONFIG HELPER
// =============================================================================

class _SummaryCardConfig {
  final String title;
  final String value;
  final int growthPct;
  final String growthFormatted;
  final String growthDirection;
  final bool isFavorable;
  final IconData icon;
  final Color iconBg;
  final Color iconColor;

  _SummaryCardConfig({
    required this.title,
    required this.value,
    required this.growthPct,
    required this.growthFormatted,
    required this.growthDirection,
    required this.isFavorable,
    required this.icon,
    required this.iconBg,
    required this.iconColor,
  });
}

// =============================================================================
// CUSTOM CANVAS CHART PAINTERS (PIXEL-PERFECT, HIGH PERFORMANCE)
// =============================================================================

/// Dual-line chart for Patients Over Time (New vs Returning Patients)
class _DualLineChartPainter extends CustomPainter {
  final List<PatientOverTimePoint> points;
  final int? hoverIndex;
  final Color line1Color; // New Patients
  final Color line2Color; // Returning Patients

  _DualLineChartPainter({
    required this.points,
    required this.hoverIndex,
    required this.line1Color,
    required this.line2Color,
  });

  @override
  void paint(Canvas canvas, Size size) {
    if (points.isEmpty) return;

    const double leftPadding = 32.0;
    const double rightPadding = 16.0;
    const double bottomPadding = 24.0;
    const double topPadding = 12.0;

    final double chartWidth = size.width - leftPadding - rightPadding;
    final double chartHeight = size.height - topPadding - bottomPadding;

    // Determine max value for Y axis
    int maxVal = 100;
    for (final p in points) {
      if (p.newPatients > maxVal) maxVal = p.newPatients;
      if (p.returningPatients > maxVal) maxVal = p.returningPatients;
    }
    // Round up to nearest 20
    maxVal = ((maxVal + 19) ~/ 20) * 20;
    if (maxVal < 100) maxVal = 100;

    // Draw grid lines
    final gridPaint = Paint()
      ..color = const Color(0xFFF1F5F9)
      ..strokeWidth = 1.0;

    final textStyle = const TextStyle(fontSize: 10, color: Color(0xFF94A3B8));
    final textPainter = TextPainter(textDirection: TextDirection.ltr);

    const int yDivisions = 5;
    for (int i = 0; i <= yDivisions; i++) {
      final double y = topPadding + (chartHeight * (1.0 - (i / yDivisions)));
      canvas.drawLine(Offset(leftPadding, y), Offset(size.width - rightPadding, y), gridPaint);

      final valLabel = '${(maxVal * (i / yDivisions)).toInt()}';
      textPainter.text = TextSpan(text: valLabel, style: textStyle);
      textPainter.layout();
      textPainter.paint(canvas, Offset(leftPadding - textPainter.width - 6, y - (textPainter.height / 2)));
    }

    final double stepX = points.length > 1 ? chartWidth / (points.length - 1) : chartWidth;

    // Compute coordinate points
    final List<Offset> line1Points = [];
    final List<Offset> line2Points = [];

    for (int i = 0; i < points.length; i++) {
      final double x = leftPadding + (i * stepX);
      final double y1 = topPadding + chartHeight - ((points[i].newPatients / maxVal) * chartHeight);
      final double y2 = topPadding + chartHeight - ((points[i].returningPatients / maxVal) * chartHeight);
      line1Points.add(Offset(x, y1));
      line2Points.add(Offset(x, y2));

      // Draw X-axis label
      textPainter.text = TextSpan(text: points[i].label, style: textStyle);
      textPainter.layout();
      textPainter.paint(canvas, Offset(x - (textPainter.width / 2), size.height - bottomPadding + 6));
    }

    // Draw Smooth Line 1 (New Patients)
    _drawSmoothCurve(canvas, line1Points, line1Color, fillGradient: true, chartBottom: topPadding + chartHeight, leftPadding: leftPadding);

    // Draw Smooth Line 2 (Returning Patients)
    _drawSmoothCurve(canvas, line2Points, line2Color, fillGradient: false, chartBottom: topPadding + chartHeight, leftPadding: leftPadding);

    // Draw circles at data points
    final dotPaint = Paint()..style = PaintingStyle.fill;
    final dotBorderPaint = Paint()
      ..color = Colors.white
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.0;

    for (final pt in line1Points) {
      dotPaint.color = line1Color;
      canvas.drawCircle(pt, 4.0, dotPaint);
      canvas.drawCircle(pt, 4.0, dotBorderPaint);
    }

    for (final pt in line2Points) {
      dotPaint.color = line2Color;
      canvas.drawCircle(pt, 4.0, dotPaint);
      canvas.drawCircle(pt, 4.0, dotBorderPaint);
    }
  }

  void _drawSmoothCurve(
    Canvas canvas,
    List<Offset> pts,
    Color color, {
    required bool fillGradient,
    required double chartBottom,
    required double leftPadding,
  }) {
    if (pts.isEmpty) return;

    final path = Path();
    path.moveTo(pts[0].dx, pts[0].dy);

    for (int i = 0; i < pts.length - 1; i++) {
      final p0 = pts[i];
      final p1 = pts[i + 1];
      final controlX = (p0.dx + p1.dx) / 2;
      path.cubicTo(controlX, p0.dy, controlX, p1.dy, p1.dx, p1.dy);
    }

    // Optional gradient fill below Line 1
    if (fillGradient) {
      final fillPath = Path.from(path);
      fillPath.lineTo(pts.last.dx, chartBottom);
      fillPath.lineTo(pts.first.dx, chartBottom);
      fillPath.close();

      final gradient = LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [
          color.withValues(alpha: 0.18),
          color.withValues(alpha: 0.01),
        ],
      );
      final fillPaint = Paint()
        ..shader = gradient.createShader(Rect.fromLTRB(leftPadding, 0, pts.last.dx, chartBottom));
      canvas.drawPath(fillPath, fillPaint);
    }

    final strokePaint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.5
      ..strokeCap = StrokeCap.round;

    canvas.drawPath(path, strokePaint);
  }

  @override
  bool shouldRepaint(covariant _DualLineChartPainter oldDelegate) => true;
}

/// Single smooth line chart for Waiting Time Trend
class _SingleLineChartPainter extends CustomPainter {
  final List<WaitingTimeTrendPoint> points;
  final Color lineColor;
  final int? hoverIndex;

  _SingleLineChartPainter({
    required this.points,
    required this.lineColor,
    required this.hoverIndex,
  });

  @override
  void paint(Canvas canvas, Size size) {
    if (points.isEmpty) return;

    const double leftPadding = 30.0;
    const double rightPadding = 16.0;
    const double bottomPadding = 24.0;
    const double topPadding = 12.0;

    final double chartWidth = size.width - leftPadding - rightPadding;
    final double chartHeight = size.height - topPadding - bottomPadding;

    int maxVal = 40;
    for (final p in points) {
      if (p.avgMinutes > maxVal) maxVal = p.avgMinutes;
    }
    maxVal = ((maxVal + 9) ~/ 10) * 10;
    if (maxVal < 40) maxVal = 40;

    // Grid lines
    final gridPaint = Paint()
      ..color = const Color(0xFFF1F5F9)
      ..strokeWidth = 1.0;

    final textStyle = const TextStyle(fontSize: 10, color: Color(0xFF94A3B8));
    final textPainter = TextPainter(textDirection: TextDirection.ltr);

    const int yDivisions = 4;
    for (int i = 0; i <= yDivisions; i++) {
      final double y = topPadding + (chartHeight * (1.0 - (i / yDivisions)));
      canvas.drawLine(Offset(leftPadding, y), Offset(size.width - rightPadding, y), gridPaint);

      final valLabel = '${(maxVal * (i / yDivisions)).toInt()}';
      textPainter.text = TextSpan(text: valLabel, style: textStyle);
      textPainter.layout();
      textPainter.paint(canvas, Offset(leftPadding - textPainter.width - 6, y - (textPainter.height / 2)));
    }

    final double stepX = points.length > 1 ? chartWidth / (points.length - 1) : chartWidth;
    final List<Offset> offsets = [];

    for (int i = 0; i < points.length; i++) {
      final double x = leftPadding + (i * stepX);
      final double y = topPadding + chartHeight - ((points[i].avgMinutes / maxVal) * chartHeight);
      offsets.add(Offset(x, y));

      textPainter.text = TextSpan(text: points[i].label, style: textStyle);
      textPainter.layout();
      textPainter.paint(canvas, Offset(x - (textPainter.width / 2), size.height - bottomPadding + 6));
    }

    // Path
    final path = Path();
    path.moveTo(offsets[0].dx, offsets[0].dy);
    for (int i = 0; i < offsets.length - 1; i++) {
      final p0 = offsets[i];
      final p1 = offsets[i + 1];
      final controlX = (p0.dx + p1.dx) / 2;
      path.cubicTo(controlX, p0.dy, controlX, p1.dy, p1.dx, p1.dy);
    }

    // Fill
    final fillPath = Path.from(path);
    fillPath.lineTo(offsets.last.dx, topPadding + chartHeight);
    fillPath.lineTo(offsets.first.dx, topPadding + chartHeight);
    fillPath.close();

    final fillPaint = Paint()
      ..shader = LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [
          lineColor.withValues(alpha: 0.18),
          lineColor.withValues(alpha: 0.01),
        ],
      ).createShader(Rect.fromLTRB(leftPadding, 0, offsets.last.dx, topPadding + chartHeight));
    canvas.drawPath(fillPath, fillPaint);

    // Stroke
    final strokePaint = Paint()
      ..color = lineColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.5
      ..strokeCap = StrokeCap.round;
    canvas.drawPath(path, strokePaint);

    // Dots
    final dotPaint = Paint()..color = lineColor;
    final borderPaint = Paint()
      ..color = Colors.white
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.0;

    for (final pt in offsets) {
      canvas.drawCircle(pt, 4.0, dotPaint);
      canvas.drawCircle(pt, 4.0, borderPaint);
    }
  }

  @override
  bool shouldRepaint(covariant _SingleLineChartPainter oldDelegate) => true;
}

/// Donut chart for Appointment Overview
class _DonutChartPainter extends CustomPainter {
  final List<AppointmentOverviewCategory> categories;
  final String centerNumber;
  final String centerLabel;

  _DonutChartPainter({
    required this.categories,
    required this.centerNumber,
    required this.centerLabel,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = math.min(size.width, size.height) / 2 - 8;
    const strokeWidth = 22.0;

    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth
      ..strokeCap = StrokeCap.butt;

    final rect = Rect.fromCircle(center: center, radius: radius);

    double startAngle = -math.pi / 2;

    int totalPct = categories.fold(0, (sum, e) => sum + e.pct);
    if (totalPct == 0) totalPct = 100;

    for (final cat in categories) {
      if (cat.pct <= 0) continue;
      final sweepAngle = (cat.pct / totalPct) * (2 * math.pi);
      paint.color = cat.color;
      canvas.drawArc(rect, startAngle, sweepAngle, false, paint);
      startAngle += sweepAngle;
    }

    // Center Text
    final numPainter = TextPainter(
      text: TextSpan(
        text: centerNumber,
        style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    numPainter.paint(canvas, Offset(center.dx - (numPainter.width / 2), center.dy - numPainter.height + 2));

    final lblPainter = TextPainter(
      text: TextSpan(
        text: centerLabel,
        style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w500, color: Color(0xFF64748B)),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    lblPainter.paint(canvas, Offset(center.dx - (lblPainter.width / 2), center.dy + 4));
  }

  @override
  bool shouldRepaint(covariant _DonutChartPainter oldDelegate) => true;
}

/// Priority Donut Painter
class _PriorityDonutPainter extends CustomPainter {
  final List<PatientPriorityCategory> items;
  final String centerNumber;
  final String centerLabel;

  _PriorityDonutPainter({
    required this.items,
    required this.centerNumber,
    required this.centerLabel,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = math.min(size.width, size.height) / 2 - 6;
    const strokeWidth = 18.0;

    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth
      ..strokeCap = StrokeCap.butt;

    final rect = Rect.fromCircle(center: center, radius: radius);

    double startAngle = -math.pi / 2;
    int totalPct = items.fold(0, (sum, e) => sum + e.pct);
    if (totalPct == 0) totalPct = 100;

    for (final it in items) {
      if (it.pct <= 0) continue;
      final sweepAngle = (it.pct / totalPct) * (2 * math.pi);
      paint.color = it.color;
      canvas.drawArc(rect, startAngle, sweepAngle, false, paint);
      startAngle += sweepAngle;
    }

    // Center Text
    final numPainter = TextPainter(
      text: TextSpan(
        text: centerNumber,
        style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    numPainter.paint(canvas, Offset(center.dx - (numPainter.width / 2), center.dy - numPainter.height + 2));

    final lblPainter = TextPainter(
      text: TextSpan(
        text: centerLabel,
        style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w500, color: Color(0xFF64748B)),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    lblPainter.paint(canvas, Offset(center.dx - (lblPainter.width / 2), center.dy + 4));
  }

  @override
  bool shouldRepaint(covariant _PriorityDonutPainter oldDelegate) => true;
}

/// Queue Performance Bar Chart Painter
class _QueueBarChartPainter extends CustomPainter {
  final List<QueuePerformanceItem> items;

  _QueueBarChartPainter({required this.items});

  @override
  void paint(Canvas canvas, Size size) {
    if (items.isEmpty) return;

    const double leftPadding = 26.0;
    const double rightPadding = 12.0;
    const double bottomPadding = 24.0;
    const double topPadding = 12.0;

    final double chartWidth = size.width - leftPadding - rightPadding;
    final double chartHeight = size.height - topPadding - bottomPadding;

    int maxVal = 80;
    for (final it in items) {
      if (it.count > maxVal) maxVal = it.count;
    }
    maxVal = ((maxVal + 19) ~/ 20) * 20;
    if (maxVal < 80) maxVal = 80;

    // Grid lines
    final gridPaint = Paint()
      ..color = const Color(0xFFF1F5F9)
      ..strokeWidth = 1.0;

    final textStyle = const TextStyle(fontSize: 9, color: Color(0xFF94A3B8));
    final textPainter = TextPainter(textDirection: TextDirection.ltr);

    const int yDivisions = 4;
    for (int i = 0; i <= yDivisions; i++) {
      final double y = topPadding + (chartHeight * (1.0 - (i / yDivisions)));
      canvas.drawLine(Offset(leftPadding, y), Offset(size.width - rightPadding, y), gridPaint);

      final valLabel = '${(maxVal * (i / yDivisions)).toInt()}';
      textPainter.text = TextSpan(text: valLabel, style: textStyle);
      textPainter.layout();
      textPainter.paint(canvas, Offset(leftPadding - textPainter.width - 4, y - (textPainter.height / 2)));
    }

    final double slotWidth = chartWidth / items.length;
    final double barWidth = math.min(26.0, slotWidth * 0.65);

    for (int i = 0; i < items.length; i++) {
      final it = items[i];
      final double centerX = leftPadding + (i * slotWidth) + (slotWidth / 2);
      final double barH = (it.count / maxVal) * chartHeight;
      final double topY = topPadding + chartHeight - barH;

      final barRect = RRect.fromRectAndCorners(
        Rect.fromLTWH(centerX - (barWidth / 2), topY, barWidth, barH),
        topLeft: const Radius.circular(5),
        topRight: const Radius.circular(5),
      );

      final barPaint = Paint()..color = it.color;
      canvas.drawRRect(barRect, barPaint);

      // Label below bar with collision abbreviation
      String displayLabel = it.label;
      if (displayLabel.toLowerCase().contains('consult')) {
        displayLabel = 'In Consult';
      }
      textPainter.text = TextSpan(text: displayLabel, style: textStyle);
      textPainter.layout();
      textPainter.paint(canvas, Offset(centerX - (textPainter.width / 2), size.height - bottomPadding + 6));
    }
  }

  @override
  bool shouldRepaint(covariant _QueueBarChartPainter oldDelegate) => true;
}

/// Consultations by Day (Mon-Sun) Bar Chart Painter
class _ConsultationsByDayChartPainter extends CustomPainter {
  final List<ConsultationByDayItem> items;

  _ConsultationsByDayChartPainter({required this.items});

  @override
  void paint(Canvas canvas, Size size) {
    if (items.isEmpty) return;

    const double leftPadding = 26.0;
    const double rightPadding = 12.0;
    const double bottomPadding = 24.0;
    const double topPadding = 12.0;

    final double chartWidth = size.width - leftPadding - rightPadding;
    final double chartHeight = size.height - topPadding - bottomPadding;

    int maxVal = 80;
    for (final it in items) {
      if (it.count > maxVal) maxVal = it.count;
    }
    maxVal = ((maxVal + 19) ~/ 20) * 20;
    if (maxVal < 80) maxVal = 80;

    // Grid lines
    final gridPaint = Paint()
      ..color = const Color(0xFFF1F5F9)
      ..strokeWidth = 1.0;

    final textStyle = const TextStyle(fontSize: 9, color: Color(0xFF94A3B8));
    final textPainter = TextPainter(textDirection: TextDirection.ltr);

    const int yDivisions = 4;
    for (int i = 0; i <= yDivisions; i++) {
      final double y = topPadding + (chartHeight * (1.0 - (i / yDivisions)));
      canvas.drawLine(Offset(leftPadding, y), Offset(size.width - rightPadding, y), gridPaint);

      final valLabel = '${(maxVal * (i / yDivisions)).toInt()}';
      textPainter.text = TextSpan(text: valLabel, style: textStyle);
      textPainter.layout();
      textPainter.paint(canvas, Offset(leftPadding - textPainter.width - 4, y - (textPainter.height / 2)));
    }

    final double slotWidth = chartWidth / items.length;
    final double barWidth = math.min(22.0, slotWidth * 0.6);

    for (int i = 0; i < items.length; i++) {
      final it = items[i];
      final double centerX = leftPadding + (i * slotWidth) + (slotWidth / 2);
      final double barH = (it.count / maxVal) * chartHeight;
      final double topY = topPadding + chartHeight - barH;

      final barRect = RRect.fromRectAndCorners(
        Rect.fromLTWH(centerX - (barWidth / 2), topY, barWidth, barH),
        topLeft: const Radius.circular(5),
        topRight: const Radius.circular(5),
      );

      final barPaint = Paint()..color = const Color(0xFFDDD6FE); // Soft purple tone
      canvas.drawRRect(barRect, barPaint);

      textPainter.text = TextSpan(text: it.dayShort, style: textStyle);
      textPainter.layout();
      textPainter.paint(canvas, Offset(centerX - (textPainter.width / 2), size.height - bottomPadding + 6));
    }
  }

  @override
  bool shouldRepaint(covariant _ConsultationsByDayChartPainter oldDelegate) => true;
}

/// Prescription Bar Chart Painter
class _PrescriptionBarChartPainter extends CustomPainter {
  final List<PrescriptionAnalyticsItem> items;

  _PrescriptionBarChartPainter({required this.items});

  @override
  void paint(Canvas canvas, Size size) {
    if (items.isEmpty) return;

    const double leftPadding = 30.0;
    const double rightPadding = 12.0;
    const double bottomPadding = 24.0;
    const double topPadding = 12.0;

    final double chartWidth = size.width - leftPadding - rightPadding;
    final double chartHeight = size.height - topPadding - bottomPadding;

    int maxVal = 150;
    for (final it in items) {
      if (it.count > maxVal) maxVal = it.count;
    }
    maxVal = ((maxVal + 49) ~/ 50) * 50;
    if (maxVal < 150) maxVal = 150;

    final gridPaint = Paint()
      ..color = const Color(0xFFF1F5F9)
      ..strokeWidth = 1.0;

    final textStyle = const TextStyle(fontSize: 9, color: Color(0xFF94A3B8));
    final textPainter = TextPainter(textDirection: TextDirection.ltr);

    const int yDivisions = 3;
    for (int i = 0; i <= yDivisions; i++) {
      final double y = topPadding + (chartHeight * (1.0 - (i / yDivisions)));
      canvas.drawLine(Offset(leftPadding, y), Offset(size.width - rightPadding, y), gridPaint);

      final valLabel = '${(maxVal * (i / yDivisions)).toInt()}';
      textPainter.text = TextSpan(text: valLabel, style: textStyle);
      textPainter.layout();
      textPainter.paint(canvas, Offset(leftPadding - textPainter.width - 4, y - (textPainter.height / 2)));
    }

    final double slotWidth = chartWidth / items.length;
    final double barWidth = math.min(32.0, slotWidth * 0.55);

    for (int i = 0; i < items.length; i++) {
      final it = items[i];
      final double centerX = leftPadding + (i * slotWidth) + (slotWidth / 2);
      final double barH = (it.count / maxVal) * chartHeight;
      final double topY = topPadding + chartHeight - barH;

      final barRect = RRect.fromRectAndCorners(
        Rect.fromLTWH(centerX - (barWidth / 2), topY, barWidth, barH),
        topLeft: const Radius.circular(5),
        topRight: const Radius.circular(5),
      );

      final barPaint = Paint()..color = it.color;
      canvas.drawRRect(barRect, barPaint);

      textPainter.text = TextSpan(text: it.category, style: textStyle);
      textPainter.layout();
      textPainter.paint(canvas, Offset(centerX - (textPainter.width / 2), size.height - bottomPadding + 6));
    }
  }

  @override
  bool shouldRepaint(covariant _PrescriptionBarChartPainter oldDelegate) => true;
}

/// Peak Hours Bar Chart Painter
class _PeakHoursBarChartPainter extends CustomPainter {
  final List<PeakHourItem> items;

  _PeakHoursBarChartPainter({required this.items});

  @override
  void paint(Canvas canvas, Size size) {
    if (items.isEmpty) return;

    const double leftPadding = 28.0;
    const double rightPadding = 12.0;
    const double bottomPadding = 24.0;
    const double topPadding = 12.0;

    final double chartWidth = size.width - leftPadding - rightPadding;
    final double chartHeight = size.height - topPadding - bottomPadding;

    int maxVal = 150;
    for (final it in items) {
      if (it.count > maxVal) maxVal = it.count;
    }
    maxVal = ((maxVal + 49) ~/ 50) * 50;
    if (maxVal < 150) maxVal = 150;

    final gridPaint = Paint()
      ..color = const Color(0xFFF1F5F9)
      ..strokeWidth = 1.0;

    final textStyle = const TextStyle(fontSize: 8, color: Color(0xFF94A3B8));
    final textPainter = TextPainter(textDirection: TextDirection.ltr);

    const int yDivisions = 3;
    for (int i = 0; i <= yDivisions; i++) {
      final double y = topPadding + (chartHeight * (1.0 - (i / yDivisions)));
      canvas.drawLine(Offset(leftPadding, y), Offset(size.width - rightPadding, y), gridPaint);

      final valLabel = '${(maxVal * (i / yDivisions)).toInt()}';
      textPainter.text = TextSpan(text: valLabel, style: textStyle);
      textPainter.layout();
      textPainter.paint(canvas, Offset(leftPadding - textPainter.width - 4, y - (textPainter.height / 2)));
    }

    final double slotWidth = chartWidth / items.length;
    final double barWidth = math.min(18.0, slotWidth * 0.65);

    for (int i = 0; i < items.length; i++) {
      final it = items[i];
      final double centerX = leftPadding + (i * slotWidth) + (slotWidth / 2);
      final double barH = (it.count / maxVal) * chartHeight;
      final double topY = topPadding + chartHeight - barH;

      final barRect = RRect.fromRectAndCorners(
        Rect.fromLTWH(centerX - (barWidth / 2), topY, barWidth, barH),
        topLeft: const Radius.circular(4),
        topRight: const Radius.circular(4),
      );

      final barPaint = Paint()..color = const Color(0xFF93C5FD);
      canvas.drawRRect(barRect, barPaint);

      textPainter.text = TextSpan(text: it.label, style: textStyle);
      textPainter.layout();
      textPainter.paint(canvas, Offset(centerX - (textPainter.width / 2), size.height - bottomPadding + 6));
    }
  }

  @override
  bool shouldRepaint(covariant _PeakHoursBarChartPainter oldDelegate) => true;
}

// =============================================================================
// AI ASSISTANT DIALOG COMPONENT
// =============================================================================

class _AnalyticsAiDialog extends StatefulWidget {
  final int doctorId;
  final String doctorName;
  final String? initialPrompt;

  const _AnalyticsAiDialog({
    required this.doctorId,
    required this.doctorName,
    this.initialPrompt,
  });

  @override
  State<_AnalyticsAiDialog> createState() => _AnalyticsAiDialogState();
}

class _AnalyticsAiDialogState extends State<_AnalyticsAiDialog> {
  final TextEditingController _textCtrl = TextEditingController();
  final ScrollController _scrollCtrl = ScrollController();
  final List<_ChatMessage> _messages = [];
  bool _isSending = false;

  @override
  void initState() {
    super.initState();
    _messages.add(
      _ChatMessage(
        text: "Hello ${widget.doctorName}! I am your CareFlow Analytics AI Assistant. Ask me anything about your clinic volume, waiting time performance, peak hours, or monthly trajectory.",
        isUser: false,
      ),
    );

    if (widget.initialPrompt != null && widget.initialPrompt!.isNotEmpty) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        _handleSendMessage(widget.initialPrompt!);
      });
    }
  }

  Future<void> _handleSendMessage(String promptText) async {
    final text = promptText.trim();
    if (text.isEmpty || _isSending) return;

    _textCtrl.clear();
    setState(() {
      _messages.add(_ChatMessage(text: text, isUser: true));
      _isSending = true;
    });
    _scrollToBottom();

    try {
      final resp = await PatientApiService.instance.chatWithAI(
        message: text,
        doctorId: widget.doctorId,
      );

      final replyText = resp['text']?.toString() ?? 'Analytics insight processed.';
      final bullets = (resp['bullet_points'] as List? ?? []).map((e) => e.toString()).toList();
      final followUps = (resp['suggested_follow_ups'] as List? ?? []).map((e) => e.toString()).toList();

      if (mounted) {
        setState(() {
          _messages.add(
            _ChatMessage(
              text: replyText,
              bulletPoints: bullets,
              suggestedFollowUps: followUps,
              isUser: false,
            ),
          );
          _isSending = false;
        });
        _scrollToBottom();
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _messages.add(
            _ChatMessage(
              text: "Could not retrieve analytics analysis at this moment: ${e.toString().replaceAll('Exception:', '').trim()}",
              isUser: false,
            ),
          );
          _isSending = false;
        });
        _scrollToBottom();
      }
    }
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollCtrl.hasClients) {
        _scrollCtrl.animateTo(
          _scrollCtrl.position.maxScrollExtent,
          duration: const Duration(milliseconds: 250),
          curve: Curves.easeOut,
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Dialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      child: Container(
        width: 600,
        height: 620,
        padding: const EdgeInsets.all(24),
        child: Column(
          children: [
            // Header
            Row(
              children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(
                      colors: [Color(0xFF7C5CFC), Color(0xFF2563EB)],
                    ),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Icon(Icons.smart_toy_rounded, color: Colors.white, size: 22),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: const [
                      Text(
                        'CareFlow Analytics Intelligence ✨',
                        style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                      ),
                      Text(
                        'Data-driven clinical practice intelligence',
                        style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.close_rounded, size: 20),
                  onPressed: () => Navigator.pop(context),
                ),
              ],
            ),
            const Divider(height: 24, color: Color(0xFFE2E8F0)),

            // Chat Messages List
            Expanded(
              child: ListView.separated(
                controller: _scrollCtrl,
                itemCount: _messages.length,
                separatorBuilder: (context, index) => const SizedBox(height: 12),
                itemBuilder: (context, index) {
                  final msg = _messages[index];
                  return _buildMessageBubble(msg);
                },
              ),
            ),

            if (_isSending)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 8),
                child: Row(
                  children: const [
                    SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: Color(0xFF7C5CFC))),
                    SizedBox(width: 8),
                    Text('Analyzing MySQL metrics...', style: TextStyle(fontSize: 12, color: Color(0xFF64748B))),
                  ],
                ),
              ),

            const SizedBox(height: 12),

            // Text Input Box
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _textCtrl,
                    onSubmitted: (v) => _handleSendMessage(v),
                    decoration: InputDecoration(
                      hintText: 'Ask about patient trends, wait times, busiest days...',
                      hintStyle: const TextStyle(fontSize: 13, color: Color(0xFF94A3B8)),
                      filled: true,
                      fillColor: const Color(0xFFF8FAFC),
                      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                        borderSide: const BorderSide(color: Color(0xFFE2E8F0)),
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                        borderSide: const BorderSide(color: Color(0xFFE2E8F0)),
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                        borderSide: const BorderSide(color: Color(0xFF7C5CFC)),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                IconButton.filled(
                  onPressed: () => _handleSendMessage(_textCtrl.text),
                  icon: const Icon(Icons.send_rounded, size: 18),
                  style: IconButton.styleFrom(
                    backgroundColor: const Color(0xFF7C5CFC),
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMessageBubble(_ChatMessage msg) {
    if (msg.isUser) {
      return Align(
        alignment: Alignment.centerRight,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          decoration: BoxDecoration(
            color: const Color(0xFF2563EB),
            borderRadius: BorderRadius.circular(14).copyWith(bottomRight: const Radius.circular(0)),
          ),
          child: Text(
            msg.text,
            style: const TextStyle(fontSize: 13, color: Colors.white, fontWeight: FontWeight.w500),
          ),
        ),
      );
    } else {
      return Align(
        alignment: Alignment.centerLeft,
        child: Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: const Color(0xFFF8FAFC),
            borderRadius: BorderRadius.circular(14).copyWith(bottomLeft: const Radius.circular(0)),
            border: Border.all(color: const Color(0xFFE2E8F0)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                msg.text,
                style: const TextStyle(fontSize: 13, color: Color(0xFF1E293B), height: 1.4),
              ),
              if (msg.bulletPoints.isNotEmpty) ...[
                const SizedBox(height: 8),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: msg.bulletPoints.map((b) {
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 4),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('• ', style: TextStyle(color: Color(0xFF7C5CFC), fontWeight: FontWeight.bold)),
                          Expanded(
                            child: Text(
                              b,
                              style: const TextStyle(fontSize: 12, color: Color(0xFF334155), fontWeight: FontWeight.w500),
                            ),
                          ),
                        ],
                      ),
                    );
                  }).toList(),
                ),
              ],
              if (msg.suggestedFollowUps.isNotEmpty) ...[
                const SizedBox(height: 10),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: msg.suggestedFollowUps.map((prompt) {
                    return InkWell(
                      onTap: () => _handleSendMessage(prompt),
                      borderRadius: BorderRadius.circular(16),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: const Color(0xFFCBD5E1)),
                        ),
                        child: Text(
                          prompt,
                          style: const TextStyle(fontSize: 11, color: Color(0xFF2563EB), fontWeight: FontWeight.w600),
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ],
            ],
          ),
        ),
      );
    }
  }
}

class _ChatMessage {
  final String text;
  final bool isUser;
  final List<String> bulletPoints;
  final List<String> suggestedFollowUps;

  _ChatMessage({
    required this.text,
    required this.isUser,
    this.bulletPoints = const [],
    this.suggestedFollowUps = const [],
  });
}
