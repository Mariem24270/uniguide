from datetime import datetime, time, timedelta

from django.db import migrations, models

import coach.models


def forwards(apps, schema_editor):
    """Reprend les anciens réglages (minutes par jour, jour de repos) et donne une heure aux séances."""
    Preference = apps.get_model('coach', 'StudyPreference')
    for pref in Preference.objects.all():
        pref.week = [{'start': '18:00', 'minutes': 0 if d == pref.rest_day else pref.minutes_per_day} for d in range(7)]
        pref.save(update_fields=['week'])
    Session = apps.get_model('coach', 'StudySession')
    base = datetime(2000, 1, 1, 18)
    for order in Session.objects.values_list('order', flat=True).distinct():
        Session.objects.filter(order=order).update(start=(base + timedelta(minutes=55 * min(order, 5))).time())


def backwards(apps, schema_editor):
    Preference = apps.get_model('coach', 'StudyPreference')
    for pref in Preference.objects.all():
        rest = [i for i, d in enumerate(pref.week) if not d['minutes']]
        pref.minutes_per_day = max(d['minutes'] for d in pref.week) or 90
        pref.rest_day = rest[0] if rest else None
        pref.save(update_fields=['minutes_per_day', 'rest_day'])


class Migration(migrations.Migration):
    dependencies = [('coach', '0001_initial')]

    operations = [
        migrations.AlterModelOptions(
            name='studysession',
            options={'ordering': ['date', 'start', 'order', 'id'], 'verbose_name': 'séance de révision'}),
        migrations.AddField('studypreference', 'week',
                            models.JSONField(default=coach.models.default_week, verbose_name='disponibilités')),
        migrations.AddField('studypreference', 'signature',
                            models.CharField(blank=True, default='', editable=False, max_length=64),
                            preserve_default=False),
        migrations.AddField('studysession', 'start', models.TimeField(default=time(18), verbose_name='heure')),
        migrations.AddField('studysession', 'pinned',
                            models.BooleanField(default=False, verbose_name='déplacée par l’étudiant')),
        migrations.RunPython(forwards, backwards),
        migrations.RemoveField('studypreference', 'minutes_per_day'),
        migrations.RemoveField('studypreference', 'rest_day'),
    ]
