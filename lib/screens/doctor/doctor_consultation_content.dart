import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';

import '../../models/queue_patient.dart';
import '../../services/patient_api_service.dart';
import '../../services/queue_service.dart';
import '../../theme/app_colors.dart';

class DoctorConsultationContent extends StatefulWidget {
  final QueuePatient? patient;
  final List<QueuePatient> availablePatients;
  final ValueChanged<QueuePatient>? onSelectPatient;
  final ValueChanged<String>? onComplete;
  final VoidCallback? onCancel;
  final void Function(int tabIndex)? onNavigateToTab;

  const DoctorConsultationContent({
    super.key,
    this.patient,
    this.availablePatients = const [],
    this.onSelectPatient,
    this.onComplete,
    this.onCancel,
    this.onNavigateToTab,
  });

  @override
  State<DoctorConsultationContent> createState() => _DoctorConsultationContentState();
}

class _DoctorConsultationContentState extends State<DoctorConsultationContent> {
  // Context state
  QueuePatient? _currentPatient;
  bool _isLoadingContext = false;
  String? _contextError;

  // Patient contextual clinical data from backend
  List<String> _alerts = [];
  List<Map<String, dynamic>> _history = [];
  List<Map<String, dynamic>> _currentMedications = [];
  List<String> _availableTests = [
    'Complete Blood Count (CBC)',
    'Lipid Profile',
    'ECG',
    'Chest X-Ray',
    'Blood Sugar (Fasting)',
    'HbA1c',
  ];
  List<String> _commonDiagnoses = [
    'Acute Bronchitis',
    'Hypertension',
    'Type 2 Diabetes',
    'Upper Respiratory Tract Infection (URTI)',
    'Allergic Rhinitis',
    'Acute Gastroenteritis',
    'Migraine Headache',
    'Bronchial Asthma',
  ];

  // ==========================================
  // CLINICAL FORM CONTROLLERS & STATE
  // ==========================================

  // Chief Complaint & Symptoms
  final TextEditingController _complaintCtrl = TextEditingController();
  final List<String> _symptoms = [];
  String _symptomDuration = '3 days';
  String _symptomSeverity = 'Moderate';

  // Vital Signs
  final TextEditingController _bpCtrl = TextEditingController();
  final TextEditingController _pulseCtrl = TextEditingController();
  final TextEditingController _tempCtrl = TextEditingController();
  final TextEditingController _spo2Ctrl = TextEditingController();
  final TextEditingController _weightCtrl = TextEditingController();
  final TextEditingController _heightCtrl = TextEditingController();
  final String _vitalsLastUpdated = 'Today, 10:15 AM';

  // Clinical Examination / Notes
  final TextEditingController _notesCtrl = TextEditingController();
  bool _isBold = false;
  bool _isItalic = false;
  bool _isUnderline = false;

  // Diagnosis
  String _primaryDiagnosis = 'Acute Bronchitis';
  final List<String> _additionalDiagnoses = [];

  // Prescription Items
  final List<_PrescriptionRowItem> _prescriptionItems = [];

  // Investigations / Lab Tests
  final Set<String> _selectedInvestigations = {};

  // Advice to Patient
  final TextEditingController _adviceCtrl = TextEditingController();

  // Next Steps
  bool _stepFollowup = true;
  bool _stepLifestyle = true;
  bool _stepEducation = false;
  bool _stepReferral = false;

  // Follow-up
  bool _followupRequired = true;
  DateTime _followupDate = DateTime.now().add(const Duration(days: 7));
  String _followupTime = '10:00 AM';
  final TextEditingController _followupNotesCtrl = TextEditingController(text: 'Reassess symptoms and review reports');

  // Action status
  bool _isSavingDraft = false;
  bool _isCompleting = false;

  @override
  void initState() {
    super.initState();
    _currentPatient = widget.patient ?? _pickFallbackPatient();
    _initPatientData();
  }

