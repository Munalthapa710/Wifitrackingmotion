"""
WiFi Motion Detection - FastAPI Server
Real-time WebSocket server for WiFi-based motion and presence detection.
"""

import asyncio
import json
from datetime import datetime
from typing import List, Set
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse

from app.simulator import WiFiSignalSimulator, ActivityState
from app.detector import MotionDetector, MLClassifier, DetectionResult


# Initialize FastAPI app
app = FastAPI(
    title="WiFi Motion Detection API",
    description="Real-time WiFi-based motion and presence detection system",
    version="1.0.0"
)

# CORS middleware for frontend access
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure appropriately for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Global connection manager
class ConnectionManager:
    """Manages WebSocket connections"""
    
    def __init__(self):
        self.active_connections: Set[WebSocket] = set()
    
    async def connect(self, websocket: WebSocket):
        """Accept and register a new connection"""
        await websocket.accept()
        self.active_connections.add(websocket)
        print(f"Client connected. Total connections: {len(self.active_connections)}")
    
    def disconnect(self, websocket: WebSocket):
        """Remove a disconnected client"""
        self.active_connections.discard(websocket)
        print(f"Client disconnected. Total connections: {len(self.active_connections)}")
    
    async def broadcast(self, message: dict):
        """Send message to all connected clients"""
        if not self.active_connections:
            return
        
        message_str = json.dumps(message)
        disconnected = set()
        
        for connection in self.active_connections:
            try:
                await connection.send_text(message_str)
            except Exception:
                disconnected.add(connection)
        
        # Clean up disconnected clients
        for conn in disconnected:
            self.disconnect(conn)
    
    async def send_personal(self, message: dict, websocket: WebSocket):
        """Send message to a specific client"""
        try:
            await websocket.send_json(message)
        except Exception:
            self.disconnect(websocket)


# Initialize components
manager = ConnectionManager()
simulator = WiFiSignalSimulator()
detector = MotionDetector()
ml_classifier = MLClassifier()

# Activity state machine for simulation
class SimulationState:
    """Manages the simulation activity state"""
    
    def __init__(self):
        self.current_activity = ActivityState.EMPTY
        self.state_duration = 0
        self.state_sequence = [
            (ActivityState.EMPTY, 30),        # 30 readings of empty room
            (ActivityState.PRESENCE, 40),     # 40 readings of subtle presence
            (ActivityState.WALKING, 50),      # 50 readings of walking
            (ActivityState.SUDDEN_MOTION, 10), # 10 readings of sudden motion
        ]
        self.current_index = 0
        self.max_duration = self.state_sequence[0][1]
    
    def update(self) -> ActivityState:
        """Update and return current activity state"""
        self.state_duration += 1
        
        if self.state_duration >= self.max_duration:
            self.state_duration = 0
            self.current_index = (self.current_index + 1) % len(self.state_sequence)
            self.current_activity, self.max_duration = self.state_sequence[self.current_index]
        
        return self.current_activity
    
    def reset(self):
        """Reset state machine"""
        self.current_index = 0
        self.state_duration = 0
        self.current_activity, self.max_duration = self.state_sequence[0]


simulation_state = SimulationState()

# Logs storage
logs: List[dict] = []
MAX_LOGS = 100


def add_log(message: str, level: str = "info"):
    """Add a log entry"""
    log_entry = {
        "timestamp": datetime.now().isoformat(),
        "level": level,
        "message": message
    }
    logs.append(log_entry)
    if len(logs) > MAX_LOGS:
        logs.pop(0)
    return log_entry


# REST API Endpoints
@app.get("/")
async def root():
    """Root endpoint with API info"""
    return {
        "name": "WiFi Motion Detection API",
        "version": "1.0.0",
        "websocket": "/ws",
        "status": "running"
    }


@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "connections": len(manager.active_connections),
        "timestamp": datetime.now().isoformat()
    }


