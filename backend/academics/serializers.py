from rest_framework import serializers

from .models import Institution, Program, Semester


class SemesterSerializer(serializers.ModelSerializer):
    class Meta:
        model = Semester
        fields = ['id', 'name', 'order']


class ProgramSerializer(serializers.ModelSerializer):
    semesters = SemesterSerializer(many=True, read_only=True)

    class Meta:
        model = Program
        fields = ['id', 'name', 'semesters']


class InstitutionSerializer(serializers.ModelSerializer):
    programs = ProgramSerializer(many=True, read_only=True)

    class Meta:
        model = Institution
        fields = ['id', 'name', 'type', 'programs']
