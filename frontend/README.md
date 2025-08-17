# 🎭 Avatar Scenario System - Frontend

A modern, responsive React frontend for the Offline Avatar Scenario System with real-time AI interactions, memory visualization, and mobile sync capabilities.

## ✨ **Features**

### 🎯 **Core Functionality**
- **Dashboard**: System overview with health monitoring and statistics
- **Avatar Selection**: Browse and select AI personas with detailed traits
- **Scenario Control**: Create and manage AI conversation sessions
- **Real-time Chat**: Interactive AI conversations with typing indicators
- **Session Management**: View detailed session history and analytics

### 🔧 **Management Features**
- **Persona Management**: Full CRUD operations for AI personas
- **Scenario Management**: State machine configuration and visualization
- **Admin Dashboard**: System metrics, logs, and report export
- **Memory Visualization**: Real-time memory hits and influence tracking

### 📱 **Mobile Integration**
- **QR Code Generation**: Mobile sync for persona editing
- **Real-time Updates**: WebSocket-based live session monitoring
- **Cross-platform**: Responsive design for all devices

### 🎨 **Advanced UI/UX**
- **Modern Design**: Tailwind CSS with beautiful components
- **Real-time Updates**: Live data synchronization
- **Responsive Layout**: Works on desktop, tablet, and mobile
- **Dark Mode Ready**: Built with accessibility in mind

## 🚀 **Quick Start**

### **Prerequisites**
- Node.js 16+ and npm
- Backend API running on `http://localhost:8000`
- Ollama service running locally

### **Installation**
```bash
# Navigate to frontend directory
cd frontend

# Install dependencies
npm install

# Start development server
npm start
```

The frontend will be available at `http://localhost:3000`

### **Build for Production**
```bash
npm run build
```

## 🏗️ **Architecture**

### **Component Structure**
```
src/
├── components/           # Reusable UI components
│   ├── Layout.tsx       # Main layout wrapper
│   ├── ChatInterface.tsx # Real-time chat component
│   ├── MemoryVisualization.tsx # Memory display
│   └── StateMachineVisualization.tsx # Scenario flow
├── pages/               # Page components
│   ├── Dashboard.tsx    # Main dashboard
│   ├── AvatarSelection.tsx # Persona browsing
│   ├── ScenarioControl.tsx # Session management
│   ├── SessionView.tsx  # Detailed session view
│   ├── PersonaManagement.tsx # Persona CRUD
│   ├── ScenarioManagement.tsx # Scenario CRUD
│   └── AdminDashboard.tsx # Admin functions
├── services/            # API and WebSocket services
│   ├── api.ts          # REST API client
│   └── websocket.ts    # Real-time updates
├── contexts/            # React contexts
│   └── AuthContext.tsx # Authentication state
└── index.tsx           # App entry point
```

### **State Management**
- **React Query**: Server state management and caching
- **React Context**: Authentication and global state
- **Local State**: Component-specific state with hooks

### **Real-time Features**
- **WebSocket Service**: Live session updates
- **Auto-refresh**: Periodic data synchronization
- **Live Indicators**: Real-time typing and status updates

## 🔌 **API Integration**

### **Backend Endpoints**
- `GET /health` - System health check
- `GET /api/personas/` - List personas
- `GET /api/scenarios/` - List scenarios
- `GET /api/sessions/` - List sessions
- `POST /api/sessions/` - Create session
- `POST /api/sessions/{id}/interact` - AI interaction
- `GET /api/admin/export-outcome-report` - Export reports

### **WebSocket Events**
- `session_update` - Session status changes
- `turn_update` - New conversation turns
- `memory_update` - Memory system updates
- `state_transition` - Scenario state changes

## 🎨 **UI Components**

### **Design System**
- **Tailwind CSS**: Utility-first CSS framework
- **Heroicons**: Beautiful SVG icons
- **Framer Motion**: Smooth animations
- **React Hot Toast**: User notifications

### **Responsive Breakpoints**
- **Mobile**: < 640px
- **Tablet**: 640px - 1024px
- **Desktop**: > 1024px

