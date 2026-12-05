import 'package:flutter/material.dart';

class ReceptionistSidebar extends StatelessWidget {
  final int selectedIndex;
  final ValueChanged<int> onSelected;
  final String receptionistName;
  final VoidCallback onLogout;
  final int unreadNotifications;

  const ReceptionistSidebar({
    super.key,
    required this.selectedIndex,
    required this.onSelected,
    required this.receptionistName,
    required this.onLogout,
    this.unreadNotifications = 0,
  });

  static const List<(IconData, String)> menuItems = [
    (Icons.home_rounded, 'Dashboard'),
    (Icons.person_add_alt_1_outlined, 'Patient Registration'),
    (Icons.calendar_month_outlined, 'Appointments'),
    (Icons.confirmation_number_outlined, 'Queue & Token'),
    (Icons.people_outline_rounded, 'Patient Directory'),
    (Icons.medical_services_outlined, 'Doctors & Departments'),
    (Icons.notifications_none_rounded, 'Notifications'),
    (Icons.settings_outlined, 'Settings'),
    (Icons.account_circle_outlined, 'My Profile'),
    (Icons.logout_rounded, 'Logout'),
  ];

  @override
  Widget build(BuildContext context) {
    const primaryPurple = Color(0xFF7C5CFC);

    return Container(
      width: 250,
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(
          right: BorderSide(color: Color(0xFFE2E8F0), width: 1),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // ================= BRANDING =================
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 24, 16, 16),
            child: Row(
              children: [
                Container(
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(
                      colors: [Color(0xFF7C5CFC), Color(0xFF6366F1)],
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                    ),
                    borderRadius: BorderRadius.circular(12),
                    boxShadow: [
                      BoxShadow(
                        color: primaryPurple.withValues(alpha: 0.3),
                        blurRadius: 8,
                        offset: const Offset(0, 3),
                      ),
                    ],
                  ),
                  child: const Center(
                    child: Icon(
                      Icons.favorite_rounded,
                      color: Colors.white,
                      size: 20,
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: const [
                      Text(
                        'CareFlow',
                        style: TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFF1E293B),
                          letterSpacing: -0.3,
                        ),
                      ),
                      Text(
                        'Hospital Queue Management',
                        style: TextStyle(
                          fontSize: 9.5,
                          fontWeight: FontWeight.w500,
                          color: Color(0xFF64748B),
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),

          // ================= RECEPTIONIST BADGE =================
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            child: Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAFC),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFFF1F5F9)),
              ),
              child: Row(
                children: [
                  CircleAvatar(
                    radius: 17,
                    backgroundColor: const Color(0xFFEDE9FE),
                    child: const Icon(
                      Icons.face_rounded,
                      color: primaryPurple,
                      size: 20,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          receptionistName.isNotEmpty ? receptionistName : 'Receptionist',
                          style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                            color: Color(0xFF1E293B),
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                        const Text(
                          'Front Desk',
                          style: TextStyle(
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
            ),
          ),

          const SizedBox(height: 8),

          // ================= NAVIGATION MENU =================
          Expanded(
            child: ListView.builder(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              itemCount: menuItems.length,
              itemBuilder: (context, index) {
                final item = menuItems[index];
                final isSelected = selectedIndex == index;
                final isLogout = index == 9;

                return Padding(
                  padding: const EdgeInsets.only(bottom: 3),
                  child: Material(
                    color: Colors.transparent,
                    child: InkWell(
                      onTap: () {
                        if (isLogout) {
                          onLogout();
                        } else {
                          onSelected(index);
                        }
                      },
                      borderRadius: BorderRadius.circular(12),
                      hoverColor: const Color(0xFFF5F3FF),
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 150),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 10,
                        ),
                        decoration: BoxDecoration(
                          color: isSelected
                              ? primaryPurple
                              : Colors.transparent,
                          borderRadius: BorderRadius.circular(12),
                          boxShadow: isSelected
                              ? [
                                  BoxShadow(
                                    color: primaryPurple.withValues(alpha: 0.3),
                                    blurRadius: 8,
                                    offset: const Offset(0, 2),
                                  )
                                ]
                              : null,
                        ),
                        child: Row(
                          children: [
                            Icon(
                              item.$1,
                              color: isSelected
                                  ? Colors.white
                                  : (isLogout ? const Color(0xFFEF4444) : const Color(0xFF64748B)),
                              size: 19,
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Text(
                                item.$2,
                                style: TextStyle(
                                  color: isSelected
                                      ? Colors.white
                                      : (isLogout ? const Color(0xFFEF4444) : const Color(0xFF334155)),
                                  fontSize: 13,
                                  fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                                ),
                              ),
                            ),
                            if (index == 6 && unreadNotifications > 0) // Notifications badge
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                decoration: BoxDecoration(
                                  color: isSelected ? Colors.white : const Color(0xFFF43F5E),
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: Text(
                                  unreadNotifications > 99 ? '99+' : '$unreadNotifications',
                                  style: TextStyle(
                                    color: isSelected ? primaryPurple : Colors.white,
                                    fontSize: 10,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ),
                    ),
                  ),
                );
              },
            ),
          ),

          // ================= BOTTOM HOSPITAL ILLUSTRATION =================
          Padding(
            padding: const EdgeInsets.all(12),
            child: Container(
              height: 110,
              width: double.infinity,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    const Color(0xFFEDE9FE).withValues(alpha: 0.6),
                    const Color(0xFFE0E7FF).withValues(alpha: 0.4),
                  ],
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                ),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: const Color(0xFFE2E8F0).withValues(alpha: 0.6)),
              ),
              child: Stack(
                alignment: Alignment.bottomCenter,
                children: [
                  // Ground lawn
                  Positioned(
                    bottom: 0,
                    left: 0,
                    right: 0,
                    height: 24,
                    child: Container(
                      decoration: const BoxDecoration(
                        color: Color(0xFFBBF7D0),
                        borderRadius: BorderRadius.only(
                          bottomLeft: Radius.circular(16),
                          bottomRight: Radius.circular(16),
                        ),
                      ),
                    ),
                  ),
                  // Trees left & right
                  Positioned(
                    bottom: 12,
                    left: 12,
                    child: _buildTree(color: const Color(0xFF22C55E)),
                  ),
                  Positioned(
                    bottom: 14,
                    left: 28,
                    child: _buildTree(color: const Color(0xFF16A34A), scale: 0.8),
                  ),
                  Positioned(
                    bottom: 12,
                    right: 12,
                    child: _buildTree(color: const Color(0xFF22C55E)),
                  ),
                  Positioned(
                    bottom: 14,
                    right: 28,
                    child: _buildTree(color: const Color(0xFF16A34A), scale: 0.8),
                  ),
                  // Center Hospital Building
                  Positioned(
                    bottom: 10,
                    child: Container(
                      width: 100,
                      height: 70,
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(6),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withValues(alpha: 0.08),
                            blurRadius: 6,
                            offset: const Offset(0, 2),
                          ),
                        ],
                        border: Border.all(color: const Color(0xFFE2E8F0)),
                      ),
                      child: Column(
                        children: [
                          // Top sign with Red Cross
                          Container(
                            height: 18,
                            decoration: const BoxDecoration(
                              color: Color(0xFF3B82F6),
                              borderRadius: BorderRadius.only(
                                topLeft: Radius.circular(5),
                                topRight: Radius.circular(5),
                              ),
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Container(
                                  padding: const EdgeInsets.all(2),
                                  decoration: const BoxDecoration(
                                    color: Colors.white,
                                    shape: BoxShape.circle,
                                  ),
                                  child: const Icon(
                                    Icons.add,
                                    color: Color(0xFFEF4444),
                                    size: 10,
                                  ),
                                ),
                                const SizedBox(width: 4),
                                const Text(
                                  'HOSPITAL',
                                  style: TextStyle(
                                    color: Colors.white,
                                    fontSize: 8,
                                    fontWeight: FontWeight.w800,
                                    letterSpacing: 0.6,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          // Windows grid
                          Padding(
                            padding: const EdgeInsets.fromLTRB(8, 6, 8, 4),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                              children: [
                                _buildWindow(),
                                _buildWindow(),
                                _buildWindow(),
                              ],
                            ),
                          ),
                          const Spacer(),
                          // Glass entrance door
                          Container(
                            width: 22,
                            height: 18,
                            decoration: const BoxDecoration(
                              color: Color(0xFF60A5FA),
                              borderRadius: BorderRadius.only(
                                topLeft: Radius.circular(4),
                                topRight: Radius.circular(4),
                              ),
                            ),
                            child: Center(
                              child: Container(
                                width: 1,
                                height: 18,
                                color: Colors.white.withValues(alpha: 0.7),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  static Widget _buildTree({required Color color, double scale = 1.0}) {
    return Transform.scale(
      scale: scale,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 18,
            height: 24,
            decoration: BoxDecoration(
              color: color,
              borderRadius: BorderRadius.circular(10),
            ),
          ),
          Container(
            width: 3,
            height: 6,
            color: const Color(0xFF78350F),
          ),
        ],
      ),
    );
  }

  static Widget _buildWindow() {
    return Container(
      width: 14,
      height: 12,
      decoration: BoxDecoration(
        color: const Color(0xFF93C5FD),
        borderRadius: BorderRadius.circular(2),
      ),
    );
  }
}
