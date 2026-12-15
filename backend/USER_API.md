# Administrator user API

Use an administrator token in `Authorization: Bearer <token>`. JSON errors contain `message`. Writes to `/api/users` require a MongoDB replica set or sharded cluster for transactions, as described in `COURSE_API.md`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/users?page=1&limit=20&search=ann&role=staff&isActive=true` | List accounts, with optional filters |
| POST | `/api/users` | Create staff: `{ "username": "ann", "password": "..." }` |
| PATCH | `/api/users/:id` | Update any of `username`, `role` (`admin` or `staff`), `isActive` (boolean) |
| GET | `/api/users/audit-logs?page=1&limit=20&search=student&action=create&resource=student&actor=<id>&resourceId=<id>` | Search audit records; filters are optional |

List responses contain `users` or `logs`, `total`, `page`, and `limit` (maximum 100). User responses expose ID, username, role, active status, and timestamps only. An administrator cannot change their own role, or deactivate/demote the last active administrator. There is no user deletion endpoint.

Examples:

```sh
curl -H "Authorization: Bearer $TOKEN" 'http://localhost:5000/api/users?role=staff&page=1'
curl -X POST -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"username":"staff1","password":"REPLACE_WITH_SECURE_PASSWORD"}' http://localhost:5000/api/users
curl -X PATCH -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"isActive":false}' http://localhost:5000/api/users/USER_OBJECT_ID
curl -H "Authorization: Bearer $TOKEN" 'http://localhost:5000/api/users/audit-logs?resource=student'
```

Password reset is not implemented: accounts do not yet have verified email addresses and no email delivery service is configured. Student and enrollment audit entries are written after the associated operation, rather than in the same transaction, so an audit write failure can leave a completed change without a log; user API create/update logs are transactional. Existing `/api/auth/register` is now admin-only and creates staff. The existing login response is unchanged.
