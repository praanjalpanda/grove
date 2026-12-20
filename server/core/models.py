import secrets

from django.conf import settings
from django.db import models

User = settings.AUTH_USER_MODEL


def invite_code():
    return secrets.token_urlsafe(6)[:8].upper()


class Profile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    display_name = models.CharField(max_length=40, blank=True)
    public = models.BooleanField(default=False)
    leaderboard = models.BooleanField(default=False)
    timezone = models.CharField(max_length=64, default='UTC')


class FocusSession(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='focus_sessions')
    client_id = models.UUIDField()
    start = models.DateTimeField()
    end = models.DateTimeField()
    planned = models.FloatField(default=0)
    minutes = models.FloatField()
    ok = models.BooleanField()
    category = models.CharField(max_length=120, blank=True)
    topic = models.CharField(max_length=120, blank=True)
    task = models.CharField(max_length=120, blank=True)
    tags = models.JSONField(default=list, blank=True)
    campaign = models.CharField(max_length=64, blank=True)
    notes = models.TextField(blank=True)
    # client-only fields (species, stage, tree position...) so another device can rebuild the same world
    extra = models.JSONField(default=dict, blank=True)
    updated_at = models.DateTimeField()
    synced_at = models.DateTimeField(auto_now=True, db_index=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['user', 'client_id'], name='one_row_per_client_session')]


class Group(models.Model):
    name = models.CharField(max_length=80)
    code = models.CharField(max_length=10, unique=True, default=invite_code)
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='owned_groups')
    target_hours = models.FloatField(default=100)
    created = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    members = models.ManyToManyField(User, through='Membership', related_name='focus_groups')


class Membership(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    group = models.ForeignKey(Group, on_delete=models.CASCADE)
    joined = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['user', 'group'], name='one_membership')]


class Room(models.Model):
    group = models.ForeignKey(Group, on_delete=models.CASCADE, related_name='rooms')
    created_by = models.ForeignKey(User, on_delete=models.CASCADE)
    start_at = models.DateTimeField()
    minutes = models.PositiveIntegerField()


class RoomMember(models.Model):
    STATUSES = ['joined', 'focusing', 'done', 'left']
    room = models.ForeignKey(Room, on_delete=models.CASCADE, related_name='people')
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    status = models.CharField(max_length=10, default='joined')
    updated = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['room', 'user'], name='one_seat')]


class Contribution(models.Model):
    """Entered by an admin only after a planting partner confirms. Never generated from app activity."""
    date = models.DateField()
    trees = models.PositiveIntegerField()
    partner = models.CharField(max_length=120)
    receipt_url = models.URLField(blank=True)
