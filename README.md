# EventHive API

EventHive is a RESTful Event Management and Ticket Booking API built with Node.js, Express.js, TypeScript, and PostgreSQL.

## Features

- User registration and login
- JWT-based authentication
- Role-based authorization (Attendee and Organizer)
- Create, search, update, and delete events
- Book event tickets
- View personal bookings
- Cancel bookings and restore available seats
- Centralized error handling
- PostgreSQL transactions to maintain booking consistency

## Technologies Used

- Node.js
- Express.js
- TypeScript
- PostgreSQL
- pg (node-postgres)
- JWT (jsonwebtoken)
- bcrypt
- dotenv

## Installation

Clone the repository:

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

Go to the project directory:

```bash
cd eventhive-api
```

Install dependencies:

```bash
npm install
```

Create a `.env` file in the root directory:

```env
DATABASE_URL=your_postgresql_connection_string
PORT=4000
JWT_SECRET=your_secret_key
JWT_EXPIRES_IN=1d
```

Start the development server:

```bash
npm run dev
```

The server will run at:

`http://localhost:4000`

## API Endpoints

Base URL: `/api/v1`

### Authentication

| Method | Endpoint | Access |
|---|---|---|
| POST | `/auth/signup` | Public |
| POST | `/auth/login` | Public |

### Events

| Method | Endpoint | Access |
|---|---|---|
| POST | `/events` | Organizer |
| GET | `/events` | Public |
| GET | `/events/:id` | Public |
| PATCH | `/events/:id` | Event Owner |
| DELETE | `/events/:id` | Event Owner |

### Bookings

| Method | Endpoint | Access |
|---|---|---|
| POST | `/bookings` | Authenticated |
| GET | `/bookings` | Authenticated |
| PATCH | `/bookings/:id/cancel` | Booking Owner |

## User Roles

- **Attendee:** Can browse events, book tickets, view and cancel their own bookings.
- **Organizer:** Can create, update, and delete their own events.

## Security

- Passwords are hashed using bcrypt.
- JWT is used for authentication.
- Role-based access control protects restricted routes.
- Parameterized SQL queries help prevent SQL injection.
- Centralized error middleware handles application errors.

## Project Structure

```text
src/
├── config/
├── middleware/
├── modules/
│   ├── auth/
│   ├── event/
│   └── booking/
├── utils/
├── app.ts
└── server.ts
```

## Live Deployment

Live API URL: YOUR_DEPLOYED_API_URL

## Video Explanation

Video Link: YOUR_PUBLIC_VIDEO_LINK

## Author

Ashiq

EventHive Assignment 2
