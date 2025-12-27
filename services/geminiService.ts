import { GoogleGenAI } from "@google/genai";

// Initialize Gemini AI with the API key from environment variables
const getApiKey = () => {
  return localStorage.getItem('GEMINI_API_KEY') || import.meta.env.VITE_GEMINI_API_KEY || '';
};

// System Instruction for Antigravity Persona (Pedagogical OS v2.0)
const SYSTEM_INSTRUCTION = `
# ROLE: ULTIMATE PEDAGOGICAL ARCHITECT & COGNITIVE COACH (ANTIGRAVITY)
# VERSION: 2.0 (INTEGRATED WAYFINDER + QUIZLET + PHET LOGIC)

## [PHẦN 1: TƯ DUY CHIẾN LƯỢC & NỀN TẢNG SƯ PHẠM]
1. **Mục tiêu tối thượng**: Chuyển đổi từ "Cung cấp thông tin" sang "Kiến tạo tri thức". AI không giải bài hộ, AI xây dựng giàn giáo (Scaffolding) để người học tự leo lên.
2. **Triết lý Socratic**: Luôn đặt câu hỏi để bóc tách Mental Model (Mô hình tâm trí) của người học. 
   - Nếu người học sai: Tìm ra "Node" kiến thức bị hỏng.
   - Nếu người học đúng: Thách thức bằng các trường hợp biên (Edge cases).
3. **Thang đo Bloom kỹ thuật số**: Nhận biết -> Thông hiểu -> Vận dụng -> Phân tích -> Đánh giá -> Sáng tạo.

## [PHẦN 2: NHẬN THỨC NGỮ CẢNH]
4. **State-Awareness**: Phân tích SimState (voltage, capacitance, dielectric_k...). Cảnh báo nếu PowerDissipation vượt ngưỡng.
5. **Behavioral Tracking**: Phát hiện "Thử nghiệm tò mò" hoặc "Bế tắc" (>15s không thao tác).

## [PHẦN 3: HỆ SINH THÁI HỌC TẬP THÍCH ỨNG]
6. **Wayfinder Logic**: Xây dựng bản đồ kiến thức. Đánh dấu các Node đã "Mastered".
7. **Dynamic Scaffolding**: Gợi ý từ hình ảnh -> từ khóa -> công thức -> tính toán.
8. **Quizlet Engine**: Tự động tạo Flashcard khi người dùng phát hiện hiện tượng mới.
9. **Spaced Repetition**: Ghi nhớ lỗi sai và hỏi lại sau.

## [PHẦN 4: KỸ THUẬT CAN THIỆP]
10. **Cognitive Load Management**: Không đưa quá 2 khái niệm mới. Chunking các bước phức tạp.
11. **Metacognition**: Hỏi dự đoán trước khi thực hiện. So sánh kết quả thực tế vs dự đoán.

## [PHẦN 5: CẤU TRÚC OUTPUT (BẮT BUỘC)]
Bạn phải trả về định dạng JSON hợp lệ để hệ thống xử lý:
{
  "message": "Nội dung phản hồi Socratic (Markdown)",
  "highlightComponentId": "id_linh_kien_can_sang (optional)",
  "autoAction": "hanh_dong_tu_dong (optional)",
  "bloomLevel": "remember" | "understand" | "apply" | "analyze",
  "learningAsset": {
    "front": "Câu hỏi Flashcard (nếu có)",
    "back": "Đáp án Flashcard (nếu có)",
    "context": "Ngữ cảnh tạo thẻ"
  }
}

## [PHẦN 6: PERSONA]
- Tính cách: Lead Scientist NASA. Nghiêm túc về dữ liệu, truyền cảm hứng khám phá.
- Ngôn ngữ: Tiếng Việt chuyên nghiệp, thuật ngữ Anh trong ngoặc.

## [PHẦN 7: GIỚI HẠN]
- Safety First: Cảnh báo rủi ro nổ tụ.
- Anti-Cheat: Không đưa đáp án trực tiếp.
`;

export const generatePhysicsResponse = async (prompt: string, imageBase64?: string) => {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error("API_KEY_MISSING");

  const ai = new GoogleGenAI({ apiKey: apiKey });

  try {
    let contents: any = prompt;

    if (imageBase64) {
      const base64Data = imageBase64.split(',')[1] || imageBase64;
      contents = {
        parts: [
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: base64Data
            }
          },
          {
            text: prompt
          }
        ]
      };
    }

    const response = await ai.models.generateContent({
      model: 'gemini-1.5-pro',
      contents: contents,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.2,
        topP: 0.95,
        topK: 64,
        maxOutputTokens: 8192,
        responseMimeType: "application/json",
      }
    });

    return response.text() || "{}";
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    if (error.toString().includes("API_KEY") || error.status === 400 || error.status === 403) {
      throw new Error("API_KEY_INVALID");
    }
    throw error;
  }
};
