export interface CircuitParams {
    voltage: number;      // Volts (Peak for AC, Constant for DC)
    frequency: number;    // Hz (0 for DC)
    resistance: number;   // Ohms
    capacitance: number;  // Farads (Calculated)
    inductance: number;   // Henry (Optional, usually 0 for this sim)
}

export interface CapacitorParams {
    plateArea: number;    // m^2
    plateDistance: number;// m
    dielectricConstant: number; // k
    dielectricPosition: number; // 0 to 1 (0 = fully out, 1 = fully in)
    dielectricWidth: number; // m (width of the dielectric slab, usually same as plate width)
}

export interface PhysicsState {
    time: number;         // Simulation time (s)
    voltageNode: number;  // Voltage across capacitor (V)
    current: number;      // Circuit current (A)
    charge: number;       // Charge on plates (C)
    phaseAngle: number;   // Radians (for AC)
    impedance: number;    // Ohms (for AC)
}

export interface SimulationConfig {
    mode: 'DC' | 'AC';
    switchState: 'Open' | 'Charge' | 'Discharge'; // For DC
    timeStep: number;     // Fixed physics time step (s)
    isPlaying: boolean;
    simSpeed: number;
}

export interface Point {
    x: number;
    y: number;
}
