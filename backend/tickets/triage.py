"""
AI Triage — keyword + sentiment analysis for automatic ticket classification.

Layers (evaluated in order, each can boost priority):
  1. Hard urgency keywords  → urgent / high
  2. Sentiment analysis     → detect frustrated / angry customers and escalate
  3. Category/service hints → best-effort category matching
  4. Skill hint extraction  → suggests which technician skills are relevant
  5. VIP detection          → flag if the ticket appears to be from a VIP
"""

import re

# ── Priority keyword rules (first match wins for base priority) ──────────────
PRIORITY_RULES = [
    ('urgent', [
        'server down', 'complete outage', 'system down', 'critical failure',
        'data loss', 'security breach', 'ransomware', 'hacked', 'virus attack',
        'production down', 'not working at all', 'completely broken',
        'cannot access', 'locked out', 'account locked', 'total loss',
        'database corrupted', 'all data lost', 'emergency', 'system failure',
        'revenue loss', 'financial loss', 'regulatory deadline', 'audit tomorrow',
    ]),
    ('high', [
        'urgent', 'asap', 'immediately', 'not working', 'broken', 'error',
        'crashed', 'failure', 'cannot login', 'unable to login', 'slow',
        'performance issue', 'email not sending', 'email not receiving',
        'printer not working', 'network issue', 'internet down',
        'backup failed', 'database error', 'cannot connect', 'disconnected',
        'payroll', 'invoice overdue', 'client waiting', 'deadline today',
    ]),
    ('medium', [
        'issue', 'problem', 'help', 'question', 'assistance', 'support',
        'not sure', 'intermittent', 'sometimes', 'occasionally', 'advice',
    ]),
]

# ── Sentiment analysis — frustration / anger markers ────────────────────────
FRUSTRATION_MARKERS = [
    # Emotional frustration
    'frustrated', 'annoyed', 'angry', 'furious', 'disgusted', 'unacceptable',
    'outrageous', 'ridiculous', 'terrible', 'horrible', 'awful', 'useless',
    # Escalation threats
    'cancel my contract', 'take my business elsewhere', 'legal action',
    'report to management', 'complain', 'complaint', 'sue', 'lawyer',
    'escalate', 'this is ridiculous', 'fed up', 'done with this',
    # Time pressure
    'been waiting', 'still not fixed', 'how long', 'third time', 'again',
    'no response', 'ignored', 'nobody helping', 'days without',
    # All caps / emphasis words (detected via caps check)
]
POSITIVE_MARKERS = [
    'thank you', 'thanks', 'appreciate', 'great service', 'quick response',
    'helpful', 'resolved', 'working now', 'sorted', 'fixed',
]

# ── Category / service type keyword hints ────────────────────────────────────
CATEGORY_HINTS = {
    'Network & Connectivity': [
        'network', 'internet', 'wifi', 'wi-fi', 'connectivity', 'vpn',
        'firewall', 'router', 'switch', 'ip address', 'dns', 'bandwidth',
        'no connection', 'offline', 'latency', 'packet loss',
    ],
    'Email & Communication': [
        'email', 'outlook', 'gmail', 'mail', 'calendar', 'teams', 'zoom',
        'skype', 'messaging', 'inbox', 'smtp', 'imap', 'microsoft 365',
        'office 365', 'exchange', 'spam', 'phishing email',
    ],
    'Hardware & Devices': [
        'printer', 'laptop', 'desktop', 'monitor', 'keyboard', 'mouse',
        'scanner', 'hard drive', 'ssd', 'ram', 'battery', 'screen', 'display',
        'device', 'hardware', 'computer', 'ups', 'power supply',
    ],
    'Software & Applications': [
        'software', 'application', 'app', 'install', 'update', 'upgrade',
        'licence', 'license', 'crash', 'error code', 'windows', 'office',
        'excel', 'word', 'powerpoint', 'antivirus', 'driver', 'plugin',
    ],
    'Accounting & Sage Pastel': [
        'sage', 'pastel', 'pastel partner', 'accounting', 'payroll', 'invoice',
        'ledger', 'tax rate', 'vat', 'zimra', 'makute', 'smartmini',
        'license renewal', 'tax', 'debtors', 'creditors', 'bank reconciliation',
    ],
    'Security & Access': [
        'password', 'login', 'access', 'permission', 'account', 'locked',
        'reset', 'authentication', 'security', '2fa', 'mfa', 'virus',
        'malware', 'phishing', 'breach', 'ransomware', 'data breach',
    ],
    'Backup & Recovery': [
        'backup', 'restore', 'recovery', 'data loss', 'file missing',
        'deleted', 'corrupt', 'sync', 'disaster recovery', 'cloud backup',
    ],
    'General IT Support': [],
}

# ── Skill hints — map categories to required technician skill tags ───────────
CATEGORY_TO_SKILLS = {
    'Network & Connectivity': ['networking', 'infrastructure'],
    'Email & Communication': ['email', 'microsoft365', 'exchange'],
    'Hardware & Devices': ['hardware', 'printers', 'desktops'],
    'Software & Applications': ['software', 'windows', 'office365'],
    'Accounting & Sage Pastel': ['sage_pastel', 'accounting_software', 'payroll'],
    'Security & Access': ['security', 'access_control'],
    'Backup & Recovery': ['backup', 'disaster_recovery'],
    'General IT Support': ['general_support'],
}

