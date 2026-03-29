from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views
from . import totp_views

router = DefaultRouter()
router.register(r'users', views.UserViewSet, basename='user')
router.register(r'departments', views.DepartmentViewSet, basename='department')
router.register(r'notifications', views.NotificationViewSet, basename='notification')
router.register(r'leave-requests', views.LeaveRequestViewSet, basename='leave-request')
router.register(r'clients', views.ClientViewSet, basename='client')

urlpatterns = [
    # PUBLIC endpoints - no authentication required
    path('users/register/', views.RegisterView.as_view(), name='register'),
    path('password-reset/', views.PasswordResetRequestView.as_view(), name='password-reset'),
    path('password-reset/confirm/', views.PasswordResetConfirmView.as_view(), name='password-reset-confirm'),
    path('users/me/', views.UserProfileView.as_view(), name='me'),
    path('profile/', views.UserProfileView.as_view(), name='profile'),
    path('change-password/', views.PasswordChangeView.as_view(), name='change-password'),
    path('portal/summary/', views.ClientPortalSummaryView.as_view(), name='client-portal-summary'),

    # 2FA / TOTP endpoints
    path('2fa/setup/', totp_views.TotpSetupView.as_view(), name='totp-setup'),
    path('2fa/setup/verify/', totp_views.TotpSetupVerifyView.as_view(), name='totp-setup-verify'),
    path('2fa/disable/', totp_views.TotpDisableView.as_view(), name='totp-disable'),
    path('2fa/login/', totp_views.TotpLoginView.as_view(), name='totp-login'),
    path('2fa/status/', totp_views.TotpStatusView.as_view(), name='totp-status'),

    # Router URLs
    path('', include(router.urls)),
]
