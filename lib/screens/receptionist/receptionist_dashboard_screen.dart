import 'package:flutter/material.dart';

import '../../models/receptionist_dashboard_model.dart';
import '../../services/patient_api_service.dart';
import '../../services/verification_service.dart';
import '../../widgets/careflow_floating_ai.dart';
import '../../widgets/receptionist_sidebar.dart';

class ReceptionistDashboardScreen extends StatefulWidget {
  final String receptionistName;

  const ReceptionistDashboardScreen({
    super.key,
    this.receptionistName = 'Nandani Singh',
  });

  @override
  State<ReceptionistDashboardScreen> createState() => _ReceptionistDashboardScreenState();
}

class _ReceptionistDashboardScreenState extends State<ReceptionistDashboardScreen> {
  int _selectedIndex = 0;
  bool _isLoading = true;
  String? _errorMessage;
  int _unreadCount = 0;

  ReceptionistDashboardData? _dashboardData;
  String _selectedDepartmentFilter = 'All';
  String _searchQuery = '';
  final TextEditingController _searchController = TextEditingController();

  DateTime _selectedApptDate = DateTime.now();

  static const List<String> _months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];
  static const List<String> _days = [
    'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'
  ];

  @override
  void initState() {
    super.initState();
    _loadDashboardData();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  String _formatDate(DateTime d) {
    final dayName = _days[d.weekday - 1];
    final monthName = _months[d.month - 1];
    return '$dayName, ${d.day} $monthName ${d.year}';
  }

  Future<void> _loadDashboardData() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final res = await PatientApiService.instance.getReceptionistDashboardData(
        department: _selectedDepartmentFilter,
        search: _searchQuery,
      );
      if (mounted) {
        setState(() {
          _dashboardData = ReceptionistDashboardData.fromJson(res);
          _unreadCount = _dashboardData?.unreadNotifications ?? 0;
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

  void _logout() {
    VerificationService.instance.logout();
    Navigator.of(context).popUntil((route) => route.isFirst);
  }

  @override
  Widget build(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    final isDesktop = width >= 1024;

    return Scaffold(
      backgroundColor: const Color(0xFFF7F9FC),
      floatingActionButton: const CareFlowFloatingAI(role: 'Receptionist'),
      drawer: !isDesktop
          ? Drawer(
              child: ReceptionistSidebar(
                selectedIndex: _selectedIndex,
                onSelected: (idx) {
                  setState(() {
                    _selectedIndex = idx;
                    if (idx == 6) _unreadCount = 0;
                  });
                  if (idx == 6) PatientApiService.instance.markAllNotificationsRead();
                  Navigator.of(context).pop();
                },
                receptionistName: widget.receptionistName,
                onLogout: _logout,
                unreadNotifications: _unreadCount,
              ),
            )
          : null,
      appBar: !isDesktop
          ? AppBar(
              backgroundColor: Colors.white,
              elevation: 0,
              iconTheme: const IconThemeData(color: Color(0xFF1E293B)),
              title: const Text(
                'CareFlow Reception',
                style: TextStyle(
                  color: Color(0xFF1E293B),
                  fontWeight: FontWeight.w700,
                  fontSize: 17,
                ),
              ),
            )
          : null,
      body: Row(
        children: [
          if (isDesktop)
            ReceptionistSidebar(
              selectedIndex: _selectedIndex,
              onSelected: (idx) {
                setState(() {
                  _selectedIndex = idx;
                  if (idx == 6) _unreadCount = 0;
                });
                if (idx == 6) PatientApiService.instance.markAllNotificationsRead();
              },
              receptionistName: widget.receptionistName,
              onLogout: _logout,
              unreadNotifications: _unreadCount,
            ),
          Expanded(
            child: Column(
              children: [
                _buildTopNavigationBar(),
                Expanded(
                  child: _isLoading && _dashboardData == null
                      ? const Center(
                          child: CircularProgressIndicator(color: Color(0xFF7C5CFC)),
                        )
                      : _errorMessage != null && _dashboardData == null
                          ? _buildErrorView()
                          : _buildActiveTabContent(),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // ================= TOP NAVIGATION BAR =================
  Widget _buildTopNavigationBar() {
    return Container(
      height: 68,
      padding: const EdgeInsets.symmetric(horizontal: 24),
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(
          bottom: BorderSide(color: Color(0xFFE2E8F0), width: 1),
        ),
      ),
      child: Row(
        children: [
          // Global Search Bar
          Expanded(
            child: Container(
              height: 42,
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAFC),
                borderRadius: BorderRadius.circular(24),
                border: Border.all(color: const Color(0xFFE2E8F0)),
              ),
              child: TextField(
                controller: _searchController,
                onChanged: (val) {
                  _searchQuery = val;
                  _loadDashboardData();
                },
                style: const TextStyle(fontSize: 13.5, color: Color(0xFF1E293B)),
                decoration: InputDecoration(
                  hintText: 'Search patient by name, phone, token or ID...',
                  hintStyle: const TextStyle(color: Color(0xFF94A3B8), fontSize: 13),
                  prefixIcon: const Icon(Icons.search_rounded, color: Color(0xFF94A3B8), size: 20),
                  suffixIcon: _searchController.text.isNotEmpty
                      ? IconButton(
                          icon: const Icon(Icons.close_rounded, size: 17, color: Color(0xFF94A3B8)),
                          onPressed: () {
                            _searchController.clear();
                            _searchQuery = '';
                            _loadDashboardData();
                          },
                        )
                      : null,
                  border: InputBorder.none,
                  contentPadding: const EdgeInsets.symmetric(vertical: 10, horizontal: 16),
                ),
              ),
            ),
          ),

          const SizedBox(width: 20),

          // Notification Bell
          Stack(
            clipBehavior: Clip.none,
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: const Color(0xFFF8FAFC),
                  shape: BoxShape.circle,
                  border: Border.all(color: const Color(0xFFE2E8F0)),
                ),
                child: IconButton(
                  padding: EdgeInsets.zero,
                  icon: const Icon(Icons.notifications_none_rounded, color: Color(0xFF475569), size: 20),
                  onPressed: () {
                    setState(() {
                      _selectedIndex = 6;
                      _unreadCount = 0;
                    });
                    PatientApiService.instance.markAllNotificationsRead();
                  },
                ),
              ),
              if (_unreadCount > 0)
                Positioned(
                  top: 0,
                  right: 0,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 1),
                    constraints: const BoxConstraints(minWidth: 15, minHeight: 15),
                    decoration: const BoxDecoration(
                      color: Color(0xFFF43F5E),
                      shape: BoxShape.circle,
                    ),
                    child: Center(
                      child: Text(
                        _unreadCount > 99 ? '99+' : '$_unreadCount',
                        style: const TextStyle(color: Colors.white, fontSize: 8.5, fontWeight: FontWeight.bold),
                      ),
                    ),
                  ),
                ),
            ],
          ),

          const SizedBox(width: 16),

          // Receptionist Profile Avatar & Dropdown
          PopupMenuButton<String>(
            tooltip: 'Profile Menu',
            offset: const Offset(0, 48),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
            onSelected: (val) {
              if (val == 'profile') {
                setState(() => _selectedIndex = 8);
              } else if (val == 'logout') {
                _logout();
              }
            },
            itemBuilder: (context) => [
              PopupMenuItem(
                value: 'profile',
                child: Row(
                  children: const [
                    Icon(Icons.person_outline_rounded, size: 18, color: Color(0xFF475569)),
                    SizedBox(width: 10),
                    Text('My Profile', style: TextStyle(fontSize: 13, color: Color(0xFF1E293B))),
                  ],
                ),
              ),
              const PopupMenuDivider(),
              PopupMenuItem(
                value: 'logout',
                child: Row(
                  children: const [
                    Icon(Icons.logout_rounded, size: 18, color: Color(0xFFEF4444)),
                    SizedBox(width: 10),
                    Text('Logout', style: TextStyle(fontSize: 13, color: Color(0xFFEF4444))),
                  ],
                ),
              ),
            ],
            child: Row(
              children: [
                CircleAvatar(
                  radius: 18,
                  backgroundColor: const Color(0xFFEDE9FE),
                  child: const Icon(Icons.person_rounded, color: Color(0xFF7C5CFC), size: 20),
                ),
                const SizedBox(width: 10),
                Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      widget.receptionistName.isNotEmpty ? widget.receptionistName : 'Nandani Singh',
                      style: const TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF1E293B),
                      ),
                    ),
                    const Text(
                      'Receptionist',
                      style: TextStyle(
                        fontSize: 11,
                        color: Color(0xFF64748B),
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ],
                ),
                const SizedBox(width: 6),
                const Icon(Icons.keyboard_arrow_down_rounded, color: Color(0xFF64748B), size: 18),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // ================= SWITCH ACTIVE TAB CONTENT =================
  Widget _buildActiveTabContent() {
    switch (_selectedIndex) {
      case 0:
        return _buildDashboardTab();
      case 1:
        return _buildPatientRegistrationTab();
      case 2:
        return _buildAppointmentsTab();
      case 3:
        return _buildQueueAndTokenTab();
      case 4:
        return _buildPatientDirectoryTab();
      case 5:
        return _buildDoctorsAndDepartmentsTab();
      case 6:
        return _buildNotificationsTab();
      case 7:
        return _buildSettingsTab();
      case 8:
        return _buildMyProfileTab();
      default:
        return _buildDashboardTab();
    }
  }

  // ================= TAB 0: DASHBOARD =================
  Widget _buildDashboardTab() {
    final metrics = _dashboardData?.metrics;
    final queue = _dashboardData?.todayQueue ?? [];
    final upcoming = _dashboardData?.upcomingAppointments ?? [];
    final activities = _dashboardData?.todayActivity ?? [];
    final departments = _dashboardData?.departments ?? [];

    final firstName = widget.receptionistName.split(' ').first;

    return RefreshIndicator(
      color: const Color(0xFF7C5CFC),
      onRefresh: _loadDashboardData,
      child: SingleChildScrollView(
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 20),
        physics: const AlwaysScrollableScrollPhysics(),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Greeting & Date Banner
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Welcome, ${firstName.isNotEmpty ? firstName : "Nandani"}! 👋',
                        style: const TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFF1E293B),
                          letterSpacing: -0.4,
                        ),
                      ),
                      const SizedBox(height: 4),
                      const Text(
                        'Receptionist Dashboard • Manage patients, appointments and queue efficiently',
                        style: TextStyle(
                          fontSize: 13,
                          color: Color(0xFF64748B),
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.03),
                        blurRadius: 6,
                        offset: const Offset(0, 2),
                      ),
                    ],
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.calendar_today_outlined, size: 16, color: Color(0xFF64748B)),
                      const SizedBox(width: 8),
                      Text(
                        _dashboardData?.date.isNotEmpty == true
                            ? _dashboardData!.date
                            : _formatDate(DateTime.now()),
                        style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF1E293B),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),

            const SizedBox(height: 20),

            // 4 Summary Metrics Cards
            Row(
              children: [
                Expanded(
                  child: _buildMetricCard(
                    title: 'Total Patients Today',
                    count: '${metrics?.totalPatientsToday ?? 0}',
                    growth: metrics?.totalPatientsGrowth,
                    icon: Icons.people_outline_rounded,
                    iconBgColor: const Color(0xFFEDE9FE),
                    iconColor: const Color(0xFF7C5CFC),
                  ),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: _buildMetricCard(
                    title: "Today's Appointments",
                    count: '${metrics?.todaysAppointments ?? 0}',
                    growth: metrics?.todaysAppointmentsGrowth,
                    icon: Icons.calendar_today_rounded,
                    iconBgColor: const Color(0xFFDCFCE7),
                    iconColor: const Color(0xFF10B981),
                  ),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: _buildMetricCard(
                    title: 'Currently Waiting',
                    count: '${metrics?.currentlyWaiting ?? 0}',
                    icon: Icons.groups_rounded,
                    iconBgColor: const Color(0xFFFEF3C7),
                    iconColor: const Color(0xFFF59E0B),
                  ),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: _buildMetricCard(
                    title: 'Checked-in',
                    count: '${metrics?.checkedIn ?? 0}',
                    icon: Icons.check_circle_outline_rounded,
                    iconBgColor: const Color(0xFFDBEAFE),
                    iconColor: const Color(0xFF2563EB),
                  ),
                ),
              ],
            ),

            const SizedBox(height: 24),

            // Quick Actions Section
            _buildQuickActionsBar(),

            const SizedBox(height: 24),

            // Main Two-Column Content: Left Queue Table, Right (Upcoming + Activity)
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Left Column: Today's Queue (68%)
                Expanded(
                  flex: 68,
                  child: _buildTodaysQueueCard(queue, departments),
                ),

                const SizedBox(width: 20),

                // Right Column: Upcoming Appointments + Activity (32%)
                Expanded(
                  flex: 32,
                  child: Column(
                    children: [
                      _buildUpcomingAppointmentsCard(upcoming),
                      const SizedBox(height: 20),
                      _buildTodaysActivityCard(activities),
                    ],
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  // ================= METRIC CARD =================
  Widget _buildMetricCard({
    required String title,
    required String count,
    String? growth,
    required IconData icon,
    required Color iconBgColor,
    required Color iconColor,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFF1F5F9)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.02),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Row(
        children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: iconBgColor,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(icon, color: iconColor, size: 22),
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
                    fontWeight: FontWeight.w500,
                    color: Color(0xFF64748B),
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    Text(
                      count,
                      style: const TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.w800,
                        color: Color(0xFF0F172A),
                      ),
                    ),
                    if (growth != null) ...[
                      const SizedBox(width: 8),
                      Builder(
                        builder: (context) {
                          final isNegative = growth.startsWith('-');
                          final label = isNegative ? '↓ ${growth.replaceFirst('-', '')}' : '↑ $growth';
                          final bgColor = isNegative ? const Color(0xFFFEE2E2) : const Color(0xFFDCFCE7);
                          final textColor = isNegative ? const Color(0xFFDC2626) : const Color(0xFF16A34A);
                          return Container(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                            decoration: BoxDecoration(
                              color: bgColor,
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: Text(
                              label,
                              style: TextStyle(
                                fontSize: 10.5,
                                fontWeight: FontWeight.w700,
                                color: textColor,
                              ),
                            ),
                          );
                        },
                      ),
                    ],
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // ================= QUICK ACTIONS BAR =================
  Widget _buildQuickActionsBar() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Quick Actions',
          style: TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w800,
            color: Color(0xFF1E293B),
          ),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: _buildQuickActionButton(
                label: 'Register Patient',
                icon: Icons.person_add_alt_rounded,
                color: const Color(0xFF7C5CFC),
                onTap: _openRegisterPatientDialog,
              ),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: _buildQuickActionButton(
                label: 'Book Appointment',
                icon: Icons.calendar_month_rounded,
                color: const Color(0xFF7C5CFC),
                onTap: _openBookAppointmentDialog,
              ),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: _buildQuickActionButton(
                label: 'Generate Token',
                icon: Icons.confirmation_number_outlined,
                color: const Color(0xFF7C5CFC),
                onTap: _openGenerateTokenDialog,
              ),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: _buildQuickActionButton(
                label: 'Check-in Patient',
                icon: Icons.check_circle_outline_rounded,
                color: const Color(0xFF2563EB),
                onTap: _openQuickCheckInDialog,
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildQuickActionButton({
    required String label,
    required IconData icon,
    required Color color,
    required VoidCallback onTap,
  }) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: const Color(0xFFE2E8F0)),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.02),
                blurRadius: 6,
                offset: const Offset(0, 2),
              ),
            ],
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, color: color, size: 18),
              const SizedBox(width: 8),
              Flexible(
                child: Text(
                  label,
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF1E293B),
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  // ================= TODAY'S QUEUE CARD =================
  Widget _buildTodaysQueueCard(List<ReceptionistQueueItem> queue, List<ReceptionistDepartmentItem> departments) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: const Color(0xFFF1F5F9)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.02),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header Row
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 12),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  children: const [
                    Icon(Icons.groups_outlined, color: Color(0xFF7C5CFC), size: 20),
                    SizedBox(width: 8),
                    Text(
                      "Today's Queue",
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w800,
                        color: Color(0xFF1E293B),
                      ),
                    ),
                  ],
                ),
                // Department filter dropdown
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: DropdownButtonHideUnderline(
                    child: DropdownButton<String>(
                      value: _selectedDepartmentFilter,
                      isDense: true,
                      icon: const Icon(Icons.keyboard_arrow_down_rounded, size: 18, color: Color(0xFF64748B)),
                      style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF334155)),
                      items: [
                        const DropdownMenuItem(value: 'All', child: Text('Department: All')),
                        ...departments.map(
                          (d) => DropdownMenuItem(value: d.name, child: Text('Department: ${d.name}')),
                        ),
                      ],
                      onChanged: (val) {
                        if (val != null) {
                          setState(() => _selectedDepartmentFilter = val);
                          _loadDashboardData();
                        }
                      },
                    ),
                  ),
                ),
              ],
            ),
          ),

          const Divider(color: Color(0xFFF1F5F9), height: 1),

          // Queue Table
          if (queue.isEmpty)
            Padding(
              padding: const EdgeInsets.all(40),
              child: Center(
                child: Column(
                  children: const [
                    Icon(Icons.event_seat_outlined, size: 40, color: Color(0xFFCBD5E1)),
                    SizedBox(height: 12),
                    Text(
                      'No patients currently in the queue',
                      style: TextStyle(fontWeight: FontWeight.w700, color: Color(0xFF64748B)),
                    ),
                    SizedBox(height: 4),
                    Text(
                      'Use "Generate Token" to add a walk-in patient.',
                      style: TextStyle(fontSize: 12, color: Color(0xFF94A3B8)),
                    ),
                  ],
                ),
              ),
            )
          else
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: ConstrainedBox(
                constraints: const BoxConstraints(minWidth: 720),
                child: DataTable(
                  horizontalMargin: 20,
                  columnSpacing: 22,
                  headingRowHeight: 44,
                  dataRowMinHeight: 52,
                  dataRowMaxHeight: 58,
                  headingRowColor: WidgetStateProperty.all(const Color(0xFFF8FAFC)),
                  columns: const [
                    DataColumn(
                      label: Text('Token', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF64748B))),
                    ),
                    DataColumn(
                      label: Text('Patient Name', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF64748B))),
                    ),
                    DataColumn(
                      label: Text('Age / Gender', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF64748B))),
                    ),
                    DataColumn(
                      label: Text('Department', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF64748B))),
                    ),
                    DataColumn(
                      label: Text('Priority', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF64748B))),
                    ),
                    DataColumn(
                      label: Text('Status', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF64748B))),
                    ),
                    DataColumn(
                      label: Text('Action', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF64748B))),
                    ),
                  ],
                  rows: queue.map((item) {
                    return DataRow(
                      cells: [
                        // Token Pill
                        DataCell(
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                            decoration: BoxDecoration(
                              color: const Color(0xFFEDE9FE),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Text(
                              item.token,
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w800,
                                color: Color(0xFF7C5CFC),
                              ),
                            ),
                          ),
                        ),
                        // Patient Name
                        DataCell(
                          Text(
                            item.patientName,
                            style: const TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                              color: Color(0xFF1E293B),
                            ),
                          ),
                        ),
                        // Age / Gender
                        DataCell(
                          Text(
                            item.ageGender,
                            style: const TextStyle(fontSize: 12.5, color: Color(0xFF64748B)),
                          ),
                        ),
                        // Department
                        DataCell(
                          Text(
                            item.department,
                            style: const TextStyle(fontSize: 12.5, color: Color(0xFF334155), fontWeight: FontWeight.w500),
                          ),
                        ),
                        // Priority Badge
                        DataCell(_buildPriorityPill(item.priority)),
                        // Status Badge
                        DataCell(_buildStatusPill(item.status)),
                        // Action Buttons
                        DataCell(
                          Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              IconButton(
                                icon: const Icon(Icons.remove_red_eye_outlined, size: 18, color: Color(0xFF64748B)),
                                tooltip: 'View Details',
                                padding: EdgeInsets.zero,
                                constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
                                onPressed: () => _openViewDetailsDialog(item),
                              ),
                              IconButton(
                                icon: const Icon(Icons.edit_outlined, size: 18, color: Color(0xFF64748B)),
                                tooltip: 'Edit / Check-in',
                                padding: EdgeInsets.zero,
                                constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
                                onPressed: () => _openEditQueueDialog(item),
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
        ],
      ),
    );
  }

  // ================= PRIORITY PILL =================
  Widget _buildPriorityPill(String priority) {
    Color bg;
    Color dot;
    Color text;

    switch (priority.toLowerCase()) {
      case 'emergency':
        bg = const Color(0xFFFFE4E6);
        dot = const Color(0xFFEF4444);
        text = const Color(0xFFDC2626);
        break;
      case 'urgent':
      case 'high':
        bg = const Color(0xFFFEF3C7);
        dot = const Color(0xFFF59E0B);
        text = const Color(0xFFD97706);
        break;
      case 'normal':
      default:
        bg = const Color(0xFFDCFCE7);
        dot = const Color(0xFF10B981);
        text = const Color(0xFF16A34A);
        break;
    }

    final displayLabel = priority.toLowerCase() == 'high' ? 'Urgent' : priority;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 6,
            height: 6,
            decoration: BoxDecoration(color: dot, shape: BoxShape.circle),
          ),
          const SizedBox(width: 6),
          Text(
            displayLabel,
            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: text),
          ),
        ],
      ),
    );
  }

  // ================= STATUS PILL =================
  Widget _buildStatusPill(String status) {
    Color bg;
    Color dot;
    Color text;
    String label;

    switch (status.toLowerCase()) {
      case 'calling':
        bg = const Color(0xFFDBEAFE);
        dot = const Color(0xFF2563EB);
        text = const Color(0xFF1D4ED8);
        label = 'Calling';
        break;
      case 'waiting':
        bg = const Color(0xFFFEF3C7);
        dot = const Color(0xFFF59E0B);
        text = const Color(0xFFD97706);
        label = 'Waiting';
        break;
      case 'in_consultation':
        bg = const Color(0xFFEDE9FE);
        dot = const Color(0xFF7C5CFC);
        text = const Color(0xFF6D28D9);
        label = 'In Consultation';
        break;
      case 'completed':
        bg = const Color(0xFFDCFCE7);
        dot = const Color(0xFF10B981);
        text = const Color(0xFF16A34A);
        label = 'Completed';
        break;
      case 'cancelled':
        bg = const Color(0xFFFEE2E2);
        dot = const Color(0xFFEF4444);
        text = const Color(0xFFDC2626);
        label = 'Cancelled';
        break;
      case 'no_show':
        bg = const Color(0xFFF1F5F9);
        dot = const Color(0xFF94A3B8);
        text = const Color(0xFF64748B);
        label = 'No Show';
        break;
      case 'upcoming':
      default:
        bg = const Color(0xFFF1F5F9);
        dot = const Color(0xFF64748B);
        text = const Color(0xFF475569);
        label = 'Upcoming';
        break;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 6,
            height: 6,
            decoration: BoxDecoration(color: dot, shape: BoxShape.circle),
          ),
          const SizedBox(width: 6),
          Text(
            label,
            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: text),
          ),
        ],
      ),
    );
  }

  // ================= UPCOMING APPOINTMENTS CARD =================
  Widget _buildUpcomingAppointmentsCard(List<ReceptionistUpcomingItem> upcoming) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: const Color(0xFFF1F5F9)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.02),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header with View All ->
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: const [
                  Icon(Icons.calendar_month_outlined, color: Color(0xFF7C5CFC), size: 19),
                  SizedBox(width: 8),
                  Text(
                    'Upcoming Appointments',
                    style: TextStyle(
                      fontSize: 14.5,
                      fontWeight: FontWeight.w800,
                      color: Color(0xFF1E293B),
                    ),
                  ),
                ],
              ),
              InkWell(
                onTap: () => setState(() => _selectedIndex = 2),
                child: Row(
                  children: const [
                    Text(
                      'View All',
                      style: TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF7C5CFC),
                      ),
                    ),
                    SizedBox(width: 2),
                    Icon(Icons.arrow_forward_rounded, size: 13, color: Color(0xFF7C5CFC)),
                  ],
                ),
              ),
            ],
          ),

          const SizedBox(height: 14),

          if (upcoming.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 20),
              child: Center(
                child: Text(
                  'No upcoming appointments scheduled',
                  style: TextStyle(fontSize: 12, color: Color(0xFF94A3B8)),
                ),
              ),
            )
          else
            ListView.separated(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: upcoming.length > 5 ? 5 : upcoming.length,
              separatorBuilder: (_, _) => const Divider(color: Color(0xFFF8FAFC), height: 16),
              itemBuilder: (context, idx) {
                final item = upcoming[idx];
                return Row(
                  children: [
                    CircleAvatar(
                      radius: 17,
                      backgroundColor: const Color(0xFFEFF6FF),
                      child: const Icon(Icons.person_outline_rounded, color: Color(0xFF2563EB), size: 18),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            item.patientName,
                            style: const TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                              color: Color(0xFF1E293B),
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          const SizedBox(height: 2),
                          Text(
                            '${item.department} • ${item.doctorName}',
                            style: const TextStyle(
                              fontSize: 11,
                              color: Color(0xFF64748B),
                            ),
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
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        item.time,
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF475569),
                        ),
                      ),
                    ),
                  ],
                );
              },
            ),
        ],
      ),
    );
  }

  // ================= TODAY'S ACTIVITY CARD =================
  Widget _buildTodaysActivityCard(List<ReceptionistActivityItem> activities) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: const Color(0xFFF1F5F9)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.02),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: const [
              Icon(Icons.show_chart_rounded, color: Color(0xFF7C5CFC), size: 19),
              SizedBox(width: 8),
              Text(
                "Today's Activity",
                style: TextStyle(
                  fontSize: 14.5,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFF1E293B),
                ),
              ),
            ],
          ),

          const SizedBox(height: 14),

          if (activities.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 20),
              child: Center(
                child: Text(
                  'No activity logged yet today',
                  style: TextStyle(fontSize: 12, color: Color(0xFF94A3B8)),
                ),
              ),
            )
          else
            ListView.separated(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: activities.length > 5 ? 5 : activities.length,
              separatorBuilder: (_, _) => const SizedBox(height: 14),
              itemBuilder: (context, idx) {
                final act = activities[idx];

                IconData actIcon = Icons.check_circle_rounded;
                Color actColor = const Color(0xFF10B981);
                Color actBg = const Color(0xFFDCFCE7);

                if (act.type == 'booking') {
                  actIcon = Icons.calendar_today_rounded;
                  actColor = const Color(0xFF7C5CFC);
                  actBg = const Color(0xFFEDE9FE);
                } else if (act.type == 'token') {
                  actIcon = Icons.confirmation_number_outlined;
                  actColor = const Color(0xFF7C5CFC);
                  actBg = const Color(0xFFEDE9FE);
                } else if (act.type == 'registration') {
                  actIcon = Icons.person_add_alt_1_rounded;
                  actColor = const Color(0xFF2563EB);
                  actBg = const Color(0xFFDBEAFE);
                }

                return Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      width: 26,
                      height: 26,
                      decoration: BoxDecoration(
                        color: actBg,
                        shape: BoxShape.circle,
                      ),
                      child: Icon(actIcon, size: 14, color: actColor),
                    ),
                    const SizedBox(width: 10),
                    SizedBox(
                      width: 64,
                      child: Text(
                        act.time,
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: Color(0xFF94A3B8),
                        ),
                      ),
                    ),
                    Expanded(
                      child: Text(
                        act.title,
                        style: const TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                          color: Color(0xFF1E293B),
                        ),
                      ),
                    ),
                  ],
                );
              },
            ),
        ],
      ),
    );
  }

  // ================= TAB 1: PATIENT REGISTRATION =================
  Widget _buildPatientRegistrationTab() {
    final nameCtrl = TextEditingController();
    final mobileCtrl = TextEditingController();
    final emailCtrl = TextEditingController();
    final ageCtrl = TextEditingController();
    final addressCtrl = TextEditingController();
    final allergiesCtrl = TextEditingController();
    final chronicCtrl = TextEditingController();

    String selectedGender = 'Female';
    String selectedBloodGroup = 'B+';

    return StatefulBuilder(
      builder: (context, setTabState) {
        return SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 820),
              child: Container(
                padding: const EdgeInsets.all(28),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: const Color(0xFFE2E8F0)),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.03),
                      blurRadius: 12,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: const Color(0xFFEDE9FE),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: const Icon(Icons.person_add_alt_1_rounded, color: Color(0xFF7C5CFC), size: 24),
                        ),
                        const SizedBox(width: 14),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: const [
                            Text(
                              'Patient Registration',
                              style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: Color(0xFF1E293B)),
                            ),
                            Text(
                              'Register a new patient into the hospital directory',
                              style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                            ),
                          ],
                        ),
                      ],
                    ),

                    const Divider(height: 36, color: Color(0xFFF1F5F9)),

                    // Name & Phone
                    Row(
                      children: [
                        Expanded(
                          child: _buildFormField(
                            label: 'Full Name *',
                            controller: nameCtrl,
                            hint: 'e.g. Pooja Desai',
                            icon: Icons.person_outline,
                          ),
                        ),
                        const SizedBox(width: 16),
                        Expanded(
                          child: _buildFormField(
                            label: 'Mobile Number *',
                            controller: mobileCtrl,
                            hint: 'e.g. 9820033445',
                            icon: Icons.phone_outlined,
                            keyboardType: TextInputType.phone,
                          ),
                        ),
                      ],
                    ),

                    const SizedBox(height: 16),

                    // Email & Age
                    Row(
                      children: [
                        Expanded(
                          child: _buildFormField(
                            label: 'Email Address (Optional)',
                            controller: emailCtrl,
                            hint: 'pooja.desai@careflow.local',
                            icon: Icons.email_outlined,
                          ),
                        ),
                        const SizedBox(width: 16),
                        Expanded(
                          child: _buildFormField(
                            label: 'Age',
                            controller: ageCtrl,
                            hint: 'e.g. 34',
                            icon: Icons.cake_outlined,
                            keyboardType: TextInputType.number,
                          ),
                        ),
                      ],
                    ),

                    const SizedBox(height: 16),

                    // Gender & Blood Group
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('Gender *', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF334155))),
                              const SizedBox(height: 6),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 14),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFF8FAFC),
                                  borderRadius: BorderRadius.circular(10),
                                  border: Border.all(color: const Color(0xFFCBD5E1)),
                                ),
                                child: DropdownButtonHideUnderline(
                                  child: DropdownButton<String>(
                                    value: selectedGender,
                                    isExpanded: true,
                                    items: ['Female', 'Male', 'Other']
                                        .map((g) => DropdownMenuItem(value: g, child: Text(g)))
                                        .toList(),
                                    onChanged: (v) {
                                      if (v != null) setTabState(() => selectedGender = v);
                                    },
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 16),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('Blood Group', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF334155))),
                              const SizedBox(height: 6),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 14),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFF8FAFC),
                                  borderRadius: BorderRadius.circular(10),
                                  border: Border.all(color: const Color(0xFFCBD5E1)),
                                ),
                                child: DropdownButtonHideUnderline(
                                  child: DropdownButton<String>(
                                    value: selectedBloodGroup,
                                    isExpanded: true,
                                    items: ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']
                                        .map((bg) => DropdownMenuItem(value: bg, child: Text(bg)))
                                        .toList(),
                                    onChanged: (v) {
                                      if (v != null) setTabState(() => selectedBloodGroup = v);
                                    },
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),

                    const SizedBox(height: 16),

                    // Address
                    _buildFormField(
                      label: 'Residential Address',
                      controller: addressCtrl,
                      hint: 'Flat 402, Sunshine Heights, Bandra West, Mumbai',
                      icon: Icons.location_on_outlined,
                    ),

                    const SizedBox(height: 16),

                    // Allergies & Chronic
                    Row(
                      children: [
                        Expanded(
                          child: _buildFormField(
                            label: 'Known Allergies',
                            controller: allergiesCtrl,
                            hint: 'e.g. Penicillin, Peanuts',
                            icon: Icons.warning_amber_rounded,
                          ),
                        ),
                        const SizedBox(width: 16),
                        Expanded(
                          child: _buildFormField(
                            label: 'Chronic Conditions',
                            controller: chronicCtrl,
                            hint: 'e.g. Hypertension, Diabetes',
                            icon: Icons.healing_outlined,
                          ),
                        ),
                      ],
                    ),

                    const SizedBox(height: 28),

                    // Submit Button
                    SizedBox(
                      width: double.infinity,
                      height: 48,
                      child: ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF7C5CFC),
                          foregroundColor: Colors.white,
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                          elevation: 0,
                        ),
                        icon: const Icon(Icons.how_to_reg_rounded, size: 20),
                        label: const Text('Save & Register Patient', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                        onPressed: () async {
                          final name = nameCtrl.text.trim();
                          final mob = mobileCtrl.text.trim();
                          if (name.isEmpty || mob.isEmpty) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(content: Text('Please enter patient name and mobile number.')),
                            );
                            return;
                          }

                          try {
                            final res = await PatientApiService.instance.registerPatientStaff(
                              name: name,
                              mobile: mob,
                              email: emailCtrl.text.trim(),
                              gender: selectedGender,
                              age: int.tryParse(ageCtrl.text.trim()),
                              address: addressCtrl.text.trim(),
                              bloodGroup: selectedBloodGroup,
                              allergies: allergiesCtrl.text.trim(),
                              chronicConditions: chronicCtrl.text.trim(),
                            );

                            if (context.mounted) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text(res['detail']?.toString() ?? 'Patient registered successfully!'),
                                  backgroundColor: const Color(0xFF10B981),
                                ),
                              );
                              _loadDashboardData();
                              setState(() => _selectedIndex = 0);
                            }
                          } catch (e) {
                            if (context.mounted) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text(e.toString().replaceAll('Exception:', '').trim()),
                                  backgroundColor: const Color(0xFFEF4444),
                                ),
                              );
                            }
                          }
                        },
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }

  // ================= TAB 2: APPOINTMENTS =================
  Widget _buildAppointmentsTab() {
    final queue = _dashboardData?.todayQueue ?? [];
    final upcoming = _dashboardData?.upcomingAppointments ?? [];

    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: const [
                  Text(
                    'Appointments Management',
                    style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: Color(0xFF1E293B)),
                  ),
                  SizedBox(height: 4),
                  Text(
                    'View, schedule and check-in patient appointments',
                    style: TextStyle(fontSize: 12.5, color: Color(0xFF64748B)),
                  ),
                ],
              ),
              ElevatedButton.icon(
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF7C5CFC),
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  elevation: 0,
                ),
                icon: const Icon(Icons.add, size: 18),
                label: const Text('+ Book New Appointment', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                onPressed: _openBookAppointmentDialog,
              ),
            ],
          ),

          const SizedBox(height: 20),

          // Filters Card
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFFF1F5F9)),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Row(
                    children: [
                      const Icon(Icons.calendar_month_rounded, color: Color(0xFF7C5CFC), size: 20),
                      const SizedBox(width: 8),
                      Text(
                        _formatDate(_selectedApptDate),
                        style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13, color: Color(0xFF1E293B)),
                      ),
                    ],
                  ),
                ),
                TextButton.icon(
                  icon: const Icon(Icons.edit_calendar_rounded, size: 16),
                  label: const Text('Change Date'),
                  onPressed: () async {
                    final picked = await showDatePicker(
                      context: context,
                      initialDate: _selectedApptDate,
                      firstDate: DateTime.now().subtract(const Duration(days: 30)),
                      lastDate: DateTime.now().add(const Duration(days: 90)),
                    );
                    if (picked != null) {
                      setState(() => _selectedApptDate = picked);
                      _loadDashboardData();
                    }
                  },
                ),
              ],
            ),
          ),

          const SizedBox(height: 16),

          // List of Appointments Table
          Container(
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFFF1F5F9)),
            ),
            child: queue.isEmpty && upcoming.isEmpty
                ? const Padding(
                    padding: EdgeInsets.all(40),
                    child: Center(
                      child: Text('No appointments found for the selected date.', style: TextStyle(color: Color(0xFF64748B))),
                    ),
                  )
                : ListView.separated(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    itemCount: queue.length,
                    separatorBuilder: (_, _) => const Divider(height: 1, color: Color(0xFFF1F5F9)),
                    itemBuilder: (context, index) {
                      final item = queue[index];
                      return ListTile(
                        contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
                        leading: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                          decoration: BoxDecoration(
                            color: const Color(0xFFEDE9FE),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            item.token,
                            style: const TextStyle(fontWeight: FontWeight.w800, color: Color(0xFF7C5CFC), fontSize: 12),
                          ),
                        ),
                        title: Text(item.patientName, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                        subtitle: Text(
                          '${item.department} • Dr. ${item.doctorName} • ${item.appointmentTime}',
                          style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                        ),
                        trailing: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            _buildPriorityPill(item.priority),
                            const SizedBox(width: 8),
                            _buildStatusPill(item.status),
                            const SizedBox(width: 12),
                            if (item.status == 'upcoming')
                              ElevatedButton(
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: const Color(0xFF2563EB),
                                  foregroundColor: Colors.white,
                                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                                  elevation: 0,
                                ),
                                child: const Text('Check-in', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
                                onPressed: () => _checkInAppointment(item.id),
                              ),
                          ],
                        ),
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }

  // ================= TAB 3: QUEUE & TOKEN =================
  Widget _buildQueueAndTokenTab() {
    final queue = _dashboardData?.todayQueue ?? [];
    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: const [
                  Text('Queue & Token Management', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: Color(0xFF1E293B))),
                  SizedBox(height: 4),
                  Text('Monitor live hospital queue lines and dispense patient tokens', style: TextStyle(fontSize: 12.5, color: Color(0xFF64748B))),
                ],
              ),
              ElevatedButton.icon(
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF7C5CFC),
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  elevation: 0,
                ),
                icon: const Icon(Icons.confirmation_number_outlined, size: 18),
                label: const Text('Generate Walk-in Token', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                onPressed: _openGenerateTokenDialog,
              ),
            ],
          ),
          const SizedBox(height: 20),
          _buildTodaysQueueCard(queue, _dashboardData?.departments ?? []),
        ],
      ),
    );
  }

  // ================= TAB 4: PATIENT DIRECTORY =================
  Widget _buildPatientDirectoryTab() {
    final queue = _dashboardData?.todayQueue ?? [];
    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Patient Directory', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: Color(0xFF1E293B))),
          const SizedBox(height: 4),
          const Text('Hospital patient database with medical details and triage records', style: TextStyle(fontSize: 12.5, color: Color(0xFF64748B))),
          const SizedBox(height: 20),
          Container(
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFFF1F5F9)),
            ),
            child: ListView.separated(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: queue.length,
              separatorBuilder: (_, _) => const Divider(height: 1, color: Color(0xFFF1F5F9)),
              itemBuilder: (context, idx) {
                final p = queue[idx];
                return ListTile(
                  contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
                  leading: CircleAvatar(
                    radius: 20,
                    backgroundColor: const Color(0xFFEDE9FE),
                    child: Text(
                      p.patientName.isNotEmpty ? p.patientName[0].toUpperCase() : 'P',
                      style: const TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF7C5CFC)),
                    ),
                  ),
                  title: Text(p.patientName, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                  subtitle: Text('Mobile: ${p.phone} • ${p.ageGender} • Reason: ${p.reason}', style: const TextStyle(fontSize: 12, color: Color(0xFF64748B))),
                  trailing: OutlinedButton(
                    style: OutlinedButton.styleFrom(
                      foregroundColor: const Color(0xFF7C5CFC),
                      side: const BorderSide(color: Color(0xFF7C5CFC)),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                    ),
                    child: const Text('View Profile', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
                    onPressed: () => _openViewDetailsDialog(p),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  // ================= TAB 5: DOCTORS & DEPARTMENTS =================
  Widget _buildDoctorsAndDepartmentsTab() {
    final doctors = _dashboardData?.doctors ?? [];
    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Doctors & Departments', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: Color(0xFF1E293B))),
          const SizedBox(height: 4),
          const Text('Live doctor availability, department rosters and consultation counters', style: TextStyle(fontSize: 12.5, color: Color(0xFF64748B))),
          const SizedBox(height: 20),
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
              maxCrossAxisExtent: 380,
              mainAxisExtent: 140,
              crossAxisSpacing: 16,
              mainAxisSpacing: 16,
            ),
            itemCount: doctors.length,
            itemBuilder: (context, idx) {
              final doc = doctors[idx];
              return Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: const Color(0xFFE2E8F0)),
                ),
                child: Row(
                  children: [
                    CircleAvatar(
                      radius: 26,
                      backgroundColor: const Color(0xFFEDE9FE),
                      child: const Icon(Icons.medical_services_rounded, color: Color(0xFF7C5CFC), size: 26),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Text(doc.name, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14, color: Color(0xFF1E293B)), maxLines: 1),
                          const SizedBox(height: 2),
                          Text(doc.department, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF2563EB))),
                          const SizedBox(height: 2),
                          Text(doc.specialty, style: const TextStyle(fontSize: 11, color: Color(0xFF64748B)), maxLines: 1),
                        ],
                      ),
                    ),
                    Switch(
                      value: doc.isAvailable,
                      activeThumbColor: const Color(0xFF10B981),
                      onChanged: (val) async {
                        try {
                          await PatientApiService.instance.toggleDoctorAvailability(doc.id, val);
                          _loadDashboardData();
                        } catch (e) {
                          if (context.mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(content: Text('Failed to toggle availability: $e')),
                            );
                          }
                        }
                      },
                    ),
                  ],
                ),
              );
            },
          ),
        ],
      ),
    );
  }

  // ================= TAB 6: NOTIFICATIONS =================
  Widget _buildNotificationsTab() {
    final activities = _dashboardData?.todayActivity ?? [];
    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: const [
                  Text('Front Desk Notifications', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: Color(0xFF1E293B))),
                  SizedBox(height: 4),
                  Text('Urgent alerts, queue token calls and triage announcements', style: TextStyle(fontSize: 12.5, color: Color(0xFF64748B))),
                ],
              ),
              OutlinedButton(
                style: OutlinedButton.styleFrom(
                  foregroundColor: const Color(0xFF7C5CFC),
                  side: const BorderSide(color: Color(0xFF7C5CFC)),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                ),
                child: const Text('Mark all as read'),
                onPressed: () async {
                  setState(() {
                    _unreadCount = 0;
                  });
                  await PatientApiService.instance.markAllNotificationsRead();
                  if (mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('All notifications marked as read.')),
                    );
                  }
                },
              ),
            ],
          ),
          const SizedBox(height: 20),
          Container(
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFFF1F5F9)),
            ),
            child: ListView.separated(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: activities.length,
              separatorBuilder: (_, _) => const Divider(height: 1, color: Color(0xFFF1F5F9)),
              itemBuilder: (context, idx) {
                final act = activities[idx];
                return ListTile(
                  contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
                  leading: const CircleAvatar(
                    backgroundColor: Color(0xFFEDE9FE),
                    child: Icon(Icons.notifications_active_outlined, color: Color(0xFF7C5CFC), size: 20),
                  ),
                  title: Text(act.title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5)),
                  subtitle: Text(act.details.isNotEmpty ? act.details : 'Front Desk Operation Log', style: const TextStyle(fontSize: 12, color: Color(0xFF64748B))),
                  trailing: Text(act.time, style: const TextStyle(fontSize: 11, color: Color(0xFF94A3B8))),
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  // ================= TAB 7: SETTINGS =================
  Widget _buildSettingsTab() {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 720),
          child: Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: const Color(0xFFE2E8F0)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Front Desk Settings', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: Color(0xFF1E293B))),
                const SizedBox(height: 4),
                const Text('Configure queue bell audio, ticket printer and screen refresh rates', style: TextStyle(fontSize: 12.5, color: Color(0xFF64748B))),
                const Divider(height: 32, color: Color(0xFFF1F5F9)),
                SwitchListTile(
                  title: const Text('Audio Chime on Token Calling', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5)),
                  subtitle: const Text('Play front-desk bell chime when doctor calls a token', style: TextStyle(fontSize: 11.5, color: Color(0xFF64748B))),
                  value: true,
                  activeThumbColor: const Color(0xFF7C5CFC),
                  onChanged: (v) {},
                ),
                SwitchListTile(
                  title: const Text('Auto-print Thermal Token Slips', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5)),
                  subtitle: const Text('Automatically send token to counter POS receipt printer upon generation', style: TextStyle(fontSize: 11.5, color: Color(0xFF64748B))),
                  value: true,
                  activeThumbColor: const Color(0xFF7C5CFC),
                  onChanged: (v) {},
                ),
                SwitchListTile(
                  title: const Text('Auto-sync Live Queue (30s)', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5)),
                  subtitle: const Text('Keep queue updated in real-time without manual page reload', style: TextStyle(fontSize: 11.5, color: Color(0xFF64748B))),
                  value: true,
                  activeThumbColor: const Color(0xFF7C5CFC),
                  onChanged: (v) {},
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  // ================= TAB 8: MY PROFILE =================
  Widget _buildMyProfileTab() {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 680),
          child: Container(
            padding: const EdgeInsets.all(28),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: const Color(0xFFE2E8F0)),
            ),
            child: Column(
              children: [
                CircleAvatar(
                  radius: 44,
                  backgroundColor: const Color(0xFFEDE9FE),
                  child: const Icon(Icons.person_rounded, size: 50, color: Color(0xFF7C5CFC)),
                ),
                const SizedBox(height: 14),
                Text(
                  widget.receptionistName.isNotEmpty ? widget.receptionistName : 'Nandani Singh',
                  style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: Color(0xFF1E293B)),
                ),
                const SizedBox(height: 4),
                const Text('Front Desk Receptionist • CareFlow Central Hospital', style: TextStyle(fontSize: 13, color: Color(0xFF64748B))),
                const Divider(height: 36, color: Color(0xFFF1F5F9)),
                _buildProfileDetailRow('Role', 'Receptionist / Front Desk'),
                _buildProfileDetailRow('Hospital', 'CareFlow Central Hospital'),
                _buildProfileDetailRow('Status', 'Active / On Duty'),
                const SizedBox(height: 24),
                OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    foregroundColor: const Color(0xFFEF4444),
                    side: const BorderSide(color: Color(0xFFEF4444)),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                  icon: const Icon(Icons.logout_rounded, size: 18),
                  label: const Text('Log Out of CareFlow Workspace'),
                  onPressed: _logout,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildProfileDetailRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(fontSize: 13, color: Color(0xFF64748B))),
          Text(value, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: Color(0xFF1E293B))),
        ],
      ),
    );
  }

  // ================= MODALS & ACTIONS =================

  // Quick Action 1: Register Patient Dialog
  void _openRegisterPatientDialog() {
    showDialog(
      context: context,
      builder: (context) {
        return Dialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 620),
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: _buildPatientRegistrationTab(),
            ),
          ),
        );
      },
    );
  }

  // Quick Action 2: Book Appointment Dialog
  void _openBookAppointmentDialog() {
    final doctors = _dashboardData?.doctors ?? [];
    final queue = _dashboardData?.todayQueue ?? [];

    int? selectedDoctorId = doctors.isNotEmpty ? doctors.first.id : null;
    int? selectedPatientId = queue.isNotEmpty ? queue.first.patientId : null;
    String selectedTime = '11:00 AM';
    String selectedPriority = 'Normal';
    final reasonCtrl = TextEditingController();

    showDialog(
      context: context,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (dialogContext, setDlgState) {
            return AlertDialog(
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
              title: Row(
                children: const [
                  Icon(Icons.calendar_month_rounded, color: Color(0xFF7C5CFC)),
                  SizedBox(width: 10),
                  Text('Book Patient Appointment', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                ],
              ),
              content: SingleChildScrollView(
                child: SizedBox(
                  width: 480,
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Select Patient
                      if (queue.isNotEmpty) ...[
                        const Text('Patient *', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF334155))),
                        const SizedBox(height: 6),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(color: const Color(0xFFCBD5E1)),
                          ),
                          child: DropdownButtonHideUnderline(
                            child: DropdownButton<int>(
                              value: selectedPatientId,
                              isExpanded: true,
                              items: queue.map((p) => DropdownMenuItem(value: p.patientId, child: Text(p.patientName))).toList(),
                              onChanged: (v) {
                                if (v != null) setDlgState(() => selectedPatientId = v);
                              },
                            ),
                          ),
                        ),
                        const SizedBox(height: 14),
                      ],

                      // Select Doctor
                      const Text('Doctor *', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF334155))),
                      const SizedBox(height: 6),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: const Color(0xFFCBD5E1)),
                        ),
                        child: DropdownButtonHideUnderline(
                          child: DropdownButton<int>(
                            value: selectedDoctorId,
                            isExpanded: true,
                            items: doctors.map((d) => DropdownMenuItem(value: d.id, child: Text('${d.name} (${d.department})'))).toList(),
                            onChanged: (v) {
                              if (v != null) setDlgState(() => selectedDoctorId = v);
                            },
                          ),
                        ),
                      ),

                      const SizedBox(height: 14),

                      // Time Slot
                      const Text('Time Slot *', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF334155))),
                      const SizedBox(height: 6),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: const Color(0xFFCBD5E1)),
                        ),
                        child: DropdownButtonHideUnderline(
                          child: DropdownButton<String>(
                            value: selectedTime,
                            isExpanded: true,
                            items: ['10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM', '12:00 PM', '12:30 PM', '02:00 PM', '02:30 PM']
                                .map((t) => DropdownMenuItem(value: t, child: Text(t)))
                                .toList(),
                            onChanged: (v) {
                              if (v != null) setDlgState(() => selectedTime = v);
                            },
                          ),
                        ),
                      ),

                      const SizedBox(height: 14),

                      // Priority
                      const Text('Priority *', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF334155))),
                      const SizedBox(height: 6),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: const Color(0xFFCBD5E1)),
                        ),
                        child: DropdownButtonHideUnderline(
                          child: DropdownButton<String>(
                            value: selectedPriority,
                            isExpanded: true,
                            items: ['Normal', 'Urgent', 'Emergency']
                                .map((p) => DropdownMenuItem(value: p, child: Text(p)))
                                .toList(),
                            onChanged: (v) {
                              if (v != null) setDlgState(() => selectedPriority = v);
                            },
                          ),
                        ),
                      ),

                      const SizedBox(height: 14),

                      // Reason
                      _buildFormField(
                        label: 'Reason for Consultation',
                        controller: reasonCtrl,
                        hint: 'e.g. Follow-up consultation or checkup',
                        icon: Icons.notes_rounded,
                      ),
                    ],
                  ),
                ),
              ),
              actions: [
                TextButton(
                  child: const Text('Cancel'),
                  onPressed: () => Navigator.of(ctx).pop(),
                ),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF7C5CFC),
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                  child: const Text('Confirm Booking'),
                  onPressed: () async {
                    if (selectedDoctorId == null) return;
                    if (selectedPatientId == null) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('Please select or register a patient first.')),
                      );
                      return;
                    }
                    Navigator.of(ctx).pop();
                    try {
                      final now = DateTime.now();
                      final dateStr = '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
                      await PatientApiService.instance.bookAppointmentStaff(
                        doctorId: selectedDoctorId!,
                        patientId: selectedPatientId!,
                        appointmentDate: dateStr,
                        appointmentTime: selectedTime,
                        priority: selectedPriority == 'Urgent' ? 'High' : selectedPriority,
                        reason: reasonCtrl.text.trim(),
                      );
                      if (mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(content: Text('Appointment booked successfully!'), backgroundColor: Color(0xFF10B981)),
                        );
                        _loadDashboardData();
                      }
                    } catch (e) {
                      if (mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text('Booking error: $e'), backgroundColor: const Color(0xFFEF4444)),
                        );
                      }
                    }
                  },
                ),
              ],
            );
          },
        );
      },
    );
  }

  // Quick Action 3: Generate Token Dialog
  void _openGenerateTokenDialog() {
    final doctors = _dashboardData?.doctors ?? [];

    final nameCtrl = TextEditingController();
    final mobileCtrl = TextEditingController();
    int? selectedDoctorId = doctors.isNotEmpty ? doctors.first.id : null;
    String selectedPriority = 'Normal';

    showDialog(
      context: context,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (dialogContext, setDlgState) {
            return AlertDialog(
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
              title: Row(
                children: const [
                  Icon(Icons.confirmation_number_outlined, color: Color(0xFF7C5CFC)),
                  SizedBox(width: 10),
                  Text('Generate Walk-in Queue Token', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                ],
              ),
              content: SingleChildScrollView(
                child: SizedBox(
                  width: 460,
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      _buildFormField(label: 'Patient Name *', controller: nameCtrl, hint: 'e.g. Neha Patil', icon: Icons.person_outline),
                      const SizedBox(height: 12),
                      _buildFormField(label: 'Mobile Number *', controller: mobileCtrl, hint: 'e.g. 9820055667', icon: Icons.phone_outlined),
                      const SizedBox(height: 12),
                      // Doctor picker
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Consulting Doctor *', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF334155))),
                          const SizedBox(height: 6),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 12),
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(10),
                              border: Border.all(color: const Color(0xFFCBD5E1)),
                            ),
                            child: DropdownButtonHideUnderline(
                              child: DropdownButton<int>(
                                value: selectedDoctorId,
                                isExpanded: true,
                                items: doctors.map((d) => DropdownMenuItem(value: d.id, child: Text('${d.name} (${d.department})'))).toList(),
                                onChanged: (v) {
                                  if (v != null) setDlgState(() => selectedDoctorId = v);
                                },
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      // Priority picker
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Triage Priority *', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF334155))),
                          const SizedBox(height: 6),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 12),
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(10),
                              border: Border.all(color: const Color(0xFFCBD5E1)),
                            ),
                            child: DropdownButtonHideUnderline(
                              child: DropdownButton<String>(
                                value: selectedPriority,
                                isExpanded: true,
                                items: ['Normal', 'Urgent', 'Emergency']
                                    .map((p) => DropdownMenuItem(value: p, child: Text(p)))
                                    .toList(),
                                onChanged: (v) {
                                  if (v != null) setDlgState(() => selectedPriority = v);
                                },
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              actions: [
                TextButton(
                  child: const Text('Cancel'),
                  onPressed: () => Navigator.of(ctx).pop(),
                ),
                ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF7C5CFC),
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                  icon: const Icon(Icons.print_rounded, size: 18),
                  label: const Text('Generate & Print Token'),
                  onPressed: () async {
                    final name = nameCtrl.text.trim();
                    final mob = mobileCtrl.text.trim();
                    if (name.isEmpty || mob.isEmpty || selectedDoctorId == null) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('Please fill all required fields.')),
                      );
                      return;
                    }
                    Navigator.of(ctx).pop();
                    try {
                      final res = await PatientApiService.instance.generateStaffToken(
                        patientName: name,
                        patientMobile: mob,
                        doctorId: selectedDoctorId!,
                        priority: selectedPriority == 'Urgent' ? 'High' : selectedPriority,
                        reason: 'Front Desk Walk-in',
                      );
                      if (mounted) {
                        final tokenNum = res['queue_token'] ?? res['id'];
                        _showTokenGeneratedSlip(tokenNum.toString(), name, selectedPriority);
                        _loadDashboardData();
                      }
                    } catch (e) {
                      if (mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text('Failed to generate token: $e'), backgroundColor: const Color(0xFFEF4444)),
                        );
                      }
                    }
                  },
                ),
              ],
            );
          },
        );
      },
    );
  }

  // Quick Action 4: Quick Check-in Dialog
  void _openQuickCheckInDialog() {
    final queue = _dashboardData?.todayQueue ?? [];
    showDialog(
      context: context,
      builder: (ctx) {
        return AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          title: Row(
            children: const [
              Icon(Icons.how_to_reg_rounded, color: Color(0xFF2563EB)),
              SizedBox(width: 10),
              Text('Check-in Arrived Patient', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
            ],
          ),
          content: SizedBox(
            width: 480,
            child: queue.isEmpty
                ? const Text('No patients in queue for today.')
                : ListView.separated(
                    shrinkWrap: true,
                    itemCount: queue.length,
                    separatorBuilder: (_, _) => const Divider(height: 1),
                    itemBuilder: (context, idx) {
                      final item = queue[idx];
                      final isAlreadyChecked = item.status != 'upcoming';
                      return ListTile(
                        leading: Text(item.token, style: const TextStyle(fontWeight: FontWeight.w800, color: Color(0xFF7C5CFC))),
                        title: Text(item.patientName, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5)),
                        subtitle: Text('${item.department} • Status: ${item.status}', style: const TextStyle(fontSize: 11.5)),
                        trailing: ElevatedButton(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: isAlreadyChecked ? const Color(0xFF94A3B8) : const Color(0xFF2563EB),
                            foregroundColor: Colors.white,
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                          ),
                          onPressed: isAlreadyChecked
                              ? null
                              : () {
                                  Navigator.of(ctx).pop();
                                  _checkInAppointment(item.id);
                                },
                          child: Text(isAlreadyChecked ? 'Checked' : 'Check In', style: const TextStyle(fontSize: 11)),
                        ),
                      );
                    },
                  ),
          ),
          actions: [
            TextButton(
              child: const Text('Close'),
              onPressed: () => Navigator.of(ctx).pop(),
            ),
          ],
        );
      },
    );
  }

  // Helper: Perform Check-in
  Future<void> _checkInAppointment(int appointmentId) async {
    try {
      await PatientApiService.instance.checkInAppointment(appointmentId);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Patient successfully checked in!'), backgroundColor: Color(0xFF10B981)),
        );
        _loadDashboardData();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Check-in error: $e'), backgroundColor: const Color(0xFFEF4444)),
        );
      }
    }
  }

  // Helper: Show printable token slip modal
  void _showTokenGeneratedSlip(String tokenNum, String patientName, String priority) {
    showDialog(
      context: context,
      builder: (ctx) {
        return Dialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          child: Container(
            width: 320,
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.check_circle_rounded, color: Color(0xFF10B981), size: 48),
                const SizedBox(height: 10),
                const Text('Queue Token Generated', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                const SizedBox(height: 16),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(vertical: 20),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: Column(
                    children: [
                      const Text('TOKEN NUMBER', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Color(0xFF64748B))),
                      const SizedBox(height: 6),
                      Text(
                        '#A${tokenNum.padLeft(3, '0')}',
                        style: const TextStyle(fontSize: 34, fontWeight: FontWeight.w900, color: Color(0xFF7C5CFC)),
                      ),
                      const SizedBox(height: 4),
                      Text(patientName, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                      const SizedBox(height: 4),
                      _buildPriorityPill(priority),
                    ],
                  ),
                ),
                const SizedBox(height: 20),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF7C5CFC),
                      foregroundColor: Colors.white,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                    ),
                    icon: const Icon(Icons.print_rounded, size: 18),
                    label: const Text('Print Ticket Slip'),
                    onPressed: () {
                      Navigator.of(ctx).pop();
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('Ticket sent to printer.')),
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  // Helper: View queue item details
  void _openViewDetailsDialog(ReceptionistQueueItem item) {
    showDialog(
      context: context,
      builder: (ctx) {
        return AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          title: Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(color: const Color(0xFFEDE9FE), borderRadius: BorderRadius.circular(8)),
                child: Text(item.token, style: const TextStyle(color: Color(0xFF7C5CFC), fontWeight: FontWeight.w800, fontSize: 13)),
              ),
              const SizedBox(width: 12),
              Text(item.patientName, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
            ],
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _buildProfileDetailRow('Age & Gender', item.ageGender),
              _buildProfileDetailRow('Department', item.department),
              _buildProfileDetailRow('Consulting Doctor', item.doctorName),
              _buildProfileDetailRow('Appointment Time', item.appointmentTime),
              _buildProfileDetailRow('Estimated Wait', '${item.estimatedWaitMinutes} minutes'),
              _buildProfileDetailRow('Triage Priority', item.priority),
              _buildProfileDetailRow('Current Status', item.status),
              if (item.reason.isNotEmpty) _buildProfileDetailRow('Reason', item.reason),
            ],
          ),
          actions: [
            TextButton(
              child: const Text('Close'),
              onPressed: () => Navigator.of(ctx).pop(),
            ),
          ],
        );
      },
    );
  }

  // Helper: Edit Queue Item / Call
  void _openEditQueueDialog(ReceptionistQueueItem item) {
    showDialog(
      context: context,
      builder: (ctx) {
        return AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          title: Text('Manage ${item.token} - ${item.patientName}', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ListTile(
                leading: const Icon(Icons.record_voice_over_outlined, color: Color(0xFF2563EB)),
                title: const Text('Call Patient to Counter', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5)),
                subtitle: const Text('Broadcast call chime and update queue state', style: TextStyle(fontSize: 11)),
                onTap: () async {
                  Navigator.of(ctx).pop();
                  try {
                    await PatientApiService.instance.callAppointment(item.id);
                    _loadDashboardData();
                    if (mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text('Calling Token ${item.token}...'), backgroundColor: const Color(0xFF2563EB)),
                      );
                    }
                  } catch (e) {
                    if (mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Error: $e')));
                    }
                  }
                },
              ),
              const Divider(height: 1),
              ListTile(
                leading: const Icon(Icons.how_to_reg_rounded, color: Color(0xFF10B981)),
                title: const Text('Check-in to Queue', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5)),
                onTap: () {
                  Navigator.of(ctx).pop();
                  _checkInAppointment(item.id);
                },
              ),
              const Divider(height: 1),
              ListTile(
                leading: const Icon(Icons.cancel_outlined, color: Color(0xFFEF4444)),
                title: const Text('Cancel Appointment / Token', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5, color: Color(0xFFEF4444))),
                onTap: () async {
                  Navigator.of(ctx).pop();
                  try {
                    await PatientApiService.instance.staffCancelAppointment(item.id);
                    _loadDashboardData();
                    if (mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('Appointment cancelled.')),
                      );
                    }
                  } catch (e) {
                    if (mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Error: $e')));
                    }
                  }
                },
              ),
            ],
          ),
          actions: [
            TextButton(
              child: const Text('Close'),
              onPressed: () => Navigator.of(ctx).pop(),
            ),
          ],
        );
      },
    );
  }

  // Helper form field builder
  Widget _buildFormField({
    required String label,
    required TextEditingController controller,
    required String hint,
    required IconData icon,
    TextInputType keyboardType = TextInputType.text,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF334155)),
        ),
        const SizedBox(height: 6),
        Container(
          decoration: BoxDecoration(
            color: const Color(0xFFF8FAFC),
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: const Color(0xFFCBD5E1)),
          ),
          child: TextField(
            controller: controller,
            keyboardType: keyboardType,
            style: const TextStyle(fontSize: 13, color: Color(0xFF1E293B)),
            decoration: InputDecoration(
              hintText: hint,
              hintStyle: const TextStyle(fontSize: 12.5, color: Color(0xFF94A3B8)),
              prefixIcon: Icon(icon, size: 18, color: const Color(0xFF94A3B8)),
              border: InputBorder.none,
              contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            ),
          ),
        ),
      ],
    );
  }

  // Error State View
  Widget _buildErrorView() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.error_outline_rounded, size: 54, color: Color(0xFFEF4444)),
            const SizedBox(height: 16),
            const Text(
              'Unable to load receptionist data',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: Color(0xFF1E293B)),
            ),
            const SizedBox(height: 8),
            Text(
              _errorMessage ?? 'Please check your connection and try again.',
              textAlign: TextAlign.center,
              style: const TextStyle(color: Color(0xFF64748B), fontSize: 13),
            ),
            const SizedBox(height: 20),
            ElevatedButton.icon(
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF7C5CFC),
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
              ),
              icon: const Icon(Icons.refresh_rounded),
              label: const Text('Retry Connection'),
              onPressed: _loadDashboardData,
            ),
          ],
        ),
      ),
    );
  }
}
