"""
WiFi Signal Simulator
Generates realistic RSSI-like signal data with various disturbance patterns
to simulate motion, presence, and environmental changes.
"""

import numpy as np
from typing import Literal, Tuple
from dataclasses import dataclass
from enum import Enum


class ActivityState(Enum):
    """Possible activity states in the room"""
    EMPTY = "empty"
    PRESENCE = "presence"  # Small movements (breathing, typing)
    WALKING = "walking"
    SUDDEN_MOTION = "sudden_motion"


@dataclass
class SignalData:
    """Container for generated signal data"""
    signal: float
    activity: ActivityState
    timestamp: float


class WiFiSignalSimulator:
    """
    Simulates WiFi RSSI signal with realistic patterns for different activities.
    
    RSSI values typically range from -30 (excellent) to -90 (poor).
    We simulate disturbances around a baseline of -65 dBm.
    """
    
    # Signal parameters
    BASELINE_RSSI = -65.0  # Base signal strength in dBm
    NOISE_STD = 0.5  # Background noise standard deviation
    
    # Activity-specific disturbance parameters
    PRESENCE_AMPLITUDE = 2.0  # Small fluctuations for presence
    PRESENCE_FREQ = 0.3  # Frequency of small movements
    
    WALKING_AMPLITUDE = 8.0  # Larger fluctuations for walking
    WALKING_FREQ = 1.0  # Frequency of walking patterns
    
    SUDDEN_MOTION_AMPLITUDE = 15.0  # Sharp spikes for sudden motion
    SUDDEN_MOTION_PROB = 0.1  # Probability of sudden spike
    
    def __init__(self, seed: int = None):
        """Initialize the simulator with optional random seed"""
        if seed is not None:
            np.random.seed(seed)
        
        self.time_step = 0
        self.baseline_drift = 0.0
        self._direction_state = "idle"
        self._approach_phase = 0
    
    def _generate_baseline(self) -> float:
        """Generate baseline signal with slow environmental drift"""
        # Slow drift to simulate environmental changes
        self.baseline_drift += np.random.normal(0, 0.01)
        self.baseline_drift = np.clip(self.baseline_drift, -3, 3)
        
        return self.BASELINE_RSSI + self.baseline_drift
    
    def _generate_presence_pattern(self) -> float:
        """Generate small fluctuations simulating subtle presence"""
        t = self.time_step * 0.1
        # Combine multiple sine waves for natural variation
        pattern = (
            self.PRESENCE_AMPLITUDE * np.sin(t * self.PRESENCE_FREQ) +
            self.PRESENCE_AMPLITUDE * 0.5 * np.sin(t * self.PRESENCE_FREQ * 2.3)
        )
        return pattern + np.random.normal(0, self.NOISE_STD)
    
    def _generate_walking_pattern(self) -> Tuple[float, str]:
        """
        Generate walking pattern with direction information.
        Returns (signal_disturbance, direction)
        """
        t = self.time_step * 0.05
        self._approach_phase += 0.02
        
        # Walking creates periodic larger disturbances
        walking_signal = (
            self.WALKING_AMPLITUDE * np.sin(t * self.WALKING_FREQ) +
            self.WALKING_AMPLITUDE * 0.3 * np.sin(t * self.WALKING_FREQ * 1.7)
        )
        
        # Add direction simulation
        direction_cycle = np.sin(self._approach_phase)
        
        if direction_cycle > 0.3:
            direction = "approaching"
            # Signal increases when approaching
            walking_signal += direction_cycle * 3
        elif direction_cycle < -0.3:
            direction = "away"
            # Signal decreases when moving away
            walking_signal -= abs(direction_cycle) * 3
        else:
            direction = "idle"
        
        return walking_signal + np.random.normal(0, self.NOISE_STD * 1.5), direction
    
    def _generate_sudden_motion(self) -> Tuple[float, str]:
        """Generate sudden motion spike"""
        # Random sharp spike
        spike = np.random.choice([-1, 1]) * self.SUDDEN_MOTION_AMPLITUDE * np.random.uniform(0.5, 1.0)
        
        # Sudden motion usually means someone is present and moving
        direction = np.random.choice(["approaching", "away", "idle"])
        
        return spike + np.random.normal(0, self.NOISE_STD), direction
    
    def generate(self, activity: ActivityState) -> SignalData:
        """
        Generate a single signal reading based on activity state.
        
        Args:
            activity: The current activity state to simulate
            
        Returns:
            SignalData with signal value and metadata
        """
        self.time_step += 1
        
        baseline = self._generate_baseline()
        
        if activity == ActivityState.EMPTY:
            # Just background noise
            signal = baseline + np.random.normal(0, self.NOISE_STD)
            direction = "idle"
            
        elif activity == ActivityState.PRESENCE:
            # Small fluctuations
            signal = baseline + self._generate_presence_pattern()
            direction = "idle"
            
        elif activity == ActivityState.WALKING:
            # Walking pattern with direction
            disturbance, direction = self._generate_walking_pattern()
            signal = baseline + disturbance
            
        elif activity == ActivityState.SUDDEN_MOTION:
            # Sudden spike
            disturbance, direction = self._generate_sudden_motion()
            signal = baseline + disturbance
        else:
            signal = baseline
            direction = "idle"
        
        return SignalData(
            signal=float(signal),
            activity=activity,
            timestamp=self.time_step * 0.1
        )
    
    def generate_sequence(
        self, 
        num_points: int,
        activity_sequence: list = None
    ) -> list:
        """
        Generate a sequence of signal readings.
        
        Args:
            num_points: Number of data points to generate
            activity_sequence: Optional list of activities to cycle through
            
        Returns:
            List of SignalData objects
        """
        if activity_sequence is None:
            # Default sequence: empty -> presence -> walking -> sudden
            activity_sequence = [
                ActivityState.EMPTY,
                ActivityState.PRESENCE,
                ActivityState.WALKING,
                ActivityState.SUDDEN_MOTION,
            ]
        
        sequence = []
        points_per_activity = max(1, num_points // len(activity_sequence))
        
        for activity in activity_sequence:
            for _ in range(points_per_activity):
                data = self.generate(activity)
                sequence.append(data)
        
        # Fill remaining points
        while len(sequence) < num_points:
            data = self.generate(activity_sequence[-1])
            sequence.append(data)
        
        return sequence
    
    def reset(self):
        """Reset simulator state"""
        self.time_step = 0
        self.baseline_drift = 0.0
        self._direction_state = "idle"
        self._approach_phase = 0
