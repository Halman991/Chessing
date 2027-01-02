import type { Board, Color, Move, Position } from "../core/types";

export type ChessingEvent =
  | { type: "game.start"; board: Board; turn: Color }
  | { type: "move.before"; board: Board; move: Move; turn: Color }
  | { type: "move.after"; board: Board; move: Move; turn: Color }
  | { type: "game.end"; result: "white" | "black" | "draw" };

export type ExtensionPermission = "read:board" | "read:clock" | "ui:panel" | "ui:notification";

export interface ChessingExtensionContext {
  readonly apiVersion: "0.3";
  readonly permissions: readonly ExtensionPermission[];
  getPiece(position: Position): Readonly<{ color: Color; type: string }> | null;
  getTurn(): Color;
  on(event: ChessingEvent["type"], listener: (event: ChessingEvent) => void): () => void;
  notify(message: string): void;
  registerPanel(panel: { id: string; title: string; renderText: () => string }): void;
}

/**
 * Contract for the 0.3 extension host. Extensions receive only explicitly
 * granted capabilities. There is deliberately no filesystem, network, DOM,
 * eval, or arbitrary JavaScript access in this interface.
 *
 * The DawgScript interpreter/VM is a separate integration point. Do not execute
 * .ds source as JavaScript or use eval as a substitute for that runtime.
 */
export const extensionApiVersion = "0.3" as const;
