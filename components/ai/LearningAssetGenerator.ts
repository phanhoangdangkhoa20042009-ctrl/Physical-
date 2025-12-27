import { SimState, Flashcard } from './types';

export class LearningAssetGenerator {
    private static flashcards: Flashcard[] = [];

    public static generateFromSuccess(state: SimState, topic: string): Flashcard | null {
        const now = Date.now();
        let card: Flashcard | null = null;

        if (topic === 'resonance' && state.mode === 'AC') {
            // Check resonance condition roughly
            // This logic would be more complex in real app
            card = {
                id: `res-${now}`,
                front: "Điều kiện để xảy ra cộng hưởng điện trong mạch RLC nối tiếp?",
                back: "Cảm kháng bằng Dung kháng (ZL = ZC) hoặc tần số góc omega = 1/sqrt(LC).",
                context: `Tạo từ bài thực hành lúc ${new Date(now).toLocaleTimeString()}`,
                timestamp: now,
                masteryLevel: 0
            };
        } else if (topic === 'capacitor-dc' && state.mode === 'DC') {
            card = {
                id: `cap-dc-${now}`,
                front: "Tại sao dòng điện trong mạch tụ điện DC lại giảm dần về 0?",
                back: "Khi tụ điện tích điện, điện áp ngược chiều tăng dần triệt tiêu điện áp nguồn. Khi Vc = Vnguồn, dòng điện I = 0.",
                context: `Tạo từ bài thực hành lúc ${new Date(now).toLocaleTimeString()}`,
                timestamp: now,
                masteryLevel: 0
            };
        }

        if (card) {
            this.flashcards.push(card);
            return card;
        }
        return null;
    }

    public static getFlashcards(): Flashcard[] {
        return this.flashcards;
    }
}
