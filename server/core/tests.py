import time
import uuid

from rest_framework.test import APITestCase

from .models import Contribution, FocusSession


def session(uid=None, minutes=60, ok=True, updated=None, **kw):
    end = int(time.time() * 1000)
    return {'uid': uid or str(uuid.uuid4()), 'start': end - minutes * 60000, 'end': end, 'min': minutes, 'ok': ok,
            'updatedAt': updated or end, 'cat': 'Mathematics', **kw}


class GroveApi(APITestCase):
    def user(self, name):
        r = self.client.post('/api/auth/register', {'username': name, 'email': name + '@example.com', 'password': 'long-enough-pw-42'}, format='json')
        self.assertEqual(r.status_code, 201, r.data)
        return r.data['token']

    def as_(self, token):
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + token)

    def test_sync_is_idempotent_and_newer_edit_wins(self):
        self.as_(self.user('ana'))
        s = session(notes='first', species='oak', pos=[1, 2])
        for _ in range(3):
            self.client.post('/api/sync', {'sessions': [s]}, format='json')
        self.assertEqual(FocusSession.objects.count(), 1)
        self.client.post('/api/sync', {'sessions': [{**s, 'notes': 'stale', 'updatedAt': s['updatedAt'] - 1}]}, format='json')
        self.client.post('/api/sync', {'sessions': [{**s, 'notes': 'newer', 'updatedAt': s['updatedAt'] + 1}]}, format='json')
        r = self.client.post('/api/sync', {'sessions': [{'garbage': 1}]}, format='json')
        self.assertEqual(r.data['rejected'], 1)
        pulled = r.data['sessions'][0]
        self.assertEqual((pulled['notes'], pulled['species'], pulled['pos']), ('newer', 'oak', [1, 2]))
        again = self.client.post('/api/sync', {'since': r.data['cursor']}, format='json')
        self.assertEqual(again.data['sessions'], [])

    def test_sessions_are_private_per_user(self):
        self.as_(self.user('ana'))
        self.client.post('/api/sync', {'sessions': [session()]}, format='json')
        self.as_(self.user('ben'))
        self.assertEqual(self.client.post('/api/sync', {}, format='json').data['sessions'], [])

    def test_group_progress_room_and_leaderboard_opt_in(self):
        ana, ben = self.user('ana'), self.user('ben')
        self.as_(ana)
        g = self.client.post('/api/groups', {'name': 'JEE squad', 'target_hours': 1.5}, format='json').data
        self.as_(ben)
        self.assertEqual(self.client.post('/api/groups/join', {'code': g['code'].lower()}, format='json').status_code, 200)
        self.client.post('/api/sync', {'sessions': [session(minutes=60)]}, format='json')
        self.as_(ana)
        self.client.post('/api/sync', {'sessions': [session(minutes=40)]}, format='json')
        detail = self.client.get(f"/api/groups/{g['id']}").data
        self.assertEqual(detail['hours'], round(100 / 60, 2))
        self.assertIsNotNone(detail['completed_at'])

        room = self.client.post(f"/api/groups/{g['id']}/room", {'minutes': 25, 'delay': 0}, format='json').data
        self.client.post(f"/api/rooms/{room['id']}/status", {'status': 'done'}, format='json')
        self.as_(ben)
        r = self.client.post(f"/api/rooms/{room['id']}/status", {'status': 'left'}, format='json')
        self.assertEqual(r.data['outcome'], 'broken')

        self.assertEqual(self.client.get('/api/leaderboard').data, [])
        self.client.patch('/api/me', {'leaderboard': True}, format='json')
        self.assertEqual([row['name'] for row in self.client.get('/api/leaderboard?metric=time').data], ['ben'])

    def test_strangers_cannot_see_group(self):
        self.as_(self.user('ana'))
        g = self.client.post('/api/groups', {'name': 'x'}, format='json').data
        self.as_(self.user('eve'))
        self.assertEqual(self.client.get(f"/api/groups/{g['id']}").status_code, 404)

    def test_impact_counts_only_verified_contributions(self):
        self.as_(self.user('ana'))
        self.client.post('/api/sync', {'sessions': [session(minutes=600)]}, format='json')
        r = self.client.get('/api/impact').data
        self.assertEqual((r['verified_trees'], r['your_pledged_trees']), (0, 1))
        Contribution.objects.create(date='2026-09-01', trees=40, partner='Test Partner')
        self.assertEqual(self.client.get('/api/impact').data['verified_trees'], 40)

    def test_delete_account_removes_data(self):
        self.as_(self.user('ana'))
        self.client.post('/api/sync', {'sessions': [session()]}, format='json')
        self.assertEqual(self.client.delete('/api/me').status_code, 204)
        self.assertEqual(FocusSession.objects.count(), 0)

    def test_server_files_not_served(self):
        self.assertEqual(self.client.get('/server/db.sqlite3').status_code, 404)
        self.assertEqual(self.client.get('/').status_code, 200)

    def test_sync_clamps_faked_minutes_and_rejects_future(self):
        self.as_(self.user('ana'))
        r = self.client.post('/api/sync', {'sessions': [{**session(minutes=30), 'min': 1e9},
                                                        {**session(), 'end': int(time.time() * 1000) + 864e5}]}, format='json')
        self.assertEqual(r.data['rejected'], 1)
        self.assertEqual(FocusSession.objects.get().minutes, 30)

    def test_logout_revokes_token(self):
        self.as_(self.user('ana'))
        self.assertEqual(self.client.post('/api/auth/logout').status_code, 204)
        self.assertEqual(self.client.get('/api/me').status_code, 401)

    def test_private_files_are_not_served(self):
        for url in ('/Server/db.sqlite3', '/js/%2e%2e/server/db.sqlite3', '/SERVER/grove_api/settings.py', '/Extension/manifest.json'):
            self.assertEqual(self.client.get(url).status_code, 404, url)
        self.assertEqual(self.client.get('/js/main.js').status_code, 200)

    def test_global_goal_counts_everyone(self):
        self.as_(self.user('ana'))
        self.client.post('/api/sync', {'sessions': [session(minutes=90)]}, format='json')
        self.as_(self.user('ben'))
        self.client.post('/api/sync', {'sessions': [session(minutes=30)]}, format='json')
        r = self.client.get('/api/global')
        self.assertEqual((r.data['hours'], r.data['reached']), (2.0, False))

    def test_email_signup_login_and_change(self):
        self.user('ana')
        r = self.client.post('/api/auth/register', {'username': 'ben', 'email': 'ANA@example.com', 'password': 'long-enough-pw-42'}, format='json')
        self.assertEqual(r.status_code, 400)
        r = self.client.post('/api/auth/register', {'username': 'ben', 'email': 'nope', 'password': 'long-enough-pw-42'}, format='json')
        self.assertEqual(r.status_code, 400)
        r = self.client.post('/api/auth/login', {'username': 'Ana@Example.com', 'password': 'long-enough-pw-42'}, format='json')
        self.assertEqual((r.status_code, r.data['username']), (200, 'ana'))
        self.as_(r.data['token'])
        self.assertEqual(self.client.patch('/api/me', {'email': 'new@example.com'}, format='json').data['email'], 'new@example.com')
        r = self.client.post('/api/auth/login', {'username': 'new@example.com', 'password': 'long-enough-pw-42'}, format='json')
        self.assertEqual(r.status_code, 200)
