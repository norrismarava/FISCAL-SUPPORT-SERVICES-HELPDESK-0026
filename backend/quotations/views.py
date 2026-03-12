from django.utils import timezone
from django.core.mail import EmailMessage
from django.conf import settings
from rest_framework import viewsets, filters
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
import io

from .models import Quotation
from .serializers import QuotationSerializer


class QuotationViewSet(viewsets.ModelViewSet):
    serializer_class = QuotationSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['status', 'currency']
    search_fields = ['client_name', 'client_email', 'reference']
    ordering_fields = ['created_at', 'total_amount', 'valid_until']
    ordering = ['-created_at']

    WRITE_ROLES = {'admin', 'manager', 'accounts'}

    def get_queryset(self):
        user = self.request.user
        if user.role == 'user':
            raise PermissionDenied('Clients cannot access quotations.')
        return Quotation.objects.all()

    def perform_create(self, serializer):
        if self.request.user.role not in self.WRITE_ROLES:
            raise PermissionDenied('Only managers, admins, and accounts can create quotations.')
        instance = serializer.save(created_by=self.request.user)
        if not instance.reference:
            instance.reference = f'QT-{instance.id:05d}'
            instance.save(update_fields=['reference'])

    def perform_update(self, serializer):
        if self.request.user.role not in self.WRITE_ROLES:
            raise PermissionDenied('Only managers, admins, and accounts can edit quotations.')
        serializer.save()

    def perform_destroy(self, instance):
        if self.request.user.role not in self.WRITE_ROLES:
            raise PermissionDenied('Only managers, admins, and accounts can delete quotations.')
        instance.delete()

    @action(detail=True, methods=['post'])
    def send(self, request, pk=None):
        quotation = self.get_object()
        recipients = request.data.get('recipients', [])
        if not recipients and quotation.client_email:
            recipients = [quotation.client_email]
        if not recipients:
            return Response({'error': 'No recipient email addresses provided.'}, status=400)

        subject = f'Quotation {quotation.reference or f"QT-{quotation.id}"} from Fiscal Support Services'
        body = (
            f'Dear {quotation.client_name},\n\n'
            f'Please find attached your quotation {quotation.reference or f"QT-{quotation.id}"}.\n\n'
            f'Total Amount: {quotation.currency} {quotation.total_amount}\n'
            f'Valid Until: {quotation.valid_until or "On request"}\n\n'
            f'Please do not hesitate to contact us if you have any questions.\n\n'
            f'Kind regards,\nFiscal Support Services'
        )

        try:
            email = EmailMessage(
                subject=subject,
                body=body,
                from_email=settings.DEFAULT_FROM_EMAIL,
                to=recipients,
            )
            email.send(fail_silently=False)
            quotation.status = 'sent'
            quotation.sent_at = timezone.now()
            quotation.save(update_fields=['status', 'sent_at', 'updated_at'])
        except Exception as e:
            return Response({'error': f'Failed to send email: {str(e)}'}, status=500)

        serializer = self.get_serializer(quotation)
        return Response(serializer.data)

    @action(detail=True, methods=['get'])
    def pdf(self, request, pk=None):
        quotation = self.get_object()
        try:
            from reportlab.lib.pagesizes import A4
            from reportlab.lib.styles import getSampleStyleSheet
            from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
            from reportlab.lib import colors
            from reportlab.lib.units import cm

            buffer = io.BytesIO()
            doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=2*cm, leftMargin=2*cm, topMargin=2*cm, bottomMargin=2*cm)
            styles = getSampleStyleSheet()
            story = []

            story.append(Paragraph('<b>FISCAL SUPPORT SERVICES</b>', styles['Title']))
            story.append(Paragraph(f'<b>QUOTATION: {quotation.reference or f"QT-{quotation.id}"}</b>', styles['Heading2']))
            story.append(Spacer(1, 0.5*cm))

            meta = [
                ['Date:', str(quotation.created_at.date())],
                ['Valid Until:', str(quotation.valid_until or 'On request')],
                ['Currency:', quotation.currency],
                ['Status:', quotation.status.upper()],
            ]
            story.append(Table(meta, colWidths=[4*cm, 10*cm]))
            story.append(Spacer(1, 0.5*cm))

            story.append(Paragraph('<b>Bill To:</b>', styles['Heading3']))
            story.append(Paragraph(quotation.client_name, styles['Normal']))
            if quotation.client_email:
                story.append(Paragraph(quotation.client_email, styles['Normal']))
            if quotation.client_phone:
                story.append(Paragraph(quotation.client_phone, styles['Normal']))
            if quotation.client_address:
                story.append(Paragraph(quotation.client_address, styles['Normal']))
            story.append(Spacer(1, 0.5*cm))

            line_data = [['Description', 'Qty', 'Unit Price', 'Disc%', 'Amount']]
            for item in (quotation.line_items or []):
                qty = float(item.get('quantity', 1))
                price = float(item.get('unit_price', 0))
                disc = float(item.get('discount', 0))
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

            if quotation.notes or quotation.terms:
                story.append(Spacer(1, 0.5*cm))
                if quotation.notes:
                    story.append(Paragraph('<b>Notes:</b>', styles['Heading3']))
                    story.append(Paragraph(quotation.notes, styles['Normal']))
                if quotation.terms:
                    story.append(Paragraph('<b>Terms & Conditions:</b>', styles['Heading3']))
                    story.append(Paragraph(quotation.terms, styles['Normal']))

            doc.build(story)
            buffer.seek(0)
            filename = f'quotation_{quotation.reference or quotation.id}.pdf'
            from django.http import HttpResponse
            response = HttpResponse(buffer.read(), content_type='application/pdf')
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
            return response

        except ImportError:
            return Response({'error': 'reportlab is required for PDF export. Install it with: pip install reportlab'}, status=500)
        except Exception as e:
            return Response({'error': f'PDF generation failed: {str(e)}'}, status=500)
