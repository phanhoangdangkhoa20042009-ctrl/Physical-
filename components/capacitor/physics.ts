import { CircuitParams, CapacitorParams, PhysicsState, SimulationConfig } from './types';

export const EPSILON_0 = 8.854e-12; // F/m

/**
 * Calculates the total capacitance considering the partial dielectric insertion.
 * Model: Two capacitors in parallel.
 * C1 (Air): Area = W * L * (1 - pos)
 * C2 (Dielectric): Area = W * L * pos
 * We assume plateArea given is total area A = W * L.
 * So C_total = C_air + C_dielectric
 */
export const calculateCapacitance = (params: CapacitorParams): number => {
    const { plateArea, plateDistance, dielectricConstant, dielectricPosition } = params;

    // Effective Area for Dielectric part
    const areaDielectric = plateArea * dielectricPosition;
    // Effective Area for Air part
    const areaAir = plateArea * (1 - dielectricPosition);

    const cAir = (EPSILON_0 * areaAir) / plateDistance;
    const cDielectric = (dielectricConstant * EPSILON_0 * areaDielectric) / plateDistance;

    return cAir + cDielectric;
};

export const calculateImpedance = (R: number, C: number, f: number): { Z: number, Xc: number, phi: number } => {
    if (f === 0 || C === 0) return { Z: Infinity, Xc: Infinity, phi: 0 };

    const omega = 2 * Math.PI * f;
    const Xc = 1 / (omega * C);
    const Z = Math.sqrt(R * R + Xc * Xc);
    // Current leads Voltage in RC circuit, so phi is negative if we consider V = V0 sin(wt) and I = I0 sin(wt - phi)
    // Actually standard is I leads V by phi. tan(phi) = -Xc / R is for V relative to I?
    // Let's stick to: I(t) = (V0/Z) * sin(wt - phi).
    // In RC series: tan(phi) = -Xc / R. (Voltage lags Current).
    // So phi is negative.
    const phi = Math.atan2(-Xc, R);

    return { Z, Xc, phi };
};

export const stepPhysics = (
    currentState: PhysicsState,
    circuit: CircuitParams,
    config: SimulationConfig,
    dt: number
): PhysicsState => {
    const { mode, switchState } = config;
    let { time, voltageNode, current, charge } = currentState;

    // Update time
    time += dt;

    if (mode === 'AC') {
        const C = circuit.capacitance;
        const R = circuit.resistance;
        const f = circuit.frequency;
        const V_peak = circuit.voltage;

        const { Z, phi } = calculateImpedance(R, C, f);

        const omega = 2 * Math.PI * f;

        // Instantaneous values
        // Source Voltage: Vs(t) = V_peak * sin(omega * time)
        // Current: I(t) = (V_peak / Z) * sin(omega * time - phi) (Note: phi is negative, so -phi is positive shift)

        current = (V_peak / Z) * Math.sin(omega * time - phi);

        // Voltage across Capacitor: Vc = I * Xc (phasor) -> Vc lags I by 90 deg
        // Vc(t) = (I_peak * Xc) * sin(omega * time - phi - PI/2)
        // Or simply q/C. q = integral(I dt).
        // Let's use steady state formula for Vc
        const I_peak = V_peak / Z;
        const Xc = 1 / (omega * C);
        const Vc_peak = I_peak * Xc;
        // Vc lags I by PI/2
        voltageNode = Vc_peak * Math.sin(omega * time - phi - Math.PI / 2);

        charge = voltageNode * C;

        return {
            time,
            voltageNode,
            current,
            charge,
            phaseAngle: phi,
            impedance: Z
        };
    } else {
        // DC Mode
        // Analytical Solution for RC Circuit
        const C = circuit.capacitance;
        const R = circuit.resistance;
        const V_source = circuit.voltage;

        // Tau
        const tau = R * C;

        if (switchState === 'Charge') {
            // Charging: Vc(t) approaches V_source
            // Vc_new = V_source + (Vc_old - V_source) * exp(-dt / tau)
            if (tau > 0) {
                voltageNode = V_source + (voltageNode - V_source) * Math.exp(-dt / tau);
            } else {
                voltageNode = V_source; // Instant charge if R=0
            }
            // I = (V_source - Vc) / R
            current = (V_source - voltageNode) / R;
        } else if (switchState === 'Discharge') {
            // Discharging: Vc(t) approaches 0
            // Vc_new = Vc_old * exp(-dt / tau)
            if (tau > 0) {
                voltageNode = voltageNode * Math.exp(-dt / tau);
            } else {
                voltageNode = 0;
            }
            // I = -Vc / R (Direction opposite to charging)
            current = -voltageNode / R;
        } else {
            // Open
            current = 0;
            // Voltage stays same (ideal leakage)
        }

        charge = voltageNode * C;

        return {
            time,
            voltageNode,
            current,
            charge,
            phaseAngle: 0,
            impedance: R // Purely resistive in DC steady state context effectively
        };
    }
};
