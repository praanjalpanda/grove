from django.contrib import admin

from .models import Contribution, FocusSession, Group, Membership, Profile, Room, RoomMember

admin.site.register([Profile, FocusSession, Group, Membership, Room, RoomMember])


@admin.register(Contribution)
class ContributionAdmin(admin.ModelAdmin):
    list_display = ('date', 'trees', 'partner', 'receipt_url')
