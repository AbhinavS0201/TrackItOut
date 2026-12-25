# TrackItOut — Your Personal Life Copilot

**Track everything. Understand yourself. Improve every day.**

TrackItOut is a full-stack personal life management platform that brings **finances, nutrition, fitness, analytics, and an AI copilot** together in one unified workspace. Built with React, Node.js, Express, Tailwind CSS, and MySQL.

---

## Core Modules

### 1. Fitness Muscle Studio & Workout Tracker
- **Interactive Muscle Anatomy:** Hand-traced SVG muscle highlighting locked to front/back anatomical renders with primary (crimson) and secondary (amber) targeting.
- **Smart Auto-Framing:** Automatically crops and zooms to Head → Mid Body, Mid Body → Toes, Calves, or Full Body, and switches between Front, Back, or Side-by-Side views based on the exercise.
- **Exercise Form Guide:** Looping exercise demonstration videos (`/exercises/<slug>.mp4`) with animated SVG motion-path fallbacks and form cues.
- **Session & PR Tracking:** Log sets, reps, weights (`kg`/`lbs`), total volume, workout splits, and personal records.

### 2. Nutrition & Macro Tracking
- Daily calorie, protein, carb, fat, and fiber goal tracking.
- Meal logging, food resolution, and daily intake summaries.

### 3. Expense & Finance Management
- Income and expense logging with categorized transaction history.
- Monthly budget planning, utilization tracking, and real-time balance updates.

### 4. AI Copilot & Analytics
- Integrated conversational copilot with RAG, offline fallback engine, tool registry, and voice waveform UI.
- Cross-module analytics dashboard for spending, training volume, and nutrition consistency.

---

## Tech Stack

- **Frontend:** React 18, Tailwind CSS, Lucide Icons, Axios
- **Backend:** Node.js, Express.js, RESTful APIs, Rate Limiting & Security Middleware
- **Database:** MySQL
- **DevOps & Deployment:** Docker (`docker-compose.yml`), Vercel (`frontend/vercel.json`), Render (`render.yaml`)

---

## Project Structure

```text
TrackItOut/
├── backend/
│   ├── database/          # SQL schemas & migrations
│   ├── src/
│   │   ├── config/        # DB & environment config
│   │   ├── controllers/   # Route controllers (finance, fitness, analytics, copilot)
│   │   ├── middleware/    # Auth, security, rate limiting
│   │   ├── routes/        # Express API routes
│   │   └── services/      # Business logic, LLM & RAG services
│   └── server.js
├── frontend/
│   ├── public/
│   │   ├── anatomy/       # body-front.png, body-back.png
│   │   └── exercises/     # Exercise demonstration clips
│   └── src/
│       ├── api/           # Axios API client
│       ├── components/    # Common UI, layout, fitness studio, copilot
│       ├── context/       # Auth & Copilot context
│       ├── pages/         # Overview, Fitness, Nutrition, Expenses, Analytics
│       └── theme/         # Design tokens & colors
├── docker-compose.yml
└── render.yaml
