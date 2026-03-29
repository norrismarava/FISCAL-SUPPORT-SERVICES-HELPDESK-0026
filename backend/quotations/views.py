from django.utils import timezone
from django.core.mail import send_mail, EmailMultiAlternatives
from django.core.validators import validate_email
from django.core.exceptions import ValidationError as DjangoValidationError
from django.conf import settings
from django.db import models
from rest_framework import viewsets, filters
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
import logging
import io
import re

from .models import Quotation
from .serializers import QuotationSerializer
logger = logging.getLogger(__name__)

try:
    from backend.email_utils import render_client_email
except ModuleNotFoundError:
    from email_utils import render_client_email


class QuotationViewSet(viewsets.ModelViewSet):
    serializer_class = QuotationSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['status', 'currency']
    search_fields = ['client_name', 'client_email', 'reference']
    ordering_fields = ['created_at', 'total_amount', 'valid_until']
    ordering = ['-created_at']

    WRITE_ROLES = {'admin', 'manager', 'accounts'}
    SEND_ROLES = {'admin', 'manager', 'accounts', 'technician'}

    def _next_reference(self, instance_id=None):
        year = timezone.now().year
        prefix = f'QT-{year}-'
        last_ref = (
            Quotation.objects.exclude(reference='')
            .exclude(reference__isnull=True)
            .exclude(pk=instance_id)
            .filter(reference__startswith=prefix)
            .order_by('-created_at')
            .values_list('reference', flat=True)
            .first()
        )
        if last_ref:
            match = re.search(r'(\d+)$', str(last_ref))
            if match:
                digits = match.group(1)
                next_num = int(digits) + 1
                width = max(len(digits), 3)
                return f'{prefix}{next_num:0{width}d}'
        return f'{prefix}001'

    def get_queryset(self):
        user = self.request.user
        if user.role == 'user':
            email = (user.email or '').strip()
            if not email:
                return Quotation.objects.none()
            return Quotation.objects.filter(
                models.Q(client_email__iexact=email) | models.Q(client_email__icontains=email)
            )
        return Quotation.objects.all()

    def perform_create(self, serializer):
        if self.request.user.role not in self.WRITE_ROLES:
            raise PermissionDenied('Only managers, admins, and accounts can create quotations.')
        instance = serializer.save(created_by=self.request.user)
        if not instance.reference:
            next_ref = self._next_reference(instance_id=instance.id)
            instance.reference = next_ref or f'QT-{instance.id:05d}'
            instance.save(update_fields=['reference'])

    def perform_update(self, serializer):
        if self.request.user.role not in self.WRITE_ROLES:
            raise PermissionDenied('Only managers, admins, and accounts can edit quotations.')
        serializer.save()

    def perform_destroy(self, instance):
        if self.request.user.role not in self.WRITE_ROLES:
            raise PermissionDenied('Only managers, admins, and accounts can delete quotations.')
        instance.delete()

    def _split_emails(self, value):
        if not value:
            return []
        if isinstance(value, (list, tuple, set)):
            results = []
            for item in value:
                results.extend(self._split_emails(item))
            return results
        raw = str(value).replace(';', ',').replace('\n', ',').replace('\t', ',')
        return [item.strip() for item in raw.split(',') if item.strip()]

    def _normalize_recipients(self, value):
        emails = self._split_emails(value)
        cleaned = []
        seen = set()
        for email in emails:
            try:
                validate_email(email)
            except DjangoValidationError:
                raise PermissionDenied(f'Invalid email address: {email}')
            key = email.lower()
            if key not in seen:
                seen.add(key)
                cleaned.append(email)
        return cleaned

    @action(detail=True, methods=['post'])
    def send(self, request, pk=None):
        if request.user.role not in self.SEND_ROLES:
            raise PermissionDenied('Only managers, admins, accounts, and technicians can send quotations.')
        quotation = self.get_object()
        recipients = request.data.get('recipients', [])
        if not recipients and quotation.client_email:
            recipients = quotation.client_email
        try:
            recipients = self._normalize_recipients(recipients)
        except PermissionDenied as exc:
            return Response({'error': str(exc)}, status=400)
        if not recipients:
            return Response({'error': 'No recipient email addresses provided.'}, status=400)

        brand_name = quotation.company_name or 'Fiscal Support Services'
        subject = f'Quotation {quotation.reference or f"QT-{quotation.id}"} from {brand_name}'
        greeting = f'Hello {quotation.client_name or "there"}'
        details = [
            {'label': 'Quotation Ref', 'value': quotation.reference or f'QT-{quotation.id}'},
            {'label': 'Total Amount', 'value': f'{quotation.currency} {quotation.total_amount}'},
            {'label': 'Valid Until', 'value': quotation.valid_until or 'On request'},
        ]
        portal_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
        html_message, plain_message = render_client_email(
            title='Quotation Ready',
            greeting=greeting,
            intro='Your quotation is ready. Please review the details below.',
            details=details,
            cta_label='Open Client Portal',
            cta_url=f'{portal_url}/portal/client',
            note='Please contact us if you have any questions.',
        )

        pdf_error = None
        try:
            pdf_bytes, pdf_filename, pdf_error = self._build_pdf_bytes(quotation)
        except Exception as exc:
            pdf_bytes, pdf_filename, pdf_error = None, None, f'PDF generation failed: {str(exc)}'

        if pdf_error:
            logger.warning('Quotation PDF generation failed: %s', pdf_error)

        try:
            from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', '') or getattr(settings, 'EMAIL_HOST_USER', '')
            message = EmailMultiAlternatives(
                subject=subject,
                body=plain_message,
                from_email=from_email,
                to=recipients,
            )
            if html_message:
                message.attach_alternative(html_message, 'text/html')
            if pdf_bytes:
                message.attach(pdf_filename, pdf_bytes, 'application/pdf')
            message.send(fail_silently=False)

            quotation.status = 'sent'
            quotation.sent_at = timezone.now()
            quotation.sent_by = request.user
            quotation.save(update_fields=['status', 'sent_at', 'sent_by', 'updated_at'])
        except Exception as e:
            logger.exception('Quotation email send failed')
            return Response({'error': f'Failed to send email: {str(e)}'}, status=500)

        serializer = self.get_serializer(quotation)
        data = serializer.data
        if pdf_error:
            data = {**data, 'pdf_warning': pdf_error}
        return Response(data)

    @action(detail=True, methods=['get'])
    def pdf(self, request, pk=None):
        quotation = self.get_object()
        pdf_bytes, filename, error = self._build_pdf_bytes(quotation)
        if error:
            return Response({'error': error}, status=500)
        if not pdf_bytes:
            return Response({'error': 'Unable to generate PDF.'}, status=500)

        from django.http import HttpResponse
        response = HttpResponse(pdf_bytes, content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        return response

    def _build_pdf_bytes(self, quotation):
        try:
            from reportlab.lib.pagesizes import A4
            from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
            from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image
            from reportlab.lib import colors
            from reportlab.lib.units import cm
            from pathlib import Path

            def _to_float(value, default=0.0):
                try:
                    if value is None:
                        return default
                    if isinstance(value, str):
                        cleaned = value.replace(',', '').strip()
                        if cleaned == '':
                            return default
                        return float(cleaned)
                    return float(value)
                except Exception:
                    return default

            buffer = io.BytesIO()
            doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=2*cm, leftMargin=2*cm, topMargin=2*cm, bottomMargin=2*cm)
            styles = getSampleStyleSheet()
            story = []

            def _draw_watermark(canvas, _doc):
                canvas.saveState()
                try:
                    canvas.setFillAlpha(0.08)
                except Exception:
                    pass
                canvas.setFillColor(colors.HexColor('#94a3b8'))
                canvas.setFont('Helvetica-Bold', 46)
                width, height = A4
                canvas.translate(width / 2, height / 2)
                canvas.rotate(30)
                canvas.drawCentredString(0, 0, 'PROFORMA INVOICE')
                canvas.restoreState()

            brand_name = quotation.company_name or getattr(settings, 'COMPANY_NAME', 'Fiscal Support Services')
            company_address = quotation.company_address or getattr(settings, 'COMPANY_ADDRESS', '')
            company_phone = quotation.company_phone or getattr(settings, 'COMPANY_PHONE', '')
            company_email = quotation.company_email or getattr(settings, 'COMPANY_EMAIL', '')
            company_contact = getattr(settings, 'COMPANY_CONTACT', '')
            company_tin = getattr(settings, 'COMPANY_TIN', '')
            company_vat = getattr(settings, 'COMPANY_VAT', '')

            title_style = ParagraphStyle(
                'BrandTitle',
                parent=styles['Heading1'],
                fontSize=20,
                leading=24,
                textColor=colors.black,
                spaceAfter=2,
            )
            detail_style = ParagraphStyle(
                'BrandDetail',
                parent=styles['Normal'],
                fontSize=10,
                leading=14,
                textColor=colors.black,
            )

            logo_path = getattr(settings, 'COMPANY_LOGO_PATH', '') or getattr(settings, 'EMAIL_LOGO_PATH', '')
            logo_flow = ''
            if logo_path:
                try:
                    logo_file = Path(logo_path)
                    if not logo_file.is_absolute():
                        logo_file = Path(settings.BASE_DIR) / logo_file
                    if logo_file.exists():
                        logo_flow = Image(str(logo_file), width=5.2*cm, height=3.4*cm, kind='proportional')
                except Exception:
                    logo_flow = ''

            brand_block = Paragraph(f'<b>{brand_name.upper()}</b>', title_style)

            header_table = Table(
                [[logo_flow, brand_block]],
                colWidths=[4.8*cm, 10.2*cm],
                hAlign='LEFT',
            )
            header_table.setStyle(TableStyle([
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('LEFTPADDING', (0, 0), (-1, -1), 0),
                ('RIGHTPADDING', (0, 0), (-1, -1), 1),
                ('TOPPADDING', (0, 0), (-1, -1), 0),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
            ]))
            story.append(header_table)
            story.append(Spacer(1, 0.2*cm))

            detail_lines = []
            if company_address:
                detail_lines.append(company_address)
            if company_phone:
                detail_lines.append(f'Tel: {company_phone}')
            if company_contact:
                detail_lines.append(f'<b>Contact:</b> {company_contact}')
            if company_email:
                detail_lines.append(f'<b>E-mail:</b> {company_email}')
            if company_tin:
                detail_lines.append(f'TIN No: {company_tin}')
            if company_vat:
                detail_lines.append(f'VAT No: {company_vat}')
            if detail_lines:
                details_block = Paragraph('<br/>'.join(detail_lines), detail_style)
                story.append(details_block)
                story.append(Spacer(1, 0.4*cm))

            story.append(Paragraph(f'<b>QUOTATION: {quotation.reference or f"QT-{quotation.id}"}</b>', styles['Heading2']))
            story.append(Spacer(1, 0.4*cm))

            meta = [
                ['Date:', str(quotation.created_at.date())],
                ['Valid Until:', str(quotation.valid_until or 'On request')],
                ['Currency:', quotation.currency],
                ['Status:', quotation.status.upper()],
            ]
            story.append(Table(meta, colWidths=[4*cm, 10*cm]))
            story.append(Spacer(1, 0.5*cm))

            story.append(Paragraph('<b>Bill To:</b>', styles['Heading3']))
            story.append(Paragraph(quotation.client_name or 'Client', styles['Normal']))
            if quotation.client_email:
                story.append(Paragraph(quotation.client_email, styles['Normal']))
            if quotation.client_phone:
                story.append(Paragraph(quotation.client_phone, styles['Normal']))
            if quotation.client_address:
                story.append(Paragraph(quotation.client_address, styles['Normal']))
            story.append(Spacer(1, 0.5*cm))

            line_data = [['Description', 'Qty', 'Unit Price', 'Disc%', 'Amount']]
            for item in (quotation.line_items or []):
                qty = _to_float(item.get('quantity', 1), default=1.0)
                price = _to_float(item.get('unit_price', 0), default=0.0)
                disc = _to_float(item.get('discount', 0), default=0.0)
                amount = qty * price * (1 - disc / 100)
                line_data.append([
                    item.get('description', ''),
                    str(qty),
                    f'{price:.2f}',
                    f'{disc}%',
                    f'{amount:.2f}',
                ])
            line_data.append(['', '', '', 'Subtotal', f'{quotation.subtotal:.2f}'])
            line_data.append(['', '', '', f'VAT ({quotation.vat_rate}%)', f'{quotation.vat_amount:.2f}'])
            line_data.append(['', '', '', 'TOTAL', f'{quotation.currency} {quotation.total_amount:.2f}'])

            table = Table(line_data, colWidths=[8*cm, 2*cm, 3*cm, 2.5*cm, 3*cm])
            table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#15803d')),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('ALIGN', (1, 0), (-1, -1), 'RIGHT'),
                ('GRID', (0, 0), (-1, -3), 0.5, colors.lightgrey),
                ('FONTNAME', (3, -1), (-1, -1), 'Helvetica-Bold'),
                ('LINEABOVE', (3, -1), (-1, -1), 1, colors.black),
            ]))
            story.append(table)

            if quotation.notes or quotation.terms or quotation.company_bank_details:
                story.append(Spacer(1, 0.5*cm))
                if quotation.company_bank_details:
                    story.append(Paragraph('<b>Banking Details:</b>', styles['Heading3']))
                    story.append(Paragraph(quotation.company_bank_details.replace('\n', '<br/>'), styles['Normal']))
                if quotation.notes:
                    story.append(Paragraph('<b>Notes:</b>', styles['Heading3']))
                    story.append(Paragraph(quotation.notes, styles['Normal']))
                if quotation.terms:
                    story.append(Paragraph('<b>Terms & Conditions:</b>', styles['Heading3']))
                    story.append(Paragraph(quotation.terms, styles['Normal']))

            doc.build(story, onFirstPage=_draw_watermark, onLaterPages=_draw_watermark)
            buffer.seek(0)
            filename = f'quotation_{quotation.reference or quotation.id}.pdf'
            return buffer.read(), filename, None

        except ImportError:
            return None, None, 'reportlab is required for PDF export. Install it with: pip install reportlab'
        except Exception as e:
            return None, None, f'PDF generation failed: {str(e)}'
