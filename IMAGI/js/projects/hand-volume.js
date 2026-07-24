/* Hand Gesture Volume Control — MediaPipe Hands */

CVLAB.register('hand-volume', function (app) {
    this.app = app;
    this.active = false;
    this.hands = null;
    this.volume = 0.5;

    this.activate = function () {
        var self = this;
        this.active = true;
        this.video = document.getElementById('hv-video');
        this.canvas = document.getElementById('hv-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.placeholder = document.getElementById('hv-placeholder');
        this.volumeFill = document.getElementById('hv-fill');
        this.volumePct = document.getElementById('hv-pct');
        this.gestureEl = document.getElementById('hv-gesture');
        this.distEl = document.getElementById('hv-dist');
        this.resetBtn = document.getElementById('hv-reset');

        this.resetBtn.addEventListener('click', function () { self.volume = 0.5; self.updateVolumeDisplay(); self.app.showToast('Volume reset to 50%', 'info'); });

        if (typeof Hands === 'undefined') {
            this.placeholder.innerHTML = '<p>MediaPipe failed to load. Check internet connection.</p>';
            return;
        }
        this.app.getCamera(this.video).then(function () {
            self.placeholder.style.display = 'none';
            self.canvas.style.zIndex = '1';
            self.setupMediaPipe();
        }).catch(function () { self.placeholder.innerHTML = '<p>Camera unavailable</p>'; });
    };

    this.setupMediaPipe = function () {
        var self = this;
        this.hands = new Hands({
            locateFile: function (file) { return 'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4/' + file; }
        });
        this.hands.setOptions({ maxNumHands: 1, modelComplexity: 1, minDetectionConfidence: 0.7, minTrackingConfidence: 0.5 });
        this.hands.onResults(function (results) { self.onResults(results); });

        try {
            var camera = new Camera(this.video, {
                onFrame: async function () { if (self.active) await self.hands.send({ image: self.video }); },
                width: 1280, height: 720
            });
            camera.start();
        } catch (e) {
            this.placeholder.innerHTML = '<p>Camera error: ' + e.message + '</p>';
        }
    };

    this.onResults = function (results) {
        if (!this.active) return;
        this.resizeCanvas();
        this.ctx.drawImage(this.video, 0, 0, this.canvas.width, this.canvas.height);

        if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
            var lm = results.multiHandLandmarks[0];

            if (typeof drawConnectors !== 'undefined') {
                drawConnectors(this.ctx, lm, HAND_CONNECTIONS, { color: '#6c5ce7', lineWidth: 2 });
                drawLandmarks(this.ctx, lm, { color: '#a29bfe', lineWidth: 1, radius: 4 });
            }

            var thumb = lm[4], index = lm[8], pinky = lm[20], wrist = lm[0];
            var pDist = this.dist(thumb, index);
            var sDist = this.dist(index, pinky);

            var fingerTips = [lm[8], lm[12], lm[16], lm[20]];
            var fingerPips = [lm[6], lm[10], lm[14], lm[18]];
            var curled = 0;
            for (var i = 0; i < 4; i++) { if (fingerTips[i].y > fingerPips[i].y) curled++; }

            var gesture = '\u2014';
            var delta = 0;
            if (curled >= 3 && pDist < 0.08) { gesture = '\u270A Fist \u2014 Mute'; this.volume = 0; }
            else if (pDist < 0.04) { gesture = '\uD83D\uDC4C Pinch \u2014 Down'; delta = -0.02; }
            else if (sDist > 0.18) { gesture = '\u270B Spread \u2014 Up'; delta = 0.02; }
            else if (pDist < 0.08) { gesture = '\uD83D\uDC4C Near Pinch \u2014 Down'; delta = -0.005; }
            else { gesture = '\uD83D\uDD90 Open Hand \u2014 Hold'; }

            if (delta !== 0) this.volume = Math.max(0, Math.min(1, this.volume + delta));
            this.gestureEl.textContent = gesture;
            this.distEl.textContent = (pDist * this.canvas.width).toFixed(0) + 'px';

            var tx = thumb.x * this.canvas.width, ty = thumb.y * this.canvas.height;
            var ix = index.x * this.canvas.width, iy = index.y * this.canvas.height;
            this.ctx.strokeStyle = '#ffd32a';
            this.ctx.lineWidth = 2;
            this.ctx.setLineDash([4, 4]);
            this.ctx.beginPath(); this.ctx.moveTo(tx, ty); this.ctx.lineTo(ix, iy); this.ctx.stroke();
            this.ctx.setLineDash([]);

            var wx = wrist.x * this.canvas.width, wy = wrist.y * this.canvas.height;
            this.ctx.fillStyle = 'rgba(15,15,19,0.8)';
            this.ctx.beginPath();
            this.rRect(this.ctx, wx - 30, wy + 10, 60, 8, 4);
            this.ctx.fill();
            var barW = 56 * this.volume;
            this.ctx.fillStyle = this.volume > 0.7 ? '#00e676' : this.volume > 0.3 ? '#ffd32a' : '#ff4757';
            this.ctx.beginPath();
            this.rRect(this.ctx, wx - 28, wy + 12, barW, 4, 2);
            this.ctx.fill();

            this.updateVolumeDisplay();
        } else {
            this.gestureEl.textContent = 'No hand detected';
            this.distEl.textContent = '\u2014';
        }
    };

    this.rRect = function (ctx, x, y, w, h, r) {
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    };

    this.dist = function (a, b) {
        return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) + (a.z - b.z) * (a.z - b.z));
    };

    this.updateVolumeDisplay = function () {
        var pct = Math.round(this.volume * 100);
        this.volumeFill.style.width = pct + '%';
        this.volumePct.textContent = pct + '%';
        if (pct > 70) this.volumeFill.style.background = 'linear-gradient(90deg, #00e676, #00c853)';
        else if (pct > 30) this.volumeFill.style.background = 'linear-gradient(90deg, #ffd32a, #ff6b35)';
        else this.volumeFill.style.background = 'linear-gradient(90deg, #ff4757, #ff3838)';
    };

    this.resizeCanvas = function () {
        var rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvas.width = rect.width;
        this.canvas.height = rect.height;
    };

    this.deactivate = function () {
        this.active = false;
        this.app.releaseCamera(this.video);
        if (this.hands) { try { this.hands.close(); } catch (e) {} this.hands = null; }
    };
});