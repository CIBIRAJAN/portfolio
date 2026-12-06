Face detection used to mean training cascades and tuning scale factors. Today, a pretrained model can find faces in a webcam stream on an ordinary laptop with about 40 lines of Python. This post walks through my [Face Detection project](https://github.com/CIBIRAJAN/Face_Detection_Box) line by line, explains the details that trip people up, and lists what I would change before using it for anything real.

:::glossary Words you'll see in this article
- **Face detection**: finding *where* faces are in an image. Recognising *who* they are is a different task.
- **BGR / RGB**: two orderings of colour channels. OpenCV uses BGR; most models expect RGB.
- **Bounding box**: the rectangle drawn around a detected face.
- **Confidence threshold**: the minimum score a detection needs before it is shown.
- **FPS**: frames per second, how many images the loop processes each second.
- **BlazeFace**: the lightweight face-detection model behind MediaPipe's face detection.
:::

## The tools

- **OpenCV** opens the webcam, converts colours, draws text and shows the window.
- **MediaPipe** provides the pretrained face detector and a helper to draw its results.

```bash
pip install opencv-python mediapipe
```

## Step 1: Set up the detector

```python
import cv2
import mediapipe as mp
import time

mp_face_detection = mp.solutions.face_detection
mp_drawing = mp.solutions.drawing_utils

cap = cv2.VideoCapture(0)      # 0 = default webcam; pass a file path for a video
prevTime = 0
```

`VideoCapture(0)` opens the first camera. Swapping in `"1.mp4"` runs the same code on a recorded video, which is useful for repeatable testing.

## Step 2: Read frames safely

```python
with mp_face_detection.FaceDetection(min_detection_confidence=0.5) as face_detection:
    while True:
        success, image = cap.read()
        if not success:
            print("Ignoring empty camera frame.")
            break
```

The `with` block makes sure the detector releases its resources. Checking `success` matters: cameras drop frames, and passing `None` to the model crashes the loop.

`min_detection_confidence=0.5` is the first knob to tune. Raise it to cut false positives (posters, patterns); lower it to catch small or side-on faces.

## Step 3: Convert colours, and the writeable trick

```python
        image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        image.flags.writeable = False
        results = face_detection.process(image)
        image.flags.writeable = True
        image = cv2.cvtColor(image, cv2.COLOR_RGB2BGR)
```

Two details here:

1. **Colour order.** OpenCV gives BGR; MediaPipe expects RGB. Forgetting the conversion does not crash anything. It just quietly lowers accuracy, which makes it a nasty bug.
2. **`writeable = False`.** Marking the array read-only lets MediaPipe use it without making a copy, a small speed-up that adds up at 30 frames a second. It is switched back before drawing on the frame.

## Step 4: Draw the detections

```python
        if results.detections:
            for detection in results.detections:
                mp_drawing.draw_detection(image, detection)
```

Each detection includes a bounding box and six key points (eyes, ears, nose tip and mouth centre). `draw_detection` renders both. If you need the raw box, it is in `detection.location_data.relative_bounding_box`, in coordinates relative to image width and height.

## Step 5: Measure FPS

```python
        currTime = time.time()
        fps = 1 / (currTime - prevTime)
        prevTime = currTime
        cv2.putText(image, f"FPS: {int(fps)}", (20, 70),
                    cv2.FONT_HERSHEY_PLAIN, 3, (0, 196, 255), 2)
```

FPS from a single frame jumps around. A smoother display averages the last 10–30 frame times. Either way, measuring it from the start tells you immediately whether a change made things slower.

## Step 6: Show the window and exit cleanly

```python
        cv2.imshow("BlazeFace Face Detection", image)
        if cv2.waitKey(5) & 0xFF == 27:   # Esc key
            break
cap.release()
```

Adding `cv2.destroyAllWindows()` after `release()` closes the window reliably on every platform.

## What I would change before shipping

| Improvement | Why |
|---|---|
| Average FPS over recent frames | Stable, readable numbers |
| Use the box to crop and blur faces | Turns a demo into a privacy feature |
| Process every second frame on slow hardware | Doubles throughput with little visible lag |
| Log detections, not video | Keeps personal data out of storage |
| Test on varied lighting and skin tones | Pretrained models are not equally accurate for everyone |

:::faq
### Is this face recognition?
No. It finds faces but does not identify anyone. Recognition needs a separate model and raises much bigger privacy and consent questions.

### Will it run on a Raspberry Pi?
BlazeFace was designed for mobile devices, so it can run on small hardware, but expect lower FPS. Reducing the frame size helps the most.

### Why MediaPipe instead of OpenCV's Haar cascades?
Haar cascades are fast but miss tilted faces and produce more false positives. A small neural detector is more robust with similar speed.
:::

## Conclusion

The model does the hard part; the engineering is in the details around it: correct colour order, safe frame handling, measured performance and clear limits. Get those right and 40 lines become a dependable building block.

*More computer-vision work is in the [Computer Vision case study](../projects/project-detail.html?id=computer-vision).*
