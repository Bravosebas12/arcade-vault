"use client";

import { useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import type { PadButton } from "@/features/arcade/model/arcade-game";

/** Look of the gamepad, following the game skin: classic → `.gp` (cyan), neon → `.gp-vapor` (magenta), retro → `.gp-phosphor` (green, documented addition). */
export type GamepadTheme = "classic" | "neon" | "retro";

const THEME_CLASS: Record<GamepadTheme, string> = { classic: "", neon: " gp-vapor", retro: " gp-phosphor" };

/** Generic accessible names; each game passes its own (e.g. "Saltar"). */
const DEFAULT_LABELS: Record<PadButton, string> = {
  up: "Arriba",
  down: "Abajo",
  left: "Izquierda",
  right: "Derecha",
  a: "Botón A",
  b: "Botón B",
  start: "Pausa",
  select: "Cambiar colores",
};

export type GamepadProps = {
  /** Called once per press (`pointerdown`, or Enter/Space on a focused button); never for disabled buttons. */
  onPress: (button: PadButton) => void;
  /** Buttons without a function: dimmed, `aria-disabled`, never call onPress. */
  disabled?: readonly PadButton[];
  /** Default "classic". */
  theme?: GamepadTheme;
  /** Game title in the top strip: "ARCADE VAULT ◆ <brand>". */
  brand?: string;
  /** Keyboard reminder under the gamepad (`.gp-legend`). */
  legend?: ReactNode;
  /** Accessible names per button (defaults to generic Spanish names). */
  labels?: Partial<Record<PadButton, string>>;
  /**
   * Compact layout on narrow portrait screens (≤ 620px): hides the top and bottom strips, the
   * column labels, the START/SELECT row and the legend (CSS in globals.css, `.av-gamepad.is-compact`).
   */
  compact?: boolean;
  /**
   * Optional: called synchronously inside the user gesture of every press (`pointerdown` and
   * `pointerup`, also on disabled buttons, and keyboard activation), e.g. to create or resume a
   * WebAudio context, which iOS Safari only allows inside a gesture handler.
   */
  onGesture?: () => void;
  /**
   * Optional (SPEC 11): called when a held button is released (pointerup, pointercancel,
   * lostpointercapture). It may be called more than once per press (pointerup is followed by
   * lostpointercapture), so the consumer must be idempotent. Never for disabled buttons. Keyboard
   * activation (Enter/Space on a focused button) is a press without a hold: onPress is followed
   * right away by onRelease, so the button never stays held.
   */
  onRelease?: (button: PadButton) => void;
};

const ARROW_PATHS: Record<"up" | "down" | "left" | "right", string> = {
  up: "M12 5 L20 17 H4 Z",
  down: "M12 19 L4 7 H20 Z",
  left: "M5 12 L17 4 V20 Z",
  right: "M19 12 L7 20 V4 Z",
};

/**
 * Virtual gamepad under the CRT (SPEC 10), with the prototype GAMEPAD classes ported in
 * globals.css. UI only: it reports presses and each game decides what they do.
 */
export function Gamepad({ onPress, disabled = [], theme = "classic", brand, legend, labels, compact = false, onGesture, onRelease }: GamepadProps) {
  // Buttons currently held (multi-touch: one entry per finger's button).
  const [held, setHeld] = useState<ReadonlySet<PadButton>>(() => new Set());

  // onRelease is called from the handlers, never inside the setHeld updater (which React may run
  // twice in strict mode). Disabled buttons are never held, so they never report a release.
  const release = (button: PadButton) => {
    if (!disabled.includes(button)) onRelease?.(button);
    setHeld((prev) => {
      if (!prev.has(button)) return prev;
      const next = new Set(prev);
      next.delete(button);
      return next;
    });
  };

  const buttonProps = (button: PadButton) => {
    const isDisabled = disabled.includes(button);
    return {
      type: "button" as const,
      "aria-label": labels?.[button] ?? DEFAULT_LABELS[button],
      "aria-disabled": isDisabled || undefined,
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
        // No zoom, scroll, text selection, focus or click delay; the press fires right away.
        e.preventDefault();
        onGesture?.();
        if (isDisabled || (e.pointerType === "mouse" && e.button !== 0)) return;
        // Capture so pointerup arrives here even if the finger slides off the button.
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Some browsers refuse capture for synthetic pointers; release still works.
        }
        setHeld((prev) => (prev.has(button) ? prev : new Set(prev).add(button)));
        onPress(button);
      },
      onPointerUp: () => {
        onGesture?.();
        release(button);
      },
      onPointerCancel: () => release(button),
      onLostPointerCapture: () => release(button),
      // Keyboard activation (Enter/Space on a focused button) only: pointer presses already fired.
      onClick: (e: MouseEvent<HTMLButtonElement>) => {
        if (e.detail !== 0) return;
        onGesture?.();
        if (isDisabled) return;
        onPress(button);
        onRelease?.(button);
      },
      onContextMenu: (e: MouseEvent<HTMLButtonElement>) => e.preventDefault(),
    };
  };

  const cls = (base: string, button: PadButton) => base + (held.has(button) ? " on" : "") + (disabled.includes(button) ? " is-disabled" : "");

  const arrow = (dir: "up" | "down" | "left" | "right") => (
    <button className={cls(`dp dp-${dir}`, dir)} {...buttonProps(dir)}>
      <svg className="dp-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d={ARROW_PATHS[dir]} fill="currentColor" />
      </svg>
    </button>
  );

  return (
    <div className={"av-gamepad" + (compact ? " is-compact" : "")}>
      <div className={"gp" + THEME_CLASS[theme]} role="group" aria-label="Mando">
        <div className="gp-top">
          <div className="gp-leds" aria-hidden="true">
            <span className="gp-led g"></span>
            <span className="gp-led y"></span>
            <span className="gp-led m"></span>
          </div>
          <div className="gp-brand pixel">
            ARCADE VAULT
            {brand && (
              <>
                <span className="diamond" aria-hidden="true">◆</span>
                {brand}
              </>
            )}
          </div>
        </div>

        <div className="gp-body">
          <div className="gp-col gp-col-left">
            <div className="gp-col-label pixel" aria-hidden="true">CRUCETA</div>
            <div className="gp-dpad">
              {arrow("up")}
              {arrow("left")}
              {arrow("right")}
              {arrow("down")}
              <div className="dp-hub" aria-hidden="true"><div className="dp-hub-gem"></div></div>
            </div>
          </div>

          <div className="gp-col gp-col-mid">
            <div className="gp-mid-frame">
              <button className={cls("gp-pill", "select")} {...buttonProps("select")}>
                <span className="pill-dot" aria-hidden="true"></span>SELECT
              </button>
              <button className={cls("gp-pill primary", "start")} {...buttonProps("start")}>
                <span className="pill-dot start" aria-hidden="true"></span>START
              </button>
            </div>
          </div>

          <div className="gp-col gp-col-right">
            <div className="gp-col-label pixel" aria-hidden="true">ACCIÓN</div>
            <div className="gp-actions">
              <button className={cls("ab b", "b")} {...buttonProps("b")}>
                <span className="ab-ring" aria-hidden="true"></span>
                <span className="ab-letter pixel" aria-hidden="true">B</span>
              </button>
              <button className={cls("ab a", "a")} {...buttonProps("a")}>
                <span className="ab-ring" aria-hidden="true"></span>
                <span className="ab-letter pixel" aria-hidden="true">A</span>
              </button>
            </div>
          </div>
        </div>

        <div className="gp-bottom" aria-hidden="true">
          <span className="rivet"></span>
          <span className="gp-sn pixel">AV-83 · MANDO VIRTUAL</span>
          <span className="rivet"></span>
        </div>
      </div>
      {legend && <div className="gp-legend mono">{legend}</div>}
    </div>
  );
}
