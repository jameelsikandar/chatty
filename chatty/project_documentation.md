# Chatty Project Documentation

This document provides a comprehensive overview of the **Chatty** project, a real-time chat application. It covers the project structure, technologies used, architectural flow, and a deep dive into the core concepts.

## 1. Project Overview

**Chatty** is a full-stack web application enabling real-time communication between users. It features:
-   **User Authentication**: Secure signup and login using JWT (JSON Web Tokens).
-   **Real-time Messaging**: Instant message delivery using WebSockets (Socket.io).
-   **Media Sharing**: Ability to upload and share files/images.
-   **User Presence**: Online/offline status tracking.
-   **Responsive UI**: A modern, responsive interface built with React and TailwindCSS.

## 2. Architecture & Flow

The project follows a **Client-Server** architecture.

### High-Level Flow
1.  **Client (Frontend)**: The user interacts with the React application running in the browser.
2.  **API Server (Backend)**: Handles HTTP requests for authentication, file uploads, and initial data fetching (REST API).
3.  **Real-time Server (Backend)**: Manages persistent WebSocket connections for instant messaging and presence updates.
4.  **Database**: MongoDB stores user profiles, messages, and chat history.

### Data Flow Diagram

```mermaid
graph TD
    User[User / Browser]
    
    subgraph Frontend ["Frontend (React + Vite)"]
        AuthPage[Login/Signup Page]
        ChatPage[Chat Interface]
        SocketClient[Socket.io Client]
        APIClient[Fetch / Axios]
    end
    
    subgraph Backend ["Backend (Node.js + Express)"]
        APIGateway[API Routes /api/*]
        AuthService[Auth Service]
        ChatController[Chat Controller]
        SocketServer[Socket.io Server]
        StaticFiles[Static File Server /uploads]
    end
    
    subgraph Database ["Storage"]
        MongoDB[(MongoDB)]
        Disk[Local Disk Storage]
    end

    User -->|Visits| Frontend
    AuthPage -->|HTTP POST /login| APIGateway
    APIGateway --> AuthService
    AuthService -->|Read/Write| MongoDB
    
    ChatPage -->|Connect| SocketClient
    SocketClient <-->|WebSocket Events| SocketServer
    SocketServer -->|Save/Load| MongoDB
    
    ChatPage -->|HTTP POST /upload| APIGateway
    APIGateway -->|Save File| Disk
    APIGateway -->|Update DB| MongoDB
    
    ChatPage -->|HTTP GET /uploads/*| StaticFiles
    StaticFiles -->|Read File| Disk
```

---

## 3. Technologies & Frameworks

### Backend Technologies
| Technology | Category | Purpose in Project |
| :--- | :--- | :--- |
| **Node.js** | Runtime | Executes the JavaScript/TypeScript code on the server. |
| **Express.js** | Framework | Web server framework for handling HTTP requests (routing, middleware). |
| **TypeScript** | Language | Adds static typing to JavaScript for better code quality and developer experience. |
| **Socket.io** | Library | Enables real-time, bidirectional, event-based communication. Handles the chat functionality. |
| **MongoDB** | Database | NoSQL database used to store users and messages in a flexible JSON-like format. |
| **Mongoose** | Library | ODM (Object Data Modeling) library for MongoDB. Defines schemas and interacts with the DB. |
| **JWT (JsonWebToken)** | Auth | Securely transmits information between parties as a JSON object. Used for "Stateless" authentication. |
| **Bcryptjs** | Security | Hashes passwords before saving them to the database for security. |
| **Multer** | Utility | Middleware for handling `multipart/form-data`, used for uploading files. |
| **Nodemailer** | Utility | Module to send emails (likely for password resets or notifications). |
| **Cors** | Security | Middleware to enable Cross-Origin Resource Sharing (allowing frontend to talk to backend). |

