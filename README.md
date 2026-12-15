# StudentFlow

## Project Proposal

StudentFlow is a web-based task manager designed to help students organize coursework, track deadlines, and plan their study workload in one place.

## Problem

Students often manage assignments, exams, and study goals across different apps, notes, and reminders. This can make it harder to see what is due next and keep track of progress.

## Proposed Solution

StudentFlow brings student tasks and deadlines into one dashboard. Students can group tasks into custom lists, set priorities and due dates, and mark work as complete.

## Goals

- Make it easier to organize assignments and study tasks.
- Help students see upcoming deadlines and overdue work.
- Let students track their progress throughout the semester.
- Provide a clear interface that works on desktop and mobile.

## Features

- Student registration and sign-in
- Dashboard with task counts and upcoming deadlines
- Create, edit, complete, and delete tasks
- Custom task lists with names, descriptions, and colors
- Task priorities, due dates, and notes
- Search and filter tasks
- Light and dark themes
- Responsive layout

## Technology

- HTML
- CSS
- JavaScript
- Supabase Authentication
- PHP API endpoints
- Vercel configuration for the frontend

## Run Locally

1. Clone or download this repository.
2. Configure your Supabase project details in `frontend/js/services/supabase.js`.
3. From the repository folder, start a local web server:

   ```bash
   python -m http.server 8000 --directory frontend
