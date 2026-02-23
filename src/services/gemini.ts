import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface GenerationRequest {
  type: 'character' | 'state' | 'world' | 'chapter';
  context: string;
}

export const generateNames = async (context: string, type: 'character' | 'state') => {
  const model = "gemini-3-flash-preview";
  const prompt = `Based on the following cultural and historical context, generate 5 unique and fitting names for a ${type}. 
  Context: ${context}
  
  Provide the names and a brief 1-sentence explanation for why each name fits the context.`;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            reason: { type: Type.STRING }
          },
          required: ["name", "reason"]
        }
      }
    }
  });

  return JSON.parse(response.text || "[]");
};

export const generateContent = async (prompt: string, systemInstruction: string) => {
  const model = "gemini-3-flash-preview";
  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      systemInstruction,
    }
  });
  return response.text;
};

export const botChat = async (message: string) => {
  const model = "gemini-3-flash-preview";
  const chat = ai.chats.create({
    model,
    config: {
      systemInstruction: "You are 'ForgeBot', a specialized AI assistant for writers. You help with world-building, character design, and plot development. You are concise, creative, and speak in a helpful, slightly technical tone like a Discord bot. You can generate names, descriptions, and lore. You have access to Google Search to provide real-world cultural, historical, or scientific data to ground your suggestions.",
      tools: [{ googleSearch: {} }],
    },
  });

  const response = await chat.sendMessage({ message });
  
  const urls = response.candidates?.[0]?.groundingMetadata?.groundingChunks
    ?.map(chunk => chunk.web?.uri)
    .filter((uri): uri is string => !!uri) || [];

  return {
    text: response.text || "",
    urls
  };
};
