import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || "gemini-3.5-flash";

export interface GeminiResult {
  title: string;
  description: string;
  hashtags: string[];
}

export async function generateSummary(instructions: string, name?: string, description?: string): Promise<GeminiResult> {
  const isInvalidKey = !apiKey || apiKey.trim() === "" || apiKey === "사용자의_GEMINI_API_KEY";
  if (isInvalidKey) {
    console.warn("GEMINI_API_KEY is missing or invalid. Returning mock summary.");
    return {
      title: name || "[MOCK] 에이전트 디자이너 프로젝트",
      description: description || "유효한 GEMINI_API_KEY가 입력되지 않아 모의 요약본이 제공됩니다. (실제 요약을 보시려면 .env 파일에 올바른 API 키를 설정해 주세요.)",
      hashtags: ["#GeminiEnterprise", "#AgentDesigner", "#Gemini"]
    };
  }

  const ai = new GoogleGenAI({ apiKey });

  try {
    const promptContent = `Agent Designer Name: ${name || "미정"}
Agent Designer Description: ${description || "없음"}
Agent Designer instructions:
${instructions}`;

    const response = await ai.models.generateContent({
      model: model,
      contents: promptContent,
      config: {
        systemInstruction: `Based on the provided Agent Designer Name, Description, and Instructions, generate three things:
Project Title: The Agent Designer Name (if provided, use or polish it; otherwise generate a suitable title).
Project Description: A summary of the agent and its instructions, strictly within 200 Korean characters. (If Description is provided, polish it within 200 Korean characters).
Hashtags: Exactly 3 relevant hashtags, starting with '#' and separated by commas.
Please write the final output entirely in Korean.`,
      }
    });
    
    const text = response.text || (response as any).output_text || "";
    
    let title = "";
    let desc = "";
    let hashtags: string[] = [];

    const lines = text.split("\n");
    let currentField: 'title' | 'description' | 'hashtags' | null = null;

    const titleRegex = /^(?:\*\*|\*|#)?\s*(?:project\s+title|프로젝트\s*제목)\s*(?:\*\*|\*|:)*\s*(.*)/i;
    const descRegex = /^(?:\*\*|\*|#)?\s*(?:project\s+description|프로젝트\s*설명)\s*(?:\*\*|\*|:)*\s*(.*)/i;
    const hashtagRegex = /^(?:\*\*|\*|#)?\s*(?:hashtags|해시태그)\s*(?:\*\*|\*|:)*\s*(.*)/i;

    for (let line of lines) {
      const cleanLine = line.trim();
      const matchTitle = cleanLine.match(titleRegex);
      const matchDesc = cleanLine.match(descRegex);
      const matchTags = cleanLine.match(hashtagRegex);

      if (matchTitle) {
        currentField = 'title';
        title = matchTitle[1].trim();
      } else if (matchDesc) {
        currentField = 'description';
        desc = matchDesc[1].trim();
      } else if (matchTags) {
        currentField = 'hashtags';
        const rawTags = matchTags[1].trim();
        hashtags = rawTags.split(/[,]+/)
          .map((t: string) => t.trim())
          .filter((t: string) => t.length > 0)
          .map((t: string) => t.startsWith("#") ? t : `#${t}`);
      } else {
        if (currentField === 'title') {
          title += (title ? " " : "") + cleanLine;
        } else if (currentField === 'description') {
          desc += (desc ? "\n" : "") + cleanLine;
        } else if (currentField === 'hashtags') {
          const extraTags = cleanLine.split(/[,]+/)
            .map((t: string) => t.trim())
            .filter((t: string) => t.length > 0)
            .map((t: string) => (t.startsWith("#") ? t : `#${t}`));
          hashtags = [...hashtags, ...extraTags];
        }
      }
    }

    if (!title.trim()) {
      const fallbackTitleMatch = text.match(/(?:Project Title|프로젝트\s*제목):\s*(.*)/i);
      title = fallbackTitleMatch ? fallbackTitleMatch[1].trim() : (name || "에이전트 디자이너 프로젝트");
    }
    if (!desc.trim()) {
      const fallbackDescMatch = text.match(/(?:Project Description|프로젝트\s*설명):\s*([\s\S]*)/i);
      desc = fallbackDescMatch ? fallbackDescMatch[1].trim() : (description || text);
    }
    if (hashtags.length === 0) {
      const fallbackTagsMatch = text.match(/(?:Hashtags|해시태그):\s*(.*)/i);
      if (fallbackTagsMatch) {
        hashtags = fallbackTagsMatch[1].split(/[,]+/)
          .map((t: string) => t.trim())
          .filter((t: string) => t.length > 0)
          .map((t: string) => t.startsWith("#") ? t : `#${t}`);
      }
    }

    if (hashtags.length === 0) {
      hashtags = ["#GeminiEnterprise", "#AgentDesigner", "#Gemini"];
    }

    title = title.replace(/^\*\*|\*\*$/g, "").trim();
    desc = desc.replace(/^\*\*|\*\*$/g, "").trim();
    hashtags = hashtags.slice(0, 3);

    if (desc.length > 200) {
      desc = desc.slice(0, 197) + "...";
    }

    return { title: title || name || "에이전트 디자이너 프로젝트", description: desc || description || "", hashtags };
  } catch (error) {
    console.error("Gemini API Error details:", error);
    throw new Error("Gemini API 호출에 실패했습니다. 요약을 생성하는 중에 오류가 발생했습니다.");
  }
}

export interface EvaluationResult {
  score: number;
  reason: string;
}

export async function evaluateSubmission(
  title: string,
  description: string,
  imageParts: { inlineData: { data: string; mimeType: string } }[],
  instructions?: string
): Promise<EvaluationResult> {
  const isInvalidKey = !apiKey || apiKey.trim() === "" || apiKey === "사용자의_GEMINI_API_KEY";
  if (isInvalidKey) {
    console.warn("GEMINI_API_KEY is missing or invalid. Returning mock score.");
    return {
      score: 4.5,
      reason: "GEMINI_API_KEY가 없거나 유효하지 않아 모의 평가 점수를 반환합니다."
    };
  }

  const ai = new GoogleGenAI({ apiKey });

  try {
    const contents = [
      `Agent Designer Name: ${title}`,
      `Agent Designer Description: ${description}`,
      instructions ? `Agent Designer instructions: ${instructions}` : "",
      ...imageParts,
      `위 Agent Designer의 Name, Description, instructions, 그리고 첨부된 스크린샷 이미지를 바탕으로 다음 4가지 기준에 따라 평가해 주세요.
1. 창의성 (Creativity)
2. 의도 부합성 (Prompt Alignment)
3. 사용자 경험 및 UI/UX (User Experience & UI/UX)
4. 의도 구현 (Implementation of Intent)

이 평가 항목들을 종합하여 0.0점에서 5.0점 사이의 최종 점수를 소수점 첫째 자리까지 산출해 주세요 (예: 4.7).
출력 형식은 반드시 JSON 형태여야 하며, 다음 구조를 따라야 합니다:
{
  "score": 4.5,
  "reason": "평가 사유를 한국어로 기술해 주세요."
}`
    ];

    const response = await ai.models.generateContent({
      model: model,
      contents: contents,
      config: {
        responseMimeType: "application/json",
      }
    });

    const text = response.text || (response as any).output_text || "";
    const result = JSON.parse(text);
    
    let score = typeof result.score === "number" ? result.score : parseFloat(result.score || "0.0");
    if (isNaN(score)) score = 0.0;
    
    return {
      score: Math.min(5.0, Math.max(0.0, score)),
      reason: result.reason || "이유 없음"
    };
  } catch (error) {
    console.error("Gemini Evaluation API Error:", error);
    return {
      score: 0.0,
      reason: "평가 중 에러 발생: " + (error as Error).message
    };
  }
}
