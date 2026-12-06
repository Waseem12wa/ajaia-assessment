export function toast(message: string, type: "info" | "error" = "info") {
  if (typeof window !== "undefined")
    window.dispatchEvent(new CustomEvent("app-toast", { detail: { message, type } }));
}
