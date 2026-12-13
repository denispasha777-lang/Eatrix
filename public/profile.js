const PROFILE_KEY = "eatrix-profile-v1";
const form = document.querySelector("#profile-form");

function loadProfile() {
  let profile = {};

  try {
    profile = JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}");
  } catch {
    localStorage.removeItem(PROFILE_KEY);
  }

  for (const [key, value] of Object.entries(profile)) {
    if (Array.isArray(value)) {
      document.querySelectorAll(`[name="${key}"]`).forEach(input => {
        input.checked = value.includes(input.value);
      });
    } else if (form.elements[key]) {
      form.elements[key].value = value;
    }
  }
}

form.addEventListener("submit", event => {
  event.preventDefault();

  const profile = {
    allergies: [...document.querySelectorAll('[name="allergies"]:checked')]
      .map(input => input.value),
    diets: [...document.querySelectorAll('[name="diets"]:checked')]
      .map(input => input.value),
    goals: [...document.querySelectorAll('[name="goals"]:checked')]
      .map(input => input.value),
    conditions: [...document.querySelectorAll('[name="conditions"]:checked')]
      .map(input => input.value),
    otherAllergies: form.elements.otherAllergies.value.trim(),
    notes: form.elements.notes.value.trim()
  };

  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  document.querySelector("#save-status").textContent =
    "Профиль сохранён в этом браузере.";
});

document.querySelector("#clear-profile").addEventListener("click", () => {
  if (!confirm("Удалить сохранённые настройки профиля?")) return;

  localStorage.removeItem(PROFILE_KEY);
  form.reset();

  document.querySelector("#save-status").textContent =
    "Настройки сброшены.";
});

loadProfile();