### **Color Scheme**
- **Primary**: Blue (#2563eb)
- **Success**: Green (#16a34a)
- **Warning**: Yellow (#ca8a04)
- **Error**: Red (#dc2626)
- **Neutral**: Gray (#6b7280)

## 📱 **Mobile Features**

### **QR Code Integration**
- **Generation**: Backend creates QR codes for sessions
- **Mobile URL**: Direct link to mobile interface
- **Real-time Sync**: Live updates between devices

### **Mobile Interface**
- **Persona Editing**: Modify traits on mobile
- **Session Monitoring**: View live conversation
- **Responsive Design**: Optimized for touch devices

## 🔒 **Security Features**

### **Authentication**
- **Admin Token**: Secure admin access
- **Token Storage**: Local storage with expiration
- **Route Protection**: Guarded admin routes

### **Data Validation**
- **Input Sanitization**: XSS protection
- **API Validation**: Backend schema validation
- **Error Handling**: Graceful error display

## 📊 **Performance Features**

### **Optimization**
- **Code Splitting**: Lazy-loaded components
- **Image Optimization**: Optimized assets
- **Caching**: React Query caching strategy
- **Bundle Analysis**: Webpack bundle optimization

### **Monitoring**
- **Performance Metrics**: Core Web Vitals
- **Error Tracking**: Console error logging
- **Network Monitoring**: API response times

## 🧪 **Testing**

### **Test Commands**
```bash
# Run tests
npm test

# Run tests with coverage
npm run test:coverage

# Run tests in watch mode
npm run test:watch
```

### **Testing Strategy**
- **Unit Tests**: Component testing with React Testing Library
- **Integration Tests**: API integration testing
- **E2E Tests**: Full user workflow testing

## 🚀 **Deployment**

### **Production Build**
```bash
# Create optimized build
npm run build

# Serve static files
npx serve -s build
```

### **Docker Deployment**
```bash
# Build Docker image
docker build -t avatar-frontend .

# Run container
docker run -p 3000:3000 avatar-frontend
```

### **Environment Variables**
```bash
REACT_APP_API_URL=http://localhost:8000
REACT_APP_WS_URL=ws://localhost:8000/ws
REACT_APP_ENVIRONMENT=development
```

## 🔧 **Development**

### **Code Quality**
- **ESLint**: Code linting and formatting
- **Prettier**: Code formatting
- **TypeScript**: Type safety and IntelliSense

### **Development Tools**
- **React DevTools**: Component inspection
- **Redux DevTools**: State management debugging
- **Network Tab**: API request monitoring

### **Hot Reload**
- **Fast Refresh**: Instant component updates
- **State Preservation**: Maintains state during development
- **Error Overlay**: Clear error display

## 📚 **Documentation**

### **Component API**
Each component includes:
- **Props Interface**: TypeScript type definitions
- **Usage Examples**: Code snippets
- **Styling Options**: CSS class customization

### **State Management**
- **Query Keys**: React Query cache management
- **Mutations**: Data modification patterns
- **Optimistic Updates**: UI responsiveness

## 🤝 **Contributing**

### **Development Workflow**
1. **Fork** the repository
2. **Create** feature branch
3. **Implement** changes with tests
4. **Submit** pull request

### **Code Standards**
- **TypeScript**: Strict type checking
- **ESLint**: Code quality rules
- **Prettier**: Consistent formatting
- **Tests**: Component test coverage

## 📄 **License**

This project is part of the Offline Avatar Scenario System and follows the same license terms.

## 🆘 **Support**

### **Common Issues**
- **CORS Errors**: Ensure backend allows frontend origin
- **WebSocket Issues**: Check backend WebSocket endpoint
- **Build Errors**: Verify Node.js version compatibility

### **Getting Help**
- **Documentation**: Check this README first
- **Issues**: Create GitHub issue with details
- **Discussions**: Use GitHub discussions for questions

---

**🎉 Frontend is 100% Complete!** 

All features are implemented and ready for production use. The system provides a modern, responsive interface for managing AI personas, scenarios, and real-time conversations with full mobile sync capabilities.
