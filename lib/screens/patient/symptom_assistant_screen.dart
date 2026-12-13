import 'package:flutter/material.dart';

import '../../services/symptom_assistant_service.dart';
import '../../widgets/public_queue_board_dialog.dart';
import 'widgets/chat_composer.dart';
import 'widgets/chat_context_panel.dart';
import 'widgets/chat_empty_state.dart';
import 'widgets/chat_message_bubble.dart';
import 'widgets/chat_typing_indicator.dart';

class SymptomAssistantScreen extends StatefulWidget {
  final ValueChanged<String>? onBookAppointment;
  final VoidCallback? onOpenRecords;
  final VoidCallback? onOpenQueueBoard;

  const SymptomAssistantScreen({
    super.key,
    this.onBookAppointment,
    this.onOpenRecords,
    this.onOpenQueueBoard,
  });

  @override
  State<SymptomAssistantScreen> createState() => _SymptomAssistantScreenState();
}

class _SymptomAssistantScreenState extends State<SymptomAssistantScreen> {
  final SymptomAssistantService _service = SymptomAssistantService.instance;
  final ScrollController _scrollController = ScrollController();
  final TextEditingController _inputController = TextEditingController();
  bool _showContextPanel = true;

  @override
  void initState() {
    super.initState();
    _service.addListener(_onServiceUpdate);
  }

  @override
  void dispose() {
    _service.removeListener(_onServiceUpdate);
    _scrollController.dispose();
    _inputController.dispose();
    super.dispose();
  }

