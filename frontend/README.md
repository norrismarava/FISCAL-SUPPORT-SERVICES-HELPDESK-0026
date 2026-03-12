# Fiscal Support Services Helpdesk - Frontend

A modern, world-class helpdesk application built with React, featuring a stunning emerald green theme. This application provides comprehensive support ticket management, job/call log tracking, and user management capabilities.

## Features

✨ **Authentication System**
- Secure login and registration
- JWT token-based authentication
- Password change functionality
- Role-based access control

🎫 **Ticket Management**
- Create and manage support tickets
- Real-time status tracking
- Comment system for collaboration
- Priority and service type categorization
- Detailed ticket views

💼 **Jobs/Call Logs**
- Create and track service calls
- Job status management
- Engineer comments and updates
- Location and contact tracking

📊 **Dashboard**
- Role-based statistics
- Recent tickets and jobs overview
- Quick actions for common tasks
- Real-time data updates

👥 **User Management** (Admin/Manager)
- User profile management
- Department organization
- Role assignment

🎨 **Modern UI/UX**
- Beautiful emerald green gradient theme
- Responsive design for all devices
- Smooth animations and transitions
- Intuitive navigation
- Professional card-based layout

## Tech Stack

- **React 19** - Modern UI library
- **Vite** - Lightning-fast build tool
- **React Router** - Client-side routing
- **Axios** - HTTP client for API calls
- **TailwindCSS** - Utility-first CSS framework
- **Headless UI** - Unstyled, accessible components
- **Lucide React** - Beautiful icon library

## Getting Started

### Prerequisites

- Node.js 18+ installed
- Backend API running on `http://127.0.0.1:8000`

### Installation

1. Install dependencies:
```bash
npm install
```

2. Configure environment variables:
Create a `.env` file in the root directory:
```env
VITE_API_URL=http://127.0.0.1:8000/api
```

3. Start the development server:
```bash
npm run dev
```

The application will be available at `http://localhost:5173`

### Build for Production

```bash
npm run build
```

The production build will be in the `dist` folder.

### Preview Production Build

```bash
npm run preview
```

## Project Structure

```
src/
├── components/          # Reusable UI components
│   ├── layout/         # Layout components (navbar, sidebar)
│   ├── ui/             # UI components (buttons, cards, inputs)
│   └── ProtectedRoute.jsx
├── contexts/           # React contexts
│   └── AuthContext.jsx # Authentication context
├── pages/              # Application pages
│   ├── auth/          # Login, Register
│   ├── Dashboard/     # Dashboard page
│   ├── Tickets/       # Ticket management pages
│   ├── Jobs/          # Job/Call log pages
│   ├── Profile/       # User profile page
│   └── Settings/      # Settings page
├── services/          # API service layer
│   └── api.js         # API client and service functions
├── utils/             # Utility functions
│   ├── cn.js          # Class name utility
│   └── formatters.js  # Data formatting utilities
├── App.jsx            # Main app component with routing
├── main.jsx           # Application entry point
└── index.css          # Global styles with TailwindCSS

```

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

## Color Theme

The application uses a professional emerald green color palette:

- **Primary**: Emerald green (#22c55e - #16a34a)
- **Accent**: Seafoam green (#10b981 - #059669)
- **Background**: Soft white with green tints
- **Text**: Dark gray for optimal readability

## Key Features Implementation

### Authentication Flow
- Login redirects to dashboard
- Protected routes require authentication
- Automatic token refresh
- Logout clears all tokens and redirects to login

### Role-Based Access
- **User**: View and create tickets
- **Technician**: View and update tickets/jobs
- **Manager**: Full access to tickets and jobs
- **Accounts**: Job management and exports
- **Admin**: Full system access

### API Integration
- Centralized API service layer
- Automatic JWT token handling
- Request/response interceptors
- Error handling and retry logic

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

## Contributing

This is a professional helpdesk system for Fiscal Support Services. Follow best practices and maintain code quality.

## License

Copyright © 2026 Fiscal Support Services. All rights reserved.
