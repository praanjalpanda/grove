import json
import os
import uuid
from datetime import datetime, timedelta, timezone as dt_tz

from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.validators import validate_email
from django.core.exceptions import ValidationError
from django.db.models import Count, Sum
from django.db.models.functions import TruncDate
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import Contribution, FocusSession, Group, Membership, Profile, Room, RoomMember

User = get_user_model()
EXTRA = ('id', 'act', 'chapter', 'goal', 'species', 'stage', 'pos', 'isle', 'desc', 'away', 'streak', 'coins', 'weather', 'events', 'revived', 'more')
MINUTES_PER_PLEDGED_TREE = 600


def err(msg, code=400):
    return Response({'error': msg}, status=code)


def ms(dt):
    return int(dt.timestamp() * 1000)


def from_ms(v):
    return datetime.fromtimestamp(float(v) / 1000, tz=dt_tz.utc)


def text(v, n=120):
    return str(v or '')[:n]


def clean(s):
    start, end = from_ms(s['start']), from_ms(s['end'])
    if end < start or end > timezone.now() + timedelta(minutes=5):
        raise ValueError('bad times')
    # minutes can't exceed the time between start and end, or one day
    minutes = min(max(float(s['min']), 0), (end - start).total_seconds() / 60, 1440)
    extra = {k: s[k] for k in EXTRA if k in s}
    if len(json.dumps(extra)) > 4000:
        extra = {k: v for k, v in extra.items() if len(json.dumps(v)) <= 200}
    return {
        'client_id': uuid.UUID(str(s['uid'])),
        'start': start, 'end': end, 'updated_at': from_ms(s.get('updatedAt') or s['end']),
        'planned': min(float(s.get('planned') or 0), 1440), 'minutes': minutes, 'ok': bool(s['ok']),
        'category': text(s.get('cat')), 'topic': text(s.get('topic')), 'task': text(s.get('task')),
        'tags': [text(t, 40) for t in (s.get('tags') or [])][:20], 'campaign': text(s.get('camp'), 64),
        'notes': text(s.get('notes'), 2000), 'extra': extra,
    }


def dump(x):
    return {**x.extra, 'uid': str(x.client_id), 'start': ms(x.start), 'end': ms(x.end), 'updatedAt': ms(x.updated_at),
            'planned': x.planned, 'min': x.minutes, 'ok': x.ok, 'cat': x.category, 'topic': x.topic, 'task': x.task,
            'tags': x.tags, 'camp': x.campaign, 'notes': x.notes}


def check_email(v, me=None):
    email = text(v, 254).strip().lower()
    try:
        validate_email(email)
    except ValidationError:
        return '', err('enter a valid email')
    if User.objects.filter(email__iexact=email).exclude(pk=getattr(me, 'pk', None)).exists():
        return '', err('email already used')
    return email, None


@api_view(['POST'])
@permission_classes([AllowAny])
def register(request):
    name, pw = text(request.data.get('username'), 40).strip(), str(request.data.get('password') or '')
    if not 3 <= len(name) <= 30 or not name.replace('_', '').isalnum():
        return err('username: 3-30 letters, digits or _')
    if User.objects.filter(username__iexact=name).exists():
        return err('username taken')
    email, bad = check_email(request.data.get('email'))
    if bad:
        return bad
    try:
        validate_password(pw, User(username=name, email=email))
    except ValidationError as e:
        return err(' '.join(e.messages))
    user = User.objects.create_user(name, email=email, password=pw)
    Profile.objects.create(user=user, display_name=name)
    return Response({'token': Token.objects.create(user=user).key, 'username': name}, status=201)


@api_view(['POST'])
@permission_classes([AllowAny])
def login(request):
    name = text(request.data.get('username'), 254).strip()
    if '@' in name:
        name = getattr(User.objects.filter(email__iexact=name).first(), 'username', '')
    user = authenticate(username=name, password=request.data.get('password'))
    if not user:
        return err('wrong email, username or password', 401)
    return Response({'token': Token.objects.get_or_create(user=user)[0].key, 'username': user.username})


@api_view(['POST'])
def logout(request):
    Token.objects.filter(user=request.user).delete()
    return Response(status=204)


