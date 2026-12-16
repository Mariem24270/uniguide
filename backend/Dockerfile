FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.lock .
RUN pip install --no-cache-dir -r requirements.lock
COPY . .
# Fichiers statiques de l'administration (réglages de développement : aucun secret n'est nécessaire ici).
RUN DJANGO_DEBUG=true python manage.py collectstatic --noinput \
    && useradd --system --uid 10001 app \
    && mkdir media && chown app media
# L'application ne tourne jamais en root et ne peut pas modifier son propre code.
USER app
EXPOSE 8000
CMD ["sh", "entrypoint.sh"]
