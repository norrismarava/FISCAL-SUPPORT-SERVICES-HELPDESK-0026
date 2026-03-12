from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register(r'rules', views.WorkflowRuleViewSet, basename='workflow-rule')
router.register(r'executions', views.WorkflowExecutionViewSet, basename='workflow-execution')

urlpatterns = router.urls