@api_view(['GET', 'PATCH', 'DELETE'])
def me(request):
    profile, _ = Profile.objects.get_or_create(user=request.user, defaults={'display_name': request.user.username})
    if request.method == 'DELETE':
        request.user.delete()
        return Response(status=204)
    if request.method == 'PATCH':
        for key in ('public', 'leaderboard'):
            if key in request.data:
                setattr(profile, key, bool(request.data[key]))
        if 'display_name' in request.data:
            profile.display_name = text(request.data['display_name'], 40).strip() or request.user.username
        if 'timezone' in request.data:
            profile.timezone = text(request.data['timezone'], 64)
        if 'email' in request.data:
            email, bad = check_email(request.data['email'], request.user)
            if bad:
                return bad
            request.user.email = email
            request.user.save(update_fields=['email'])
        profile.save()
    return Response({'username': request.user.username, 'email': request.user.email, 'display_name': profile.display_name, 'public': profile.public,
                     'leaderboard': profile.leaderboard, 'timezone': profile.timezone,
                     'sessions': request.user.focus_sessions.count()})


@api_view(['POST'])
def sync(request):
    """Idempotent push + pull. client_id makes retries safe; newer updated_at wins on conflict."""
    incoming = request.data.get('sessions') or []
    if not isinstance(incoming, list) or len(incoming) > 5000:
        return err('sessions must be a list of at most 5000')
    saved = rejected = 0
    for raw in incoming:
        try:
            row = clean(raw)
        except (KeyError, ValueError, TypeError):
            rejected += 1
            continue
        obj, created = FocusSession.objects.get_or_create(user=request.user, client_id=row.pop('client_id'), defaults=row)
        if not created and row['updated_at'] > obj.updated_at:
            for k, v in row.items():
                setattr(obj, k, v)
            obj.save()
        saved += 1
    cursor = timezone.now()
    rows = request.user.focus_sessions.all()
    if request.data.get('since'):
        try:
            rows = rows.filter(synced_at__gt=datetime.fromisoformat(request.data['since']))
        except (TypeError, ValueError):
            return err('bad since cursor')
    return Response({'saved': saved, 'rejected': rejected, 'cursor': cursor.isoformat(), 'sessions': [dump(x) for x in rows]})


def name_of(user):
    return getattr(getattr(user, 'profile', None), 'display_name', '') or user.username


def group_progress(g):
    total = 0
    for m in Membership.objects.filter(group=g).select_related('user'):
        total += m.user.focus_sessions.filter(ok=True, end__gte=m.joined).aggregate(t=Sum('minutes'))['t'] or 0
    hours = total / 60
    if hours >= g.target_hours and not g.completed_at:
        g.completed_at = timezone.now()
        g.save(update_fields=['completed_at'])
    return round(hours, 2)


def group_json(g, user):
    return {'id': g.id, 'name': g.name, 'code': g.code, 'target_hours': g.target_hours, 'hours': group_progress(g),
            'completed_at': g.completed_at, 'owner': g.owner_id == user.id, 'members': g.members.count()}


def number(v, default, lo, hi, cast=float):
    try:
        return min(max(cast(v if v not in (None, '') else default), lo), hi)
    except (TypeError, ValueError):
        return default


def my_group(request, gid):
    return get_object_or_404(Group, id=gid, members=request.user)


@api_view(['GET', 'POST'])
def groups(request):
    if request.method == 'POST':
        name = text(request.data.get('name'), 80).strip()
        if not name:
            return err('name required')
        target = number(request.data.get('target_hours'), 100, 1, 100000)
        g = Group.objects.create(name=name, owner=request.user, target_hours=target)
        Membership.objects.create(user=request.user, group=g)
        return Response(group_json(g, request.user), status=201)
    return Response([group_json(g, request.user) for g in request.user.focus_groups.all()])


@api_view(['POST'])
def join_group(request):
    g = Group.objects.filter(code=text(request.data.get('code'), 10).strip().upper()).first()
    if not g:
        return err('no group with that code', 404)
    Membership.objects.get_or_create(user=request.user, group=g)
    return Response(group_json(g, request.user))


@api_view(['POST'])
def leave_group(request, gid):
    g = my_group(request, gid)
    Membership.objects.filter(user=request.user, group=g).delete()
    if not g.members.exists():
        g.delete()
    return Response(status=204)


def room_json(r):
    people = [{'name': name_of(p.user), 'status': p.status} for p in r.people.select_related('user__profile')]
    statuses = {p['status'] for p in people}
    now = timezone.now()
    ends = r.start_at + timedelta(minutes=r.minutes)
    outcome = 'broken' if 'left' in statuses else 'success' if people and statuses == {'done'} else \
        'waiting' if now < r.start_at else 'running' if now < ends else 'finishing'
    return {'id': r.id, 'start_at': ms(r.start_at), 'minutes': r.minutes, 'people': people, 'outcome': outcome}


