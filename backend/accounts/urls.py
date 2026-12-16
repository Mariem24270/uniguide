from django.urls import path

from .views import (
    EmailResendView,
    EmailVerifyView,
    GoogleAuthView,
    InstitutionRegisterView,
    InvitationView,
    LoginView,
    MeView,
    PasswordForgotView,
    PasswordResetView,
    PasswordView,
    RegisterView,
    SessionView,
)

urlpatterns = [
    path('register/', RegisterView.as_view(), name='auth-register'),
    path('login/', LoginView.as_view(), name='auth-login'),
    path('google/', GoogleAuthView.as_view(), name='auth-google'),
    path('session/', SessionView.as_view(), name='auth-session'),
    path('password/', PasswordView.as_view(), name='auth-password'),
    path('password/forgot/', PasswordForgotView.as_view(), name='auth-password-forgot'),
    path('password/reset/', PasswordResetView.as_view(), name='auth-password-reset'),
    path('email/verify/', EmailVerifyView.as_view(), name='auth-email-verify'),
    path('email/resend/', EmailResendView.as_view(), name='auth-email-resend'),
    path('me/', MeView.as_view(), name='auth-me'),
    path('register-institution/', InstitutionRegisterView.as_view(), name='auth-register-institution'),
    path('invitations/<str:token>/', InvitationView.as_view(), name='auth-invitation'),
]
