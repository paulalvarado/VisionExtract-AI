import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { mountLibrary } from "./server/library";

dotenv.config();

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is not configured.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function cleanBase64(dataUrlOrBase64: string): { data: string; mimeType: string } {
  if (dataUrlOrBase64.startsWith("data:")) {
    const matches = dataUrlOrBase64.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
    if (matches) {
      return { mimeType: matches[1], data: matches[2] };
    }
  }
  return { mimeType: "image/png", data: dataUrlOrBase64 };
}

async function startServer() {
  const app = express();
  // The Dockerfile and docker-compose both set PORT; honour it.
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: "60mb" }));
  app.use(express.urlencoded({ extended: true, limit: "60mb" }));

  // API Routes
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", time: new Date().toISOString() });
  });

  // The library: books, documents, pages and the vector index behind the chat.
  mountLibrary(app, getGeminiClient);

  // 1. Auto-detect visual areas (tables, charts, images) using Gemini
  app.post("/api/auto-detect", async (req, res) => {
    try {
      const { imageBase64 } = req.body;
      if (!imageBase64) {
        return res.status(400).json({ error: "imageBase64 is required" });
      }

      const ai = getGeminiClient();
      const { data, mimeType } = cleanBase64(imageBase64);

      const prompt = `Analiza detalladamente esta página de documento y detecta todas las regiones visuales que correspondan a:
1. 'table': Tablas de datos, calendarios o matrices.
2. 'chart': Gráficos estadísticos (barras, líneas, pastel, diagramas de dispersión, etc.), organigramas o flujos.
3. 'image': Fotografías, ilustraciones, logotipos grandes, esquemas técnicos, infografías o mapas.

Devuelve las coordenadas normalizadas [ymin, xmin, ymax, xmax] en una escala de 0 a 1000 (donde 0 es el borde superior/izquierdo y 1000 es el borde inferior/derecho).
Asegúrate de encerrar la figura completa con su título y leyenda si los tiene. No detectes texto de párrafos normales.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.7-flash",
        contents: {
          parts: [
            {
              inlineData: {
                data,
                mimeType,
              },
            },
            {
              text: prompt,
            },
          ],
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            description: "Lista de elementos visuales detectados",
            items: {
              type: Type.OBJECT,
              properties: {
                type: {
                  type: Type.STRING,
                  description: "Tipo de elemento: 'table', 'chart' o 'image'",
                },
                label: {
                  type: Type.STRING,
                  description: "Breve descripción o título del elemento (ej: 'Tabla de ingresos trimestrales', 'Gráfico de barras de ventas')",
                },
                box_2d: {
                  type: Type.ARRAY,
                  description: "[ymin, xmin, ymax, xmax] en escala 0-1000",
                  items: {
                    type: Type.INTEGER,
                  },
                },
              },
              required: ["type", "label", "box_2d"],
            },
          },
        },
      });

      const text = response.text || "[]";
      let parsed = [];
      try {
        parsed = JSON.parse(text);
      } catch (e) {
        console.error("Error parsing JSON response from auto-detect:", text);
        parsed = [];
      }

      // Convert [ymin, xmin, ymax, xmax] 0-1000 scale to percentage { x, y, width, height } (0-100%)
      const suggestions = parsed.map((item: any, index: number) => {
        const [ymin, xmin, ymax, xmax] = item.box_2d || [0, 0, 0, 0];
        const x = Math.max(0, Math.min(100, (xmin / 1000) * 100));
        const y = Math.max(0, Math.min(100, (ymin / 1000) * 100));
        const width = Math.max(2, Math.min(100 - x, ((xmax - xmin) / 1000) * 100));
        const height = Math.max(2, Math.min(100 - y, ((ymax - ymin) / 1000) * 100));
        
        let type: "table" | "chart" | "image" = "image";
        if (item.type === "table" || item.type === "chart" || item.type === "image") {
          type = item.type;
        }

        return {
          id: `auto_${Date.now()}_${index}`,
          type,
          label: item.label || `${type.toUpperCase()} ${index + 1}`,
          box: {
            x: Number(x.toFixed(2)),
            y: Number(y.toFixed(2)),
            width: Number(width.toFixed(2)),
            height: Number(height.toFixed(2)),
          },
        };
      });

      res.json({ suggestions });
    } catch (error: any) {
      console.error("Auto-detect error:", error);
      res.status(500).json({ error: error.message || "Error en la detección automática" });
    }
  });

  // 2. Multimodal Markdown Extraction
  app.post("/api/extract-markdown", async (req, res) => {
    try {
      const { mainImageBase64, crops, pageNumber, customPrompt } = req.body;

      if (!mainImageBase64) {
        return res.status(400).json({ error: "mainImageBase64 is required" });
      }

      const ai = getGeminiClient();
      const mainImg = cleanBase64(mainImageBase64);

      // Assemble multimodal parts
      const parts: any[] = [];

      // Add main page image (redacted with blanked spaces and label tags)
      parts.push({
        text: `[IMAGEN PRINCIPAL DE LA PÁGINA ${pageNumber || 1}]:
Esta es la imagen completa de la página. En los lugares donde se han extraído recortes (tablas, gráficos, imágenes), se ha reemplazado el espacio por un área en blanco con la etiqueta identificadora del archivo (por ejemplo '[01_recorte.png]').`,
      });
      parts.push({
        inlineData: {
          data: mainImg.data,
          mimeType: mainImg.mimeType,
        },
      });

      // Add each crop image with its filename and type
      if (Array.isArray(crops) && crops.length > 0) {
        parts.push({
          text: `\n--- RECORTES ADJUNTOS EXTRAÍDOS DE LA PÁGINA (${crops.length} recortes) ---:`,
        });

        for (let i = 0; i < crops.length; i++) {
          const crop = crops[i];
          const cropImg = cleanBase64(crop.dataUrl || crop.imageBase64);
          parts.push({
            text: `\n[RECORTE ${i + 1} / NOMBRE DE ARCHIVO: "${crop.fileName}"]
Tipo indicado: ${crop.type || "desconocido"}
Descripción/Etiqueta: ${crop.label || "Sin etiqueta"}
Inserta el contenido procesado de este recorte en la posición exacta donde aparece "${crop.fileName}" en la página principal.`,
          });
          parts.push({
            inlineData: {
              data: cropImg.data,
              mimeType: cropImg.mimeType,
            },
          });
        }
      }

      // Base prompt as requested by user
      const userPromptBase =
        customPrompt ||
        "Extrae la información de estas imágenes en formato Markdown. Se adjuntan los recortes para los espacios donde se deberá incluir el contenido de los mismos (esto puede ser una tabla, un gráfico o una imagen).";

      const systemRules = `
Eres un sistema experto en digitalización y transcripción de documentos complejos a Markdown de alta fidelidad.

INSTRUCCIONES CLAVE DE EXTRACCIÓN:
1. **Flujo y Posicionamiento**: Transcribe todo el texto de la página en Markdown estructurado (títulos '#', '##', párrafos, listas con viñetas o numeradas, notas al pie). Cuando llegues a la sección donde en la imagen principal aparece un marcador de recorte (como '01_recorte.png'), sustituye ese marcador por la extracción estructurada del recorte adjunto correspondiente.
2. **Tablas**: Si el recorte es una tabla, estructúrala usando sintaxis estándar de tablas de Markdown ('| Columna 1 | Columna 2 |'). Extrae y preserva todos los datos, encabezados, unidades de medida y notas o metadatos relevantes de la tabla.
3. **Gráficos y Diagramas**: 
   - Si el recorte contiene un gráfico (de barras, líneas, pastel, organigrama, flujo, etc.), intenta replicarlo fielmente utilizando sintaxis Mermaid (por ejemplo \`\`\`mermaid ... \`\`\`).
   - IMPORTANTE: Si el gráfico es demasiado complejo, denso, multidimensional o fotográfico para ser representado con precisión exacta en Mermaid, proporciona en su lugar una descripción textual altamente detallada y exhaustiva que incluya todos los datos numéricos, series, porcentajes, tendencias, ejes, leyendas y relaciones visuales del gráfico para asegurar que NO se pierda absolutamente nada de información.
4. **Imágenes / Figuras**: Para ilustraciones, mapas o fotos, incluye la referencia al recorte con pie de figura descriptivo: ej. '![01_recorte.png](01_recorte.png) *Descripción detallada de la figura...*'. Usa exactamente el nombre de archivo del recorte, sin rutas ni prefijos, tanto en la ruta como en el texto alternativo: el visor resuelve ese nombre contra el recorte real.
5. **Índices y tablas de contenido**: si la página contiene un índice, un sumario o una tabla de contenido, reprodúcelo como una lista anidada de Markdown con la jerarquía real del documento (nunca más de tres niveles).
   - Conserva la numeración propia del documento ('4.2.1') tal como aparece.
   - Nunca escribas puntos, guiones ni ningún carácter de relleno entre el título y su número de página: escribe el título y, tras un espacio, el número de página.
   - Escribe cada entrada en una sola línea y no repitas la misma entrada dos veces ni la partas en varias líneas para alinearla.
6. **Encabezados, pies y folios**: las bandas superior e inferior de la página pueden aparecer completamente en blanco porque ya se comprobó que son un encabezado o un pie que se repite en todo el documento. No las transcribas, no escribas marcadores por ellas y no las menciones.
7. **Formato**: Devuelve exclusivamente el contenido en formato Markdown limpio, bien estructurado y listo para ser almacenado en una base de datos centralizada de documentos.`;

      parts.push({
        text: `\n\n--- INSTRUCCIÓN DE LA CONSULTA ---\n${userPromptBase}\n\n${systemRules}`,
      });

      const response = await ai.models.generateContent({
        model: "gemini-3.7-flash",
        contents: {
          parts,
        },
      });

      const markdown = response.text || "";
      res.json({
        markdown,
        pageNumber: pageNumber || 1,
        cropsProcessed: crops ? crops.length : 0,
      });
    } catch (error: any) {
      console.error("Markdown extraction error:", error);
      res.status(500).json({ error: error.message || "Error al extraer Markdown con IA" });
    }
  });

  // Vite middleware setup
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`VisionExtract AI server running on http://localhost:${PORT}`);
  });
}

startServer();