@api_view(['GET'])
def group_detail(request, gid):
    g = my_group(request, gid)
    week = timezone.now() - timedelta(days=7)
    members = [{'name': name_of(m.user), 'week_min': round(m.user.focus_sessions.filter(ok=True, end__gte=max(week, m.joined)).aggregate(t=Sum('minutes'))['t'] or 0)}
               for m in Membership.objects.filter(group=g).select_related('user__profile')]
    r = g.rooms.filter(start_at__gte=timezone.now() - timedelta(hours=6)).order_by('-start_at').first()
    return Response({**group_json(g, request.user), 'people': members, 'room': room_json(r) if r else None})


@api_view(['POST'])
def room(request, gid):
    g = my_group(request, gid)
    minutes = number(request.data.get('minutes'), 50, 5, 240, int)
    delay = number(request.data.get('delay'), 60, 0, 1800, int)
    r = Room.objects.create(group=g, created_by=request.user, minutes=minutes, start_at=timezone.now() + timedelta(seconds=delay))
    RoomMember.objects.create(room=r, user=request.user)
    return Response(room_json(r), status=201)


@api_view(['POST'])
def room_status(request, rid):
    r = get_object_or_404(Room, id=rid, group__members=request.user)
    status = request.data.get('status')
    if status not in RoomMember.STATUSES:
        return err('bad status')
    RoomMember.objects.update_or_create(room=r, user=request.user, defaults={'status': status})
    return Response(room_json(r))


def board(users, metric):
    now = timezone.now()
    week, last = now - timedelta(days=7), now - timedelta(days=14)
    rows = []
    for u in users:
        s = u.focus_sessions.filter(ok=True)
        this = s.filter(end__gte=week).aggregate(t=Sum('minutes'), n=Count('id'))
        value = {
            'time': this['t'] or 0,
            'sessions': this['n'],
            'consistency': s.filter(end__gte=last).annotate(d=TruncDate('end')).values('d').distinct().count(),
            'improvement': (this['t'] or 0) - (s.filter(end__gte=last, end__lt=week).aggregate(t=Sum('minutes'))['t'] or 0),
        }[metric]
        rows.append({'name': name_of(u), 'value': round(value, 1)})
    return sorted(rows, key=lambda r: -r['value'])


METRICS = ('time', 'sessions', 'consistency', 'improvement')


@api_view(['GET'])
def group_board(request, gid):
    metric = request.query_params.get('metric', 'consistency')
    if metric not in METRICS:
        return err('metric: ' + ', '.join(METRICS))
    return Response(board(my_group(request, gid).members.all(), metric))


@api_view(['GET'])
def global_board(request):
    metric = request.query_params.get('metric', 'consistency')
    if metric not in METRICS:
        return err('metric: ' + ', '.join(METRICS))
    # ponytail: scans every opted-in user; precompute weekly if this grows past a few thousand
    users = User.objects.filter(profile__leaderboard=True).select_related('profile')
    return Response(board(users, metric)[:50])


SEASONS = ((3, 'spring'), (6, 'summer'), (9, 'autumn'), (12, 'winter'))


@api_view(['GET'])
def global_goal(request):
    # one shared goal per season: everyone's finished focus since the season started
    now = timezone.now()
    month, name = max(((m, n) for m, n in SEASONS if m <= now.month), default=(12, 'winter'))
    start = now.replace(year=now.year - (month > now.month), month=month, day=1, hour=0, minute=0, second=0, microsecond=0)
    goal = int(os.environ.get('GROVE_GLOBAL_GOAL', '10000'))
    hours = (FocusSession.objects.filter(ok=True, end__gte=start).aggregate(t=Sum('minutes'))['t'] or 0) / 60
    return Response({'season': name, 'since': ms(start), 'hours': round(hours, 1), 'goal_hours': goal, 'reached': hours >= goal})


@api_view(['GET'])
def impact(request):
    verified = Contribution.objects.aggregate(t=Sum('trees'))['t'] or 0
    mine = request.user.focus_sessions.filter(ok=True).aggregate(t=Sum('minutes'))['t'] or 0
    return Response({
        'verified_trees': verified,
        'partners': list(Contribution.objects.values_list('partner', flat=True).distinct()),
        'your_pledged_trees': int(mine // MINUTES_PER_PLEDGED_TREE),
        'minutes_per_tree': MINUTES_PER_PLEDGED_TREE,
    })
