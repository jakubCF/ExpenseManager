'use client';

import { useRef, useState } from 'react';

interface ReceiptImageProps {
  src: string;
}

interface PanOffset {
  x: number;
  y: number;
}

interface DragStart {
  pointerId: number;
  pointerX: number;
  pointerY: number;
  offsetX: number;
  offsetY: number;
}

const minZoom = 1;
const maxZoom = 4;

export default function ReceiptImage({ src }: ReceiptImageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const dragStart = useRef<DragStart | null>(null);
  const didDrag = useRef(false);
  const [zoom, setZoom] = useState(minZoom);
  const [offset, setOffset] = useState<PanOffset>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [loadedSrc, setLoadedSrc] = useState('');
  const [failedSrc, setFailedSrc] = useState('');
  const imageLoaded = loadedSrc === src;

  const clampOffset = (nextOffset: PanOffset, scale: number): PanOffset => {
    const container = containerRef.current;
    const image = imageRef.current;
    if (!container || !image || scale <= minZoom) return { x: 0, y: 0 };

    const containScale = Math.min(
      container.clientWidth / image.naturalWidth,
      container.clientHeight / image.naturalHeight
    );
    const maxX = Math.max(0, (image.naturalWidth * containScale * scale - container.clientWidth) / 2);
    const maxY = Math.max(0, (image.naturalHeight * containScale * scale - container.clientHeight) / 2);

    return {
      x: Math.min(maxX, Math.max(-maxX, nextOffset.x)),
      y: Math.min(maxY, Math.max(-maxY, nextOffset.y)),
    };
  };

  const setZoomLevel = (nextZoom: number) => {
    const boundedZoom = Math.min(maxZoom, Math.max(minZoom, nextZoom));
    setZoom(boundedZoom);
    setOffset((current) => clampOffset(current, boundedZoom));
  };

  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    setZoomLevel(zoom * (event.deltaY < 0 ? 1.15 : 1 / 1.15));
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= minZoom || (event.target as HTMLElement).closest('[data-zoom-controls]')) return;

    didDrag.current = false;
    dragStart.current = {
      pointerId: event.pointerId,
      pointerX: event.clientX,
      pointerY: event.clientY,
      offsetX: offset.x,
      offsetY: offset.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStart.current;
    if (!start || start.pointerId !== event.pointerId) return;

    if (Math.abs(event.clientX - start.pointerX) > 4 || Math.abs(event.clientY - start.pointerY) > 4) {
      didDrag.current = true;
    }

    setOffset(clampOffset({
      x: start.offsetX + event.clientX - start.pointerX,
      y: start.offsetY + event.clientY - start.pointerY,
    }, zoom));
  };

  const endDragging = () => {
    dragStart.current = null;
    setDragging(false);
  };

  const resetZoom = () => {
    setZoom(minZoom);
    setOffset({ x: 0, y: 0 });
  };

  const handleImageClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('[data-zoom-controls]')) return;
    if (didDrag.current) {
      didDrag.current = false;
      return;
    }
    if (zoom === minZoom) setZoomLevel(2);
    else resetZoom();
  };

  return (
    <div
      ref={containerRef}
      className={`relative flex h-full w-full items-center justify-center overflow-hidden bg-gray-950 ${
        zoom > minZoom ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
      }`}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDragging}
      onPointerCancel={endDragging}
      onClick={handleImageClick}
      style={{ touchAction: 'none' }}
    >
      <img
        ref={imageRef}
        src={src}
        alt="Receipt"
        draggable={false}
        onLoad={() => setLoadedSrc(src)}
        onError={() => setFailedSrc(src)}
        className={`max-h-full max-w-full select-none rounded-lg object-contain ${dragging ? '' : 'transition-transform duration-150'} ${imageLoaded ? '' : 'opacity-0'}`}
        style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})` }}
      />

      {!imageLoaded && failedSrc !== src && (
        <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white">
          <span className="h-10 w-10 animate-spin rounded-full border-4 border-white/40 border-t-white" />
          <span>Loading receipt...</span>
        </div>
      )}
      {failedSrc === src && (
        <div role="status" className="absolute inset-0 flex items-center justify-center text-white">
          Receipt image could not be loaded.
        </div>
      )}

      <div
        data-zoom-controls
        className="absolute right-3 top-3 z-10 flex items-center gap-1 rounded-lg bg-white/95 p-1 shadow-lg"
        onPointerDown={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          aria-label="Zoom out"
          title="Zoom out"
          disabled={zoom <= minZoom}
          onClick={() => setZoomLevel(zoom / 1.25)}
          className="flex h-9 w-9 items-center justify-center rounded text-xl font-medium text-gray-800 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          −
        </button>
        <span className="min-w-12 text-center text-sm font-medium text-gray-700">{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          aria-label="Zoom in"
          title="Zoom in"
          disabled={zoom >= maxZoom}
          onClick={() => setZoomLevel(zoom * 1.25)}
          className="flex h-9 w-9 items-center justify-center rounded text-xl font-medium text-gray-800 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          +
        </button>
        <button
          type="button"
          aria-label="Reset zoom"
          title="Reset zoom"
          disabled={zoom === minZoom && offset.x === 0 && offset.y === 0}
          onClick={resetZoom}
          className="rounded px-2 py-2 text-xs font-medium text-blue-700 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Reset
        </button>
      </div>

      <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/65 px-3 py-1 text-xs text-white">
        Scroll to zoom · drag to pan
      </span>
    </div>
  );
}
