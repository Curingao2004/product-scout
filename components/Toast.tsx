"use client";

import { useEffect } from "react";

export type ToastEstado = {
  texto: string;
  tipo?: "ok" | "error";
} | null;

export default function Toast({
  toast,
  onCerrar,
  ms = 4200,
}: {
  toast: ToastEstado;
  onCerrar: () => void;
  ms?: number;
}) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onCerrar, ms);
    return () => window.clearTimeout(timer);
  }, [toast, onCerrar, ms]);

  if (!toast) return null;

  return (
    <div
      className={`toast toast-${toast.tipo === "error" ? "error" : "ok"}`}
      role={toast.tipo === "error" ? "alert" : "status"}
      aria-live="polite"
    >
      <p>{toast.texto}</p>
      <button type="button" className="toast-cerrar" onClick={onCerrar} aria-label="Cerrar">
        ×
      </button>
    </div>
  );
}
