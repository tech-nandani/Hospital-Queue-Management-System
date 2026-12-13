import {
  AIChatHistoryMessage,
  AIChatSession,
  ChatMessage,
  DEFAULT_DEPARTMENT_DOCTORS,
  SymptomRecommendation,
} from '../types/careflow';
import { apiClient } from './apiClient';

const PAIN_VERBS = [
  'pain', 'pains', 'paining', 'painful', 'ache', 'aches', 'aching',
  'hurt', 'hurts', 'hurting', 'sore', 'stiff', 'cramp', 'cramps', 'cramping',
];

const DEPT_OPENINGS: Record<string, string> = {
  Cardiology:
    'Symptoms involving heart rhythm, palpitations, blood pressure fluctuations, or chest discomfort warrant focused cardiovascular assessment',
  Neurology:
    'Recurring headaches, migraines, dizziness, vertigo, or nerve-related tingling benefit from a specialized neurological exam',
  Gastroenterology:
    'Digestive complaints such as acidity, heartburn, bloating, nausea, loose motions, or abdominal pain are best evaluated to pinpoint gastric, reflux, or intestinal causes',
  Pulmonology:
    'Persistent cough, wheezing, chest congestion, or asthma flare-ups involve the airways and lungs and need targeted respiratory care',
  Dermatology:
    'Skin rashes, itching, acne, fungal patches, scalp flaking, or pigmentation changes should be examined directly to match treatment to the exact skin condition',
  ENT:
    'Earache, blocked sinuses, ringing in the ears, runny nose, or throat irritation involve the ear, nose, and throat passages',
  Orthopedics:
    'Joint, bone, muscle, back, neck, or limb pain is commonly linked to muscle strain, posture stress, ligament sprain, or joint inflammation',
  Ophthalmology:
    'Eye pain, redness, dryness, sensitivity to light, or blurred vision should be checked carefully to protect eye health and vision clarity',
  Pediatrics:
    'Infants, toddlers, and children benefit from pediatric evaluation for fever, feeding changes, ear tugging, cough, or rashes',
  Dentistry:
    'Toothache, enamel sensitivity, swollen gums, cavities, or jaw discomfort require a focused oral exam to relieve pain and prevent infection',
  Gynecology:
    'Menstrual changes, delayed cycles, severe cramps, pelvic discomfort, or prenatal questions are best evaluated by a women’s health specialist',
  Psychiatry:
    'Ongoing anxiety, panic episodes, stress overload, low mood, or disrupted sleep respond best to compassionate mental health and sleep support',
  Oncology:
    'Persistent unexplained lumps, changing lesions, unexpected weight loss, or biopsy reports need prompt specialist review and diagnostic imaging',
  'General Medicine':
    'Systemic symptoms such as fever, full-body aches, fatigue, blood sugar concerns, or urinary burning benefit from a primary clinical workup and lab evaluation',
};

