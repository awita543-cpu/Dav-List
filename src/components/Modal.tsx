"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

type ModalProps = { open: boolean; onClose: () => void; label: string; wide?: boolean; children: ReactNode };

const EXIT_MS = 220;

export function Modal({ open, onClose, label, wide, children }: ModalProps) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) {
      setMounted(true);
      let inner = 0;
      const outer = requestAnimationFrame(() => {
        inner = requestAnimationFrame(() => setVisible(true));
      });
      return () => {
        cancelAnimationFrame(outer);
        cancelAnimationFrame(inner);
      };
    }
    setVisible(false);
    const timer = setTimeout(() => setMounted(false), EXIT_MS);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!mounted) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [mounted, onClose]);

  useEffect(() => {
    if (visible) closeButton.current?.focus();
  }, [visible]);

  if (!mounted) return null;

  return createPortal(
    <div
      className={`modal-backdrop${visible ? " on" : ""}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={`modal-card${wide ? " wide" : ""}`} role="dialog" aria-modal="true" aria-label={label}>
        <button ref={closeButton} type="button" className="modal-close" aria-label="Cerrar" onClick={onClose}>
          ✕
        </button>
        <div className="modal-scroll">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
