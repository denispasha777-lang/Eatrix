const PROFILE_KEY = "eatrix-profile-v1";
const HISTORY_KEY = "eatrix-history-v1";

const chatPage = document.querySelector("#chat-page");
const historyPage = document.querySelector("#history-page");
const messages = document.querySelector("#messages");
const questionInput = document.querySelector("#question");
const imageInput = document.querySelector("#image-input");
const previewBox = document.querySelector("#upload-preview");
const previewImage = document.querySelector("#preview-image");
const sendButton = document.querySelector("#send-button");

let selectedFile = null;

function readProfile() {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}");
  } catch {
    return {};
  }
}

function updateProfileChip() {
  const profile = readProfile();
  const configured = Object.values(profile).some(value =>
    Array.isArray(value) ? value.length > 0 : Boolean(value)
  );

  document.querySelector("#profile-chip-text").textContent =
    configured ? "Профиль настроен" : "Настроить профиль";
}

function getHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveHistory(entry) {
  const history = getHistory();

  history.unshift({
    ...entry,
    createdAt: new Date().toISOString()
  });

  // Сохраняем не более 100 последних разборов.
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 100)));
}

function renderHistory() {
  const list = document.querySelector("#history-list");
  list.replaceChildren();

  const history = getHistory();

  if (!history.length) {
    const empty = document.createElement("div");
    empty.className = "history-empty";
    empty.textContent =
      "Здесь появятся ваши разборы. Запросы сохраняются только в этом браузере; фотографии не сохраняются.";
    list.appendChild(empty);
    return;
  }

  for (const item of history) {
    const card = document.createElement("article");
    card.className = "history-item";

    const top = document.createElement("div");
    top.className = "history-item-top";

    const date = document.createElement("span");
    date.textContent = new Date(item.createdAt).toLocaleString("ru-RU");

    const verdict = document.createElement("span");
    verdict.textContent = item.verdict
      ? `Вердикт: ${item.verdict}`
      : "Разбор продукта";

    top.append(date, verdict);

    const question = document.createElement("p");
    question.textContent = `Ваш вопрос: ${item.question || "Оценить состав по фото"}`;

    const answer = document.createElement("p");
    answer.textContent = item.answer || "Ответ не сохранён.";

    card.append(top, question, answer);
    list.appendChild(card);
  }
}

function showPage() {
  const page = location.hash.replace("#", "") || "chat";
  const isHistory = page === "history";

  chatPage.classList.toggle("active", !isHistory);
  historyPage.classList.toggle("active", isHistory);

  document.querySelectorAll(".nav-link[data-page]").forEach(link => {
    link.classList.toggle("active", link.dataset.page === (isHistory ? "history" : "chat"));
  });

  document.querySelector("#page-title").textContent =
    isHistory ? "История запросов" : "Разбор продукта";

  document.querySelector("#top-eyebrow").textContent =
    isHistory ? "ВАШИ ПРЕДЫДУЩИЕ ПРОВЕРКИ" : "ПОМОЩНИК ПО СОСТАВУ";

  if (isHistory) renderHistory();
  updateProfileChip();
}

window.addEventListener("hashchange", showPage);

function addMessage(role, text, imageUrl = null, verdict = null) {
  const article = document.createElement("article");
  article.className = `message ${role === "user" ? "user-message" : "assistant-message"}`;

  if (role === "assistant") {
    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.textContent = "✳";
    article.appendChild(avatar);
  }

  const bubble = document.createElement("div");
  bubble.className = "bubble";

  if (imageUrl) {
    const img = document.createElement("img");
    img.className = "user-photo";
    img.src = imageUrl;
    img.alt = "Отправленное фото этикетки";
    bubble.appendChild(img);
  }

  if (verdict) {
    const label = document.createElement("span");
    label.className = `verdict-label ${verdict.toLowerCase()}`;
    label.textContent = verdict === "RED"
      ? "КРАСНЫЙ · ПРОВЕРЬТЕ"
      : verdict === "YELLOW"
        ? "ЖЁЛТЫЙ · ЕСТЬ ВОПРОСЫ"
        : "ЗЕЛЁНЫЙ · ЯВНЫХ СОВПАДЕНИЙ НЕТ";
    bubble.appendChild(label);
  }

  const paragraph = document.createElement("p");
  paragraph.textContent = text;
  bubble.appendChild(paragraph);

  article.appendChild(bubble);
  messages.appendChild(article);
  messages.scrollTop = messages.scrollHeight;
}

