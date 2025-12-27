export interface SimState {
    voltage: number;
    current: number;
    resistance: number;
    capacitance: number;
    time: number;
    phaseAngle?: number;
    mode: 'AC' | 'DC';
}

export interface UserEvent {
    type: 'click' | 'hover' | 'drag' | 'error';
    targetId?: string;
    timestamp: number;
    value?: any;
}

export interface CognitiveStatus {
    loadScore: number; // 0.0 to 1.0
    state: 'flow' | 'struggle' | 'idle' | 'gaming';
    interventionTriggered: boolean;
}

export interface Flashcard {
    id: string;
    front: string;
    back: string;
    context: string;
    timestamp: number;
    masteryLevel: number; // 0 to 5
}

export interface TutorResponse {
    message: string;
    highlightComponentId?: string;
    autoAction?: string;
    bloomLevel: 'remember' | 'understand' | 'apply' | 'analyze' | 'evaluate' | 'create';
}
