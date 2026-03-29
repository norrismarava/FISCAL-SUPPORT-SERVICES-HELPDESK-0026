from django.conf import settings
from django.template.loader import render_to_string
from django.template import TemplateDoesNotExist, TemplateSyntaxError
from django.utils.html import strip_tags
from django.utils import timezone


def _build_plain_text(title, intro, details=None, note=None, cta_url=None):
    parts = []
    if title:
        parts.append(title)
        parts.append('')
    if intro:
        parts.append(intro)
        parts.append('')
    if details:
        for item in details:
            label = item.get('label')
            value = item.get('value')
            if label and value is not None:
                parts.append(f'{label}: {value}')
        parts.append('')
    if note:
        parts.append(note)
        parts.append('')
    if cta_url:
        parts.append(f'View: {cta_url}')
        parts.append('')
    return '\n'.join(parts).strip() or 'Notification'


def render_client_email(
    *,
    title,
    greeting=None,
    intro=None,
    details=None,
    cta_url=None,
    cta_label=None,
    note=None,
    preheader=None,
):
    context = {
        'title': title,
        'greeting': greeting or 'Hello',
        'intro': intro or '',
        'details': details or [],
        'cta_url': cta_url or '',
        'cta_label': cta_label or '',
        'note': note or '',
        'preheader': preheader or intro or title,
        'brand_name': 'Fiscal Support Services',
        'logo_url': getattr(settings, 'EMAIL_LOGO_URL', ''),
        'support_email': getattr(settings, 'DEFAULT_FROM_EMAIL', 'support@fiscalsupportservices.com'),
        'frontend_url': getattr(settings, 'FRONTEND_URL', 'http://localhost:5173'),
        'year': timezone.now().year,
    }
    fallback_text = _build_plain_text(title, intro, details, note, cta_url)
    try:
        html_message = render_to_string('emails/client_notification.html', context)
        plain_message = strip_tags(html_message)
        return html_message, plain_message
    except (TemplateDoesNotExist, TemplateSyntaxError):
        return '', fallback_text

