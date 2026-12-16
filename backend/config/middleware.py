class ApiHeadersMiddleware:
    """
    Réponses de l'API : données personnelles (notes, PDF, profil), donc jamais conservées par un cache,
    et jamais interprétées comme une page web si on ouvre l'adresse directement.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        if request.path.startswith('/api/'):
            response.headers.setdefault('Cache-Control', 'private, no-store')
            if not response.headers.get('Content-Type', '').startswith('text/html'):
                response.headers.setdefault('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
        return response
