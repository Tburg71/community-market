"use client";

import { useEffect, useRef } from "react";

import { focusFirstElement, trapTabKey } from "./focus-trap";

type Options = {
  open: boolean;
  onClose: () => void;
  /** When true, Escape does not call onClose. */
  closeDisabled?: boolean;
};

/**
 * Escape to close, focus trap, and restore focus when a modal closes.
 * Attach `panelRef` to the element with role="dialog".
 */
export function useModalA11y({ open, onClose, closeDisabled = false }: Options) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const closeDisabledRef = useRef(closeDisabled);
  closeDisabledRef.current = closeDisabled;
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (!open) {
      if (wasOpenRef.current) {
        previousFocusRef.current?.focus();
        wasOpenRef.current = false;
      }
      return;
    }

    const justOpened = !wasOpenRef.current;
    wasOpenRef.current = true;

    if (justOpened) {
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;

      const panel = panelRef.current;
      if (panel) {
        focusFirstElement(panel);
      }
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !closeDisabledRef.current) {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      const trapRoot = panelRef.current;
      if (trapRoot) {
        trapTabKey(event, trapRoot);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, closeDisabled]);

  return panelRef;
}