function showTyping() {
  const article = document.createElement("article");
  article.className = "message assistant-message";
  article.id = "typing-indicator";
  article.innerHTML =
    '<div class="message-avatar">✳</div><div class="bubble"><span class="typing"><i></i><i></i><i></i></span></div>';

  messages.appendChild(article);
  messages.scrollTop = messages.scrollHeight;
}

function removeTyping() {
  document.querySelector("#typing-indicator")?.remove();
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Не удалось прочитать изображение."));
    reader.readAsDataURL(file);
  });
}

document.querySelector("#attach-button").addEventListener("click", () => {
  imageInput.click();
});

imageInput.addEventListener("change", () => {
  const file = imageInput.files?.[0];
  if (!file) return;

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    alert("Выберите фото в формате JPEG, PNG или WebP.");
    imageInput.value = "";
    return;
  }

  if (file.size > 7 * 1024 * 1024) {
    alert("Размер фото должен быть меньше 7 МБ.");
    imageInput.value = "";
    return;
  }

  selectedFile = file;
  previewImage.src = URL.createObjectURL(file);
  document.querySelector("#file-name").textContent = file.name;
  previewBox.hidden = false;
});

function clearImage() {
  selectedFile = null;
  imageInput.value = "";
  previewImage.removeAttribute("src");
  previewBox.hidden = true;
}

document.querySelector("#remove-image").addEventListener("click", clearImage);

questionInput.addEventListener("input", () => {
  questionInput.style.height = "auto";
  questionInput.style.height = `${Math.min(questionInput.scrollHeight, 110)}px`;
});

document.querySelector("#chat-form").addEventListener("submit", async event => {
  event.preventDefault();

  if (!selectedFile) {
    questionInput.placeholder = "Сначала добавьте фото этикетки";
    return;
  }

  const question = questionInput.value.trim() || "Оцени состав продукта по фото.";
  const file = selectedFile;

  sendButton.disabled = true;

  try {
    const image = await fileToDataUrl(file);

    addMessage("user", question, image);
    questionInput.value = "";
    questionInput.style.height = "34px";
    clearImage();
    showTyping();

    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        image,
        profile: readProfile(),
        question
      })
    });

    const data = await response.json();
    removeTyping();

    if (!response.ok) {
      throw new Error(data.error || "Не удалось выполнить анализ.");
    }

    const match = data.answer.match(/VERDICT:\s*(GREEN|YELLOW|RED)/i);
    const verdict = match ? match[1].toUpperCase() : null;
    const answer = data.answer
      .replace(/^\s*VERDICT:\s*(GREEN|YELLOW|RED)\s*/i, "")
      .trim();

    addMessage("assistant", answer || data.answer, null, verdict);

    saveHistory({
      question,
      answer: answer || data.answer,
      verdict: verdict || "без цветовой отметки"
    });
  } catch (error) {
    removeTyping();

    const errorText = `Не удалось получить анализ: ${error.message}`;
    addMessage("assistant", errorText);

    saveHistory({
      question,
      answer: errorText,
      verdict: "ошибка"
    });
  } finally {
    sendButton.disabled = false;
    questionInput.focus();
  }
});

document.querySelector("#clear-chat").addEventListener("click", () => {
  messages.innerHTML = `
    <article class="message assistant-message">
      <div class="message-avatar">✳</div>
      <div class="bubble">
        <p>Чат очищен. Пришлите фото состава, и я помогу разобрать этикетку.</p>
        <p class="bubble-hint">Снимите список ингредиентов целиком, без бликов и размытия.</p>
      </div>
    </article>
  `;
});

document.querySelector("#clear-history").addEventListener("click", () => {
  if (!confirm("Удалить историю запросов из этого браузера?")) return;

  localStorage.removeItem(HISTORY_KEY);
  renderHistory();
});

updateProfileChip();
showPage();