  @override
  void didUpdateWidget(covariant DoctorConsultationContent oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.patient?.id != oldWidget.patient?.id) {
      setState(() {
        _currentPatient = widget.patient ?? _pickFallbackPatient();
      });
      _initPatientData();
    }
  }

  @override
  void dispose() {
    _complaintCtrl.dispose();
    _bpCtrl.dispose();
    _pulseCtrl.dispose();
    _tempCtrl.dispose();
    _spo2Ctrl.dispose();
    _weightCtrl.dispose();
    _heightCtrl.dispose();
    _notesCtrl.dispose();
    _adviceCtrl.dispose();
    _followupNotesCtrl.dispose();
    for (final item in _prescriptionItems) {
      item.dispose();
    }
    super.dispose();
  }

  QueuePatient? _pickFallbackPatient() {
    if (widget.availablePatients.isEmpty) return null;
    // Prefer In Consultation -> Calling -> Waiting -> first
    return widget.availablePatients.firstWhere(
          (p) => p.status == 'In Consultation',
          orElse: () => widget.availablePatients.firstWhere(
            (p) => p.status == 'Calling',
            orElse: () => widget.availablePatients.firstWhere(
              (p) => p.status == 'Waiting',
              orElse: () => widget.availablePatients.first,
            ),
          ),
        );
  }

  void _initPatientData() {
    final p = _currentPatient;
    if (p == null) return;

    // Reset controllers
    _complaintCtrl.text = p.reason;
    _symptoms.clear();
    if (p.symptoms != null && p.symptoms!.isNotEmpty) {
      for (final s in p.symptoms!.split(',')) {
        final clean = s.trim();
        if (clean.isNotEmpty && !_symptoms.contains(clean)) _symptoms.add(clean);
      }
    } else {
      // Default initial tags derived from reason
      if (p.reason.isNotEmpty && p.reason != 'General Consultation') {
        _symptoms.add(p.reason);
      }
    }

    _symptomDuration = p.symptomDuration ?? '3 days';
    _symptomSeverity = p.symptomSeverity ?? 'Moderate';

    // Vitals
    _bpCtrl.text = p.vitalBp ?? '';
    _pulseCtrl.text = p.vitalPulse ?? '';
    _tempCtrl.text = p.vitalTemp ?? '';
    _spo2Ctrl.text = p.vitalSpo2 ?? '';
    _weightCtrl.text = p.vitalWeight ?? '';
    _heightCtrl.text = p.vitalHeight ?? '';

    // Notes & Advice
    _notesCtrl.text = p.clinicalNotes ?? '';
    _adviceCtrl.text = p.treatmentAdvice ?? '';
    _followupNotesCtrl.text = p.followUpNotes ?? 'Reassess symptoms and review reports';
    _followupTime = p.followUpTime ?? '10:00 AM';

    if (p.followUpDate != null && p.followUpDate!.isNotEmpty) {
      try {
        _followupDate = DateTime.parse(p.followUpDate!);
        _followupRequired = true;
      } catch (_) {}
    }

    // Diagnoses
    if (p.diagnosis != null && p.diagnosis!.isNotEmpty) {
      _primaryDiagnosis = p.diagnosis!;
      if (!_commonDiagnoses.contains(_primaryDiagnosis)) {
        _commonDiagnoses.insert(0, _primaryDiagnosis);
      }
    }

    _additionalDiagnoses.clear();
    if (p.additionalDiagnosis != null && p.additionalDiagnosis!.isNotEmpty) {
      for (final d in p.additionalDiagnosis!.split(',')) {
        final clean = d.trim();
        if (clean.isNotEmpty) _additionalDiagnoses.add(clean);
      }
    }

    // Investigations
    _selectedInvestigations.clear();
    if (p.investigations != null && p.investigations!.isNotEmpty) {
      for (final inv in p.investigations!.split(',')) {
        final clean = inv.trim();
        if (clean.isNotEmpty) _selectedInvestigations.add(clean);
      }
    }

    // Next steps
    if (p.nextSteps != null && p.nextSteps!.isNotEmpty) {
      final s = p.nextSteps!;
      _stepFollowup = s.contains('Schedule follow-up');
      _stepLifestyle = s.contains('lifestyle');
      _stepEducation = s.contains('education');
      _stepReferral = s.contains('specialist');
    }

    // Prescription Items
    for (final item in _prescriptionItems) {
      item.dispose();
    }
    _prescriptionItems.clear();

    if (p.prescriptionItems != null && p.prescriptionItems!.isNotEmpty) {
      try {
        final list = jsonDecode(p.prescriptionItems!) as List<dynamic>;
        for (final item in list) {
          if (item is Map<String, dynamic>) {
            _prescriptionItems.add(_PrescriptionRowItem(
              name: item['name']?.toString() ?? '',
              dosage: item['dosage']?.toString() ?? '1 tablet',
              frequency: item['frequency']?.toString() ?? 'Once daily',
              duration: item['duration']?.toString() ?? '5 days',
              instructions: item['instructions']?.toString() ?? 'After food',
            ));
          }
        }
      } catch (_) {}
    } else if (p.prescription != null && p.prescription!.isNotEmpty) {
      // Parse plain text prescription
      for (final line in p.prescription!.split('\n')) {
        final clean = line.replaceAll(RegExp(r'^\d+\.\s*'), '').trim();
        if (clean.isNotEmpty) {
          _prescriptionItems.add(_PrescriptionRowItem(
            name: clean,
            dosage: '1 tablet',
            frequency: 'Twice daily',
            duration: '3 days',
            instructions: 'After meals',
          ));
        }
      }
    }

    _fetchConsultationContext();
  }

  Future<void> _fetchConsultationContext() async {
    final p = _currentPatient;
    if (p == null) return;
    final aptId = int.tryParse(p.id);
    if (aptId == null) return;

    setState(() {
      _isLoadingContext = true;
      _contextError = null;
    });

    try {
      final data = await PatientApiService.instance.getConsultationContext(aptId);
      if (!mounted) return;

      final alertsData = data['alerts'] as List<dynamic>? ?? [];
      final historyData = data['history'] as List<dynamic>? ?? [];
      final medsData = data['current_medications'] as List<dynamic>? ?? [];
      final testsData = data['available_tests'] as List<dynamic>? ?? [];
      final diagnosesData = data['common_diagnoses'] as List<dynamic>? ?? [];

      setState(() {
        _alerts = alertsData.map((e) => e.toString()).toList();
        _history = historyData.cast<Map<String, dynamic>>();
        _currentMedications = medsData.cast<Map<String, dynamic>>();
        if (testsData.isNotEmpty) {
          _availableTests = testsData.map((e) => e.toString()).toList();
        }
        if (diagnosesData.isNotEmpty) {
          _commonDiagnoses = diagnosesData.map((e) => e.toString()).toList();
          if (!_commonDiagnoses.contains(_primaryDiagnosis)) {
            _commonDiagnoses.insert(0, _primaryDiagnosis);
          }
        }
        _isLoadingContext = false;
      });
    } catch (e) {
      if (mounted) {
        setState(() {
          _contextError = e.toString();
          _isLoadingContext = false;
        });
      }
    }
  }

  // ==========================================
  // ACTIONS: SAVE DRAFT & COMPLETE CONSULTATION
  // ==========================================

  String _buildPrescriptionString() {
    final sb = StringBuffer();
    for (int i = 0; i < _prescriptionItems.length; i++) {
      final item = _prescriptionItems[i];
      final name = item.nameCtrl.text.trim();
      if (name.isNotEmpty) {
        sb.writeln('${i + 1}. $name - ${item.dosageCtrl.text.trim()} - ${item.frequencyCtrl.text.trim()} - ${item.durationCtrl.text.trim()} (${item.instructionsCtrl.text.trim()})');
      }
    }
    return sb.toString().trim();
  }

  String _buildPrescriptionJson() {
    final list = <Map<String, String>>[];
    for (final item in _prescriptionItems) {
      final name = item.nameCtrl.text.trim();
      if (name.isNotEmpty) {
        list.add({
          'name': name,
          'dosage': item.dosageCtrl.text.trim(),
          'frequency': item.frequencyCtrl.text.trim(),
          'duration': item.durationCtrl.text.trim(),
          'instructions': item.instructionsCtrl.text.trim(),
        });
      }
    }
    return jsonEncode(list);
  }

  String _buildNextStepsString() {
    final steps = <String>[];
    if (_stepFollowup) steps.add('Schedule follow-up appointment');
    if (_stepLifestyle) steps.add('Advise lifestyle changes');
    if (_stepEducation) steps.add('Provide patient education');
    if (_stepReferral) steps.add('Refer to specialist');
    return steps.join(', ');
  }

  Future<void> _handleSaveDraft() async {
    final p = _currentPatient;
    if (p == null) return;
    final aptId = int.tryParse(p.id);
    if (aptId == null) return;

    setState(() => _isSavingDraft = true);
    final followUpDateStr = _followupRequired
        ? '${_followupDate.year}-${_followupDate.month.toString().padLeft(2, '0')}-${_followupDate.day.toString().padLeft(2, '0')}'
        : null;

    try {
      await PatientApiService.instance.saveConsultationDraft(
        aptId,
        diagnosis: _primaryDiagnosis,
        additionalDiagnosis: _additionalDiagnoses.join(', '),
        symptoms: _symptoms.join(', '),
        symptomDuration: _symptomDuration,
        symptomSeverity: _symptomSeverity,
        vitalBp: _bpCtrl.text.trim(),
        vitalPulse: _pulseCtrl.text.trim(),
        vitalTemp: _tempCtrl.text.trim(),
        vitalSpo2: _spo2Ctrl.text.trim(),
        vitalWeight: _weightCtrl.text.trim(),
        vitalHeight: _heightCtrl.text.trim(),
        clinicalNotes: _notesCtrl.text.trim(),
        prescription: _buildPrescriptionString(),
        prescriptionItems: _buildPrescriptionJson(),
        treatmentAdvice: _adviceCtrl.text.trim(),
        investigations: _selectedInvestigations.join(', '),
        nextSteps: _buildNextStepsString(),
        followUpDate: followUpDateStr,
        followUpTime: _followupTime,
        followUpNotes: _followupNotesCtrl.text.trim(),
      );

      if (!mounted) return;
      setState(() => _isSavingDraft = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Consultation draft saved for ${p.name}. You can return anytime.'),
          backgroundColor: const Color(0xFF2563EB),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() => _isSavingDraft = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Unable to save draft: $e'),
          backgroundColor: AppColors.error,
        ),
      );
    }
  }

  Future<void> _handleCompleteConsultation() async {
    final p = _currentPatient;
    if (p == null) return;

    // VALIDATION
    if (_complaintCtrl.text.trim().isEmpty) {
      _showValidationError('Chief Complaint is required. Please enter patient complaint.');
      return;
    }
    if (_primaryDiagnosis.trim().isEmpty) {
      _showValidationError('Primary Diagnosis is required. Please select or enter a diagnosis.');
      return;
    }

    final aptId = int.tryParse(p.id);
    if (aptId == null) return;

    setState(() => _isCompleting = true);
    final followUpDateStr = _followupRequired
        ? '${_followupDate.year}-${_followupDate.month.toString().padLeft(2, '0')}-${_followupDate.day.toString().padLeft(2, '0')}'
        : null;

    try {
      await PatientApiService.instance.completeConsultation(
        aptId,
        diagnosis: _primaryDiagnosis,
        additionalDiagnosis: _additionalDiagnoses.join(', '),
        symptoms: _symptoms.join(', '),
        symptomDuration: _symptomDuration,
        symptomSeverity: _symptomSeverity,
        vitalBp: _bpCtrl.text.trim(),
        vitalPulse: _pulseCtrl.text.trim(),
        vitalTemp: _tempCtrl.text.trim(),
        vitalSpo2: _spo2Ctrl.text.trim(),
        vitalWeight: _weightCtrl.text.trim(),
        vitalHeight: _heightCtrl.text.trim(),
        clinicalNotes: _notesCtrl.text.trim(),
        prescription: _buildPrescriptionString(),
        prescriptionItems: _buildPrescriptionJson(),
        treatmentAdvice: _adviceCtrl.text.trim(),
        investigations: _selectedInvestigations.join(', '),
        nextSteps: _buildNextStepsString(),
        followUpDate: followUpDateStr,
        followUpTime: _followupTime,
        followUpNotes: _followupNotesCtrl.text.trim(),
        scheduleFollowupAppointment: _followupRequired && _stepFollowup,
      );

      // Also notify local queue provider
      await QueueService.instance.completePatient(
        p.id,
        diagnosis: _primaryDiagnosis,
        symptoms: _symptoms.join(', '),
        clinicalNotes: _notesCtrl.text.trim(),
        prescription: _buildPrescriptionString(),
        treatmentAdvice: _adviceCtrl.text.trim(),
        followUpDate: followUpDateStr,
      );

      if (!mounted) return;
      setState(() => _isCompleting = false);

      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Consultation completed for ${p.name}. Medical record archived.'),
          backgroundColor: AppColors.success,
        ),
      );

      if (widget.onComplete != null) {
        widget.onComplete!(p.id);
      }
    } catch (e) {
      if (!mounted) return;
      setState(() => _isCompleting = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Unable to complete consultation: $e'),
          backgroundColor: AppColors.error,
        ),
      );
    }
  }

  void _showValidationError(String msg) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            const Icon(Icons.warning_amber_rounded, color: Colors.white),
            const SizedBox(width: 10),
            Expanded(child: Text(msg)),
          ],
        ),
        backgroundColor: const Color(0xFFEF4444),
      ),
    );
  }

  // ==========================================
  // MAIN BUILD
  // ==========================================

  @override
  Widget build(BuildContext context) {
    final patient = _currentPatient;

    if (patient == null) {
      return _buildNoPatientSelectedState();
    }

    return LayoutBuilder(
      builder: (context, constraints) {
        final isDesktop = constraints.maxWidth >= 1150;
        final isTablet = constraints.maxWidth >= 768 && constraints.maxWidth < 1150;

        return Column(
          children: [
            // SCROLLABLE CLINICAL WORKSPACE
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // 1. PAGE HEADER (Title + Subtitle + Breadcrumb + Switch Patient)
                    _buildPageHeader(),

                    if (_isLoadingContext) ...[
                      const SizedBox(height: 8),
                      const LinearProgressIndicator(minHeight: 3, backgroundColor: Color(0xFFE2E8F0), color: Color(0xFF2563EB)),
                    ],
                    if (_contextError != null) ...[
                      const SizedBox(height: 8),
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(color: const Color(0xFFFEF2F2), borderRadius: BorderRadius.circular(8), border: Border.all(color: const Color(0xFFFCA5A5))),
                        child: Row(
                          children: [
                            const Icon(Icons.info_outline, color: Color(0xFFDC2626), size: 16),
                            const SizedBox(width: 8),
                            Expanded(child: Text('Unable to refresh clinical context: $_contextError', style: const TextStyle(fontSize: 12, color: Color(0xFFDC2626)))),
                          ],
                        ),
                      ),
                    ],

                    const SizedBox(height: 16),

                    // 2. CURRENT PATIENT HEADER CARD (Horizontal white card)
                    _buildCurrentPatientHeader(patient),

                    const SizedBox(height: 16),

                    // 3. MAIN 3-COLUMN CLINICAL LAYOUT
                    if (isDesktop)
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          // Left Column: Alerts, History, Current Medications (~23%)
                          Expanded(
                            flex: 23,
                            child: _buildLeftColumn(patient),
                          ),
                          const SizedBox(width: 16),
                          // Center Column: Complaints, Symptoms, Notes, Diagnosis, Rx, Follow-up (~52%)
                          Expanded(
                            flex: 52,
                            child: _buildCenterColumn(patient),
                          ),
                          const SizedBox(width: 16),
                          // Right Column: Vitals, Investigations, Advice, Next Steps, AI (~25%)
                          Expanded(
                            flex: 25,
                            child: _buildRightColumn(patient),
                          ),
                        ],
                      )
                    else if (isTablet)
                      Column(
                        children: [
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(flex: 50, child: _buildLeftColumn(patient)),
                              const SizedBox(width: 16),
                              Expanded(flex: 50, child: _buildRightColumn(patient)),
                            ],
                          ),
                          const SizedBox(height: 16),
                          _buildCenterColumn(patient),
                        ],
                      )
                    else
                      Column(
                        children: [
                          _buildLeftColumn(patient),
                          const SizedBox(height: 16),
                          _buildCenterColumn(patient),
                          const SizedBox(height: 16),
                          _buildRightColumn(patient),
                        ],
                      ),
                  ],
                ),
              ),
            ),

            // 4. BOTTOM ACTION BAR (Sticky Save Draft & Complete Consultation)
            _buildBottomActionBar(),
          ],
        );
      },
    );
  }

  // ==========================================
  // 1. PAGE HEADER
  // ==========================================

  Widget _buildPageHeader() {
    return Row(
      children: [
        Container(
          height: 44,
          width: 44,
          decoration: BoxDecoration(
            color: const Color(0xFF2563EB),
            shape: BoxShape.circle,
            boxShadow: [
              BoxShadow(
                color: const Color(0xFF2563EB).withValues(alpha: 0.25),
                blurRadius: 8,
                offset: const Offset(0, 3),
              ),
            ],
          ),
          child: const Icon(
            Icons.medical_services_rounded,
            color: Colors.white,
            size: 22,
          ),
        ),
        const SizedBox(width: 12),
        const Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Consultation',
                style: TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFF0F172A),
                  letterSpacing: -0.3,
                ),
              ),
              SizedBox(height: 2),
              Text(
                'Conduct and manage patient consultation',
                style: TextStyle(
                  fontSize: 12.5,
                  color: Color(0xFF64748B),
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ),
        ),
        // Switch patient dropdown if multiple waiting
        if (widget.availablePatients.length > 1) ...[
          Container(
            height: 38,
            padding: const EdgeInsets.symmetric(horizontal: 10),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: const Color(0xFFE2E8F0)),
            ),
            child: DropdownButtonHideUnderline(
              child: DropdownButton<QueuePatient>(
                value: _currentPatient,
                icon: const Icon(Icons.swap_horiz_rounded, size: 18, color: Color(0xFF2563EB)),
                style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                onChanged: (pat) {
                  if (pat != null) {
                    setState(() => _currentPatient = pat);
                    _initPatientData();
                    if (widget.onSelectPatient != null) widget.onSelectPatient!(pat);
                  }
                },
                items: widget.availablePatients.map((pat) {
                  return DropdownMenuItem(
                    value: pat,
                    child: Text('${pat.name} (Token #${pat.token})'),
                  );
                }).toList(),
              ),
            ),
          ),
          const SizedBox(width: 12),
        ],
        // Breadcrumb
        const Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text('Dashboard', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF2563EB))),
            Padding(
              padding: EdgeInsets.symmetric(horizontal: 4),
              child: Icon(Icons.chevron_right_rounded, size: 14, color: Color(0xFF94A3B8)),
            ),
            Text('Consultation', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF64748B))),
          ],
        ),
      ],
    );
  }

  // ==========================================
  // 2. CURRENT PATIENT HEADER
  // ==========================================

  Widget _buildCurrentPatientHeader(QueuePatient patient) {
    final initials = patient.name.isNotEmpty
        ? patient.name.trim().split(' ').map((p) => p.isNotEmpty ? p[0].toUpperCase() : '').take(2).join()
        : 'PT';
    final patientCode = 'P-${1000 + (patient.patientId ?? int.tryParse(patient.id) ?? 1)}';

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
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
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          // Initials circle avatar
          CircleAvatar(
            radius: 28,
            backgroundColor: const Color(0xFFEFF6FF),
            child: Text(
              initials,
              style: const TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.w800,
                color: Color(0xFF2563EB),
              ),
            ),
          ),
          const SizedBox(width: 16),
          // Patient info
          Expanded(
            flex: 26,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  patient.name,
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w800,
                    color: Color(0xFF0F172A),
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 3),
                Text(
                  'Patient ID: $patientCode',
                  style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B), fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 3),
                Row(
                  children: [
                    const Icon(Icons.cake_outlined, size: 13, color: Color(0xFF94A3B8)),
                    const SizedBox(width: 4),
                    Text('${patient.age} years | ${patient.gender}', style: const TextStyle(fontSize: 11.5, color: Color(0xFF475569))),
                    const SizedBox(width: 10),
                    const Icon(Icons.phone_outlined, size: 13, color: Color(0xFF94A3B8)),
                    const SizedBox(width: 4),
                    Text(patient.phone.isNotEmpty ? patient.phone : 'Not available', style: const TextStyle(fontSize: 11.5, color: Color(0xFF475569))),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(width: 14),

          // Token No.
          _buildPatientHeaderMetric(
            icon: Icons.confirmation_number_outlined,
            iconColor: const Color(0xFF2563EB),
            label: 'Token No.',
            value: '# A-${patient.token.toString().padLeft(3, '0')}',
          ),
          const SizedBox(width: 14),

          // Appointment Time
          _buildPatientHeaderMetric(
            icon: Icons.calendar_today_rounded,
            iconColor: const Color(0xFF2563EB),
            label: 'Appointment Time',
            value: patient.time,
          ),
          const SizedBox(width: 14),

          // Department
          _buildPatientHeaderMetric(
            icon: Icons.medical_services_outlined,
            iconColor: const Color(0xFF2563EB),
            label: 'Department',
            value: patient.department,
          ),
          const SizedBox(width: 14),

          // Priority
          _buildPatientHeaderBadge(
            label: 'Priority',
            badgeText: patient.priority,
            badgeColor: patient.priority == 'Emergency'
                ? const Color(0xFFEF4444)
                : (patient.priority == 'Urgent' ? const Color(0xFFF59E0B) : const Color(0xFF2563EB)),
            badgeBg: patient.priority == 'Emergency'
                ? const Color(0xFFFEE2E2)
                : (patient.priority == 'Urgent' ? const Color(0xFFFFFBEB) : const Color(0xFFEFF6FF)),
          ),
          const SizedBox(width: 14),

          // Queue Status
          _buildPatientHeaderBadge(
            label: 'Queue Status',
            badgeText: patient.status,
            badgeColor: const Color(0xFF10B981),
            badgeBg: const Color(0xFFECFDF5),
          ),
        ],
      ),
    );
  }

  Widget _buildPatientHeaderMetric({
    required IconData icon,
    required Color iconColor,
    required String label,
    required String value,
  }) {
    return Expanded(
      flex: 16,
      child: Row(
        children: [
          Icon(icon, size: 20, color: iconColor),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(label, style: const TextStyle(fontSize: 10.5, color: Color(0xFF64748B), fontWeight: FontWeight.w600)),
                const SizedBox(height: 2),
                Text(value, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)), maxLines: 1, overflow: TextOverflow.ellipsis),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildPatientHeaderBadge({
    required String label,
    required String badgeText,
    required Color badgeColor,
    required Color badgeBg,
  }) {
    return Expanded(
      flex: 15,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(label, style: const TextStyle(fontSize: 10.5, color: Color(0xFF64748B), fontWeight: FontWeight.w600)),
          const SizedBox(height: 4),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: badgeBg,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Text(
              badgeText,
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w800,
                color: badgeColor,
              ),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ),
        ],
      ),
    );
  }

  // ==========================================
  // 3. LEFT COLUMN (Alerts, History, Current Meds)
  // ==========================================

  Widget _buildLeftColumn(QueuePatient patient) {
    return Column(
      children: [
        // A. IMPORTANT ALERTS CARD (Red warning card)
        _buildAlertsCard(),

        const SizedBox(height: 16),

        // B. PATIENT HISTORY TIMELINE
        _buildHistoryCard(),

        const SizedBox(height: 16),

        // C. CURRENT MEDICATIONS CARD
        _buildCurrentMedicationsCard(),
      ],
    );
  }

  Widget _buildAlertsCard() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFFFFF1F2), // Light soft red
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFFECDD3)),
      ),
      child: Stack(
        children: [
          Positioned(
            right: 0,
            bottom: 0,
            child: Icon(
              Icons.warning_amber_rounded,
              size: 56,
              color: const Color(0xFFFDA4AF).withValues(alpha: 0.35),
            ),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Row(
                children: [
                  Icon(Icons.warning_rounded, color: Color(0xFFE11D48), size: 18),
                  SizedBox(width: 8),
                  Text(
                    'Important Alerts',
                    style: TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w800,
                      color: Color(0xFF9F1239),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              if (_alerts.isEmpty)
                const Text(
                  'No critical alerts recorded.',
                  style: TextStyle(fontSize: 12, color: Color(0xFF9F1239), fontStyle: FontStyle.italic),
                )
              else
                ..._alerts.map((alert) => Padding(
                      padding: const EdgeInsets.only(bottom: 6),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Container(
                            margin: const EdgeInsets.only(top: 5),
                            height: 6,
                            width: 6,
                            decoration: const BoxDecoration(
                              color: Color(0xFFE11D48),
                              shape: BoxShape.circle,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              alert,
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: Color(0xFF881337),
                              ),
                            ),
                          ),
                        ],
                      ),
                    )),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildHistoryCard() {
    return Container(
      padding: const EdgeInsets.all(16),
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
              const Icon(Icons.access_time_rounded, size: 17, color: Color(0xFF2563EB)),
              const SizedBox(width: 8),
              const Text(
                'Patient History',
                style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
              ),
              const Spacer(),
              if (_history.isNotEmpty)
                InkWell(
                  onTap: () => _showAllHistoryDialog(),
                  child: const Row(
                    children: [
                      Text('View All', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF2563EB))),
                      Icon(Icons.chevron_right_rounded, size: 14, color: Color(0xFF2563EB)),
                    ],
                  ),
                ),
            ],
          ),
          const SizedBox(height: 14),
          if (_history.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 16),
              child: Center(
                child: Text('No previous visits available.', style: TextStyle(fontSize: 12, color: Color(0xFF94A3B8))),
              ),
            )
          else
            ...List.generate(_history.take(4).length, (i) {
              final v = _history[i];
              final colors = [const Color(0xFFEF4444), const Color(0xFF10B981), const Color(0xFF2563EB), const Color(0xFF8B5CF6)];
              final dotColor = colors[i % colors.length];

              return Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Column(
                    children: [
                      Container(
                        height: 8,
                        width: 8,
                        decoration: BoxDecoration(color: dotColor, shape: BoxShape.circle),
                      ),
                      if (i < _history.take(4).length - 1)
                        Container(height: 38, width: 1.5, color: const Color(0xFFE2E8F0)),
                    ],
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Text(v['date'] ?? '', style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFF0F172A))),
                              const SizedBox(width: 6),
                              Expanded(
                                child: Text(v['visit_type'] ?? 'Visit', style: const TextStyle(fontSize: 11, color: Color(0xFF64748B)), maxLines: 1, overflow: TextOverflow.ellipsis),
                              ),
                            ],
                          ),
                          Text(v['diagnosis'] ?? '', style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF2563EB))),
                          Text(v['doctor'] ?? '', style: const TextStyle(fontSize: 10.5, color: Color(0xFF94A3B8))),
                        ],
                      ),
                    ),
                  ),
                ],
              );
            }),
        ],
      ),
    );
  }

  Widget _buildCurrentMedicationsCard() {
    return Container(
      padding: const EdgeInsets.all(16),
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
              const Icon(Icons.medication_rounded, size: 17, color: Color(0xFF2563EB)),
              const SizedBox(width: 8),
              const Text(
                'Current Medications',
                style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
              ),
              const Spacer(),
              if (_currentMedications.isNotEmpty)
                InkWell(
                  onTap: () => _showAllMedicationsDialog(),
                  child: const Row(
                    children: [
                      Text('View All', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF2563EB))),
                      Icon(Icons.chevron_right_rounded, size: 14, color: Color(0xFF2563EB)),
                    ],
                  ),
                ),
            ],
          ),
          const SizedBox(height: 14),
          if (_currentMedications.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 16),
              child: Center(
                child: Text('No current medications.', style: TextStyle(fontSize: 12, color: Color(0xFF94A3B8))),
              ),
            )
          else
            ...List.generate(_currentMedications.take(4).length, (i) {
              final med = _currentMedications[i];
              final colors = [const Color(0xFF10B981), const Color(0xFF2563EB), const Color(0xFF8B5CF6)];
              final dotColor = colors[i % colors.length];

              return Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Row(
                  children: [
                    Container(height: 7, width: 7, decoration: BoxDecoration(color: dotColor, shape: BoxShape.circle)),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        med['name'] ?? '',
                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    Text(
                      med['frequency'] ?? 'Once daily',
                      style: const TextStyle(fontSize: 11, color: Color(0xFF64748B), fontWeight: FontWeight.w500),
                    ),
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }

  // ==========================================
  // 4. CENTER COLUMN (Complaints, Notes, Diagnosis, Prescription, Follow-up)
  // ==========================================

  Widget _buildCenterColumn(QueuePatient patient) {
    return Column(
      children: [
        // A. CHIEF COMPLAINT & SYMPTOMS CARD
        _buildChiefComplaintCard(),

        const SizedBox(height: 16),

        // B. CLINICAL EXAMINATION / NOTES CARD
        _buildClinicalNotesCard(),

        const SizedBox(height: 16),

        // C. DIAGNOSIS CARD
        _buildDiagnosisCard(),

        const SizedBox(height: 16),

        // D. PRESCRIPTION TABLE CARD
        _buildPrescriptionCard(),

        const SizedBox(height: 16),

        // E. FOLLOW-UP CARD
        _buildFollowupCard(),
      ],
    );
  }

  Widget _buildChiefComplaintCard() {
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
              Icon(Icons.assignment_outlined, size: 17, color: Color(0xFF2563EB)),
              SizedBox(width: 8),
              Text(
                'Chief Complaint & Symptoms',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Chief Complaint input
          const Text('Chief Complaint *', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFF334155))),
          const SizedBox(height: 6),
          TextField(
            controller: _complaintCtrl,
            style: const TextStyle(fontSize: 13, color: Color(0xFF0F172A)),
            decoration: InputDecoration(
              hintText: 'Enter patient primary complaint',
              hintStyle: const TextStyle(fontSize: 12, color: Color(0xFF94A3B8)),
              filled: true,
              fillColor: const Color(0xFFF8FAFC),
              contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: const BorderSide(color: Color(0xFFE2E8F0))),
              enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: const BorderSide(color: Color(0xFFE2E8F0))),
              focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: const BorderSide(color: Color(0xFF2563EB))),
            ),
          ),

          const SizedBox(height: 12),

          // Symptoms chips
          const Text('Symptoms', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFF334155))),
          const SizedBox(height: 6),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              ..._symptoms.map((symptom) => Chip(
                    label: Text(symptom),
                    labelStyle: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: Color(0xFF2563EB)),
                    backgroundColor: const Color(0xFFEFF6FF),
                    side: const BorderSide(color: Color(0xFFBFDBFE)),
                    deleteIcon: const Icon(Icons.close_rounded, size: 14, color: Color(0xFF2563EB)),
                    onDeleted: () {
                      setState(() => _symptoms.remove(symptom));
                    },
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                  )),
              ActionChip(
                onPressed: _showAddSymptomDialog,
                avatar: const Icon(Icons.add_rounded, size: 16, color: Color(0xFF2563EB)),
                label: const Text('Add'),
                labelStyle: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFF2563EB)),
                backgroundColor: Colors.white,
                side: const BorderSide(color: Color(0xFFBFDBFE)),
                padding: const EdgeInsets.symmetric(horizontal: 6),
              ),
            ],
          ),

          const SizedBox(height: 12),

          // Duration & Severity dropdowns
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Duration', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF64748B))),
                    const SizedBox(height: 4),
                    _buildFormDropdown(
                      value: _symptomDuration,
                      items: const ['Today', '1 day', '2 days', '3 days', '5 days', '1 week', '2 weeks', '1 month'],
                      onChanged: (v) {
                        if (v != null) setState(() => _symptomDuration = v);
                      },
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Severity', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF64748B))),
                    const SizedBox(height: 4),
                    _buildFormDropdown(
                      value: _symptomSeverity,
                      items: const ['Mild', 'Moderate', 'Severe'],
                      onChanged: (v) {
                        if (v != null) setState(() => _symptomSeverity = v);
                      },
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

  Widget _buildClinicalNotesCard() {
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
              Icon(Icons.edit_note_rounded, size: 20, color: Color(0xFF2563EB)),
              SizedBox(width: 8),
              Text(
                'Clinical Examination / Notes',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
              ),
            ],
          ),
          const SizedBox(height: 10),

          // Formatting Toolbar
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            decoration: BoxDecoration(
              color: const Color(0xFFF8FAFC),
              borderRadius: const BorderRadius.vertical(top: Radius.circular(10)),
              border: Border.all(color: const Color(0xFFE2E8F0)),
            ),
            child: Row(
              children: [
                _buildToolbarButton('B', isSelected: _isBold, onTap: () => setState(() => _isBold = !_isBold)),
                _buildToolbarButton('I', isSelected: _isItalic, onTap: () => setState(() => _isItalic = !_isItalic)),
                _buildToolbarButton('U', isSelected: _isUnderline, onTap: () => setState(() => _isUnderline = !_isUnderline)),
                const SizedBox(width: 8),
                const VerticalDivider(width: 1),
                const SizedBox(width: 8),
                IconButton(
                  icon: const Icon(Icons.format_list_bulleted_rounded, size: 16),
                  tooltip: 'Bullet List',
                  onPressed: () {
                    _notesCtrl.text += '\n• ';
                  },
                ),
                IconButton(
                  icon: const Icon(Icons.format_list_numbered_rounded, size: 16),
                  tooltip: 'Numbered List',
                  onPressed: () {
                    _notesCtrl.text += '\n1. ';
                  },
                ),
                PopupMenuButton<String>(
                  icon: const Icon(Icons.link_rounded, size: 16),
                  tooltip: 'Insert Clinical Reference',
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                  onSelected: (template) {
                    final prefix = _notesCtrl.text.trim().isEmpty ? '' : '\n';
                    _notesCtrl.text += '$prefix$template';
                  },
                  itemBuilder: (_) => const [
                    PopupMenuItem(
                      value: '[Ref: Vitals & baseline assessment reviewed]',
                      child: Text('Vitals assessment reference'),
                    ),
                    PopupMenuItem(
                      value: '[Ref: Diagnostic lab panel advised]',
                      child: Text('Diagnostic lab panel'),
                    ),
                    PopupMenuItem(
                      value: '[Ref: Medication & allergy history reconciled]',
                      child: Text('Medication reconciliation'),
                    ),
                    PopupMenuItem(
                      value: '[Ref: Follow-up review in 7 days]',
                      child: Text('7-day follow-up reference'),
                    ),
                  ],
                ),
              ],
            ),
          ),

          // Textarea
          TextField(
            controller: _notesCtrl,
            maxLines: 4,
            style: TextStyle(
              fontSize: 12.5,
              color: const Color(0xFF0F172A),
              fontWeight: _isBold ? FontWeight.bold : FontWeight.normal,
              fontStyle: _isItalic ? FontStyle.italic : FontStyle.normal,
              decoration: _isUnderline ? TextDecoration.underline : TextDecoration.none,
            ),
            decoration: const InputDecoration(
              hintText: 'Enter clinical observations, general appearance, system examinations...',
              hintStyle: TextStyle(fontSize: 12, color: Color(0xFF94A3B8)),
              filled: true,
              fillColor: Colors.white,
              contentPadding: EdgeInsets.all(12),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.vertical(bottom: Radius.circular(10)),
                borderSide: BorderSide(color: Color(0xFFE2E8F0)),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.vertical(bottom: Radius.circular(10)),
                borderSide: BorderSide(color: Color(0xFFE2E8F0)),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.vertical(bottom: Radius.circular(10)),
                borderSide: BorderSide(color: Color(0xFF2563EB)),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildToolbarButton(String label, {required bool isSelected, required VoidCallback onTap}) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(6),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        margin: const EdgeInsets.only(right: 4),
        decoration: BoxDecoration(
          color: isSelected ? const Color(0xFFDBEAFE) : Colors.transparent,
          borderRadius: BorderRadius.circular(6),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 12.5,
            fontWeight: FontWeight.w800,
            color: isSelected ? const Color(0xFF1D4ED8) : const Color(0xFF475569),
          ),
        ),
      ),
    );
  }

  Widget _buildDiagnosisCard() {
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
              Icon(Icons.healing_rounded, size: 17, color: Color(0xFF2563EB)),
              SizedBox(width: 8),
              Text(
                'Diagnosis',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
              ),
            ],
          ),
          const SizedBox(height: 12),

          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Primary Diagnosis Dropdown
              Expanded(
                flex: 45,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Primary Diagnosis *', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFF334155))),
                    const SizedBox(height: 6),
                    _buildFormDropdown(
                      value: _primaryDiagnosis,
                      items: _commonDiagnoses,
                      onChanged: (v) {
                        if (v != null) setState(() => _primaryDiagnosis = v);
                      },
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 14),

              // Additional Diagnosis Chips
              Expanded(
                flex: 55,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Additional Diagnosis', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFF334155))),
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        ..._additionalDiagnoses.map((diag) => Chip(
                              label: Text(diag),
                              labelStyle: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF7C3AED)),
                              backgroundColor: const Color(0xFFF5F3FF),
                              side: const BorderSide(color: Color(0xFFDDD6FE)),
                              deleteIcon: const Icon(Icons.close_rounded, size: 13, color: Color(0xFF7C3AED)),
                              onDeleted: () {
                                setState(() => _additionalDiagnoses.remove(diag));
                              },
                              padding: EdgeInsets.zero,
                            )),
                        ActionChip(
                          onPressed: _showAddDiagnosisDialog,
                          avatar: const Icon(Icons.add_rounded, size: 15, color: Color(0xFF7C3AED)),
                          label: const Text('Add'),
                          labelStyle: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF7C3AED)),
                          backgroundColor: Colors.white,
                          side: const BorderSide(color: Color(0xFFDDD6FE)),
                          padding: const EdgeInsets.symmetric(horizontal: 4),
                        ),
                      ],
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

  Widget _buildPrescriptionCard() {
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
              const Icon(Icons.receipt_long_rounded, size: 18, color: Color(0xFF2563EB)),
              const SizedBox(width: 8),
              const Text(
                'Prescription',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
              ),
              const Spacer(),
              InkWell(
                onTap: _showCommonPrescriptionsDialog,
                child: const Text(
                  'Common Prescriptions >',
                  style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFF2563EB)),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Prescription Table
          if (_prescriptionItems.isEmpty)
            Container(
              padding: const EdgeInsets.symmetric(vertical: 24),
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAFC),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: const Color(0xFFE2E8F0)),
              ),
              child: const Text('No medicines added.', style: TextStyle(fontSize: 12, color: Color(0xFF94A3B8))),
            )
          else
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: ConstrainedBox(
                constraints: const BoxConstraints(minWidth: 620),
                child: Table(
                  columnWidths: const {
                    0: FixedColumnWidth(30),
                    1: FlexColumnWidth(3),
                    2: FlexColumnWidth(1.8),
                    3: FlexColumnWidth(1.8),
                    4: FlexColumnWidth(1.5),
                    5: FlexColumnWidth(2),
                    6: FixedColumnWidth(36),
                  },
                  defaultVerticalAlignment: TableCellVerticalAlignment.middle,
                  children: [
                    // Header Row
                    TableRow(
                      decoration: const BoxDecoration(
                        color: Color(0xFFF8FAFC),
                        border: Border(bottom: BorderSide(color: Color(0xFFE2E8F0))),
                      ),
                      children: const [
                        Padding(padding: EdgeInsets.symmetric(vertical: 8), child: Text('#', style: _tblHeaderStyle)),
                        Padding(padding: EdgeInsets.symmetric(vertical: 8), child: Text('Medicine Name', style: _tblHeaderStyle)),
                        Padding(padding: EdgeInsets.symmetric(vertical: 8), child: Text('Dosage', style: _tblHeaderStyle)),
                        Padding(padding: EdgeInsets.symmetric(vertical: 8), child: Text('Frequency', style: _tblHeaderStyle)),
                        Padding(padding: EdgeInsets.symmetric(vertical: 8), child: Text('Duration', style: _tblHeaderStyle)),
                        Padding(padding: EdgeInsets.symmetric(vertical: 8), child: Text('Instructions', style: _tblHeaderStyle)),
                        Padding(padding: EdgeInsets.symmetric(vertical: 8), child: Text('Action', style: _tblHeaderStyle)),
                      ],
                    ),
                    // Item Rows
                    ...List.generate(_prescriptionItems.length, (idx) {
                      final item = _prescriptionItems[idx];
                      return TableRow(
                        decoration: const BoxDecoration(
                          border: Border(bottom: BorderSide(color: Color(0xFFF1F5F9))),
                        ),
                        children: [
                          Text('${idx + 1}', style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B), fontWeight: FontWeight.w600)),
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 4),
                            child: TextField(
                              controller: item.nameCtrl,
                              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                              decoration: const InputDecoration(isDense: true, contentPadding: EdgeInsets.symmetric(vertical: 6, horizontal: 8), hintText: 'Medicine Name'),
                            ),
                          ),
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 4),
                            child: TextField(
                              controller: item.dosageCtrl,
                              style: const TextStyle(fontSize: 11.5),
                              decoration: const InputDecoration(isDense: true, contentPadding: EdgeInsets.symmetric(vertical: 6, horizontal: 8), hintText: 'Dosage'),
                            ),
                          ),
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 4),
                            child: TextField(
                              controller: item.frequencyCtrl,
                              style: const TextStyle(fontSize: 11.5),
                              decoration: const InputDecoration(isDense: true, contentPadding: EdgeInsets.symmetric(vertical: 6, horizontal: 8), hintText: 'Freq'),
                            ),
                          ),
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 4),
                            child: TextField(
                              controller: item.durationCtrl,
                              style: const TextStyle(fontSize: 11.5),
                              decoration: const InputDecoration(isDense: true, contentPadding: EdgeInsets.symmetric(vertical: 6, horizontal: 8), hintText: 'Duration'),
                            ),
                          ),
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 4),
                            child: TextField(
                              controller: item.instructionsCtrl,
                              style: const TextStyle(fontSize: 11.5),
                              decoration: const InputDecoration(isDense: true, contentPadding: EdgeInsets.symmetric(vertical: 6, horizontal: 8), hintText: 'Instructions'),
                            ),
                          ),
                          IconButton(
                            icon: const Icon(Icons.delete_outline_rounded, size: 16, color: Color(0xFFEF4444)),
                            onPressed: () {
                              setState(() {
                                item.dispose();
                                _prescriptionItems.removeAt(idx);
                              });
                            },
                          ),
                        ],
                      );
                    }),
                  ],
                ),
              ),
            ),

          const SizedBox(height: 12),

          // + Add Medicine Button
          OutlinedButton.icon(
            onPressed: () {
              setState(() {
                _prescriptionItems.add(_PrescriptionRowItem(
                  name: '',
                  dosage: '1 tablet',
                  frequency: 'Twice daily',
                  duration: '5 days',
                  instructions: 'After meals',
                ));
              });
            },
            style: OutlinedButton.styleFrom(
              foregroundColor: const Color(0xFF2563EB),
              side: const BorderSide(color: Color(0xFFBFDBFE)),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            ),
            icon: const Icon(Icons.add_rounded, size: 16),
            label: const Text('+ Add Medicine', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
          ),
        ],
      ),
    );
  }

  static const TextStyle _tblHeaderStyle = TextStyle(
    fontSize: 11,
    fontWeight: FontWeight.w700,
    color: Color(0xFF64748B),
  );

  Widget _buildFollowupCard() {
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
              Icon(Icons.event_available_rounded, size: 18, color: Color(0xFF2563EB)),
              SizedBox(width: 8),
              Text(
                'Follow-up',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
              ),
            ],
          ),
          const SizedBox(height: 12),

          Row(
            children: [
              // Follow-up Required Radio
              RadioGroup<bool>(
                groupValue: _followupRequired,
                onChanged: (v) {
                  if (v != null) setState(() => _followupRequired = v);
                },
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Text('Follow-up Required', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFF334155))),
                    const SizedBox(width: 6),
                    Radio<bool>(
                      value: true,
                      activeColor: const Color(0xFF2563EB),
                    ),
                    const Text('Yes', style: TextStyle(fontSize: 12)),
                    Radio<bool>(
                      value: false,
                      activeColor: const Color(0xFF2563EB),
                    ),
                    const Text('No', style: TextStyle(fontSize: 12)),
                  ],
                ),
              ),
              const SizedBox(width: 14),

              if (_followupRequired) ...[
                // Follow-up Date picker
                Expanded(
                  flex: 2,
                  child: InkWell(
                    onTap: () async {
                      final picked = await showDatePicker(
                        context: context,
                        initialDate: _followupDate,
                        firstDate: DateTime.now(),
                        lastDate: DateTime.now().add(const Duration(days: 180)),
                      );
                      if (picked != null) setState(() => _followupDate = picked);
                    },
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                      decoration: BoxDecoration(
                        color: const Color(0xFFF8FAFC),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: const Color(0xFFE2E8F0)),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text('Follow-up Date', style: TextStyle(fontSize: 9.5, color: Color(0xFF64748B), fontWeight: FontWeight.w600)),
                                Text(
                                  '${_followupDate.day} ${_shortMonth(_followupDate.month)} ${_followupDate.year}',
                                  style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                                ),
                              ],
                            ),
                          ),
                          const Icon(Icons.calendar_month_rounded, size: 16, color: Color(0xFF2563EB)),
                        ],
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 10),

                // Follow-up Time
                Expanded(
                  flex: 2,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF8FAFC),
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('Follow-up Time', style: TextStyle(fontSize: 9.5, color: Color(0xFF64748B), fontWeight: FontWeight.w600)),
                              Text(_followupTime, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFF0F172A))),
                            ],
                          ),
                        ),
                        const Icon(Icons.access_time_rounded, size: 16, color: Color(0xFF2563EB)),
                      ],
                    ),
                  ),
                ),
                const SizedBox(width: 10),

                // Notes
                Expanded(
                  flex: 3,
                  child: TextField(
                    controller: _followupNotesCtrl,
                    style: const TextStyle(fontSize: 11.5),
                    decoration: InputDecoration(
                      labelText: 'Notes',
                      isDense: true,
                      contentPadding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(8), borderSide: const BorderSide(color: Color(0xFFE2E8F0))),
                    ),
                  ),
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }

  // ==========================================
  // 5. RIGHT COLUMN (Vitals, Lab Tests, Advice, Next Steps, AI)
  // ==========================================

  Widget _buildRightColumn(QueuePatient patient) {
    return Column(
      children: [
        // A. VITAL SIGNS CARD
        _buildVitalSignsCard(),

        const SizedBox(height: 16),

        // B. LAB TESTS / INVESTIGATIONS CARD
        _buildLabTestsCard(),

        const SizedBox(height: 16),

        // C. ADVICE TO PATIENT CARD
        _buildAdviceCard(),

        const SizedBox(height: 16),

        // D. NEXT STEPS CARD
        _buildNextStepsCard(),

        const SizedBox(height: 16),

        // E. AI ASSISTANT CARD (Purple gradient card)
        _buildAIAssistantCard(patient),
      ],
    );
  }

  Widget _buildVitalSignsCard() {
    return Container(
      padding: const EdgeInsets.all(16),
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
              const Icon(Icons.favorite_rounded, size: 17, color: Color(0xFFEF4444)),
              const SizedBox(width: 8),
              const Text(
                'Vital Signs',
                style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
              ),
              const Spacer(),
              Text(
                'Last updated: $_vitalsLastUpdated',
                style: const TextStyle(fontSize: 10, color: Color(0xFF94A3B8)),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // 2x3 Grid of Vital Signs
          Row(
            children: [
              Expanded(child: _buildVitalBox('Blood Pressure', _bpCtrl, '140/90', 'mmHg')),
              const SizedBox(width: 8),
              Expanded(child: _buildVitalBox('Pulse Rate', _pulseCtrl, '92', 'bpm')),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(child: _buildVitalBox('Temperature', _tempCtrl, '98.4', '°F')),
              const SizedBox(width: 8),
              Expanded(child: _buildVitalBox('SpO₂', _spo2Ctrl, '98', '%')),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(child: _buildVitalBox('Weight', _weightCtrl, '72', 'kg')),
              const SizedBox(width: 8),
              Expanded(child: _buildVitalBox('Height', _heightCtrl, '175', 'cm')),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildVitalBox(String label, TextEditingController ctrl, String hint, String unit) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      decoration: BoxDecoration(
        color: const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(fontSize: 10, color: Color(0xFF64748B), fontWeight: FontWeight.w600)),
          const SizedBox(height: 4),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: ctrl,
                  style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
                  decoration: InputDecoration(
                    isDense: true,
                    contentPadding: EdgeInsets.zero,
                    hintText: hint,
                    hintStyle: const TextStyle(fontSize: 12, color: Color(0xFFCBD5E1), fontWeight: FontWeight.w600),
                    border: InputBorder.none,
                  ),
                ),
              ),
              Text(unit, style: const TextStyle(fontSize: 10, color: Color(0xFF94A3B8), fontWeight: FontWeight.w700)),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildLabTestsCard() {
    return Container(
      padding: const EdgeInsets.all(16),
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
              const Icon(Icons.science_outlined, size: 18, color: Color(0xFF2563EB)),
              const SizedBox(width: 8),
              const Text(
                'Lab Tests / Investigations',
                style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
              ),
              const Spacer(),
              InkWell(
                onTap: _showAddTestDialog,
                child: const Text(
                  '+ Add Test',
                  style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFF2563EB)),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          ..._availableTests.map((test) {
            final isChecked = _selectedInvestigations.contains(test);
            return Padding(
              padding: const EdgeInsets.symmetric(vertical: 2),
              child: InkWell(
                onTap: () {
                  setState(() {
                    if (isChecked) {
                      _selectedInvestigations.remove(test);
                    } else {
                      _selectedInvestigations.add(test);
                    }
                  });
                },
                borderRadius: BorderRadius.circular(6),
                child: Row(
                  children: [
                    SizedBox(
                      height: 24,
                      width: 24,
                      child: Checkbox(
                        value: isChecked,
                        activeColor: const Color(0xFF2563EB),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(4)),
                        onChanged: (v) {
                          setState(() {
                            if (v == true) {
                              _selectedInvestigations.add(test);
                            } else {
                              _selectedInvestigations.remove(test);
                            }
                          });
                        },
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        test,
                        style: TextStyle(
                          fontSize: 12,
                          color: isChecked ? const Color(0xFF0F172A) : const Color(0xFF475569),
                          fontWeight: isChecked ? FontWeight.w700 : FontWeight.w500,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            );
          }),
        ],
      ),
    );
  }

  Widget _buildAdviceCard() {
    return Container(
      padding: const EdgeInsets.all(16),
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
              Icon(Icons.chat_bubble_outline_rounded, size: 17, color: Color(0xFF2563EB)),
              SizedBox(width: 8),
              Text(
                'Advice to Patient',
                style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
              ),
            ],
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _adviceCtrl,
            maxLines: 3,
            style: const TextStyle(fontSize: 12, color: Color(0xFF0F172A)),
            decoration: InputDecoration(
              hintText: 'Enter dietary advice, lifestyle instructions, hydration...',
              hintStyle: const TextStyle(fontSize: 11.5, color: Color(0xFF94A3B8)),
              filled: true,
              fillColor: const Color(0xFFF8FAFC),
              contentPadding: const EdgeInsets.all(10),
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: const BorderSide(color: Color(0xFFE2E8F0))),
              enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: const BorderSide(color: Color(0xFFE2E8F0))),
              focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: const BorderSide(color: Color(0xFF2563EB))),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildNextStepsCard() {
    return Container(
      padding: const EdgeInsets.all(16),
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
              Icon(Icons.checklist_rounded, size: 18, color: Color(0xFF2563EB)),
              SizedBox(width: 8),
              Text(
                'Next Steps',
                style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
              ),
            ],
          ),
          const SizedBox(height: 8),
          _buildNextStepRow('Schedule follow-up appointment', _stepFollowup, (v) => setState(() => _stepFollowup = v ?? false)),
          _buildNextStepRow('Advise lifestyle changes', _stepLifestyle, (v) => setState(() => _stepLifestyle = v ?? false)),
          _buildNextStepRow('Provide patient education', _stepEducation, (v) => setState(() => _stepEducation = v ?? false)),
          _buildNextStepRow('Refer to specialist', _stepReferral, (v) => setState(() => _stepReferral = v ?? false)),
        ],
      ),
    );
  }

  Widget _buildNextStepRow(String title, bool val, ValueChanged<bool?> onChanged) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        children: [
          SizedBox(
            height: 22,
            width: 22,
            child: Checkbox(
              value: val,
              activeColor: const Color(0xFF2563EB),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(4)),
              onChanged: onChanged,
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              title,
              style: TextStyle(
                fontSize: 12,
                color: val ? const Color(0xFF0F172A) : const Color(0xFF475569),
                fontWeight: val ? FontWeight.w700 : FontWeight.w500,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildAIAssistantCard(QueuePatient patient) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [Color(0xFFF5F3FF), Color(0xFFEDE9FE)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFDDD6FE)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(6),
                decoration: const BoxDecoration(
                  color: Color(0xFF7C3AED),
                  shape: BoxShape.circle,
                ),
                child: const Icon(Icons.auto_awesome_rounded, color: Colors.white, size: 14),
              ),
              const SizedBox(width: 8),
              const Text(
                'AI Assistant',
                style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: Color(0xFF5B21B6)),
              ),
              const Spacer(),
              IconButton(
                icon: const Icon(Icons.open_in_full_rounded, size: 14, color: Color(0xFF7C3AED)),
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(),
                onPressed: () => _openAIChatDialog(initialPrompt: "Summarize this patient's history"),
              ),
            ],
          ),
          const SizedBox(height: 6),
          const Text(
            'Get insights from patient history, suggest diagnoses, or help with prescriptions.',
            style: TextStyle(fontSize: 11, color: Color(0xFF6D28D9)),
          ),
          const SizedBox(height: 12),
          // AI Prompts
          _buildAIPromptButton("Summarize this patient's history"),
          _buildAIPromptButton("Suggest possible diagnosis"),
          _buildAIPromptButton("Check for drug interactions"),
          _buildAIPromptButton("Generate patient instructions"),
        ],
      ),
    );
  }

  Widget _buildAIPromptButton(String prompt) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: () => _openAIChatDialog(initialPrompt: prompt),
          borderRadius: BorderRadius.circular(8),
          child: Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: const Color(0xFFC4B5FD)),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    prompt,
                    style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: Color(0xFF6D28D9)),
                  ),
                ),
                const Icon(Icons.chevron_right_rounded, size: 14, color: Color(0xFF7C3AED)),
              ],
            ),
          ),
        ),
      ),
    );
  }

  // ==========================================
  // 6. BOTTOM ACTION BAR (Save Draft / Complete)
  // ==========================================

  Widget _buildBottomActionBar() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(top: BorderSide(color: Color(0xFFE2E8F0), width: 1)),
      ),
      child: Row(
        children: [
          // Cancel button
          OutlinedButton(
            onPressed: widget.onCancel ?? () => Navigator.of(context).maybePop(),
            style: OutlinedButton.styleFrom(
              foregroundColor: const Color(0xFF64748B),
              side: const BorderSide(color: Color(0xFFCBD5E1)),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
              padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
            ),
            child: const Text('Cancel', style: TextStyle(fontWeight: FontWeight.w700)),
          ),
          const Spacer(),

          // Save Draft
          OutlinedButton.icon(
            onPressed: _isSavingDraft || _isCompleting ? null : _handleSaveDraft,
            style: OutlinedButton.styleFrom(
              foregroundColor: const Color(0xFF2563EB),
              side: const BorderSide(color: Color(0xFFBFDBFE)),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
              padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
            ),
            icon: _isSavingDraft
                ? const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2, color: Color(0xFF2563EB)))
                : const Icon(Icons.save_outlined, size: 16),
            label: const Text('Save Draft', style: TextStyle(fontWeight: FontWeight.w700)),
          ),
          const SizedBox(width: 12),

          // Complete Consultation
          FilledButton.icon(
            onPressed: _isCompleting || _isSavingDraft ? null : _handleCompleteConsultation,
            style: FilledButton.styleFrom(
              backgroundColor: const Color(0xFF2563EB),
              foregroundColor: Colors.white,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
              padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 12),
              elevation: 0,
            ),
            icon: _isCompleting
                ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                : const Icon(Icons.check_circle_outline_rounded, size: 18),
            label: const Text('Complete Consultation', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5)),
          ),
        ],
      ),
    );
  }

  // ==========================================
  // EMPTY / FALLBACK STATES & MODALS
  // ==========================================

  Widget _buildNoPatientSelectedState() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.all(22),
              decoration: const BoxDecoration(
                color: Color(0xFFEFF6FF),
                shape: BoxShape.circle,
              ),
              child: const Icon(Icons.medical_services_outlined, size: 48, color: Color(0xFF2563EB)),
            ),
            const SizedBox(height: 18),
            const Text(
              'No Patient in Consultation',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
            ),
            const SizedBox(height: 6),
            const Text(
              'Select a patient from Today\'s Queue or Appointments to start a consultation.',
              style: TextStyle(fontSize: 13, color: Color(0xFF64748B)),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 20),
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                FilledButton.icon(
                  onPressed: () {
                    if (widget.onNavigateToTab != null) {
                      widget.onNavigateToTab!(1); // Queue tab
                    }
                  },
                  style: FilledButton.styleFrom(backgroundColor: const Color(0xFF2563EB)),
                  icon: const Icon(Icons.queue_rounded, size: 16),
                  label: const Text('Go to Today\'s Queue'),
                ),
                const SizedBox(width: 12),
                OutlinedButton.icon(
                  onPressed: () {
                    if (widget.onNavigateToTab != null) {
                      widget.onNavigateToTab!(2); // Appointments tab
                    }
                  },
                  icon: const Icon(Icons.calendar_month_rounded, size: 16),
                  label: const Text('Go to Appointments'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildFormDropdown({
    required String value,
    required List<String> items,
    required ValueChanged<String?> onChanged,
  }) {
    final effectiveValue = items.contains(value) ? value : (items.isNotEmpty ? items.first : null);

    return Container(
      height: 38,
      padding: const EdgeInsets.symmetric(horizontal: 10),
      decoration: BoxDecoration(
        color: const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String>(
          value: effectiveValue,
          isExpanded: true,
          icon: const Icon(Icons.keyboard_arrow_down_rounded, size: 18, color: Color(0xFF64748B)),
          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
          onChanged: onChanged,
          items: items.map((item) {
            return DropdownMenuItem<String>(
              value: item,
              child: Text(item, maxLines: 1, overflow: TextOverflow.ellipsis),
            );
          }).toList(),
        ),
      ),
    );
  }

  void _showAddSymptomDialog() {
    final ctrl = TextEditingController();
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add Symptom', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
        content: TextField(
          controller: ctrl,
          autofocus: true,
          decoration: const InputDecoration(labelText: 'Symptom Name', hintText: 'e.g. Headache, Nausea, Dizziness'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          FilledButton(
            onPressed: () {
              final text = ctrl.text.trim();
              if (text.isNotEmpty && !_symptoms.contains(text)) {
                setState(() => _symptoms.add(text));
              }
              Navigator.pop(ctx);
            },
            child: const Text('Add'),
          ),
        ],
      ),
    );
  }

  void _showAddDiagnosisDialog() {
    final ctrl = TextEditingController();
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add Additional Diagnosis', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
        content: TextField(
          controller: ctrl,
          autofocus: true,
          decoration: const InputDecoration(labelText: 'Diagnosis Name', hintText: 'e.g. Hypertension, Gastritis'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          FilledButton(
            onPressed: () {
              final text = ctrl.text.trim();
              if (text.isNotEmpty && !_additionalDiagnoses.contains(text)) {
                setState(() => _additionalDiagnoses.add(text));
              }
              Navigator.pop(ctx);
            },
            child: const Text('Add'),
          ),
        ],
      ),
    );
  }

  void _showAddTestDialog() {
    final ctrl = TextEditingController();
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add Lab Test / Investigation', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
        content: TextField(
          controller: ctrl,
          autofocus: true,
          decoration: const InputDecoration(labelText: 'Investigation Name', hintText: 'e.g. Serum Creatinine, USG Abdomen'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          FilledButton(
            onPressed: () {
              final text = ctrl.text.trim();
              if (text.isNotEmpty) {
                setState(() {
                  if (!_availableTests.contains(text)) _availableTests.add(text);
                  _selectedInvestigations.add(text);
                });
              }
              Navigator.pop(ctx);
            },
            child: const Text('Add & Select'),
          ),
        ],
      ),
    );
  }

  void _showCommonPrescriptionsDialog() {
    final templates = [
      (
        'Viral Fever Protocol',
        [
          ('Paracetamol 650mg', '1 tablet', '1-0-1 (Twice daily)', '3 days', 'After meals'),
          ('Cetirizine 10mg', '1 tablet', '0-0-1 (Bedtime)', '5 days', 'After dinner'),
          ('Vitamin C 500mg', '1 chewable', '1-0-0 (Morning)', '7 days', 'After breakfast'),
        ]
      ),
      (
        'Hypertension Starter',
        [
          ('Amlodipine 5mg', '1 tablet', '1-0-0 (Morning)', '30 days', 'After breakfast'),
          ('Telmisartan 40mg', '1 tablet', '0-0-1 (Night)', '30 days', 'After dinner'),
        ]
      ),
      (
        'GERD / Gastritis Protocol',
        [
          ('Pantoprazole 40mg', '1 tablet', '1-0-0 (Morning)', '14 days', 'Before breakfast (empty stomach)'),
          ('Domperidone 10mg', '1 tablet', '1-0-1 (Twice daily)', '7 days', 'Before food'),
        ]
      ),
      (
        'Upper Respiratory Infection',
        [
          ('Azithromycin 500mg', '1 tablet', '1-0-0 (Once daily)', '3 days', '1 hr before or 2 hr after food'),
          ('Paracetamol 500mg', '1 tablet', '1-0-1 (Twice daily)', '3 days', 'After meals with water'),
        ]
      ),
    ];

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Common Prescription Templates', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
        content: SizedBox(
          width: 480,
          child: ListView.separated(
            shrinkWrap: true,
            itemCount: templates.length,
            separatorBuilder: (_, _) => const Divider(height: 16),
            itemBuilder: (ctx, i) {
              final tmpl = templates[i];
              return ListTile(
                title: Text(tmpl.$1, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5)),
                subtitle: Text(tmpl.$2.map((m) => '${m.$1} (${m.$3})').join(', '), style: const TextStyle(fontSize: 11, color: Color(0xFF64748B))),
                trailing: FilledButton(
                  onPressed: () {
                    setState(() {
                      for (final m in tmpl.$2) {
                        _prescriptionItems.add(_PrescriptionRowItem(
                          name: m.$1,
                          dosage: m.$2,
                          frequency: m.$3,
                          duration: m.$4,
                          instructions: m.$5,
                        ));
                      }
                    });
                    Navigator.pop(ctx);
                  },
                  style: FilledButton.styleFrom(backgroundColor: const Color(0xFF2563EB)),
                  child: const Text('Apply'),
                ),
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

  void _showAllHistoryDialog() {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Patient Medical History', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
        content: SizedBox(
          width: 520,
          child: _history.isEmpty
              ? const Center(child: Text('No previous visits available.'))
              : ListView.separated(
                  shrinkWrap: true,
                  itemCount: _history.length,
                  separatorBuilder: (_, _) => const Divider(height: 16),
                  itemBuilder: (ctx, i) {
                    final h = _history[i];
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Text(h['date'] ?? '', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12.5)),
                            const SizedBox(width: 8),
                            Text(h['visit_type'] ?? '', style: const TextStyle(color: Color(0xFF2563EB), fontWeight: FontWeight.w600, fontSize: 11.5)),
                            const Spacer(),
                            Text(h['doctor'] ?? '', style: const TextStyle(color: Color(0xFF64748B), fontSize: 11)),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text('Diagnosis: ${h['diagnosis'] ?? "N/A"}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                        if (h['clinical_notes'] != null && h['clinical_notes'].toString().isNotEmpty)
                          Text('Notes: ${h['clinical_notes']}', style: const TextStyle(fontSize: 11.5, color: Color(0xFF475569))),
                        if (h['prescription'] != null && h['prescription'].toString().isNotEmpty)
                          Text('Prescription: ${h['prescription']}', style: const TextStyle(fontSize: 11, color: Color(0xFF059669))),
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

  void _showAllMedicationsDialog() {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Current Medications', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
        content: SizedBox(
          width: 480,
          child: _currentMedications.isEmpty
              ? const Center(child: Text('No current medications.'))
              : ListView.separated(
                  shrinkWrap: true,
                  itemCount: _currentMedications.length,
                  separatorBuilder: (_, _) => const Divider(height: 12),
                  itemBuilder: (ctx, i) {
                    final m = _currentMedications[i];
                    return ListTile(
                      leading: const Icon(Icons.medication_rounded, color: Color(0xFF2563EB)),
                      title: Text(m['name'] ?? '', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                      subtitle: Text('${m['dosage'] ?? ""} • ${m['frequency'] ?? ""} (${m['instructions'] ?? ""})', style: const TextStyle(fontSize: 11.5)),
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

  void _openAIChatDialog({required String initialPrompt}) async {
    final patient = _currentPatient;
    final textCtrl = TextEditingController(text: initialPrompt);
    final messages = <Map<String, String>>[];
    bool isThinking = false;

    Future<void> sendQuery(String prompt, StateSetter setModalState) async {
      messages.add({'sender': 'doctor', 'text': prompt});
      setModalState(() => isThinking = true);
      try {
        final resp = await PatientApiService.instance.chatWithAI(
          message: prompt,
          patientId: patient?.patientId ?? int.tryParse(patient?.id ?? '0'),
          doctorId: patient?.doctorId,
        );
        final aiText = resp['text']?.toString() ?? 'I have analyzed the patient records.';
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
                            const Text('CareFlow AI Consultation Assistant', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                            Text(
                              patient != null ? 'Patient Context: ${patient.name} (#A-${patient.token})' : 'Doctor Clinical Workspace',
                              style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                            ),
                          ],
                        ),
                      ),
                      IconButton(icon: const Icon(Icons.close_rounded), onPressed: () => Navigator.pop(ctx)),
                    ],
                  ),
                  const Divider(height: 16),

                  // Messages Area
                  ConstrainedBox(
                    constraints: const BoxConstraints(maxHeight: 320),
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
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  msg['text'] ?? '',
                                  style: TextStyle(
                                    fontSize: 12.5,
                                    color: isDoc ? Colors.white : const Color(0xFF0F172A),
                                    height: 1.3,
                                  ),
                                ),
                                if (!isDoc && (msg['text'] ?? '').contains('1.')) ...[
                                  const SizedBox(height: 8),
                                  InkWell(
                                    onTap: () {
                                      setState(() {
                                        _adviceCtrl.text = msg['text'] ?? '';
                                      });
                                      Navigator.pop(ctx);
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        const SnackBar(content: Text('AI instructions applied to Patient Advice.')),
                                      );
                                    },
                                    child: const Text('Insert into Advice to Patient >', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF7C3AED))),
                                  ),
                                ],
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  ),

                  const SizedBox(height: 10),

                  // Prompt input
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: textCtrl,
                          decoration: InputDecoration(
                            hintText: 'Ask AI about history, interactions, diagnoses...',
                            hintStyle: const TextStyle(fontSize: 12),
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

  String _shortMonth(int month) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return months[(month - 1) % 12];
  }
}

class _PrescriptionRowItem {
  final TextEditingController nameCtrl;
  final TextEditingController dosageCtrl;
  final TextEditingController frequencyCtrl;
  final TextEditingController durationCtrl;
  final TextEditingController instructionsCtrl;

  _PrescriptionRowItem({
    required String name,
    required String dosage,
    required String frequency,
    required String duration,
    required String instructions,
  })  : nameCtrl = TextEditingController(text: name),
        dosageCtrl = TextEditingController(text: dosage),
        frequencyCtrl = TextEditingController(text: frequency),
        durationCtrl = TextEditingController(text: duration),
        instructionsCtrl = TextEditingController(text: instructions);

  void dispose() {
    nameCtrl.dispose();
    dosageCtrl.dispose();
    frequencyCtrl.dispose();
    durationCtrl.dispose();
    instructionsCtrl.dispose();
  }
}
