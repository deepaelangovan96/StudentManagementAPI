# Student Management REST API

A beginner-friendly REST API for registering, viewing, updating, deleting, and searching students. It uses Node.js, Express, and MySQL, with a Postman collection for trying the endpoints.

## Features

- Create, list, view, update, and delete student records.
- Search by name, email, register number, or department.
- Validate request data and return useful HTTP status codes.
- Enforce unique email addresses and register numbers.
- Use parameterized SQL for database queries.
- Keep database credentials in an ignored `.env` file.

## Technologies

- Node.js and JavaScript
- Express.js
- MySQL with `mysql2`
- `dotenv`
- Postman

## Folder structure

```text
StudentManagementAPI/
├── backend/
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   │   └── studentController.js
│   ├── routes/
│   │   └── studentRoutes.js
│   ├── .env
│   ├── .env.example
│   ├── .gitignore
│   ├── package-lock.json
│   ├── package.json
│   └── server.js
├── database/
│   └── student_management.sql
├── postman/
│   └── StudentManagementAPI.postman_collection.json
└── README.md
```

## Requirements

- Node.js 18 or newer and npm.
- MySQL Server 8.0 or newer, running locally.
- Postman (optional, for using the included collection).

## Installation and database setup

1. Install and start MySQL Server. If you use MySQL Installer on Windows, install **MySQL Server** and start its Windows service; MySQL Workbench is optional.
2. From the project root, create the database and table using the supplied SQL script. In PowerShell, with the MySQL command-line client installed and available on `PATH`, run:

   ```powershell
   Get-Content .\database\student_management.sql | mysql -u root -p
   ```

   Enter your MySQL root password when prompted. Alternatively, open `database/student_management.sql` in MySQL Workbench and execute it.
3. Open a terminal in the `backend` folder and install the Node.js dependencies:

   ```powershell
   cd .\backend
   npm install
   ```

4. Edit `backend/.env` and set `DB_PASSWORD` to your own MySQL password. Keep this value private. The `.env` file is excluded by `backend/.gitignore`; `.env.example` contains placeholders only.
5. If the server reports that MySQL requires its RSA public key, connect with MySQL Workbench and run `SHOW VARIABLES LIKE 'ssl_ca';`. Set `DB_SSL_CA` in `backend/.env` to the returned CA certificate path, then restart the API. This uses TLS rather than retrieving an unverified key.
6. Start the server:

   ```powershell
   npm start
   ```

   The server listens at `http://localhost:3000`. If MySQL is not reachable, the API still starts and prints a diagnostic; database-backed requests return HTTP 503 until the MySQL service and credentials are corrected.

7. Check server and database availability at `http://localhost:3000/health`. A healthy response has HTTP 200 and `"database": "connected"`.

For development with automatic restarts, use `npm run dev` from `backend`.

## Environment configuration

The backend reads these settings from `backend/.env`:

| Variable | Purpose | Example |
| --- | --- | --- |
| `DB_HOST` | MySQL server host | `localhost` |
| `DB_USER` | MySQL account | `root` |
| `DB_PASSWORD` | MySQL account password | Your local password |
| `DB_NAME` | Database name | `student_management` |
| `PORT` | Express listening port | `3000` |
| `DB_SSL_CA` | Optional path to the MySQL TLS CA certificate | Blank for a local connection |

Never commit a real `.env` file or share your database password. The project creates a reusable MySQL connection pool. If MySQL requires TLS for password authentication, set `DB_SSL_CA` to the path of its trusted CA certificate; the API does not enable unverified public-key retrieval.

## API endpoints

All student endpoints use the `/api/students` base path and return JSON. Student creation requires `name`, `register_number`, `email`, `department`, and `year`. `phone` is optional and may be `null`. `year` must be a whole number from 1 to 255. Email and register number must be unique.

| Method | Path | Purpose | Success |
| --- | --- | --- | --- |
| `GET` | `/api/students` | Get all students | `200 OK` |
| `GET` | `/api/students/:id` | Get one student | `200 OK` |
| `POST` | `/api/students` | Register a student | `201 Created` |
| `PUT` | `/api/students/:id` | Update one or more provided fields | `200 OK` |
| `DELETE` | `/api/students/:id` | Delete a student | `200 OK` |
| `GET` | `/api/students/search?name=Asha` | Search students | `200 OK` |

Search accepts any combination of `name`, `email`, `register_number`, and `department`. Each supplied term is matched as a partial string; multiple filters are combined (all must match). At least one search term is required.

Example student JSON:

```json
{
  "name": "Asha Kumar",
  "register_number": "STU2026001",
  "email": "asha.kumar@example.com",
  "phone": "+1-555-0101",
  "department": "Computer Science",
  "year": 2
}
```

Typical errors include `400 Bad Request` for invalid input, `404 Not Found` for an unknown student, `409 Conflict` for a duplicate email or register number, and `503 Service Unavailable` when MySQL cannot be reached or its connection security is misconfigured. Error responses use this shape:

```json
{
  "success": false,
  "error": {
    "message": "Student not found."
  }
}
```

## Test with Postman

1. Start MySQL and the API server.
2. In Postman, choose **Import** and select `postman/StudentManagementAPI.postman_collection.json`.
3. Set the collection variable `baseUrl` to `http://localhost:3000`.
4. Send **Register student** first. Use a unique email and register number; repeated runs with the sample values receive `409 Conflict`.
5. Set the `studentId` collection variable to the `id` returned by the create response.
6. Try **Get all students**, **Get student by ID**, **Update student**, **Search students**, and finally **Delete student**. Saved example responses show the expected response shape and status codes.

The collection's default student ID is `1`; change it if the newly created record has a different ID.

## GitHub repository

Suggested repository name: `student-management-api`. No GitHub repository URL was provided for this project. After creating a GitHub repository, add its URL here and push the project. Before pushing, confirm that `backend/.env` is not tracked and contains no credentials.

## Local verification

Run `npm run check` from `backend` to check the JavaScript files for syntax errors. Full CRUD and database connectivity checks require a running MySQL server and valid credentials; the API cannot complete those checks until MySQL is installed and configured.
