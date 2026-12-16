"use client";

import { useEffect, useRef, useState } from "react";
import { captureVideoFrame } from "@/lib/image-prep";

// A live camera view inside the page. Used where the browser supports it
// (computers with a webcam, and phones as a fallback). Needs HTTPS or localhost.
export function CameraDialog({
  title,
  guide = "card",
  baseName,
  onCapture,
  onClose,
}: {
  title: string;
  guide?: "card" | "document";
  baseName: string;
  onCapture: (file: File) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [state, setState] = useState<"starting" | "ready" | "error">("starting");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [canFlip, setCanFlip] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function start() {
      setState("starting");
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("This browser can't open the camera here. Use “Choose from gallery” instead.");
        setState("error");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        setCanFlip(devices.filter((d) => d.kind === "videoinput").length > 1);
        setState("ready");
      } catch (e) {
        const name = e instanceof DOMException ? e.name : "";
        setError(
          name === "NotAllowedError"
            ? "Camera access is blocked. Allow the camera for this site in your browser settings, or use “Choose from gallery”."
            : name === "NotFoundError" || name === "OverconstrainedError"
              ? "No camera was found on this device. Use “Choose from gallery” instead."
              : name === "NotReadableError"
                ? "The camera is being used by another app. Close it and try again."
                : "The camera could not be started. Use “Choose from gallery” instead."
        );
        setState("error");
      }
    }
    start();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [facing]);

  function close() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    dialogRef.current?.close();
    onClose();
  }

  async function take() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || busy) return;
    setBusy(true);
    try {
      const file = await captureVideoFrame(video, baseName);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      dialogRef.current?.close();
      onCapture(file);
    } catch {
      setError("The photo could not be taken. Please try again.");
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-labelledby="camera-title"
      className="m-auto w-[min(40rem,calc(100vw-1rem))] max-w-none rounded-xl bg-[var(--ink)] p-0 text-white backdrop:bg-black/70"
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <h2 id="camera-title" className="font-semibold">
          {title}
        </h2>
        <button type="button" onClick={close} className="min-h-11 rounded-md px-3 font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--carbon)]">
          Cancel
        </button>
      </div>

      <div className="relative aspect-[4/3] w-full overflow-hidden bg-black">
        <video ref={videoRef} playsInline muted autoPlay className={`h-full w-full object-cover ${facing === "user" ? "-scale-x-100" : ""}`} />
        {state === "ready" ? (
          // Frame to line the ID or permit up with.
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div
              className={`rounded-lg border-2 border-[var(--carbon)] shadow-[0_0_0_9999px_rgba(0,0,0,0.35)] ${
                guide === "card" ? "aspect-[1.586] w-[82%]" : "aspect-[0.77] h-[88%]"
              }`}
            />
          </div>
        ) : null}
        {state === "starting" ? <p className="absolute inset-0 flex items-center justify-center">Starting the camera...</p> : null}
        {state === "error" ? (
          <p role="alert" className="absolute inset-0 flex items-center justify-center p-6 text-center">
            {error}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 px-4 py-4">
        <p className="w-full text-center text-sm text-white/80">
          {guide === "card" ? "Fit the whole ID inside the frame, with no glare." : "Fit the whole permit inside the frame."}
        </p>
        {canFlip ? (
          <button
            type="button"
            onClick={() => setFacing((f) => (f === "environment" ? "user" : "environment"))}
            className="min-h-11 rounded-md border border-white/60 px-4 font-medium focus-visible:outline-2 focus-visible:outline-[var(--carbon)]"
          >
            Switch camera
          </button>
        ) : null}
        <button
          type="button"
          onClick={take}
          disabled={state !== "ready" || busy}
          className="min-h-12 rounded-full bg-[var(--carbon)] px-8 text-lg font-semibold text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50"
        >
          {busy ? "Saving..." : "Take photo"}
        </button>
      </div>
    </dialog>
  );
}