'use client';

import Link from 'next/link';
import { ChangeEvent, useEffect, useRef, useState } from 'react';

export default function UploadPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [startingCamera, setStartingCamera] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [capturedPhoto, setCapturedPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<string | null>(null);
  const previewPhoto = capturedPhoto ?? photo;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !cameraStream) return;

    video.srcObject = cameraStream;
    void video.play().catch(() => {
      setError('Could not start the camera preview. Check camera permission for this site.');
    });

    return () => {
      cameraStream.getTracks().forEach((track) => track.stop());
      video.srcObject = null;
    };
  }, [cameraStream]);

  useEffect(() => {
    if (!previewPhoto) {
      setPreviewUrl(null);
      return;
    }

    const url = URL.createObjectURL(previewPhoto);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [previewPhoto]);

  const uploadFile = async (file: File, isCameraCapture: boolean) => {
    setUploading(true);
    setError(null);
    setUploadedFile(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/api/uploads', { method: 'POST', body: formData });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(typeof payload?.error === 'string' ? payload.error : 'Could not upload the image');
      }

      setUploadedFile(typeof payload?.fileName === 'string' ? payload.fileName : 'Your bill photo');
      setPhoto(null);
      setCapturedPhoto(null);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Could not upload the image');
      if (!isCameraCapture) setPhoto(file);
    } finally {
      setUploading(false);
    }
  };

  const startCamera = async () => {
    setError(null);
    setStartingCamera(true);

    try {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        throw new Error('Live camera access requires HTTPS or a browser setting that trusts this local test address.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      });
      setPhoto(null);
      setCapturedPhoto(null);
      setCameraStream(stream);
    } catch (cameraError) {
      setError(cameraError instanceof Error ? cameraError.message : 'Could not access the camera.');
    } finally {
      setStartingCamera(false);
    }
  };

  const stopCamera = () => setCameraStream(null);

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight || uploading) {
      setError('The camera is still starting. Try again in a moment.');
      return;
    }

    const scale = Math.min(1, 2000 / video.videoWidth, 2000 / video.videoHeight);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext('2d');

    if (!context) {
      setError('Could not capture the photo. Please try again.');
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) {
        setError('Could not capture the photo. Please try again.');
        return;
      }

      const file = new File([blob], `bill-${Date.now()}.jpg`, { type: 'image/jpeg' });
      setError(null);
      setUploadedFile(null);
      setCapturedPhoto(file);
    }, 'image/jpeg', 0.92);
  };

  const chooseGalleryPhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    event.target.value = '';
    setError(null);
    setUploadedFile(null);
    if (selected) {
      stopCamera();
      setCapturedPhoto(null);
      setPhoto(selected);
    }
  };

  const uploadGalleryPhoto = () => {
    if (photo) void uploadFile(photo, false);
  };

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-xl">
        <Link href="/" className="inline-flex min-h-11 items-center text-sm font-medium text-blue-700 hover:text-blue-900">
          <span aria-hidden="true" className="mr-2">←</span> Back to expenses
        </Link>

        <section className="mt-5 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-200 sm:p-8">
          <h1 className="text-2xl font-bold text-gray-900">Upload a bill</h1>
          <p className="mt-2 text-sm leading-6 text-gray-600">
            Review each photo before uploading. The live camera stays ready when you retake or finish an upload.
          </p>

          <input
            ref={galleryInput}
            type="file"
            accept="image/*"
            onChange={chooseGalleryPhoto}
            className="sr-only"
            aria-label="Choose a bill photo from your gallery"
          />

          {cameraStream ? (
            <div className="mt-6">
              <div className="relative overflow-hidden rounded-xl bg-black">
                {capturedPhoto && previewUrl && (
                  <div className="aspect-[3/4] max-h-[65vh] w-full bg-gray-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={previewUrl} alt="Review the captured bill photo" className="h-full w-full object-contain" />
                  </div>
                )}
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`${capturedPhoto ? 'hidden' : 'aspect-[3/4] max-h-[65vh] w-full object-contain'}`}
                  aria-label="Live camera preview"
                />
                <button
                  type="button"
                  onClick={stopCamera}
                  disabled={uploading}
                  className="absolute right-3 top-3 rounded-full bg-black/60 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Close camera
                </button>
              </div>
              {capturedPhoto ? (
                <>
                  <p className="mt-3 text-center text-sm text-gray-600">Check that the bill is clear before uploading.</p>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setCapturedPhoto(null);
                        setError(null);
                      }}
                      disabled={uploading}
                      className="min-h-12 rounded-lg border border-gray-300 px-4 font-semibold text-gray-800 hover:bg-gray-50 disabled:opacity-50"
                    >
                      Retake
                    </button>
                    <button
                      type="button"
                      onClick={() => void uploadFile(capturedPhoto, true)}
                      disabled={uploading}
                      className="min-h-12 rounded-lg bg-blue-600 px-4 font-semibold text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60"
                    >
                      {uploading ? 'Uploading…' : error ? 'Retry upload' : 'Upload photo'}
                    </button>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={capturePhoto}
                  disabled={uploading}
                  className="mt-4 flex min-h-14 w-full items-center justify-center gap-3 rounded-xl bg-blue-600 px-5 text-base font-semibold text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60"
                >
                  <span aria-hidden="true" className="text-xl">◎</span>
                  {uploading ? 'Uploading photo…' : 'Take photo'}
                </button>
              )}
              <button
                type="button"
                onClick={() => galleryInput.current?.click()}
                disabled={uploading}
                className="mt-3 min-h-12 w-full rounded-xl border border-gray-300 px-5 font-semibold text-gray-800 hover:bg-gray-50 disabled:opacity-50"
              >
                Choose from gallery
              </button>
            </div>
          ) : photo && previewUrl ? (
            <div className="mt-6">
              <div className="overflow-hidden rounded-xl border border-gray-200 bg-gray-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previewUrl} alt="Preview of the bill to upload" className="max-h-[60vh] w-full object-contain" />
              </div>
              <p className="mt-3 truncate text-sm text-gray-600">{photo.name}</p>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setPhoto(null);
                    galleryInput.current?.click();
                  }}
                  disabled={uploading}
                  className="min-h-12 rounded-lg border border-gray-300 px-4 font-semibold text-gray-800 hover:bg-gray-50 disabled:opacity-50"
                >
                  Choose another
                </button>
                <button
                  type="button"
                  onClick={uploadGalleryPhoto}
                  disabled={uploading}
                  className="min-h-12 rounded-lg bg-blue-600 px-4 font-semibold text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60"
                >
                  {uploading ? 'Uploading…' : 'Upload photo'}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-7 space-y-3">
              <button
                type="button"
                onClick={startCamera}
                disabled={startingCamera}
                className="flex min-h-14 w-full items-center justify-center gap-3 rounded-xl bg-blue-600 px-5 text-base font-semibold text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60"
              >
                <span aria-hidden="true" className="text-xl">📷</span>
                {startingCamera ? 'Starting camera…' : 'Open camera'}
              </button>
              <button
                type="button"
                onClick={() => galleryInput.current?.click()}
                className="min-h-12 w-full rounded-xl border border-gray-300 px-5 font-semibold text-gray-800 hover:bg-gray-50"
              >
                Choose from gallery
              </button>
            </div>
          )}

          {uploadedFile && (
            <div role="status" className="mt-5 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-900">
              Photo uploaded. Ready for the next bill.
            </div>
          )}
          {error && (
            <div role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              {error}
            </div>
          )}

          <p className="mt-6 text-center text-xs leading-5 text-gray-500">
            Photos are saved as JPG files for processing. They are resized to fit within 2000 × 2000 pixels.
          </p>
        </section>
      </div>
    </main>
  );
}
