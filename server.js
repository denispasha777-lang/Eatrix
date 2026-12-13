import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const PORT = process.env.PORT || 3000;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(express.json({ limit: "12mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.post("/api/analyze", async (req, res) => {
  try {
    const { image, profile, question } = req.body || {};

    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({
        error: "API-ключ не настроен. Добавьте OPENAI_API_KEY в файл .env."
      });
    }

    if (
      typeof image !== "string" ||
      !/^data:image\/(jpeg|png|webp);base64,/i.test(image)
    ) {
      return res.status(400).json({
        error: "Добавьте фото в формате JPEG, PNG или WebP."
      });
    }

    if (image.length > 10_000_000) {
      return res.status(413).json({
        error: "Фото слишком большое. Выберите изображение поменьше."
      });
    }

    const userProfile =
      profile && typeof profile === "object" ? profile : {};

    const instructions = `
Ты — помощник по осознанному питанию. Проанализируй фотографию этикетки и ответь на вопрос пользователя.

ПРОФИЛЬ ПОЛЬЗОВАТЕЛЯ:
${JSON.stringify(userProfile, null, 2)}

ПРАВИЛА АНАЛИЗА:
- Считывай с фото только то, что действительно видно. Не выдумывай ингредиенты.
- Если фотография размыта, бликует или текст обрезан, скажи об этом и попроси более чёткое фото.
- Учитывай индивидуальные предпочтения, цели, аллергии и отмеченные медицинские особенности.
- Не ставь диагнозы, не назначай лечение и не называй продукт безусловно полезным или вредным.
- При возможном совпадении с аллергией предупреди пользователя. Фото может не показывать предупреждения о следах аллергенов.
- Не обещай, что продукт безопасен. При аллергии попроси проверить полную маркировку и информацию производителя.
- Учитывай, что слово «эко», «фитнес» или другая надпись на упаковке сама по себе не доказывает полезность продукта.
- Не делай выводы о количестве сахара, соли, жиров или калорий, если эти данные не видны.
- Оценивай продукт с учётом профиля пользователя, но объясняй ограничения такого сравнения.

E-ДОБАВКИ:
- Обращай внимание на коды пищевых добавок, например E-104, E104 или Е 104.
- Если код и название удалось определить надёжно, объясни название и функцию добавки простыми словами.
- Например: E-104 — хинолиновый жёлтый, синтетический пищевой краситель.
- E-код — идентификатор добавки, а не самостоятельная шкала опасности. Не называй добавку вредной только из-за наличия кода.
- Разрешённость и ограничения могут различаться в зависимости от страны и категории продукта. Не делай неподтверждённых заявлений о законодательстве.
- Если код прочитан неуверенно, прямо скажи об этом и не угадывай.
- Не утверждай, что добавка «химическая» или опасная без конкретного основания.

ЦВЕТОВОЙ ВЕРДИКТ:
Начни ответ строго с одной строки:
VERDICT: GREEN
или
VERDICT: YELLOW
или
VERDICT: RED

GREEN — по видимому составу явного конфликта с указанными предпочтениями не замечено.
YELLOW — стоит перепроверить состав, порцию или дополнительные сведения.
RED — обнаружено возможное совпадение с отмеченной аллергией или ограничением.

После строки с вердиктом кратко напиши:
1. Что удалось прочитать на этикетке.
2. Какие ингредиенты или E-добавки стоит отметить и что они означают.
3. Как продукт соотносится с профилем пользователя.
4. Какой следующий шаг разумен.

Заверши краткой фразой: это информационная подсказка, а не медицинская рекомендация.

Вопрос пользователя:
${String(question || "Оцени состав продукта по фото.").slice(0, 1200)}
`.trim();

    const apiResponse = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
        max_output_tokens: 800,
        input: [
          {
            role: "user",
            content: [
              { type: "input_text", text: instructions },
              { type: "input_image", image_url: image, detail: "high" }
            ]
          }
        ]
      })
    });

    const data = await apiResponse.json();

    if (!apiResponse.ok) {
      console.error("AI API error:", data);
      return res.status(apiResponse.status).json({
        error: data?.error?.message || "ИИ-сервис не смог выполнить анализ."
      });
    }

    const answer =
      data.output
        ?.flatMap(item => item.content || [])
        .filter(item => item.type === "output_text")
        .map(item => item.text)
        .join("\n") ||
      data.output_text ||
      "";

    if (!answer) {
      return res.status(502).json({
        error: "ИИ не вернул ответ. Попробуйте ещё раз."
      });
    }

    res.json({ answer });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Ошибка сервера или подключения к ИИ-сервису."
    });
  }
});

app.listen(PORT, () => {
  console.log(`Eatrix запущен: http://localhost:${PORT}`);
});