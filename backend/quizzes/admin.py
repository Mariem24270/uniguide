from django.contrib import admin

from .models import BankQuestion, Quiz


@admin.register(Quiz)
class QuizAdmin(admin.ModelAdmin):
    list_display = ['title', 'owner', 'course', 'difficulty', 'score', 'created_at']
    list_filter = ['difficulty']
    search_fields = ['title', 'owner__email', 'course__title']
    readonly_fields = ['questions', 'answers', 'sources']


@admin.register(BankQuestion)
class BankQuestionAdmin(admin.ModelAdmin):
    list_display = ['question', 'course', 'chapter', 'author', 'created_at']
    search_fields = ['question', 'course__title']
