"""
Motion and Presence Detection Module
Implements algorithms for detecting motion, presence, and movement direction
from WiFi signal disturbances.
"""

import numpy as np
from collections import deque
from typing import Optional, Tuple
from dataclasses import dataclass
from enum import Enum


class MotionStatus(Enum):
    """Motion detection status"""
    NO_MOTION = "No Motion"
    MOTION_DETECTED = "Motion Detected"


class PresenceStatus(Enum):
    """Presence detection status"""
    ROOM_EMPTY = "Room Empty"
    SOMEONE_PRESENT = "Someone Present"


class Direction(Enum):
    """Movement direction"""
    IDLE = "idle"
    APPROACHING = "approaching"
    AWAY = "away"


@dataclass
class DetectionResult:
    """Container for detection results"""
    signal: float
    motion: MotionStatus
    presence: PresenceStatus
    direction: Direction
    confidence: float
    alert: bool = False


class MotionDetector:
    """
    Detects motion from WiFi signal disturbances using threshold-based
    spike detection and statistical analysis.
    """
    
    # Detection thresholds
    MOTION_THRESHOLD = 4.0  # Signal change threshold for motion
    PRESENCE_THRESHOLD = 1.5  # Smaller threshold for presence
    SPIKE_THRESHOLD = 10.0  # Threshold for sudden motion spike
    
    # Window sizes for analysis
    SHORT_WINDOW = 10  # For immediate detection
    MEDIUM_WINDOW = 30  # For trend analysis
    LONG_WINDOW = 50  # For baseline calculation
    
    def __init__(self):
        """Initialize the motion detector"""
        self.signal_history: deque = deque(maxlen=self.LONG_WINDOW)
        self.baseline: Optional[float] = None
        self.baseline_std: Optional[float] = None
        self.last_direction: Direction = Direction.IDLE
        self.motion_cooldown = 0
        self.alert_triggered = False
    
    def _calculate_baseline(self) -> Tuple[float, float]:
        """
        Calculate baseline signal statistics from history.
        Returns (mean, std)
        """
        if len(self.signal_history) < 5:
            return -65.0, 1.0  # Default values
        
        data = np.array(list(self.signal_history))
        return float(np.mean(data)), float(np.std(data)) + 0.5  # Add minimum noise
    
    def _detect_spike(self, current: float, baseline: float, std: float) -> bool:
        """Detect if current signal is a significant spike"""
        deviation = abs(current - baseline)
        return deviation > self.SPIKE_THRESHOLD
    
    def _calculate_variance(self, window_size: int = None) -> float:
        """Calculate variance of recent signal readings"""
        if window_size is None:
            window_size = self.SHORT_WINDOW
        
        if len(self.signal_history) < window_size:
            return 0.0
        
        recent = list(self.signal_history)[-window_size:]
        return float(np.var(recent))
    
    def _detect_direction(self, current: float) -> Direction:
        """
        Detect movement direction based on signal trend.
        
        - Increasing signal → approaching (person moving closer to router)
        - Decreasing signal → moving away
        """
        if len(self.signal_history) < 5:
            return Direction.IDLE
        
        recent = list(self.signal_history)[-5:]
        
        # Calculate trend using linear regression slope
        x = np.arange(len(recent))
        slope = np.polyfit(x, np.array(recent), 1)[0]
        
        # Direction thresholds
        if slope > 0.3:
            self.last_direction = Direction.APPROACHING
        elif slope < -0.3:
            self.last_direction = Direction.AWAY
        else:
            self.last_direction = Direction.IDLE
        
        return self.last_direction
    
    def _calculate_confidence(self, variance: float, deviation: float) -> float:
        """
        Calculate confidence score for detection (0.0 to 1.0)
        """
        # Higher variance = higher confidence in motion
        variance_score = min(1.0, variance / 20.0)
        
        # Higher deviation = higher confidence
        deviation_score = min(1.0, abs(deviation) / 15.0)
        
        # Combine scores
        confidence = 0.6 * variance_score + 0.4 * deviation_score
        return min(1.0, max(0.0, confidence))
    
    def update(self, signal: float) -> DetectionResult:
        """
        Process a new signal reading and return detection result.
        
        Args:
            signal: Current RSSI signal value
            
        Returns:
            DetectionResult with motion, presence, and direction info
        """
        # Add to history
        self.signal_history.append(signal)
        
        # Update baseline
        self.baseline, self.baseline_std = self._calculate_baseline()
        
        # Calculate metrics
        deviation = signal - self.baseline
        variance = self._calculate_variance()
        
        # Detect direction
        direction = self._detect_direction(signal)
        
        # Motion detection
        motion_detected = (
            abs(deviation) > self.MOTION_THRESHOLD or
            variance > 8.0 or
            self._detect_spike(signal, self.baseline, self.baseline_std)
        )
        
        # Presence detection (more sensitive)
        presence_detected = (
            abs(deviation) > self.PRESENCE_THRESHOLD or
            variance > 2.0
        )
        
        # Calculate confidence
        confidence = self._calculate_confidence(variance, deviation)
        
        # Determine statuses
        motion_status = (
            MotionStatus.MOTION_DETECTED if motion_detected 
            else MotionStatus.NO_MOTION
        )
        
        presence_status = (
            PresenceStatus.SOMEONE_PRESENT if presence_detected 
            else PresenceStatus.ROOM_EMPTY
        )
        
        # Alert on sudden motion
        alert = self._detect_spike(signal, self.baseline, self.baseline_std)
        
        # Motion cooldown to prevent rapid toggling
        if motion_detected:
            self.motion_cooldown = 3
        elif self.motion_cooldown > 0:
            self.motion_cooldown -= 1
            motion_status = MotionStatus.MOTION_DETECTED
        
        return DetectionResult(
            signal=signal,
            motion=motion_status,
            presence=presence_status,
            direction=direction,
            confidence=confidence,
            alert=alert
        )
    
    def reset(self):
        """Reset detector state"""
        self.signal_history.clear()
        self.baseline = None
        self.baseline_std = None
        self.last_direction = Direction.IDLE
        self.motion_cooldown = 0
        self.alert_triggered = False


