# WiFi Motion & Presence Detection System

A real-time WiFi-based motion and presence detection system using simulated RSSI signal analysis. This system detects motion, presence, and movement direction by analyzing WiFi signal disturbances.

## 🎯 Features

- **Motion Detection**: Detects significant signal disturbances indicating movement
- **Presence Detection**: Identifies subtle signal variations from small movements (breathing, typing)
- **Direction Tracking**: Determines if someone is approaching or moving away
- **Real-time Dashboard**: Live visualization of signal data and detection status
- **Alert System**: Visual alerts when sudden motion is detected
- **Activity Classification**: ML-based activity recognition (empty, presence, walking, sudden motion)
- **System Logs**: Real-time logging panel for monitoring

## 📁 Project Structure

```
wifi-motion-detection/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py          # FastAPI server with WebSocket
│   │   ├── simulator.py     # WiFi signal simulation
│   │   └── detector.py      # Motion/presence detection algorithms
│   └── requirements.txt
│
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── StatusCard.jsx
    │   │   ├── SignalChart.jsx
    │   │   ├── LogsPanel.jsx
    │   │   └── ConnectionStatus.jsx
    │   ├── App.jsx
    │   ├── main.jsx
    │   └── index.css
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    └── index.html
```

## 🚀 Quick Start

### Prerequisites

- Python 3.9+
- Node.js 18+
- npm or yarn

### 1. Setup Backend

```bash
cd wifi-motion-detection/backend

# Create virtual environment (optional but recommended)
python -m venv venv

# Activate virtual environment
# Windows:
venv\Scripts\activate
# Linux/Mac:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Run the server
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

The backend will start at `http://localhost:8000`

- API Docs: http://localhost:8000/docs
- WebSocket: ws://localhost:8000/ws

### 2. Setup Frontend

Open a new terminal:

```bash
cd wifi-motion-detection/frontend

# Install dependencies
npm install

# Run development server
npm run dev
```

The frontend will start at `http://localhost:3000`

## 📊 Dashboard Overview

The dashboard displays:

1. **Status Cards** (Top Row)
   - Motion Status: "Motion Detected" or "No Motion"
   - Presence: "Someone Present" or "Room Empty"
   - Direction: "approaching", "away", or "idle"
   - Confidence: Detection confidence percentage

2. **Live Signal Chart** (Center)
   - Real-time RSSI signal graph
   - Shows last 50 data points
   - Reference lines for baseline and threshold

3. **Signal Info Panel** (Right)
   - Current signal strength
   - Signal quality indicator
   - Detection status indicators

4. **System Logs** (Bottom)
   - Real-time event logging
   - Alert notifications
   - Connection status

## 🔧 Configuration

### Backend Configuration

Edit `backend/app/main.py` to modify:

- WebSocket update rate (default: 0.1s = 10 updates/second)
- CORS settings for production
- Activity sequence durations in `SimulationState`

### Detection Thresholds

Edit `backend/app/detector.py` to adjust:

```python
MOTION_THRESHOLD = 4.0      # Signal change for motion detection
PRESENCE_THRESHOLD = 1.5    # Smaller threshold for presence
SPIKE_THRESHOLD = 10.0      # Threshold for sudden motion
```

### Signal Simulation

Edit `backend/app/simulator.py` to modify:

```python
BASELINE_RSSI = -65.0       # Base signal strength (dBm)
NOISE_STD = 0.5             # Background noise level
PRESENCE_AMPLITUDE = 2.0    # Small movement disturbance
WALKING_AMPLITUDE = 8.0     # Walking disturbance
```

## 📡 WebSocket API

### Connection

```javascript
const ws = new WebSocket('ws://localhost:8000/ws');
```

### Message Format

The server sends JSON messages:

```json
{
  "type": "data",
  "signal": -63.45,
  "motion": "Motion Detected",
  "presence": "Someone Present",
  "direction": "approaching",
  "confidence": 0.85,
  "alert": false,
  "activity": "walking",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### Client Messages

Send commands to the server:

```json
// Reset system
{"type": "reset"}

// Override activity (for testing)
{"type": "activity", "activity": "walking"}
```

## 🧪 Testing Detection

The simulation cycles through activities automatically:

1. **Empty** (30 readings): Baseline noise only
2. **Presence** (40 readings): Small fluctuations (breathing, typing)
3. **Walking** (50 readings): Larger periodic disturbances
4. **Sudden Motion** (10 readings): Sharp spikes

Watch the dashboard to see how each activity affects:
- Signal graph patterns
- Motion/Presence indicators
- Confidence scores
- Alert triggers

## 🔌 Optional Hardware Integration

### ESP32 RSSI Data

To integrate real hardware:

1. Create new endpoint in `backend/app/main.py`:

```python
@app.post("/api/rssi")
async def receive_rssi(data: RSSIData):
    """Receive RSSI data from ESP32"""
    detection = detector.update(data.signal)
    return process_detection(detection)
```

2. ESP32 sends POST requests with RSSI readings

3. Modify simulator to use real data instead of generated data

## 🛠️ API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | API info |
| `/health` | GET | Health check |
| `/logs` | GET | Get system logs |
| `/reset` | POST | Reset system state |
| `/ws` | WebSocket | Real-time data stream |
| `/docs` | GET | Swagger API documentation |

## 🎨 Frontend Customization

### Colors

Edit `frontend/tailwind.config.js`:

```javascript
colors: {
  primary: '#3B82F6',
  success: '#10B981',
  warning: '#F59E0B',
  danger: '#EF4444',
}
```

### Chart Settings

Edit `frontend/src/components/SignalChart.jsx`:

```javascript
<YAxis domain={[-80, -50]} />  // Adjust signal range
```

## 📝 Production Deployment

### Backend

```bash
# Production server
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

### Frontend

```bash
# Build for production
npm run build

# Serve production build
npm run preview
```

### Environment Variables

Create `.env` files for configuration:

**Backend `.env`:**
```
WS_URL=ws://your-domain.com/ws
API_PORT=8000
```

**Frontend `.env`:**
```
VITE_WS_URL=ws://your-domain.com/ws
```

## 🐛 Troubleshooting

### WebSocket Connection Failed

1. Ensure backend is running on port 8000
2. Check CORS settings in `main.py`
3. Verify WebSocket URL in `App.jsx`

### No Data Showing

1. Check WebSocket connection status
2. Verify backend is generating data (check terminal)
3. Refresh the frontend page

### Detection Not Working

1. Adjust thresholds in `detector.py`
2. Check signal simulation parameters
3. Review logs panel for errors

## 📄 License

MIT License - Feel free to use and modify for your projects.

## 🤝 Contributing

Contributions welcome! Areas for improvement:

- Real hardware integration (ESP32, Raspberry Pi)
- Advanced ML models for activity classification
- Multi-device support
- Historical data storage and analysis
- Mobile app version

---

**Built with:** React, FastAPI, WebSocket, Recharts, TailwindCSS
