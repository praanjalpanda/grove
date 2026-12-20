from django.conf import settings
from django.http import HttpResponse


def cors(get_response):
    def middleware(request):
        origin = request.headers.get('Origin')
        allowed = origin in settings.CORS_ORIGINS and request.path.startswith('/api/')
        response = HttpResponse() if allowed and request.method == 'OPTIONS' else get_response(request)
        if allowed:
            response['Access-Control-Allow-Origin'] = origin
            response['Access-Control-Allow-Headers'] = 'Authorization, Content-Type'
            response['Access-Control-Allow-Methods'] = 'GET, POST, PATCH, DELETE, OPTIONS'
        return response
    return middleware
