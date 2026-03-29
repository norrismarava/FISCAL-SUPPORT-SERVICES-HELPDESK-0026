import logging
import re
from typing import Iterable, List, Optional

import requests
from django.conf import settings
from django.core.mail import send_mail

from users.models import Notification

logger = logging.getLogger(__name__)


def _split_channels(channels) -> List[str]:
    if channels is None:
        channels = getattr(settings, 'DEFAULT_NOTIFICATION_CHANNELS', ['email', 'in_app'])
    if isinstance(channels, str):
        channels = [c.strip() for c in channels.split(',') if c.strip()]
    return [c.lower() for c in channels]


def _sanitize_phone(phone: str) -> str:
    phone = re.sub(r'[^0-9+]', '', phone or '')
    if not phone:
        return ''
    if phone.startswith('+'):
        return phone
    country_code = getattr(settings, 'DEFAULT_PHONE_COUNTRY_CODE', '+263')
    return f'{country_code}{phone}'


def _twilio_send(to_number: str, body: str, from_number: str) -> bool:
    sid = getattr(settings, 'TWILIO_ACCOUNT_SID', '')
    token = getattr(settings, 'TWILIO_AUTH_TOKEN', '')
    if not sid or not token or not from_number or not to_number:
        return False

    url = f'https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json'
    try:
        resp = requests.post(
            url,
            data={'To': to_number, 'From': from_number, 'Body': body},
            auth=(sid, token),
            timeout=10,
        )
        if resp.status_code >= 300:
            logger.warning('Twilio send failed: %s - %s', resp.status_code, resp.text[:200])
            return False
        return True
    except Exception as exc:
        logger.warning('Twilio send error: %s', str(exc))
        return False


def _send_sms(phones: Iterable[str], message: str) -> int:
    if not getattr(settings, 'ENABLE_SMS_NOTIFICATIONS', False):
        return 0
    from_number = getattr(settings, 'TWILIO_SMS_FROM', '')
    count = 0
    for raw in phones:
        phone = _sanitize_phone(raw)
        if not phone:
            continue
        if _twilio_send(phone, message, from_number):
            count += 1
    return count


def _send_whatsapp(phones: Iterable[str], message: str) -> int:
    if not getattr(settings, 'ENABLE_WHATSAPP_NOTIFICATIONS', False):
        return 0
    from_number = getattr(settings, 'TWILIO_WHATSAPP_FROM', '')
    if from_number and not from_number.startswith('whatsapp:'):
        from_number = f'whatsapp:{from_number}'
    count = 0
    for raw in phones:
        phone = _sanitize_phone(raw)
        if not phone:
            continue
        if not phone.startswith('whatsapp:'):
            phone = f'whatsapp:{phone}'
        if _twilio_send(phone, message, from_number):
            count += 1
    return count


def _send_webhook(urls: Iterable[str], payload: dict) -> int:
    count = 0
    for url in urls or []:
        if not url:
            continue
        try:
            resp = requests.post(url, json=payload, timeout=10)
            if resp.status_code < 300:
                count += 1
            else:
                logger.warning('Webhook failed (%s): %s', resp.status_code, resp.text[:200])
        except Exception as exc:
            logger.warning('Webhook send error: %s', str(exc))
    return count


def _send_slack(title: str, message: str) -> int:
    urls = getattr(settings, 'SLACK_WEBHOOK_URLS', []) or []
    if not urls:
        return 0
    text = f'*{title}*\n{message}'
    return _send_webhook(urls, {'text': text})


def _send_teams(title: str, message: str) -> int:
    urls = getattr(settings, 'TEAMS_WEBHOOK_URLS', []) or []
    if not urls:
        return 0
    text = f'{title}\n{message}'
    return _send_webhook(urls, {'text': text})


def notify_users(
    users: Iterable,
    title: str,
    message: str,
    *,
    link: str = '',
    category: str = 'system',
    html_message: Optional[str] = None,
    channels: Optional[Iterable[str]] = None,
):
    users = [u for u in (users or []) if u]
    if not users:
        return
    channels = _split_channels(channels)

    if 'in_app' in channels:
        notifications = [
            Notification(
                recipient=user,
                title=title,
                message=message,
                category=category,
                link=link or '',
            )
            for user in users
        ]
        if notifications:
            Notification.objects.bulk_create(notifications)

    emails = [u.email for u in users if getattr(u, 'email', '')]
    phones = [u.phone for u in users if getattr(u, 'phone', '')]

    if 'email' in channels and emails:
        send_mail(
            subject=title,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=emails,
            fail_silently=True,
            html_message=html_message or None,
        )

    if 'sms' in channels and phones:
        _send_sms(phones, message)

    if 'whatsapp' in channels and phones:
        _send_whatsapp(phones, message)

    if 'slack' in channels:
        _send_slack(title, message)

    if 'teams' in channels:
        _send_teams(title, message)


def notify_emails(
    emails: Iterable[str],
    title: str,
    message: str,
    *,
    html_message: Optional[str] = None,
    channels: Optional[Iterable[str]] = None,
):
    emails = [e for e in (emails or []) if e]
    if not emails:
        return
    channels = _split_channels(channels)

    if 'email' in channels:
        send_mail(
            subject=title,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=emails,
            fail_silently=True,
            html_message=html_message or None,
        )

    if 'slack' in channels:
        _send_slack(title, message)

    if 'teams' in channels:
        _send_teams(title, message)

