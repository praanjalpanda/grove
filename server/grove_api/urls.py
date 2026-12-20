from django.conf import settings
from django.contrib import admin
from django.http import Http404
from django.urls import path, re_path
from django.views.static import serve

from core import views

PUBLIC_DIRS = ('js/', 'css/', 'assets/')
PUBLIC_FILES = ('', 'index.html', 'icon.svg', 'manifest.webmanifest', 'sw.js')


def frontend(request, path):
    # allowlist checked on the raw path; anything with .. or odd casing simply doesn't match
    if '..' in path or '\\' in path or not (path in PUBLIC_FILES or path.startswith(PUBLIC_DIRS)):
        raise Http404
    response = serve(request, path or 'index.html', document_root=settings.FRONTEND_DIR)
    response['Cache-Control'] = 'no-cache'
    return response


urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/register', views.register),
    path('api/auth/login', views.login),
    path('api/auth/logout', views.logout),
    path('api/me', views.me),
    path('api/sync', views.sync),
    path('api/groups', views.groups),
    path('api/groups/join', views.join_group),
    path('api/groups/<int:gid>', views.group_detail),
    path('api/groups/<int:gid>/leave', views.leave_group),
    path('api/groups/<int:gid>/leaderboard', views.group_board),
    path('api/groups/<int:gid>/room', views.room),
    path('api/rooms/<int:rid>/status', views.room_status),
    path('api/leaderboard', views.global_board),
    path('api/impact', views.impact),
    path('api/global', views.global_goal),
    re_path(r'^(?P<path>.*)$', frontend),
]