const DEPT_BULLETS: Record<string, string[]> = {
  Cardiology: [
    'Avoid strenuous exertion until evaluated by a cardiologist',
    'Keep a log of any chest tightness, palpitations, or blood pressure readings',
    'Seek emergency care immediately if chest pain radiates or breathing becomes difficult',
  ],
  Neurology: [
    'Track headache triggers, frequency, and visual or sensory disturbances',
    'Rest in a quiet, softly lit space and stay hydrated',
    'Seek urgent care if sudden explosive headache, weakness, or slurred speech occurs',
  ],
  Gastroenterology: [
    'Stay hydrated with small sips of water or oral rehydration solution',
    'Note whether discomfort changes after meals, fasting, or specific foods',
    'Seek prompt care if pain localizes sharply to the lower right or high fever appears',
  ],
  Pulmonology: [
    'Avoid dust, smoke, and known allergens until your respiratory checkup',
    'Note how often wheezing, cough, or shortness of breath occurs',
    'Seek immediate emergency attention if breathing suddenly worsens at rest',
  ],
  Dermatology: [
    'Avoid scratching or applying unprescribed steroid creams before your visit',
    'Note when the rash started and any new soaps, detergents, or foods used',
    'Seek prompt evaluation if rash spreads rapidly or is accompanied by fever',
  ],
  ENT: [
    'Avoid inserting cotton swabs or sharp objects into the ear canal',
    'Warm saline gargles or steam inhalation may help mild throat/sinus congestion',
    'Mention any ear discharge, tinnitus, or persistent hoarseness to the specialist',
  ],
  Orthopedics: [
    'Rest and avoid putting heavy load on the painful joint or limb',
    'Apply a cold compress safely (wrapped in cloth) if acute swelling is present',
    'Bring prior X-rays or injury history to your consultation',
  ],
  Ophthalmology: [
    'Avoid rubbing your eyes and pause contact lens wear until examined',
    'Minimize prolonged bright screen exposure if eye strain or light sensitivity is present',
    'Seek urgent eye care for sudden vision loss or painful chemical exposure',
  ],
  Pediatrics: [
    'Track the child’s temperature, fluid intake, and wet diapers/urination',
    'Ensure adequate fluids and keep the child comfortable without over-bundling',
    'Seek urgent care if a child becomes lethargic, dehydrated, or struggles to breathe',
  ],
  Dentistry: [
    'Rinse gently with warm salt water and keep the painful area clean',
    'Avoid very hot, cold, or sugary foods on the sensitive tooth',
    'Seek urgent dental care if facial swelling spreads or fever accompanies tooth pain',
  ],
  Gynecology: [
    'Note the date of your last menstrual cycle and symptom duration',
    'Bring previous ultrasound scans or lab panels if already performed',
    'Seek prompt care for severe acute pelvic pain or unusually heavy bleeding',
  ],
  Psychiatry: [
    'Jot down key triggers, sleep schedule patterns, and duration of symptoms',
    'Try grounding slow-breathing exercises if acute panic or stress arises',
    'Reach out immediately to trusted support or helpline services during acute distress',
  ],
  Oncology: [
    'Bring all imaging scans (CT/MRI/ultrasound), pathology reports, and blood panels',
    'Note how long any swelling or constitutional symptoms have been present',
    'Attend scheduled surveillance checks promptly with a family member if helpful',
  ],
  'General Medicine': [
    'Monitor fever twice daily and stay hydrated with water or clear fluids',
    'List all ongoing medications and any prior lab tests before visiting',
    'Seek urgent evaluation if high fever persists past 72 hours or breathing worsens',
  ],
};

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsWord(text: string, terms: string[]): boolean {
  return terms.some((term) => new RegExp(`\\b${escapeRegExp(term.toLowerCase())}\\b`, 'i').test(text));
}

function containsAny(text: string, terms: string[]): boolean {
  const lower = text.toLowerCase();
  return terms.some((t) => lower.includes(t.toLowerCase()));
}

function isRefluxChestBurn(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    containsWord(lower, ['acidity', 'acid reflux', 'heartburn', 'gerd', 'indigestion']) &&
    !containsWord(lower, [
      'heart', 'palpitation', 'palpitations', 'crushing', 'squeezing',
      'sweating', 'chest pressure', 'chest tightness', 'left arm', 'jaw',
    ])
  );
}

function makeRec(
  department: string,
  urgency: string,
  explanation: string,
  emergency = false,
): SymptomRecommendation {
  return {
    department,
    doctor: DEFAULT_DEPARTMENT_DOCTORS[department] || `On-call ${department} Specialist`,
    urgency,
    explanation,
    emergency,
  };
}

