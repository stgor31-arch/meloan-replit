const COPY_ERROR = "Не удалось скопировать";

function copyWithTextarea(value: string): void {
  const previouslyFocused = document.activeElement instanceof HTMLElement
    ? document.activeElement
    : null;
  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.readOnly = true;
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);

  try {
    textarea.focus();
    textarea.select();
    if (typeof document.execCommand !== "function" || !document.execCommand("copy")) {
      throw new Error(COPY_ERROR);
    }
  } finally {
    textarea.remove();
    previouslyFocused?.focus();
  }
}

export async function copyText(value: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return;
    } catch {
      // Older browsers and restricted contexts can still support execCommand.
    }
  }

  copyWithTextarea(value);
}
