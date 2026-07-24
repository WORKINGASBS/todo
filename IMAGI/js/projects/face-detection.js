/* Face Detection — MediaPipe */

CVLAB.register('face-detection', function (app) {
    this.app = app;
    this.active = false;
    this.faceDetection = null;
    this.landmarksVisible = true;
    this.faces = [];

    this.activate = function () {
        var self = this;
        this.active = true;
        this.video = document.getElementById('fd-video');
        this.canvas = document.getElementById('fd-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.placeholder = document.getElementById('fd-placeholder');
        this.landmarksToggle = document.getElementById('fd-landmarks');
        this.screenshotBtn = document.getElementById('fd-screenshot');
        this.countEl = document.getElementById('fd-count');
        this.confidenceEl = document.getElementById('fd-confidence');
        this.fpsEl = document.getElementById('fd-fps');

        this.landmarksToggle.addEventListener('change', function () {
            self.landmarksVisible = self.landmarksToggle.checked;
        });
        this.screenshotBtn.addEventListener('click', function () { self.takeScreenshot(); });

        if (typeof FaceDetection === 'undefined') {
            this.placeholder.innerHTML = '<p>MediaPipe failed to load. Check internet connection.</p>';
            return;
        }
        this.initCamera();
    };

    this.initCamera = function () {
        var self = this;
        this.app.getCamera(this.video).then(function () {
            self.placeholder.style.display = 'none';
            self.canvas.style.zIndex = '1';
            self.setupMediaPipe();
        }).catch(function () {
            self.placeholder.innerHTML = '<p>Camera unavailable</p>';
        });
    };

    this.setupMediaPipe = function () {
        var self = this;
        this.faceDetection = new FaceDetection({
            locateFile: function (file) {
                return 'https://cdn.jsdelivr.net/npm/@mediapipe/face_detection@0.4/' + file;
            }
        });
        this.faceDetection.setOptions({ modelSelection: 0, minDetectionConfidence: 0.5 });
        this.faceDetection.onResults(function (results) { self.onResults(results); });

        try {
            var camera = new Camera(this.video, {
                onFrame: async function () {
                    if (self.active) await self.faceDetection.send({ image: self.video });
                },
                width: 1280, height: 720
            });
            camera.start();
        } catch (e) {
            this.placeholder.innerHTML = '<p>Camera init error: ' + e.message + '</p>';
        }
    };

    this.onResults = function (results) {
        if (!this.active) return;
        this.faces = results.detections || [];
        this.resizeCanvas();
        this.ctx.drawImage(this.video, 0, 0, this.canvas.width, this.canvas.height);

        var w = this.canvas.width, h = this.canvas.height;
        var vw = this.video.videoWidth || 640, vh = this.video.videoHeight || 480;

        for (var i = 0; i < this.faces.length; i++) {
            var face = this.faces[i];
            var bbox = face.boundingBox;
            var x = bbox.xMin * w / vw;
            var y = bbox.yMin * h / vh;
            var bw = bbox.width * w / vw;
            var bh = bbox.height * h / vh;

            this.ctx.strokeStyle = '#00e676';
            this.ctx.lineWidth = 3;
            this.ctx.shadowColor = '#00e676';
            this.ctx.shadowBlur = 10;
            this.ctx.strokeRect(x, y, bw, bh);
            this.ctx.shadowBlur = 0;

            var confidence = (face.score[0] * 100).toFixed(1);
            this.ctx.fillStyle = '#00e676';
            this.ctx.font = '13px Inter, sans-serif';
            this.ctx.fillText(confidence + '%', x + 6, y - 8);

            if (this.landmarksVisible && face.landmarks) {
                for (var j = 0; j < face.landmarks.length; j++) {
                    var p = face.landmarks[j];
                    var lx = p.x * w / vw;
                    var ly = p.y * h / vh;
                    this.ctx.fillStyle = '#a29bfe';
                    this.ctx.shadowColor = '#a29bfe';
                    this.ctx.shadowBlur = 6;
                    this.ctx.beginPath();
                    this.ctx.arc(lx, ly, 3, 0, Math.PI * 2);
                    this.ctx.fill();
                    this.ctx.shadowBlur = 0;
                }
            }
        }

        this.countEl.textContent = this.faces.length;
        this.confidenceEl.textContent = this.faces.length > 0 ? (this.faces[0].score[0] * 100).toFixed(1) + '%' : '—';
        this.fpsEl.textContent = this.app.fps;
    };

    this.resizeCanvas = function () {
        var rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvas.width = rect.width;
        this.canvas.height = rect.height;
    };

    this.takeScreenshot = function () {
        var link = document.createElement('a');
        link.download = 'face-detection-' + Date.now() + '.png';
        link.href = this.canvas.toDataURL();
        link.click();
        this.app.showToast('Screenshot saved', 'success');
    };

    this.deactivate = function () {
        this.active = false;
        this.app.releaseCamera(this.video);
        if (this.faceDetection) { try { this.faceDetection.close(); } catch (e) {} this.faceDetection = null; }
    };
});