export function matchDepartmentLocally(symptoms: string): SymptomRecommendation | null {
  const text = symptoms.toLowerCase();

  if (
    containsWord(text, [
      'severe chest pain', 'breathing problem', 'shortness of breath', 'cannot breathe', "can't breathe",
      'unconscious', 'passed out', 'severe bleeding', 'stroke', 'paralysis', 'sudden numbness',
      'convulsion', 'difficulty breathing', 'heart attack', 'crushing chest pain',
    ])
  ) {
    return makeRec(
      'Emergency Medicine',
      'Urgent attention',
      'These symptoms need immediate in-person assessment by emergency medical staff.',
      true,
    );
  }

  if (
    !isRefluxChestBurn(text) &&
    (containsWord(text, [
      'heart', 'palpitation', 'palpitations', 'blood pressure', 'hypertension', 'cardiac',
      'irregular heartbeat', 'angina', 'chest pain', 'chest discomfort', 'chest tightness', 'chest pressure',
    ]) ||
      (containsWord(text, ['chest']) && containsWord(text, [...PAIN_VERBS, 'tight', 'pressure', 'heavy', 'discomfort'])))
  ) {
    return makeRec(
      'Cardiology',
      'Priority visit',
      'A heart specialist can assess circulation, blood pressure, and cardiovascular health.',
    );
  }

  if (
    containsWord(text, [
      'headache', 'migraine', 'head ache', 'seizure', 'vertigo', 'tremor', 'numbness',
      'neurology', 'neurologist', 'dizziness', 'dizzy', 'nerve pain', 'tingling',
    ]) ||
    (containsWord(text, ['head']) && containsWord(text, PAIN_VERBS))
  ) {
    return makeRec(
      'Neurology',
      'Priority visit',
      'A neurologist can evaluate headaches, dizziness, and nerve-related symptoms.',
    );
  }

  if (containsWord(text, ['asthma', 'wheezing', 'persistent cough', 'bronchitis', 'pulmonology', 'pulmonologist', 'lungs', 'lung pain'])) {
    return makeRec(
      'Pulmonology',
      'Priority visit',
      'A pulmonologist specializes in lung health, airways, and respiratory conditions.',
    );
  }

  if (
    containsWord(text, [
      'stomach', 'abdomen', 'vomiting', 'nausea', 'diarrhea', 'acidity', 'digestion',
      'belly pain', 'belly ache', 'constipation', 'food poisoning', 'indigestion', 'gut',
      'acid reflux', 'gastric', 'gastritis', 'bloating', 'heartburn', 'gastroenterology',
    ]) ||
    text.includes('abdominal')
  ) {
    return makeRec(
      'Gastroenterology',
      'Routine visit',
      'A gastroenterologist can examine abdominal symptoms, digestion, and stomach health.',
    );
  }

  if (containsWord(text, ['child', 'baby', 'infant', 'toddler', 'pediatric', 'pediatrics', 'pediatrician', 'kid', 'newborn'])) {
    return makeRec('Pediatrics', 'Priority visit', 'Pediatric specialists provide tailored medical care for children and infants.');
  }

  if (
    containsWord(text, [
      'skin', 'rash', 'rashes', 'itch', 'itchy', 'itching', 'acne', 'allergy on skin',
      'eczema', 'hives', 'lesion', 'dermatology', 'dermatologist', 'pimples', 'fungal',
      'hair fall', 'hair loss', 'dandruff', 'dark circles', 'dark spots', 'pigmentation',
    ])
  ) {
    return makeRec('Dermatology', 'Routine visit', 'A dermatologist specializes in skin disorders, rashes, and cutaneous allergies.');
  }

  if (
    containsWord(text, [
      'bone', 'bones', 'joint', 'joints', 'back pain', 'backache', 'back ache', 'lower back',
      'upper back', 'fracture', 'knee', 'knees', 'knee swelling', 'swollen knee', 'ankle sprain',
      'shoulder', 'shoulders', 'spine', 'sprain', 'arthritis', 'muscle pain', 'neck pain',
      'leg pain', 'arm pain', 'foot pain', 'hand pain', 'wrist pain', 'hip pain', 'ankle pain',
      'orthopedic', 'orthopedics', 'orthopedist',
    ]) ||
    (containsWord(text, [
      'back', 'ankle', 'ankles', 'leg', 'legs', 'arm', 'arms', 'foot', 'feet', 'hand',
      'hands', 'wrist', 'wrists', 'elbow', 'elbows', 'hip', 'hips', 'calf', 'thigh', 'muscle', 'muscles', 'neck', 'heel',
    ]) &&
      containsWord(text, PAIN_VERBS))
  ) {
    return makeRec('Orthopedics', 'Routine visit', 'An orthopedic specialist can assess bones, joints, muscles, and mobility.');
  }

  if (
    containsWord(text, [
      'ear', 'ears', 'earache', 'ear pain', 'ear blocked', 'tinnitus', 'ringing', 'throat',
      'sore throat', 'throat pain', 'throat irritation', 'hoarse', 'nose', 'runny nose',
      'sneezing', 'sinus', 'sinuses', 'tonsil', 'tonsils', 'hearing', 'nasal', 'blocked nose', 'ent',
    ])
  ) {
    return makeRec('ENT', 'Routine visit', 'An ENT specialist assesses ear infections, throat conditions, and nasal or sinus symptoms.');
  }

  if (
    containsWord(text, [
      'eye', 'eyes', 'vision', 'blur', 'blurry', 'blurred', 'red eye', 'sight',
      'conjunctivitis', 'watery eyes', 'eye pain', 'see clearly', 'poor vision', 'eyesight',
      'spectacles', 'ophthalmology', 'ophthalmologist',
    ])
  ) {
    return makeRec('Ophthalmology', 'Routine visit', 'An ophthalmologist specializes in ocular health, vision clarity, and eye exams.');
  }

  if (
    containsWord(text, ['tooth', 'teeth', 'gum', 'gums', 'dental', 'dentist', 'dentistry', 'toothache', 'cavity', 'cavities', 'jaw pain']) ||
    (containsWord(text, ['jaw']) && containsWord(text, PAIN_VERBS))
  ) {
    return makeRec('Dentistry', 'Routine visit', 'A dental specialist treats toothache, gum irritation, and oral hygiene issues.');
  }

  if (containsWord(text, ['period', 'periods', 'menstrual', 'pregnancy', 'pregnant', 'pelvic pain', 'gynecology', 'gynecologist', 'ovary'])) {
    return makeRec('Gynecology', 'Routine visit', 'A gynecologist provides specialized care for reproductive and pelvic health.');
  }

  if (
    containsWord(text, [
      'anxiety', 'depression', 'depressed', 'panic', 'stress', 'stressed', 'insomnia',
      'mental health', 'cannot sleep', "can't sleep", 'cant sleep', 'overthinking', 'sleepless', 'burnout', 'psychiatry', 'psychiatrist',
    ])
  ) {
    return makeRec('Psychiatry', 'Routine visit', 'A mental health specialist offers support for emotional wellbeing, stress, and anxiety.');
  }

  if (containsWord(text, ['tumor', 'lump', 'oncology', 'oncologist', 'chemotherapy', 'cancer'])) {
    return makeRec('Oncology', 'Priority visit', 'An oncology specialist provides expert evaluation for cell growth, lumps, and specialized therapy.');
  }

  if (
    containsWord(text, [
      'fever', 'chills', 'cold', 'flu', 'infection', 'weakness', 'weak', 'tired', 'tiredness',
      'fatigue', 'body ache', 'body aches', 'body pain', 'body paining', 'body is paining',
      'malaise', 'sweating', 'viral', 'i am sick', 'feeling sick', 'unwell', 'not feeling well',
      'diabetes', 'blood sugar', 'sugar level', 'thyroid', 'urine', 'urine infection', 'urinating', 'peeing', 'uti',
    ]) ||
    (text.includes('sugar') && containsWord(text, ['high', 'low', 'level', 'test', 'check']))
  ) {
    return makeRec('General Medicine', 'Routine visit', 'General Medicine can evaluate systemic symptoms, viral conditions, and routine health concerns.');
  }

  return null;
}

