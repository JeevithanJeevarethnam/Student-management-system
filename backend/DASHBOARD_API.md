# Dashboard and reporting API

Send `Authorization: Bearer <token>` on every request. Both active admin and staff accounts can access these read-only endpoints. Errors use `{ "message": "..." }`. CSV is an attachment rather than JSON.

| GET endpoint | Response | Filters |
| --- | --- | --- |
| `/api/dashboard/stats` | `{ "stats": { ... } }` | None |
| `/api/reports/departments` | `{ "report": [{ "department", "total", "active", "inactive" }] }` | Student filters |
| `/api/reports/statuses` | `{ "report": [{ "status", "total" }] }` | Student filters |
| `/api/reports/courses` | `{ "report": [{ "id", "code", "name", "department", "semester", "capacity", "enrolled", "available" }] }` | `department`, `semester` |
| `/api/reports/enrollment-dates` | `{ "students": [...] }` | Student filters |
| `/api/reports/students.csv` | CSV download | Student filters |

Student filters are `department`, `status` (`Active` or `Inactive`), `startDate`, and `endDate`. Dates must be valid `YYYY-MM-DD` values; both endpoints of the range are inclusive, interpreted in UTC, and apply to the student's enrollment date. Filters are optional and combined. Department values are the five supported student departments. Unknown, repeated, empty, or invalid filters return HTTP 400.

The dashboard response has this shape (values shown illustrate the structure):

```json
{"stats":{"totalStudents":2,"activeStudents":1,"inactiveStudents":1,"departmentsWithStudents":1,"totalCourses":1,"totalEnrollments":1,"studentsPerDepartment":[{"department":"Computer Science","total":2,"active":1,"inactive":1}],"monthlyEnrollments":[{"month":"2026-01","total":2}],"recentRegistrations":[{"id":"...","studentId":"STU-1","name":"Example","email":"student@example.com","department":"Computer Science","status":"Active","enrollmentDate":"2026-01-01","createdAt":"2026-01-01T00:00:00.000Z","updatedAt":"2026-01-01T00:00:00.000Z"}]}}
```

`monthlyEnrollments` counts student registration enrollment dates by UTC calendar month, not course enrollment events; only months containing students appear. `recentRegistrations` contains up to five students sorted by creation time. Course enrollment reports count actual enrollment documents, not the course's stored counter. Empty data returns zero counts and empty arrays; the status report returns both statuses with zero counts.

The frontend can use its existing `request('/api/dashboard/stats')` client, read `response.stats`, and bind `totalStudents`, `activeStudents`, `inactiveStudents`, and `departmentsWithStudents` to the existing four cards. Chart labels and values come from `studentsPerDepartment` (`department`, `total`) and `monthlyEnrollments` (`month`, `total`). Fetch reports with the same client and URL-encoded query parameters. For CSV, use an authenticated `fetch`, read the response as a Blob, and download it; the existing JSON-oriented client is not intended for binary downloads. The current mock-data setting is unchanged.

Examples:

```sh
curl -H "Authorization: Bearer $TOKEN" http://localhost:5000/api/dashboard/stats
curl -G -H "Authorization: Bearer $TOKEN" --data-urlencode 'department=Computer Science' --data-urlencode 'startDate=2026-01-01' --data-urlencode 'endDate=2026-12-31' http://localhost:5000/api/reports/departments
curl -H "Authorization: Bearer $TOKEN" 'http://localhost:5000/api/reports/courses?semester=Fall'
curl -H "Authorization: Bearer $TOKEN" -o students.csv 'http://localhost:5000/api/reports/students.csv?status=Active'
```