@app.get("/logs")
async def get_logs(limit: int = 50):
    """Get recent logs"""
    return logs[-limit:]


@app.post("/reset")
async def reset_system():
    """Reset simulation and detection state"""
    simulator.reset()
    detector.reset()
    ml_classifier.reset()
    simulation_state.reset()
    logs.clear()
    add_log("System reset by user", "info")
    return {"status": "reset", "message": "System has been reset"}


# WebSocket Endpoint
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """
    WebSocket endpoint for real-time signal streaming.
    
    Sends JSON messages with format:
    {
        "signal": float,
        "motion": "No Motion" | "Motion Detected",
        "presence": "Room Empty" | "Someone Present",
        "direction": "idle" | "approaching" | "away",
        "confidence": float,
        "alert": bool,
        "activity": str,
        "timestamp": str
    }
    """
    await manager.connect(websocket)
    add_log("New client connected to WebSocket", "info")
    
    # Send initial connection message
    await manager.send_personal({
        "type": "connected",
        "message": "Connected to WiFi Motion Detection System"
    }, websocket)
    
    try:
        while True:
            # Check for incoming messages (non-blocking)
            try:
                data = await asyncio.wait_for(
                    websocket.receive_text(),
                    timeout=0.001
                )
                # Handle client messages
                message = json.loads(data)
                if message.get("type") == "reset":
                    reset_system()
                elif message.get("type") == "activity":
                    # Override activity state
                    activity_name = message.get("activity", "empty")
                    simulation_state.current_activity = ActivityState(activity_name)
            except asyncio.TimeoutError:
                pass
            except Exception:
                pass
            
            # Generate signal data
            activity = simulation_state.update()
            signal_data = simulator.generate(activity)
            
            # Run detection algorithms
            detection: DetectionResult = detector.update(signal_data.signal)
            ml_activity = ml_classifier.update(signal_data.signal)
            
            # Prepare response
            response = {
                "type": "data",
                "signal": round(detection.signal, 2),
                "motion": detection.motion.value,
                "presence": detection.presence.value,
                "direction": detection.direction.value,
                "confidence": round(detection.confidence, 3),
                "alert": detection.alert,
                "activity": ml_activity,
                "timestamp": datetime.now().isoformat()
            }
            
            # Send to client
            await manager.send_personal(response, websocket)
            
            # Log alerts
            if detection.alert:
                add_log(f"ALERT: Sudden motion detected! Signal: {detection.signal:.2f}", "warning")
            
            # Control update rate (~10 updates per second)
            await asyncio.sleep(0.1)
            
    except WebSocketDisconnect:
        manager.disconnect(websocket)
        add_log("Client disconnected from WebSocket", "info")
    except Exception as e:
        manager.disconnect(websocket)
        add_log(f"WebSocket error: {str(e)}", "error")


# Background task for broadcasting to all clients
async def broadcast_loop():
    """Background task that broadcasts data to all connected clients"""
    while True:
        if manager.active_connections:
            activity = simulation_state.update()
            signal_data = simulator.generate(activity)
            detection: DetectionResult = detector.update(signal_data.signal)
            
            message = {
                "type": "data",
                "signal": round(detection.signal, 2),
                "motion": detection.motion.value,
                "presence": detection.presence.value,
                "direction": detection.direction.value,
                "confidence": round(detection.confidence, 3),
                "alert": detection.alert,
                "timestamp": datetime.now().isoformat()
            }
            
            await manager.broadcast(message)
            
            if detection.alert:
                add_log(f"ALERT: Motion spike detected!", "warning")
        
        await asyncio.sleep(0.1)


# Startup event
@app.on_event("startup")
async def startup_event():
    """Initialize on startup"""
    add_log("WiFi Motion Detection System started", "info")
    print("🚀 WiFi Motion Detection System started")
    print("📡 WebSocket endpoint: ws://localhost:8000/ws")
    print("📊 API docs: http://localhost:8000/docs")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
