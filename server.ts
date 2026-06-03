import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route for parsing using Gemini API
  app.post("/api/parse", async (req, res) => {
    try {
      const { text } = req.body;
      if (!text || typeof text !== "string") {
        return res.status(400).json({ error: "Text field is required and must be a string." });
      }

      const key = process.env.GEMINI_API_KEY;
      if (!key) {
        throw new Error("GEMINI_API_KEY is not set in the environment.");
      }

      const ai = new GoogleGenAI({
        apiKey: key,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Please parse the following Indonesian checkout/shipping text into JSON containing an array of orders. 
We can have one or multiple orders in the input. Extract each order individually.
You must strictly follow the schema and extract information from the fields accurately without changing, correcting, or inventing any names, addresses, or product details.
Keep Indonesian spellings, typos, and abbreviations exactly as they are in the input. Do not translate or modify values.

Input text:
"""
${text}
"""`,
        config: {
          systemInstruction: `You are an accurate data entry assistant for Karya Semesta Grup in Indonesia. 
Your goal is to parse raw text orders into structured shipping JSON objects.
The input may contain multiple separate orders (e.g., delimited by "NO 1 PESANAN", "NO 2 Pemesanan", timestamps, or headers). Detect and split them, then output each of them as an element within the 'orders' array.

Instructions for each order object:
- Field 'nama': Extract the customer/receiver's name verbatim. Do not correct typos.
- Field 'no_wa': Extract telephone / WhatsApp number. Retain digits, spaces, hyphens, and "+" prefix. 
- Field 'kecamatan': Extract Subdistrict (Kecamatan name like 'Cibeunying Kaler'). Do not invent. Leave empty if completely missing.
- Field 'alamat_lengkap': Extract full complete address exactly as written.
- Field 'detail_pesanan': Extract details of physical products matching words like 'Produk' or line items verbatim with sizes/colors/quantity.
- Field 'platform': Detect platform. Look for letter codes like 'C' / 'C ' / ' C' or 'WA' for 'CTWA', 'F' for 'FACEBOOK', 'T' for 'TIKTOK' at the end of products. Defaults to 'CTWA'.
- Field 'total_pembayaran': Extract the exact total price to pay as integer number. Look for total, COD amount, tagihan, bayar, or nominal values.
- Field 'metode_pembayaran': Extract 'COD' or 'Transfer'. Look for 'transfer', 'tf', 'bank', 'cod', 'bayar di tempat', 'cash on delivery'. Defaults to 'COD'.
- Field 'address_data': Decompose the address details into structured Indonesian address format following fajar-dev/address-parsing-llm rules:
  * street: Road/Street name, normalized (e.g. "Jl." -> "Jalan", "Kec." -> "Kecamatan", etc.). 
  * rt / rw: isolated RT/RW codes or null.
  * village: Kelurahan/Desa name without prefix "Kelurahan" or "Desa".
  * district: Kecamatan name without "Kecamatan" prefix.
  * regency: Regency (Kota/Kabupaten) name without "Kota" or "Kabupaten" prefix (e.g. "Kota Medan" -> "Medan").
  * province: Standard official Indonesian province name (e.g. "Sumatra Utara" -> "Sumatera Utara", "Jakrta" -> "DKI Jakarta").
  * postalCode: digits only or null.
  * country: "Indonesia" default.

CRITICAL: Do not invent, alter, normalize, or translate names. Return exactly what was provided.`,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              orders: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    nama: { type: Type.STRING },
                    no_wa: { type: Type.STRING },
                    kecamatan: { type: Type.STRING },
                    alamat_lengkap: { type: Type.STRING },
                    detail_pesanan: { type: Type.STRING },
                    platform: { type: Type.STRING },
                    total_pembayaran: { type: Type.INTEGER },
                    metode_pembayaran: { type: Type.STRING },
                    address_data: {
                      type: Type.OBJECT,
                      properties: {
                        street: { type: Type.STRING, nullable: true },
                        rt: { type: Type.STRING, nullable: true },
                        rw: { type: Type.STRING, nullable: true },
                        village: { type: Type.STRING, nullable: true },
                        district: { type: Type.STRING, nullable: true },
                        regency: { type: Type.STRING, nullable: true },
                        province: { type: Type.STRING, nullable: true },
                        postalCode: { type: Type.INTEGER, nullable: true },
                        country: { type: Type.STRING },
                      },
                      required: ["street", "rt", "rw", "village", "district", "regency", "province", "postalCode", "country"]
                    }
                  },
                  required: ["nama", "no_wa", "kecamatan", "alamat_lengkap", "detail_pesanan", "platform", "total_pembayaran", "metode_pembayaran", "address_data"],
                }
              }
            },
            required: ["orders"],
          },
        },
      });

      const parsedText = response.text;
      if (!parsedText) {
        throw new Error("No response text from Gemini API");
      }

      const parsedJSON = JSON.parse(parsedText);
      res.json(parsedJSON);
    } catch (error: any) {
      console.error("Gemini Parse Error:", error);
      res.status(500).json({ error: error?.message || "Failed to parse text via Gemini API" });
    }
  });

  // fajar-dev/address-parsing-llm direct endpoint compatibility
  app.post("/parse", async (req, res) => {
    try {
      const { address } = req.body;
      if (!address || typeof address !== "string") {
        return res.status(400).json({ success: false, message: "address field is required and must be a string." });
      }

      const key = process.env.GEMINI_API_KEY;
      if (!key) {
        throw new Error("GEMINI_API_KEY is not set in the environment.");
      }

      const ai = new GoogleGenAI({
        apiKey: key,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `You are a system that extracts Indonesian address data into structured JSON.
The JSON must follow this structure:

{
  "street": null,
  "rt": null,
  "rw": null,
  "village": null,
  "district": null,
  "regency": null,
  "province": null,
  "postalCode": null,
  "country": "Indonesia"
}

Rules:
- If a piece of information is missing, set the value to null (not an empty string).
- Always return valid JSON only, with no extra explanation.
- Normalize abbreviations:
    "Jl." -> "Jalan"
    "Kec." -> "Kecamatan"
    "Kab." -> "Kabupaten"
    "Ps." -> "Pasar"
    and other common abbreviations.
- RT/RW must be extracted if available, otherwise set to null.
- Postal code must contain digits only.
- Field names must stay consistent in English, but reflect the Indonesian administrative structure.
- Normalize village names without the prefix "Kelurahan" or "Desa".
- For regency, remove the prefix "Kota" or "Kabupaten"; use only the core name (e.g., "Kota Medan" -> "Medan").
- Normalize province names to match official Indonesian provinces (e.g., "Sumatra Utara" -> "Sumatera Utara", "Jakrta" -> "DKI Jakarta").

Example Input:
"Jl. Sindoro No.17, Pusat Ps., Kec. Medan Kota, Kota Medan, Sumatra Utara 20211"

Example Output:
{
  "street": "Jalan Sindoro No.17",
  "rt": null,
  "rw": null,
  "village": "Pusat Pasar",
  "district": "Medan Kota",
  "regency": "Medan",
  "province": "Sumatera Utara",
  "postalCode": 20211,
  "country": "Indonesia"
}

Now extract the following address into JSON: "${address}"`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              street: { type: Type.STRING, nullable: true },
              rt: { type: Type.STRING, nullable: true },
              rw: { type: Type.STRING, nullable: true },
              village: { type: Type.STRING, nullable: true },
              district: { type: Type.STRING, nullable: true },
              regency: { type: Type.STRING, nullable: true },
              province: { type: Type.STRING, nullable: true },
              postalCode: { type: Type.INTEGER, nullable: true },
              country: { type: Type.STRING },
            },
            required: ["street", "rt", "rw", "village", "district", "regency", "province", "postalCode", "country"],
          }
        }
      });

      const parsedText = response.text;
      if (!parsedText) {
        throw new Error("No response text from Gemini API");
      }

      const parsedJSON = JSON.parse(parsedText);
      res.json({
        success: true,
        message: "Address parsed successfully",
        data: parsedJSON
      });
    } catch (error: any) {
      console.error("Address Parse Error:", error);
      res.status(500).json({ success: false, message: error?.message || "Failed to parse address via Gemini API" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
