import { GoogleGenAI, Type, Schema } from "@google/genai";
import dotenv from "dotenv";
import { DuplicateCheckResult, ExtractedTask } from "../types";

dotenv.config();

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  throw new Error("Falta la variable de entorno requerida: GEMINI_API_KEY");
}

const ai = new GoogleGenAI({ apiKey });
const MODEL_NAME = "gemini-3.1-flash-lite";

const extractTasksSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    tareas: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          titulo: {
            type: Type.STRING,
            description: "Título conciso y accionable de la tarea",
          },
          descripcion: {
            type: Type.STRING,
            description: "Contexto técnico o detalles extraídos del hilo",
          },
          prioridad: {
            type: Type.STRING,
            enum: ["LOW", "MEDIUM", "HIGH"],
            description: "Prioridad inferida según urgencia",
          },
        },
        required: ["titulo", "descripcion", "prioridad"],
      },
    },
  },
  required: ["tareas"],
};

const duplicateCheckSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    es_duplicado: {
      type: Type.BOOLEAN,
      description: "true si la similitud semántica o funcional es >= 70%",
    },
    similitud: {
      type: Type.NUMBER,
      description: "Porcentaje de similitud de 0 a 100",
    },
    ticket_relacionado_id: {
      type: Type.STRING,
      nullable: true,
      description: "ID del ticket activo más similar, o null si no aplica",
    },
    notebook_relacionado: {
      type: Type.STRING,
      nullable: true,
      description:
        "Título del Notebook relacionado si existe contexto técnico relevante, o null",
    },
    razon: {
      type: Type.STRING,
      description:
        "Explicación breve en español de por qué es duplicado o relacionado",
    },
  },
  required: [
    "es_duplicado",
    "similitud",
    "ticket_relacionado_id",
    "notebook_relacionado",
    "razon",
  ],
};

/**
 * Extrae tareas accionables desde texto crudo de reuniones o chats usando Structured Outputs.
 */
export async function extractTasksFromText(
  rawText: string,
): Promise<ExtractedTask[]> {
  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Analiza la siguiente minuta de reunión o hilo de chat de desarrollo y extrae las tareas técnicas accionables. Responde en español.\n\nTexto:\n${rawText}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: extractTasksSchema,
        temperature: 0.2,
      },
    });

    const parsed = JSON.parse(response.text ?? '{"tareas":[]}') as {
      tareas: ExtractedTask[];
    };
    return parsed.tareas ?? [];
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Error desconocido en Gemini";
    throw new Error(`Fallo al extraer tareas con IA: ${message}`);
  }
}

/**
 * Evalúa si un ticket candidato duplica tareas activas o se relaciona con Notebooks del workspace.
 */
export async function checkDuplicateTicket(
  candidate: { titulo: string; descripcion: string },
  activeTickets: Array<{
    id: string;
    titulo: string;
    estado: string;
    asignado: string | null;
  }>,
  notebooks: Array<{ titulo: string; resumen: string }>,
): Promise<DuplicateCheckResult> {
  try {
    const prompt = `Eres un validador anti-duplicidad para un equipo de desarrollo.
Compara el TICKET CANDIDATO contra los TICKETS ACTIVOS (TODO / IN_PROGRESS) y los NOTEBOOKS del workspace.
Si el ticket candidato aborda el mismo objetivo o funcionalidad que un ticket activo (similitud >= 70%), marca es_duplicado = true, indica el ticket_relacionado_id y menciona el notebook_relacionado si aplica.

TICKET CANDIDATO:
${JSON.stringify(candidate)}

TICKETS ACTIVOS:
${JSON.stringify(activeTickets)}

NOTEBOOKS:
${JSON.stringify(notebooks)}`;

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: duplicateCheckSchema,
        temperature: 0.1,
      },
    });

    const result = JSON.parse(response.text ?? "{}") as DuplicateCheckResult;
    return {
      es_duplicado: Boolean(result.es_duplicado) && result.similitud >= 70,
      similitud: Number(result.similitud ?? 0),
      ticket_relacionado_id: result.ticket_relacionado_id ?? null,
      notebook_relacionado: result.notebook_relacionado ?? null,
      razon: result.razon ?? "Sin coincidencias relevantes.",
    };
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Error desconocido en Gemini";
    throw new Error(`Fallo al validar duplicidad con IA: ${message}`);
  }
}

/**
 * Genera un resumen técnico conciso (1-2 líneas) para un Notebook actualizado.
 */
export async function generateNotebookSummary(
  title: string,
  content: string,
): Promise<string> {
  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Resume en máximo 2 líneas en español la decisión técnica o contenido clave del siguiente Notebook titulado "${title}":\n\n${content}`,
      config: { temperature: 0.2 },
    });
    return (response.text ?? "").trim();
  } catch {
    return content.slice(0, 140).replace(/\n+/g, " ").trim();
  }
}
