import { SimState, TutorResponse } from './types';
import { generatePhysicsResponse } from '../../services/geminiService';

export class TutorAgent {
    public static async generatePedagogicalPrompt(
        userMessage: string,
        simState: SimState,
        history: any[]
    ): Promise<TutorResponse> {

        // Construct the context payload for the AI
        const contextPayload = `
**DỮ LIỆU ĐẦU VÀO HIỆN TẠI (CONTEXT):**
- Simulation State: ${JSON.stringify(simState)}
- User Message: "${userMessage}"
- Chat History Summary: ${history.slice(-3).map(m => `${m.role}: ${m.text}`).join('\n')}

**YÊU CẦU:**
Hãy phân tích dữ liệu trên và đưa ra phản hồi Socratic tuân thủ đúng định dạng JSON đã quy định trong System Instruction.
`;

        try {
            const jsonResponse = await generatePhysicsResponse(contextPayload);
            const parsedResponse = JSON.parse(jsonResponse);

            return {
                message: parsedResponse.message,
                highlightComponentId: parsedResponse.highlightComponentId,
                autoAction: parsedResponse.autoAction,
                bloomLevel: parsedResponse.bloomLevel || 'understand'
            };
        } catch (error) {
            console.error("TutorAgent Error:", error);
            // Fallback response if AI fails
            return {
                message: "Tôi đang gặp chút khó khăn khi kết nối với trung tâm dữ liệu. Bạn hãy kiểm tra lại kết nối mạng nhé.",
                bloomLevel: 'remember'
            };
        }
    }
}
