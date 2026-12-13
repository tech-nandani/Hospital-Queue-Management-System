import 'package:flutter/material.dart';

class ChatEmptyState extends StatelessWidget {
  final ValueChanged<String> onSelectPrompt;

  const ChatEmptyState({
    super.key,
    required this.onSelectPrompt,
  });

  static const List<Map<String, String>> _prompts = [
    {
      'icon': '🤒',
      'label': 'I have a fever',
      'detail': 'Body heat, chills or shivering',
      'dept': 'General Medicine',
    },
    {
      'icon': '🤕',
      'label': 'I have a headache',
      'detail': 'Migraine, tension or dizziness',
      'dept': 'Neurology',
    },
    {
      'icon': '🤢',
      'label': 'I have stomach pain',
      'detail': 'Cramps, indigestion or nausea',
      'dept': 'Gastroenterology',
    },
    {
      'icon': '🫁',
      'label': "I'm having breathing problems",
      'detail': 'Cough, wheezing or breathlessness',
      'dept': 'Urgent Triage',
    },
  ];

  static const List<String> _quickQuestions = [
    'I have skin rash and itching',
    'What should I bring with me?',
    'How do I book an appointment?',
    'What are my active queue updates?',
  ];

  @override
  Widget build(BuildContext context) {
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 24),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 740),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              // Modern CareFlow AI Hero Card
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 26),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [Color(0xFFFFFFFF), Color(0xFFF5F3FF), Color(0xFFEFF6FF)],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(color: const Color(0xFFDDD6FE), width: 1.2),
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF7C5CFC).withValues(alpha: 0.08),
                      blurRadius: 24,
                      offset: const Offset(0, 8),
                    ),
                  ],
                ),
                child: Column(
                  children: [
                    Container(
                      width: 64,
                      height: 64,
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(
                          colors: [Color(0xFF7C5CFC), Color(0xFF1D72FE), Color(0xFF06B6D4)],
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                        ),
                        borderRadius: BorderRadius.circular(20),
                        boxShadow: [
                          BoxShadow(
                            color: const Color(0xFF7C5CFC).withValues(alpha: 0.28),
                            blurRadius: 18,
                            offset: const Offset(0, 8),
                          ),
                        ],
                      ),
                      child: const Icon(
                        Icons.auto_awesome_rounded,
                        color: Colors.white,
                        size: 30,
                      ),
                    ),
                    const SizedBox(height: 16),
                    const Text(
                      "Hi! I'm CareFlow AI.",
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: Color(0xFF0F172A),
                        fontSize: 25,
                        fontWeight: FontWeight.w900,
                        letterSpacing: -0.5,
                      ),
                    ),
                    const SizedBox(height: 8),
                    const Text(
                      "Tell me what you're feeling, and I'll help you understand which hospital department may be appropriate.",
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: Color(0xFF475569),
                        fontSize: 14,
                        height: 1.5,
                        fontWeight: FontWeight.w400,
                      ),
                    ),
                    const SizedBox(height: 16),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      alignment: WrapAlignment.center,
                      children: const [
                        _FeaturePill(
                          icon: Icons.psychology_alt_rounded,
                          label: 'NLP Triage',
                          color: Color(0xFF7C5CFC),
                        ),
                        _FeaturePill(
                          icon: Icons.local_hospital_rounded,
                          label: '15 Specialties',
                          color: Color(0xFF1D72FE),
                        ),
                        _FeaturePill(
                          icon: Icons.health_and_safety_rounded,
                          label: 'Emergency Check',
                          color: Color(0xFFE11D48),
                        ),
                      ],
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 22),

              // Suggestion Prompts Header
              Align(
                alignment: Alignment.centerLeft,
                child: Padding(
                  padding: const EdgeInsets.only(left: 4, bottom: 10),
                  child: Row(
                    children: [
                      const Text(
                        'QUICK SUGGESTIONS',
                        style: TextStyle(
                          color: Color(0xFF5B21B6),
                          fontSize: 11,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 0.8,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Container(
                          height: 1,
                          color: const Color(0xFFE2E8F0),
                        ),
                      ),
                    ],
                  ),
                ),
              ),

              // Grid of Prompt Cards
              LayoutBuilder(
                builder: (context, constraints) {
                  final isNarrow = constraints.maxWidth < 580;
                  final itemWidth = isNarrow
                      ? constraints.maxWidth
                      : (constraints.maxWidth - 12) / 2;

                  return Wrap(
                    spacing: 12,
                    runSpacing: 12,
                    children: _prompts.map((p) {
                      return SizedBox(
                        width: itemWidth,
                        child: _PromptSuggestionCard(
                          icon: p['icon']!,
                          label: p['label']!,
                          detail: p['detail']!,
                          deptBadge: p['dept']!,
                          onTap: () => onSelectPrompt(p['label']!),
                        ),
                      );
                    }).toList(),
                  );
                },
              ),

              const SizedBox(height: 18),

              // Common Follow-up Pills
              Wrap(
                spacing: 8,
                runSpacing: 8,
                alignment: WrapAlignment.center,
                children: _quickQuestions.map((q) {
                  return ActionChip(
                    onPressed: () => onSelectPrompt(q),
                    avatar: const Icon(
                      Icons.bolt_rounded,
                      size: 14,
                      color: Color(0xFF7C5CFC),
                    ),
                    backgroundColor: Colors.white,
                    side: const BorderSide(color: Color(0xFFE2E8F0)),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(20),
                    ),
                    label: Text(
                      q,
                      style: const TextStyle(
                        color: Color(0xFF334155),
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  );
                }).toList(),
              ),

              const SizedBox(height: 18),
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    Icons.security_rounded,
                    size: 14,
                    color: const Color(0xFF64748B).withValues(alpha: 0.8),
                  ),
                  const SizedBox(width: 6),
                  const Flexible(
                    child: Text(
                      'Guidance only — not a substitute for clinical diagnosis.',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: Color(0xFF64748B),
                        fontSize: 11.5,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _FeaturePill extends StatelessWidget {
  final IconData icon;
  final String label;
  final Color color;

  const _FeaturePill({
    required this.icon,
    required this.label,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.9),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: color.withValues(alpha: 0.2)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 13, color: color),
          const SizedBox(width: 5),
          Flexible(
            child: Text(
              label,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: color,
                fontSize: 11,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _PromptSuggestionCard extends StatefulWidget {
  final String icon;
  final String label;
  final String detail;
  final String deptBadge;
  final VoidCallback onTap;

  const _PromptSuggestionCard({
    required this.icon,
    required this.label,
    required this.detail,
    required this.deptBadge,
    required this.onTap,
  });

  @override
  State<_PromptSuggestionCard> createState() => _PromptSuggestionCardState();
}

class _PromptSuggestionCardState extends State<_PromptSuggestionCard> {
  bool _hovered = false;

  @override
  Widget build(BuildContext context) {
    return MouseRegion(
      onEnter: (_) => setState(() => _hovered = true),
      onExit: (_) => setState(() => _hovered = false),
      child: InkWell(
        onTap: widget.onTap,
        borderRadius: BorderRadius.circular(16),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 160),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: _hovered ? const Color(0xFFFAF8FF) : Colors.white,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: _hovered
                  ? const Color(0xFF7C5CFC)
                  : const Color(0xFFE2E8F0),
              width: _hovered ? 1.4 : 1.0,
            ),
            boxShadow: [
              BoxShadow(
                color: _hovered
                    ? const Color(0xFF7C5CFC).withValues(alpha: 0.12)
                    : const Color(0xFF0F172A).withValues(alpha: 0.03),
                blurRadius: _hovered ? 16 : 10,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: Row(
            children: [
              Container(
                width: 42,
                height: 42,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: _hovered
                      ? const Color(0xFFEDE9FE)
                      : const Color(0xFFF3F0FF),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  widget.icon,
                  style: const TextStyle(fontSize: 20),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      widget.label,
                      style: const TextStyle(
                        color: Color(0xFF0F172A),
                        fontSize: 13.5,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      widget.detail,
                      style: const TextStyle(
                        color: Color(0xFF64748B),
                        fontSize: 11.5,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 6),
              Icon(
                Icons.arrow_forward_rounded,
                size: 16,
                color: _hovered
                    ? const Color(0xFF7C5CFC)
                    : const Color(0xFF94A3B8),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