  void _onServiceUpdate() {
    if (!mounted) return;
    setState(() {});
    _scrollToBottom();
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 250),
          curve: Curves.easeOut,
        );
      }
    });
  }

  void _handleSendMessage(String text) {
    _service.sendMessage(text);
    _scrollToBottom();
  }

  void _handleNewChat() {
    _service.createNewSession();
  }

  void _openQueueBoard() {
    if (widget.onOpenQueueBoard != null) {
      widget.onOpenQueueBoard!();
      return;
    }
    showDialog<void>(
      context: context,
      builder: (_) => const PublicQueueBoardDialog(),
    );
  }

  void _openCareGuideSheet() {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => Container(
        height: MediaQuery.sizeOf(ctx).height * 0.78,
        decoration: const BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
        child: ClipRRect(
          borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
          child: ChatContextPanel(
            onClose: () => Navigator.pop(ctx),
            onOpenBooking: widget.onBookAppointment == null
                ? null
                : () {
                    Navigator.pop(ctx);
                    widget.onBookAppointment!('General Medicine');
                  },
            onOpenRecords: widget.onOpenRecords == null
                ? null
                : () {
                    Navigator.pop(ctx);
                    widget.onOpenRecords!();
                  },
            onOpenQueueBoard: () {
              Navigator.pop(ctx);
              _openQueueBoard();
            },
          ),
        ),
      ),
    );
  }

  void _handleClearChat() {
    showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        title: const Row(
          children: [
            Icon(Icons.cleaning_services_rounded, color: Color(0xFF7C5CFC)),
            SizedBox(width: 10),
            Text(
              'Clear conversation?',
              style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
            ),
          ],
        ),
        content: const Text(
          'This will clear the messages in your active conversation. Your health records and account data remain unaffected.',
          style: TextStyle(
            fontSize: 13.5,
            color: Color(0xFF64748B),
            height: 1.45,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFFE11D48),
              foregroundColor: Colors.white,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
            ),
            child: const Text('Clear'),
          ),
        ],
      ),
    ).then((confirmed) {
      if (confirmed == true) {
        _service.clearCurrentSession();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final screenWidth = MediaQuery.sizeOf(context).width;
    final isWideDesktop = screenWidth >= 1150;
    final showDesktopBadges = screenWidth >= 700;
    final isCompactHeader = screenWidth < 520;
    final messages = _service.currentMessages;
    final isThinking = _service.isThinking;

    return ColoredBox(
      color: const Color(0xFFF6F8FD),
      child: Row(
        children: [
          // Main Chat Area
          Expanded(
            child: Column(
              children: [
                // Header
                _buildChatHeader(
                  isWideDesktop: isWideDesktop,
                  showDesktopBadges: showDesktopBadges,
                  isCompactHeader: isCompactHeader,
                ),

                // Chat Message Stream or Empty State
                Expanded(
                  child: messages.isEmpty && !isThinking
                      ? ChatEmptyState(
                          onSelectPrompt: (prompt) {
                            _handleSendMessage(prompt);
                          },
                        )
                      : ListView.builder(
                          controller: _scrollController,
                          padding: const EdgeInsets.fromLTRB(20, 18, 20, 18),
                          itemCount: messages.length + (isThinking ? 1 : 0),
                          itemBuilder: (context, index) {
                            if (index < messages.length) {
                              final msg = messages[index];
                              return ChatMessageBubble(
                                message: msg,
                                onBookAppointment: widget.onBookAppointment,
                                onSelectFollowUp: (followUp) {
                                  final lower = followUp.toLowerCase();
                                  if (lower.startsWith(
                                        'book appointment with ',
                                      ) &&
                                      widget.onBookAppointment != null) {
                                    final dept = followUp
                                        .substring(
                                          'Book appointment with '.length,
                                        )
                                        .trim();
                                    widget.onBookAppointment!(dept);
                                    return;
                                  }
                                  _handleSendMessage(followUp);
                                },
                                onRetry: () {
                                  _service.retryLastMessage();
                                },
                                onRateFeedback: (helpful) {
                                  _service.submitFeedback(
                                    msg.id,
                                    helpful: helpful,
                                  );
                                },
                              );
                            } else {
                              return const ChatTypingIndicator();
                            }
                          },
                        ),
                ),

                // Sticky Bottom Composer
                ChatComposer(
                  controller: _inputController,
                  isThinking: isThinking,
                  onSend: _handleSendMessage,
                ),
              ],
            ),
          ),

          // Context Care Guide Panel on wide desktop
          if (isWideDesktop && _showContextPanel)
            ChatContextPanel(
              onClose: () => setState(() => _showContextPanel = false),
              onOpenBooking: widget.onBookAppointment == null
                  ? null
                  : () => widget.onBookAppointment!('General Medicine'),
              onOpenRecords: widget.onOpenRecords,
              onOpenQueueBoard: _openQueueBoard,
            ),
        ],
      ),
    );
  }

  Widget _buildChatHeader({
    required bool isWideDesktop,
    required bool showDesktopBadges,
    required bool isCompactHeader,
  }) {
    return Container(
      padding: EdgeInsets.symmetric(
        horizontal: isCompactHeader ? 12 : 20,
        vertical: 12,
      ),
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(
          bottom: BorderSide(color: Color(0xFFE5E0F5), width: 1),
        ),
      ),
      child: Row(
        children: [
          // CareFlow AI Avatar
          Container(
            width: isCompactHeader ? 36 : 42,
            height: isCompactHeader ? 36 : 42,
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [
                  Color(0xFF7C5CFC),
                  Color(0xFF1D72FE),
                  Color(0xFF06B6D4),
                ],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(isCompactHeader ? 11 : 14),
              boxShadow: [
                BoxShadow(
                  color: const Color(0xFF7C5CFC).withValues(alpha: 0.22),
                  blurRadius: 10,
                  offset: const Offset(0, 3),
                ),
              ],
            ),
            child: Icon(
              Icons.auto_awesome_rounded,
              color: Colors.white,
              size: isCompactHeader ? 18 : 20,
            ),
          ),
          SizedBox(width: isCompactHeader ? 9 : 12),

          // Title & Subtitle
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Wrap(
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 6,
                  runSpacing: 4,
                  children: [
                    Text(
                      'AI Care Assistant',
                      style: TextStyle(
                        color: const Color(0xFF0F172A),
                        fontSize: isCompactHeader ? 14.5 : 16,
                        fontWeight: FontWeight.w800,
                        letterSpacing: -0.2,
                      ),
                    ),
                    if (!isCompactHeader)
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 7,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xFFECFDF5),
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: const Color(0xFFA7F3D0)),
                        ),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.circle,
                              size: 6,
                              color: Color(0xFF10B981),
                            ),
                            SizedBox(width: 4),
                            Text(
                              'Online',
                              style: TextStyle(
                                color: Color(0xFF047857),
                                fontSize: 10.5,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ],
                        ),
                      ),
                    if (showDesktopBadges)
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xFFF3F0FF),
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: const Color(0xFFDDD6FE)),
                        ),
                        child: const Text(
                          'CareFlow ML Triage',
                          style: TextStyle(
                            color: Color(0xFF5B21B6),
                            fontSize: 10.5,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 2),
                Text(
                  isCompactHeader
                      ? 'Online • Healthcare guidance'
                      : 'Your healthcare guidance companion',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: Color(0xFF64748B),
                    fontSize: 11.5,
                    fontWeight: FontWeight.w400,
                  ),
                ),
              ],
            ),
          ),

          if (showDesktopBadges) ...[
            TextButton.icon(
              onPressed: _openQueueBoard,
              icon: const Icon(Icons.tv_rounded, size: 16),
              label: const Text(
                'Live Queue',
                style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
              ),
              style: TextButton.styleFrom(
                foregroundColor: const Color(0xFF1D72FE),
                backgroundColor: const Color(0xFFEFF6FF),
                padding: const EdgeInsets.symmetric(
                  horizontal: 11,
                  vertical: 8,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
            ),
            const SizedBox(width: 6),
          ],

          // Care Guide toggle (Desktop sidebar or Mobile/Tablet modal sheet)
          IconButton(
            tooltip: isWideDesktop
                ? (_showContextPanel ? 'Hide Care Guide' : 'Show Care Guide')
                : 'Open Care Guide',
            onPressed: isWideDesktop
                ? () => setState(() => _showContextPanel = !_showContextPanel)
                : _openCareGuideSheet,
            constraints: isCompactHeader
                ? const BoxConstraints(minWidth: 34, minHeight: 34)
                : null,
            padding: isCompactHeader ? const EdgeInsets.all(6) : null,
            icon: Icon(
              Icons.view_sidebar_outlined,
              size: 19,
              color: (isWideDesktop && _showContextPanel)
                  ? const Color(0xFF7C5CFC)
                  : const Color(0xFF64748B),
            ),
          ),

          const SizedBox(width: 4),

          // New Chat Button
          OutlinedButton.icon(
            onPressed: _handleNewChat,
            icon: const Icon(Icons.add_rounded, size: 16),
            label: Text(
              isCompactHeader ? 'New' : 'New Chat',
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
            ),
            style: OutlinedButton.styleFrom(
              foregroundColor: const Color(0xFF7C5CFC),
              backgroundColor: const Color(0xFFFAF8FF),
              side: const BorderSide(color: Color(0xFFDDD6FE)),
              padding: EdgeInsets.symmetric(
                horizontal: isCompactHeader ? 9 : 12,
                vertical: 7,
              ),
              minimumSize: Size.zero,
              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
            ),
          ),

          const SizedBox(width: 2),

          // More Options Menu
          PopupMenuButton<String>(
            tooltip: 'More options',
            padding: isCompactHeader ? const EdgeInsets.all(4) : const EdgeInsets.all(8),
            icon: const Icon(
              Icons.more_vert_rounded,
              color: Color(0xFF64748B),
              size: 20,
            ),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(14),
            ),
            onSelected: (value) {
              if (value == 'new_chat') {
                _handleNewChat();
              } else if (value == 'clear') {
                _handleClearChat();
              } else if (value == 'toggle_guide') {
                if (isWideDesktop) {
                  setState(() => _showContextPanel = !_showContextPanel);
                } else {
                  _openCareGuideSheet();
                }
              } else if (value == 'live_queue') {
                _openQueueBoard();
              }
            },
            itemBuilder: (context) => [
              const PopupMenuItem(
                value: 'new_chat',
                child: Row(
                  children: [
                    Icon(
                      Icons.add_comment_outlined,
                      size: 18,
                      color: Color(0xFF7C5CFC),
                    ),
                    SizedBox(width: 10),
                    Text('Start new chat', style: TextStyle(fontSize: 13)),
                  ],
                ),
              ),
              const PopupMenuItem(
                value: 'clear',
                child: Row(
                  children: [
                    Icon(
                      Icons.cleaning_services_outlined,
                      size: 18,
                      color: Color(0xFF64748B),
                    ),
                    SizedBox(width: 10),
                    Text('Clear conversation', style: TextStyle(fontSize: 13)),
                  ],
                ),
              ),
              const PopupMenuItem(
                value: 'live_queue',
                child: Row(
                  children: [
                    Icon(Icons.tv_rounded, size: 18, color: Color(0xFF1D72FE)),
                    SizedBox(width: 10),
                    Text('Live OPD Queue', style: TextStyle(fontSize: 13)),
                  ],
                ),
              ),
              PopupMenuItem(
                value: 'toggle_guide',
                child: Row(
                  children: [
                    Icon(
                      (isWideDesktop && _showContextPanel)
                          ? Icons.visibility_off_outlined
                          : Icons.visibility_outlined,
                      size: 18,
                      color: const Color(0xFF64748B),
                    ),
                    const SizedBox(width: 10),
                    Text(
                      isWideDesktop
                          ? (_showContextPanel
                              ? 'Hide Care Guide'
                              : 'Show Care Guide')
                          : 'Open Care Guide',
                      style: const TextStyle(fontSize: 13),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