export function buildLocalAiResponse(userInput: string, priorMessages: ChatMessage[]): ChatMessage {
  const nowIso = new Date().toISOString();
  const id = `msg_${Date.now()}_ai`;
  const currentText = userInput.trim();
  const currentLower = currentText.toLowerCase();
  const priorUserText = priorMessages
    .filter((m) => !m.isError && m.sender === 'user')
    .map((m) => m.text.trim().toLowerCase())
    .slice(-2)
    .join(' ');

  const isEmergency =
    containsWord(currentLower, [
      'difficulty breathing', 'shortness of breath', 'cannot breathe', "can't breathe",
      'struggling to breathe', 'hard to breathe', 'trouble breathing', 'gasping', 'suffocating',
      'severe chest pain', 'crushing chest pain', 'heart attack', 'stroke', 'unconscious',
      'passed out', 'severe bleeding', 'anaphylaxis', 'seizure', 'seizures',
    ]) ||
    (containsWord(priorUserText, ['chest', 'chest pain']) &&
      containsWord(currentLower, ['breathing', 'breath', 'struggling']));

  if (isEmergency) {
    return {
      id,
      sender: 'ai',
      timestamp: nowIso,
      isEmergency: true,
      text: 'These symptoms require immediate emergency medical attention. Please call 108/112 or go to the nearest Emergency Department right away rather than waiting for a routine clinic slot.',
      recommendation: makeRec(
        'Emergency Medicine',
        'Immediate Emergency Care',
        'These severe symptoms need immediate in-person assessment by emergency medical staff.',
        true,
      ),
      bulletPoints: [
        'Call national emergency services now (dial 108 or 112)',
        'Do not drive yourself if experiencing chest pain, breathlessness, or dizziness',
        'Keep someone beside you and keep your ID accessible',
      ],
      suggestedFollowUps: ['What should I tell the emergency team?', 'Emergency contact numbers'],
    };
  }

  if (containsAny(currentLower, ['what should i bring', 'what to bring', 'documents to bring'])) {
    return {
      id,
      sender: 'ai',
      timestamp: nowIso,
      text: 'For a smooth and comprehensive hospital consultation, please bring the following items with you:',
      bulletPoints: [
        'A government-issued photo ID (Aadhaar, Voter ID, Driver’s License, or Passport)',
        'Previous medical records, prescription slips, lab test results, or discharge summaries',
        'An up-to-date list of current medications and dosages',
        'Health insurance card or policy details (if applicable)',
      ],
      suggestedFollowUps: ['How early should I arrive?', 'Can I bring a companion?', 'How do I book an appointment?'],
    };
  }

  if (containsAny(currentLower, ['how early should i arrive', 'when should i arrive', 'arrival time'])) {
    return {
      id,
      sender: 'ai',
      timestamp: nowIso,
      text: 'For your appointment at CareFlow, it is recommended to arrive **15 to 20 minutes before your scheduled consultation time** for check-in, vitals, and queue token activation.',
      bulletPoints: [
        'Arrive 15–20 minutes early for reception check-in and vitals',
        'Keep your digital booking confirmation or queue token handy',
      ],
      suggestedFollowUps: ['What should I bring to my appointment?', 'Can I bring a companion?', 'How do I book an appointment?'],
    };
  }

  if (containsAny(currentLower, ['how do i book', 'book an appointment', 'book appointment'])) {
    return {
      id,
      sender: 'ai',
      timestamp: nowIso,
      text: "Booking an appointment in CareFlow takes four quick steps:\n1. Open the 'Book Appointment' tab.\n2. Select your department and preferred doctor.\n3. Pick your date and available time slot.\n4. Confirm to immediately receive your digital queue token.",
      bulletPoints: [
        'Appointments generate a live queue token automatically',
        'Manage or reschedule upcoming visits anytime in My Visits',
      ],
      suggestedFollowUps: ['How early should I arrive?', 'What should I bring to my appointment?'],
    };
  }

  const matched = matchDepartmentLocally(currentLower) || matchDepartmentLocally(priorUserText);
  if (matched) {
    const bullets = [...(DEPT_BULLETS[matched.department] || [])];
    const opening = DEPT_OPENINGS[matched.department] || matched.explanation;
    return {
      id,
      sender: 'ai',
      timestamp: nowIso,
      recommendation: matched,
      text: `${opening}. Consulting **${matched.department}** with ${matched.doctor} is recommended for proper evaluation and treatment:`,
      bulletPoints: bullets,
      suggestedFollowUps: [
        'What should I bring to my appointment?',
        'Can I take home remedies?',
        `Book appointment with ${matched.department}`,
      ],
    };
  }

  return {
    id,
    sender: 'ai',
    timestamp: nowIso,
    text: 'Tell me a bit more about what you are experiencing—such as where it hurts, what symptoms you notice, or how long it has lasted—so I can recommend the right CareFlow specialist and next steps.',
    bulletPoints: [
      'Share your main symptom (for example: fever, cough, leg pain, toothache, or eye irritation)',
      'Mention how long the symptoms have lasted or any triggers',
      'Ask about booking an appointment, visiting hours, or required documents',
    ],
    suggestedFollowUps: [
      'My back and leg are paining',
      'I have fever and weakness',
      'I have stomach pain and acidity',
      'How do I book an appointment?',
    ],
  };
}

