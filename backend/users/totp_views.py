"""
Two-Factor Authentication (TOTP) views.

Flow:
  Setup:   GET  /api/auth/2fa/setup/          → generate secret + QR URI
           POST /api/auth/2fa/setup/verify/    → confirm code, enable 2FA
           POST /api/auth/2fa/disable/         → disable 2FA (requires password)

  Login:   Normal login returns { requires_2fa, partial_token } if enabled
           POST /api/auth/2fa/login/           → partial_token + code → full JWT tokens
"""

import base64
import io
import pyotp
import qrcode

from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken, AccessToken

User = get_user_model()

APP_NAME = 'FSS Helpdesk'


def _qr_data_uri(otp_uri: str) -> str:
    """Render the OTP auth URI to a PNG data-URI."""
    img = qrcode.make(otp_uri)
    buf = io.BytesIO()
    img.save(buf, format='PNG')
    return 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()


class TotpSetupView(APIView):
    """GET → provisioning URI + QR image for authenticator app enrolment."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        if user.totp_enabled:
            return Response({'detail': '2FA is already enabled.'}, status=status.HTTP_400_BAD_REQUEST)

        # Regenerate secret on each GET so the user can restart enrolment
        secret = pyotp.random_base32()
        user.totp_secret = secret
        user.save(update_fields=['totp_secret'])

        totp = pyotp.TOTP(secret)
        uri = totp.provisioning_uri(
            name=user.email or user.username,
            issuer_name=APP_NAME,
        )
        return Response({
            'secret': secret,
            'otp_uri': uri,
            'qr_image': _qr_data_uri(uri),
        })


class TotpSetupVerifyView(APIView):
    """POST { code } → verify and enable 2FA for the authenticated user."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        user = request.user
        code = str(request.data.get('code', '')).strip()

        if user.totp_enabled:
            return Response({'detail': '2FA is already enabled.'}, status=status.HTTP_400_BAD_REQUEST)
        if not user.totp_secret:
            return Response({'detail': 'No TOTP secret found. Call GET /api/auth/2fa/setup/ first.'}, status=status.HTTP_400_BAD_REQUEST)
        if not code:
            return Response({'detail': 'Code is required.'}, status=status.HTTP_400_BAD_REQUEST)

        totp = pyotp.TOTP(user.totp_secret)
        if not totp.verify(code, valid_window=1):
            return Response({'detail': 'Invalid code. Please try again.'}, status=status.HTTP_400_BAD_REQUEST)

        user.totp_enabled = True
        user.save(update_fields=['totp_enabled'])
        return Response({'detail': '2FA has been enabled successfully.'})


class TotpDisableView(APIView):
    """POST { password, code } → disable 2FA."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        user = request.user
        password = request.data.get('password', '')
        code = str(request.data.get('code', '')).strip()

        if not user.totp_enabled:
            return Response({'detail': '2FA is not enabled.'}, status=status.HTTP_400_BAD_REQUEST)
        if not user.check_password(password):
            return Response({'detail': 'Incorrect password.'}, status=status.HTTP_400_BAD_REQUEST)
        if not code:
            return Response({'detail': 'Current TOTP code is required.'}, status=status.HTTP_400_BAD_REQUEST)

        totp = pyotp.TOTP(user.totp_secret)
        if not totp.verify(code, valid_window=1):
            return Response({'detail': 'Invalid TOTP code.'}, status=status.HTTP_400_BAD_REQUEST)

        user.totp_enabled = False
        user.totp_secret = ''
        user.save(update_fields=['totp_enabled', 'totp_secret'])
        return Response({'detail': '2FA has been disabled.'})


class TotpLoginView(APIView):
    """
    POST { partial_token, code } → full JWT tokens.

    The partial_token is a short-lived AccessToken with claim totp_pending=True
    issued by the modified login serializer when 2FA is required.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        partial_token_str = request.data.get('partial_token', '')
        code = str(request.data.get('code', '')).strip()

        if not partial_token_str or not code:
            return Response({'detail': 'partial_token and code are required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            token = AccessToken(partial_token_str)
            if not token.get('totp_pending'):
                return Response({'detail': 'Invalid partial token.'}, status=status.HTTP_400_BAD_REQUEST)
            user_id = token['user_id']
        except Exception:
            return Response({'detail': 'Invalid or expired partial token.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            user = User.objects.get(pk=user_id)
        except User.DoesNotExist:
            return Response({'detail': 'User not found.'}, status=status.HTTP_400_BAD_REQUEST)

        if not user.totp_enabled or not user.totp_secret:
            return Response({'detail': 'User does not have 2FA enabled.'}, status=status.HTTP_400_BAD_REQUEST)

        totp = pyotp.TOTP(user.totp_secret)
        if not totp.verify(code, valid_window=1):
            return Response({'detail': 'Invalid TOTP code.'}, status=status.HTTP_400_BAD_REQUEST)

        # Issue full JWT tokens
        refresh = RefreshToken.for_user(user)
        return Response({
            'access': str(refresh.access_token),
            'refresh': str(refresh),
        })


class TotpStatusView(APIView):
    """GET → { totp_enabled: bool } for the authenticated user."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({'totp_enabled': request.user.totp_enabled})
