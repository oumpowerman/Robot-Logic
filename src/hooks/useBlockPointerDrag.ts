import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { BlockType, CodeBlock } from '../types/game.ts';
import { soundEngine } from '../game/sound.ts';

export type BlockDragSource =
  | { kind: 'palette'; blockType: BlockType }
  | { kind: 'top'; blockId: string; block: CodeBlock; fromIndex: number }
  | {
      kind: 'loop-child';
      loopId: string;
      blockId: string;
      block: CodeBlock;
      fromChildIndex: number;
    };

export type BlockDropTarget =
  | { zone: 'main-track'; insertIndex: number }
  | { zone: 'loop-children'; loopId: string; insertIndex: number }
  | { zone: 'trash' };

export interface ActiveBlockDrag {
  source: BlockDragSource;
  pointerType: string;
  pointerX: number;
  pointerY: number;
  dropTarget: BlockDropTarget | null;
}

interface UseBlockPointerDragOptions {
  disabled: boolean;
  trackContainerRef: React.RefObject<HTMLDivElement | null>;
  onCommitDrop: (source: BlockDragSource, target: BlockDropTarget) => void;
}

const HOLD_DELAY_TOUCH_MS = 180;
const HOLD_DELAY_MOUSE_MS = 150;
const MOVE_CANCEL_PX = 8;

function getBlockTypeFromSource(source: BlockDragSource): BlockType {
  return source.kind === 'palette' ? source.blockType : source.block.type;
}

function getHoldingKey(source: BlockDragSource): string {
  if (source.kind === 'palette') return `palette:${source.blockType}`;
  return `block:${source.blockId}`;
}