# ── VIP indicators in ticket text ────────────────────────────────────────────
VIP_INDICATORS = [
    'vip', 'priority client', 'key account', 'executive', 'ceo', 'cfo', 'director',
    'managing director', 'brighton', 'ashton', 'premium client',
]


def _normalize(text: str) -> str:
    return re.sub(r'[^a-z0-9 ]', ' ', (text or '').lower())


def _has_excessive_caps(text: str) -> bool:
    """Detect ALL-CAPS words as frustration signal."""
    words = (text or '').split()
    if len(words) < 3:
        return False
    caps_words = [w for w in words if len(w) > 2 and w.isupper()]
    return len(caps_words) >= 2


def analyze_sentiment(text: str) -> dict:
    """
    Returns:
      - score: float  (-1.0 = very negative, 0 = neutral, +1.0 = very positive)
      - label: 'negative' | 'neutral' | 'positive'
      - frustration_hits: list[str]  matched frustration markers
      - is_frustrated: bool
    """
    normalized = _normalize(text)
    raw_text = text or ''

    frustration_hits = [m for m in FRUSTRATION_MARKERS if m in normalized]
    positive_hits = [m for m in POSITIVE_MARKERS if m in normalized]
    caps_signal = _has_excessive_caps(raw_text)

    neg_score = len(frustration_hits) * 0.25 + (0.3 if caps_signal else 0)
    pos_score = len(positive_hits) * 0.2
    score = max(-1.0, min(1.0, pos_score - neg_score))

    if score < -0.2 or caps_signal or len(frustration_hits) >= 1:
        label = 'negative'
    elif score > 0.15:
        label = 'positive'
    else:
        label = 'neutral'

    return {
        'score': round(score, 2),
        'label': label,
        'frustration_hits': frustration_hits,
        'is_frustrated': label == 'negative',
    }


def classify_ticket(subject: str, message: str) -> dict:
    """
    Returns a dict with:
      - suggested_priority: 'low' | 'medium' | 'high' | 'urgent'
      - suggested_category: str | None
      - suggested_skills: list[str]  skill tags needed for this ticket
      - sentiment: dict  (score, label, is_frustrated, frustration_hits)
      - vip_hint: bool   ticket text contains VIP indicators
      - triage_notes: list[str]  human-readable reasons
    """
    combined_norm = _normalize(f'{subject} {message}')
    combined_raw = f'{subject} {message}'
    notes = []

    # ── 1. Base priority from keywords ────────────────────────────────────
    suggested_priority = 'low'
    priority_matched = False
    for priority, keywords in PRIORITY_RULES:
        for kw in keywords:
            if kw in combined_norm:
                suggested_priority = priority
                notes.append(f'Priority set to "{priority}" — matched keyword "{kw}".')
                priority_matched = True
                break
        if priority_matched:
            break

    # ── 2. Sentiment analysis — frustrated customer → boost priority ───────
    sentiment = analyze_sentiment(combined_raw)
    if sentiment['is_frustrated']:
        notes.append(
            f'Sentiment: NEGATIVE (score={sentiment["score"]}) — '
            f'frustration markers: {", ".join(sentiment["frustration_hits"][:3])}.'
        )
        # Boost: low → medium, medium → high, high stays high
        boost_map = {'low': 'medium', 'medium': 'high', 'high': 'high', 'urgent': 'urgent'}
        old_priority = suggested_priority
        suggested_priority = boost_map.get(suggested_priority, suggested_priority)
        if suggested_priority != old_priority:
            notes.append(f'Priority boosted {old_priority} → {suggested_priority} due to customer frustration.')
    elif sentiment['label'] == 'positive':
        notes.append(f'Sentiment: POSITIVE (score={sentiment["score"]}) — customer appears satisfied.')
    else:
        notes.append(f'Sentiment: NEUTRAL (score={sentiment["score"]}).')

    # ── 3. Category detection ─────────────────────────────────────────────
    scores = {}
    for category, keywords in CATEGORY_HINTS.items():
        score = sum(1 for kw in keywords if kw in combined_norm)
        if score:
            scores[category] = score

    suggested_category = max(scores, key=scores.get) if scores else None
    if suggested_category:
        notes.append(
            f'Category suggested: "{suggested_category}" '
            f'({scores[suggested_category]} keyword match(es)).'
        )
    else:
        notes.append('No specific category detected; left for manual classification.')

    # ── 4. Skill hints ────────────────────────────────────────────────────
    suggested_skills = CATEGORY_TO_SKILLS.get(suggested_category, ['general_support']) if suggested_category else []

    # ── 5. VIP indicator detection ────────────────────────────────────────
    vip_hint = any(v in combined_norm for v in VIP_INDICATORS)
    if vip_hint:
        notes.append('VIP indicator detected in ticket text — verify client VIP status.')
        if suggested_priority not in ('urgent', 'high'):
            suggested_priority = 'high'
            notes.append('Priority elevated to "high" due to VIP indicator.')

    return {
        'suggested_priority': suggested_priority,
        'suggested_category': suggested_category,
        'suggested_skills': suggested_skills,
        'sentiment': sentiment,
        'vip_hint': vip_hint,
        'triage_notes': notes,
    }
