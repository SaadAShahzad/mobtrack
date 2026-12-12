"""Crowd counting for MobTrack: give it a photo (or a video) from a drone, get back a people count.

How it works, in plain words:
  1. Read the photo (or take the middle frame of a video).
  2. Ask a person detector to draw a box around every person it can see.
  3. The number of boxes is the headcount. We also draw the boxes on the photo so you can show them.

Two detectors are supported, and the code uses the first one that works:
  - YOLOv8 (package "ultralytics"): small pretrained model, much better. Its weights file (about 6 MB)
    downloads by itself the first time it runs, then it works offline.
  - HOG (built into OpenCV): older and weaker, but needs no download. Used if YOLO is not available.

Heavy packages are imported inside the functions, so the backend still starts without them.
"""
import importlib.util
import os
import tempfile

_yolo = None  # the YOLO model is loaded once and kept here


def status():
    return {"yolo_installed": importlib.util.find_spec("ultralytics") is not None,
            "opencv_installed": importlib.util.find_spec("cv2") is not None}


def _cv2():
    try:
        import cv2
    except ImportError:
        raise RuntimeError("The model packages are not installed. Run: pip install -r requirements-model.txt")
    return cv2


def _read_frame(data: bytes):
    """Return one image (a numpy array) from either photo bytes or video bytes."""
    import numpy as np
    cv2 = _cv2()
    img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if img is not None:
        return img
    # Not a photo, so try it as a video. OpenCV can only open videos from a file, so save a temp file.
    with tempfile.NamedTemporaryFile(suffix=".mp4", delete=False) as f:
        f.write(data)
        path = f.name
    try:
        cap = cv2.VideoCapture(path)
        total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        if total > 1:
            cap.set(cv2.CAP_PROP_POS_FRAMES, total // 2)   # jump to the middle of the video
        ok, frame = cap.read()
        cap.release()
    finally:
        os.remove(path)
    if not ok or frame is None:
        raise ValueError("Could not read that file. Use a JPG/PNG photo or an MP4 video.")
    return frame


def _boxes_yolo(img):
    """YOLOv8: returns a list of (x1, y1, x2, y2) boxes, one per person."""
    global _yolo
    from ultralytics import YOLO          # ImportError here means "not installed", handled by analyze()
    if _yolo is None:
        _yolo = YOLO("yolov8n.pt")        # "n" = nano, the smallest and fastest size
    # imgsz=1280: people look tiny from a drone, so we look at the photo in high resolution.
    # classes=[0]: class 0 is "person". conf=0.15: accept fairly unsure detections (crowds are hard).
    result = _yolo.predict(img, imgsz=1280, conf=0.15, classes=[0], verbose=False)[0]
    return [tuple(int(v) for v in b) for b in result.boxes.xyxy.cpu().numpy()]


def _boxes_hog(img):
    """OpenCV's built-in people detector (no download). Weaker than YOLO."""
    cv2 = _cv2()
    hog = cv2.HOGDescriptor()
    hog.setSVMDetector(cv2.HOGDescriptor_getDefaultPeopleDetector())
    scale = min(1.0, 900 / img.shape[1])                      # shrink big photos so it runs fast
    small = cv2.resize(img, None, fx=scale, fy=scale)
    rects, _ = hog.detectMultiScale(small, winStride=(8, 8), padding=(8, 8), scale=1.05)
    return [(int(x / scale), int(y / scale), int((x + w) / scale), int((y + h) / scale)) for x, y, w, h in rects]


def analyze(data: bytes) -> dict:
    """Photo or video bytes in. Returns {"count": int, "engine": "yolo" or "hog", "jpeg": annotated photo bytes}."""
    cv2 = _cv2()
    img = _read_frame(data)

    engine = "yolo"
    try:
        boxes = _boxes_yolo(img)
    except Exception as e:                 # not installed, no internet for the first download, etc.
        print("YOLO not used, falling back to HOG:", e)
        engine = "hog"
        boxes = _boxes_hog(img)

    # draw the boxes and a banner with the count
    for x1, y1, x2, y2 in boxes:
        cv2.rectangle(img, (x1, y1), (x2, y2), (237, 111, 47), 2)       # BGR colour (blue-ish)
    cv2.rectangle(img, (0, 0), (img.shape[1], 48), (51, 27, 15), -1)
    cv2.putText(img, f"{len(boxes)} people ({engine})", (12, 34), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (255, 255, 255), 2)

    # keep the saved picture a sensible size
    if img.shape[1] > 1280:
        s = 1280 / img.shape[1]
        img = cv2.resize(img, None, fx=s, fy=s)
    ok, jpg = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 85])
    return {"count": len(boxes), "engine": engine, "jpeg": jpg.tobytes()}