export function generateSessionTitle(text: string): string {
  const single = text.replace(/\s+/g, ' ').trim();
  if (single.length <= 26) return single ? single[0].toUpperCase() + single.slice(1) : 'New conversation';
  return `${single.slice(0, 24).trim()}…`;
}

export function createInitialSession(): AIChatSession {
  return {
    id: `sess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: 'New conversation',
    messages: [],
    updatedAt: new Date().toISOString(),
  };
}

export async function sendAiChatMessage(params: {
  text: string;
  sessionMessages: ChatMessage[];
  useLocalFallback?: boolean;
}): Promise<ChatMessage> {
  const trimmed = params.text.trim();
  if (params.useLocalFallback) {
    return buildLocalAiResponse(trimmed, params.sessionMessages);
  }

  const history: AIChatHistoryMessage[] = params.sessionMessages
    .filter((m) => !m.isError)
    .slice(-20)
    .map((m) => ({
      role: m.sender === 'user' ? 'user' : 'assistant',
      content: m.text,
      sender: m.sender,
      text: m.text,
    }));

  const resp = await apiClient.chatWithAI({ message: trimmed, history });
  const rec: SymptomRecommendation | null = resp.department
    ? {
        department: resp.department,
        doctor:
          resp.doctor ||
          DEFAULT_DEPARTMENT_DOCTORS[resp.department] ||
          `On-call ${resp.department} Specialist`,
        urgency: resp.urgency || 'Routine visit',
        explanation:
          resp.explanation ||
          `Consulting ${resp.department} is appropriate based on your described symptoms.`,
        emergency: Boolean(resp.is_emergency),
      }
    : null;

  return {
    id: `msg_${Date.now()}_ai`,
    sender: 'ai',
    text: resp.text || resp.reply,
    timestamp: new Date().toISOString(),
    isEmergency: Boolean(resp.is_emergency),
    recommendation: rec,
    bulletPoints: resp.bullet_points || [],
    suggestedFollowUps: resp.suggested_follow_ups || [],
    triageSource: resp.triage_source,
    confidence: resp.confidence,
    feedbackHelpful: null,
    sourceQuery: trimmed,
  };
}