class MLClassifier:
    """
    Optional ML-based classifier for activity recognition.
    Uses simple statistical features for classification.
    """
    
    def __init__(self):
        """Initialize the ML classifier"""
        self.window_size = 20
        self.signal_window: deque = deque(maxlen=self.window_size)
        
        # Simple feature thresholds (could be replaced with trained model)
        self.thresholds = {
            "variance_empty": 1.0,
            "variance_presence": 4.0,
            "variance_walking": 15.0,
        }
    
    def extract_features(self) -> dict:
        """Extract statistical features from signal window"""
        if len(self.signal_window) < 5:
            return {
                "variance": 0,
                "mean": -65,
                "std": 0,
                "skewness": 0,
                "kurtosis": 0,
            }
        
        data = np.array(list(self.signal_window))
        
        return {
            "variance": float(np.var(data)),
            "mean": float(np.mean(data)),
            "std": float(np.std(data)),
            "skewness": float(self._safe_skew(data)),
            "kurtosis": float(self._safe_kurtosis(data)),
        }
    
    @staticmethod
    def _safe_skew(data: np.ndarray) -> float:
        """Safely calculate skewness"""
        std = np.std(data)
        if std == 0:
            return 0.0
        return float(np.mean(((data - np.mean(data)) / std) ** 3))
    
    @staticmethod
    def _safe_kurtosis(data: np.ndarray) -> float:
        """Safely calculate kurtosis"""
        std = np.std(data)
        if std == 0:
            return 0.0
        return float(np.mean(((data - np.mean(data)) / std) ** 4) - 3)
    
    def classify(self) -> str:
        """
        Classify current activity based on features.
        
        Returns:
            Activity label: "empty", "presence", "walking", or "sudden"
        """
        features = self.extract_features()
        variance = features["variance"]
        
        if variance < self.thresholds["variance_empty"]:
            return "empty"
        elif variance < self.thresholds["variance_presence"]:
            return "presence"
        elif variance < self.thresholds["variance_walking"]:
            return "walking"
        else:
            return "sudden"
    
    def update(self, signal: float) -> str:
        """
        Add signal to window and classify.
        
        Args:
            signal: Current signal value
            
        Returns:
            Classification result
        """
        self.signal_window.append(signal)
        return self.classify()
    
    def reset(self):
        """Reset classifier state"""
        self.signal_window.clear()