export function useBlockPointerDrag({
  disabled,
  trackContainerRef,
  onCommitDrop,
}: UseBlockPointerDragOptions) {
  const [activeDrag, setActiveDrag] = useState<ActiveBlockDrag | null>(null);
  const [holdingKey, setHoldingKey] = useState<string | null>(null);

  const onCommitDropRef = useRef(onCommitDrop);
  onCommitDropRef.current = onCommitDrop;

  const activeDragRef = useRef<ActiveBlockDrag | null>(null);
  const suppressNextClickRef = useRef(false);

  const pendingRef = useRef<{
    source: BlockDragSource;
    pointerId: number;
    pointerType: string;
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
    timerId: number;
  } | null>(null);

  const autoScrollRafRef = useRef<number>(0);

  const computeDropTarget = useCallback(
    (x: number, y: number, source: BlockDragSource): BlockDropTarget | null => {
      // 1. Check trash drop bar (only when dragging an existing workspace block)
      if (source.kind !== 'palette') {
        const trashEl = document.querySelector<HTMLElement>('[data-drop-trash="true"]');
        if (trashEl) {
          const rect = trashEl.getBoundingClientRect();
          const pad = 12;
          if (
            x >= rect.left - pad &&
            x <= rect.right + pad &&
            y >= rect.top - pad &&
            y <= rect.bottom + pad
          ) {
            return { zone: 'trash' };
          }
        }
      }

      const draggedType = getBlockTypeFromSource(source);

      // 2. Check REPEAT loop drop zones (prevent nesting REPEAT inside REPEAT)
      if (draggedType !== 'REPEAT') {
        const loopEls = document.querySelectorAll<HTMLElement>('[data-drop-loop-id]');
        for (const loopEl of loopEls) {
          const loopId = loopEl.dataset.dropLoopId;
          if (!loopId) continue;
          if (source.kind === 'top' && source.blockId === loopId) continue;

          const rect = loopEl.getBoundingClientRect();
          if (x >= rect.left - 8 && x <= rect.right + 8 && y >= rect.top - 6 && y <= rect.bottom + 6) {
            const childEls = Array.from(
              loopEl.querySelectorAll<HTMLElement>(`[data-loop-child-of="${loopId}"]`)
            );
            let insertIndex = childEls.length;
            for (let i = 0; i < childEls.length; i++) {
              const cRect = childEls[i].getBoundingClientRect();
              const midY = cRect.top + cRect.height / 2;
              if (y < midY) {
                insertIndex = i;
                break;
              }
            }
            return { zone: 'loop-children', loopId, insertIndex };
          }
        }
      }

      // 3. Check main/Fn1 program track
      const trackEl =
        trackContainerRef.current ??
        document.querySelector<HTMLElement>('[data-drop-main-track="true"]');
      if (trackEl) {
        const rect = trackEl.getBoundingClientRect();
        const padX = 28;
        const padY = 24;
        if (
          x >= rect.left - padX &&
          x <= rect.right + padX &&
          y >= rect.top - padY &&
          y <= rect.bottom + padY
        ) {
          const topEls = Array.from(
            trackEl.querySelectorAll<HTMLElement>('[data-top-block-index]')
          );
          let insertIndex = topEls.length;
          for (let i = 0; i < topEls.length; i++) {
            const tRect = topEls[i].getBoundingClientRect();
            const midY = tRect.top + tRect.height / 2;
            if (y < midY) {
              insertIndex = i;
              break;
            }
          }
          return { zone: 'main-track', insertIndex };
        }
      }

      return null;
    },
    [trackContainerRef]
  );

  const stopAutoScroll = useCallback(() => {
    if (autoScrollRafRef.current) {
      window.cancelAnimationFrame(autoScrollRafRef.current);
      autoScrollRafRef.current = 0;
    }
  }, []);

  const clearPending = useCallback(() => {
    if (pendingRef.current) {
      window.clearTimeout(pendingRef.current.timerId);
      pendingRef.current = null;
    }
    setHoldingKey(null);
  }, []);

  const endActiveDrag = useCallback(
    (commit: boolean) => {
      const current = activeDragRef.current;
      stopAutoScroll();
      document.body.style.userSelect = '';

      if (current) {
        activeDragRef.current = null;
        setActiveDrag(null);
        // Prevent the trailing synthetic click after releasing a drag
        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 120);

        if (commit && current.dropTarget) {
          onCommitDropRef.current(current.source, current.dropTarget);
        }
      }
    },
    [stopAutoScroll]
  );

  const activateDrag = useCallback(
    (source: BlockDragSource, pointerType: string, x: number, y: number) => {
      clearPending();
      soundEngine.playClick();
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(14);
        } catch {
          // Ignore vibration permission failures
        }
      }
      document.body.style.userSelect = 'none';

      const next: ActiveBlockDrag = {
        source,
        pointerType,
        pointerX: x,
        pointerY: y,
        dropTarget: computeDropTarget(x, y, source),
      };
      activeDragRef.current = next;
      setActiveDrag(next);

      // Start edge auto-scroll loop for long programs
      const stepScroll = () => {
        const live = activeDragRef.current;
        if (!live) return;
        const track = trackContainerRef.current;
        if (track) {
          const rect = track.getBoundingClientRect();
          const edgeZone = 42;
          let scrollDelta = 0;
          if (live.pointerY < rect.top + edgeZone && live.pointerY > rect.top - 30) {
            scrollDelta = -6;
          } else if (live.pointerY > rect.bottom - edgeZone && live.pointerY < rect.bottom + 30) {
            scrollDelta = 6;
          }
          if (scrollDelta !== 0) {
            track.scrollTop += scrollDelta;
            const refreshedTarget = computeDropTarget(
              live.pointerX,
              live.pointerY,
              live.source
            );
            activeDragRef.current = { ...live, dropTarget: refreshedTarget };
            setActiveDrag(activeDragRef.current);
          }
        }
        autoScrollRafRef.current = window.requestAnimationFrame(stepScroll);
      };
      autoScrollRafRef.current = window.requestAnimationFrame(stepScroll);
    },
    [clearPending, computeDropTarget, trackContainerRef]
  );

  // Cancel cleanly if workspace becomes disabled (e.g., user hits Run)
  useEffect(() => {
    if (disabled) {
      clearPending();
      endActiveDrag(false);
    }
  }, [disabled, clearPending, endActiveDrag]);

  // Global window pointer & touch listeners while holding or dragging
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (activeDragRef.current) {
        const prev = activeDragRef.current;
        const nextTarget = computeDropTarget(e.clientX, e.clientY, prev.source);
        const updated: ActiveBlockDrag = {
          ...prev,
          pointerX: e.clientX,
          pointerY: e.clientY,
          dropTarget: nextTarget,
        };
        activeDragRef.current = updated;
        setActiveDrag(updated);
        return;
      }

      const pending = pendingRef.current;
      if (!pending || e.pointerId !== pending.pointerId) return;

      pending.currentX = e.clientX;
      pending.currentY = e.clientY;

      const dx = e.clientX - pending.startX;
      const dy = e.clientY - pending.startY;
      const dist = Math.hypot(dx, dy);

      if (dist > MOVE_CANCEL_PX) {
        // On desktop mouse over existing workspace blocks, moving immediately starts drag
        if (pending.pointerType === 'mouse' && pending.source.kind !== 'palette') {
          activateDrag(pending.source, pending.pointerType, e.clientX, e.clientY);
        } else {
          // On touch (or palette), moving early means user is scrolling — cancel hold!
          clearPending();
        }
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (pendingRef.current && e.pointerId === pendingRef.current.pointerId) {
        clearPending();
      }
      if (activeDragRef.current) {
        endActiveDrag(true);
      }
    };

    const handlePointerCancel = () => {
      clearPending();
      endActiveDrag(false);
    };

    // Block touch page scroll ONLY while a block is actively lifted
    const handleTouchMove = (e: TouchEvent) => {
      if (activeDragRef.current) {
        e.preventDefault();
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    window.addEventListener('touchmove', handleTouchMove, { passive: false });

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      window.removeEventListener('touchmove', handleTouchMove);
    };
  }, [activateDrag, clearPending, computeDropTarget, endActiveDrag]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      clearPending();
      stopAutoScroll();
      document.body.style.userSelect = '';
    };
  }, [clearPending, stopAutoScroll]);

  const startHold = useCallback(
    (e: React.PointerEvent, source: BlockDragSource) => {
      if (disabled) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      // Ignore clicks starting on inner action buttons (2x, + ใส่ลูป, ↑, ↓, ×)
      const targetEl = e.target as HTMLElement | null;
      if (targetEl?.closest('[data-no-drag="true"]')) return;

      clearPending();

      const delay = e.pointerType === 'mouse' ? HOLD_DELAY_MOUSE_MS : HOLD_DELAY_TOUCH_MS;
      const startX = e.clientX;
      const startY = e.clientY;
      const pointerId = e.pointerId;
      const pointerType = e.pointerType;

      setHoldingKey(getHoldingKey(source));

      const timerId = window.setTimeout(() => {
        const p = pendingRef.current;
        if (!p || p.pointerId !== pointerId) return;
        activateDrag(p.source, p.pointerType, p.currentX, p.currentY);
      }, delay);

      pendingRef.current = {
        source,
        pointerId,
        pointerType,
        startX,
        startY,
        currentX: startX,
        currentY: startY,
        timerId,
      };
    },
    [disabled, clearPending, activateDrag]
  );

  const shouldSuppressClick = useCallback(() => suppressNextClickRef.current, []);

  return {
    activeDrag,
    holdingKey,
    startHold,
    shouldSuppressClick,
  };
}
