# Course and enrollment API

All endpoints require `Authorization: Bearer <token>`. Admin and staff can read; only admins can modify courses or enrollments. IDs in URLs are MongoDB ObjectIds. Errors return `{ "message": "..." }`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/courses?search=CS&department=Computer%20Science&semester=Fall` | List; filters are optional |
| GET | `/api/courses/:id` | Course details |
| POST | `/api/courses` | Create a course |
| PUT | `/api/courses/:id` | Update supplied course fields |
| DELETE | `/api/courses/:id` | Delete course and its enrollments |
| POST | `/api/courses/:id/students` | Enroll: `{ "studentId": "<student ObjectId>" }` |
| DELETE | `/api/courses/:id/students/:studentId` | Remove enrollment |
| GET | `/api/courses/:id/students` | Enrollment records with populated students |
| GET | `/api/students/:id/courses` | Enrollment records with populated courses |
| GET | `/api/courses/:id/capacity` | Capacity, enrolled, available |

Example create request:

```json
{"code":"CS101","name":"Introduction to Computing","description":"Computing fundamentals","department":"Computer Science","lecturer":"Dr Smith","credits":3,"semester":"Fall","capacity":30,"status":"Active"}
```

Create responds with HTTP 201 and `{ "message": "Course created.", "course": { "_id": "...", "code": "CS101", "name": "Introduction to Computing", "enrolledCount": 0, "capacity": 30, "...": "other fields and timestamps" } }`. Capacity responds with `{ "capacity": 30, "enrolled": 1, "available": 29 }`. Enrollment creation returns HTTP 201 and `{ "message": "Student enrolled.", "enrollment": { "_id": "...", "student": "...", "course": "...", "status": "Enrolled", "enrollmentDate": "2026-01-01T00:00:00.000Z" } }`. Lists return `{ "courses": [...], "total": 1 }` or `{ "enrollments": [...] }`.

Enrollment, removal, and student/course deletion require MongoDB transactions: deploy a replica set or sharded cluster, including for development. The existing standalone Compose MongoDB service does not support these operations. Course and enrollment unique indexes are created at backend startup; existing duplicate codes or enrollment pairs must be resolved before startup. Course capacity is maintained transactionally, so all writes to enrollments and enrolledCount must go through this API. Back up and migrate any externally created enrollment data and reconcile counts before enabling this module.