### Frontend Technologies
| Technology | Category | Purpose in Project |
| :--- | :--- | :--- |
| **React** | Library | Library for building user interfaces using a component-based architecture. |
| **Vite** | Build Tool | Next-generation frontend tooling. Faster and leaner than Create React App. |
| **TailwindCSS** | Styling | A utility-first CSS framework for rapid UI development. |
| **React Router** | Routing | Libraries for routing in React. Manages navigation between Login, Signup, and Chat pages. |
| **Socket.io-Client** | Library | The client-side library to connect to the Socket.io server. |
| **Radix UI** | Components | Unstyled, accessible UI primitives (Dialogs, Avatars, etc.). |
| **Lucide React** | Assets | Icon library. |
| **Sonner** | UI | A toast notification library. |

---

## 4. Deep Dive: Concepts Explained

### 1. HTTP vs. WebSockets
The project uses **both** communication protocols, each for its specific strength.

*   **HTTP (Hypertext Transfer Protocol)**:
    *   **Nature**: Request-Response. The client asks, the server answers, and the connection closes.
    *   **Usage**: Used for actions that happen once or on demand, like **Logging in**, **Signing up**, **Getting chat history** (on load), and **Uploading files**.
    *   **Flow**: Frontend sends `POST /api/auth/login`. Server checks DB, returns a Token. Connection ends.

*   **WebSockets (via Socket.io)**:
    *   **Nature**: Persistent, Full-duplex. The connection stays open. Both client and server can push data at any time.
    *   **Usage**: Used for **Sending/Receiving Messages**, **Typing Indicators**, and **Online Status**.
    *   **Flow**: Frontend connects to `ws://localhost:5000`. Server accepts. When User A types, frontend emits `typing` event. Server immediately broadcasts this to User B without User B asking for it.

### 2. Authentication Flow (JWT)
This project uses **Token-based Authentication**.

1.  **Login**: User sends Credentials (email/password) via HTTP.
2.  **Verification**: Server verifies password (using `bcryptjs` to compare hash).
3.  **Token Creation**: Server creates a **JWT** (JSON Web Token) containing the `userId`. This token is signed with a secret key.
4.  **Storage**: The token is sent back to the browser. It is typically stored in `localStorage` or HttpOnly `cookies` (the code shows `cookie-parser`, suggesting cookie usage or support).
5.  **Authenticated Requests**:
    *   **HTTP**: For every API call (e.g., upload file), the token is sent in the header (Authorization) or cookie. The Middleware (`authMiddleware`) checks: "Is this token valid? Has it expired?". If yes, the request proceeds.
    *   **Socket**: When connecting to the WebSocket, the token is passed in the handshake auth object (`socket.handshake.auth.token`). The server validates it immediately. If invalid, the socket connection is rejected.

### 3. Real-time Message Flow
How a message travels from Alice to Bob:

1.  **Alice types** "Hello":
    *   React state updates.
    *   Socket emits `user:typing`.
    *   Bob sees "Alice is typing..." (via `socket.on('user:typing')`).

2.  **Alice hits Send**:
    *   **Frontend**: Emits `message:send` event with content "Hello" via Socket.io.
    *   **Backend**: 
        *   `socket.on('message:send')` triggers.
        *   `ChatService.sendMessage` is called.
        *   **Database**: Message is saved to MongoDB (`Message.create`).
        *   **Broadcast**: Server determines who receives it.
            *   If private/mentioned: Uses `io.to(socketId).emit(...)`.
            *   If public: Uses `io.emit(...)` to alert everyone.
    *   **Frontend (Alice & Bob)**: `socket.on('message:new')` listener triggers. The new message is appended to the message list state.

### 4. Database Schema (MongoDB/Mongoose)
The data is unstructured but enforced by Mongoose Schemas.
*   **User Schema**: Stores `username`, `email`, `password` (hashed), and `avatar`.
*   **Message Schema**: Stores `content`, `sender` (Reference to User), `timestamp`, and attachment metadata (`fileUrl`).

### 5. TypeScript Integration
Both Backend and Frontend use TypeScript.
*   **Type Safety**: Ensures that a "Message" object always has a content string and a date. If you try to access `message.title` (which doesn't exist), the code won't compile.
*   **Interfaces**: Used to define the shape of API responses and Socket events (e.g., `interface MessageData` in `server.ts`).
