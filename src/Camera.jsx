import { useState, useRef, useCallback, useEffect } from 'react'
import './Camera.css'

function Camera() {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const mediaRecorderRef = useRef(null)
  const streamRef = useRef(null)
  const recordedChunksRef = useRef([])

  const [facingMode, setFacingMode] = useState('environment')
  const [streamReady, setStreamReady] = useState(false)
  const [streamLoading, setStreamLoading] = useState(true)
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState(null)
  const [previewMedia, setPreviewMedia] = useState(null)

  const startCamera = useCallback(async (mode) => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
    }
    setStreamReady(false)
    setStreamLoading(true)
    setError(null)

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError(
        'Camera requires a secure context (HTTPS or localhost). ' +
        'Open http://localhost:5173 in your phone browser.'
      )
      setStreamLoading(false)
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: mode, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: true,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }
      setStreamReady(true)
    } catch (err) {
      if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setError(`No ${mode === 'user' ? 'front' : 'back'} camera found.`)
      } else if (err.name === 'NotReadableError') {
        setError('Camera is in use by another app.')
      } else if (err.name === 'NotAllowedError') {
        setError('Camera permission denied. Allow camera access and reload.')
      } else {
        setError(err.message)
      }
    } finally {
      setStreamLoading(false)
    }
  }, [])

  useEffect(() => {
    startCamera(facingMode)
  }, [])

  const switchCamera = () => {
    const newMode = facingMode === 'environment' ? 'user' : 'environment'
    setFacingMode(newMode)
    setPreviewMedia(null)
    startCamera(newMode)
  }

  const takePhoto = () => {
    if (!streamReady) return
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || !video.videoWidth) return
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const url = canvas.toDataURL('image/jpeg', 0.95)
    setPreviewMedia({ type: 'photo', url })
  }

  const startRecording = () => {
    if (!streamReady) return
    const stream = streamRef.current
    if (!stream) return
    recordedChunksRef.current = []
    const options = { mimeType: getSupportedMimeType() }
    try {
      const recorder = new MediaRecorder(stream, options)
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordedChunksRef.current.push(e.data)
      }
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: recorder.mimeType })
        const url = URL.createObjectURL(blob)
        setPreviewMedia({ type: 'video', url })
      }
      mediaRecorderRef.current = recorder
      recorder.start()
      setRecording(true)
    } catch (e) {
      setError('Video recording not supported in this browser.')
    }
  }

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop()
    }
    setRecording(false)
  }

  const downloadMedia = () => {
    if (!previewMedia) return
    const a = document.createElement('a')
    a.href = previewMedia.url
    a.download = previewMedia.type === 'photo' ? 'photo.jpg' : 'video.webm'
    a.click()
  }

  const clearPreview = () => {
    setPreviewMedia(null)
  }

  return (
    <div className="camera-container">
      {error && <div className="camera-error">{error}</div>}

      <div className="camera-viewfinder">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`camera-video ${previewMedia ? 'hidden' : ''}`}
        />

        {previewMedia && (
          <div className="camera-preview">
            {previewMedia.type === 'photo' ? (
              <img src={previewMedia.url} alt="Captured" />
            ) : (
              <video src={previewMedia.url} controls playsInline />
            )}
          </div>
        )}

        <canvas ref={canvasRef} className="camera-canvas" />

        {streamLoading && !error && (
          <div className="camera-loading">Starting camera...</div>
        )}

        {recording && <div className="recording-indicator">● REC</div>}
      </div>

      <div className="camera-controls">
        <button
          className="camera-btn camera-btn-switch"
          onClick={switchCamera}
          aria-label="Switch camera"
        >
          ⟳
        </button>

        {previewMedia ? (
          <>
            <button className="camera-btn camera-btn-download" onClick={downloadMedia}>
              ⬇ Save
            </button>
            <button className="camera-btn camera-btn-back" onClick={clearPreview}>
              ↺ Retake
            </button>
          </>
        ) : (
          <>
            <button
              className="camera-btn camera-btn-capture"
              onClick={takePhoto}
              aria-label="Take photo"
            />
            {recording ? (
              <button className="camera-btn camera-btn-record recording" onClick={stopRecording}>
                ⏹ Stop
              </button>
            ) : (
              <button className="camera-btn camera-btn-record" onClick={startRecording}>
                ● Rec
              </button>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function getSupportedMimeType() {
  const types = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ]
  for (const t of types) {
    if (MediaRecorder.isTypeSupported(t)) return t
  }
  return ''
}

export default Camera
