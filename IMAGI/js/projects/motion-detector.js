/* Motion Detector — Background Subtraction */

CVLAB.register('motion-detector', function (app) {
    this.app = app;
    this.active = false;
    this.background = null;
    this.motionThreshold = 25;
    this.motionAreaThreshold = 0.005;
    this.captureCount = 0;
    this.motionCooldown = 0;
    this.showDiff = true;
    this.learningRate = 0.01;

    this.activate = function () {
        var self = this;
        this.active = true;
        this.video = document.getElementById('md-video');
        this.canvas = document.getElementById('md-canvas');
        this.diffCanvas = document.getElementById('md-diff-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.diffCtx = this.diffCanvas.getContext('2d');
        this.placeholder = document.getElementById('md-placeholder');
        this.captureBtn = document.getElementById('md-capture');
        this.showDiffToggle = document.getElementById('md-show-diff');
        this.motionEl = document.getElementById('md-motion');
        this.areaEl = document.getElementById('md-area');
        this.capturesEl = document.getElementById('md-captures');

        this.showDiffToggle.addEventListener('change', function () {
            self.showDiff = self.showDiffToggle.checked;
            self.diffCanvas.style.display = self.showDiff ? 'block' : 'none';
        });
        this.captureBtn.addEventListener('click', function () { self.captureSnapshot(); });

        this.app.getCamera(this.video).then(function () {
            self.placeholder.style.display = 'none';
            self.canvas.style.zIndex = '1';
            self.video.addEventListener('loadeddata', function () { self.captureBackground(); self.loop(); });
            if (self.video.readyState >= 2) { self.captureBackground(); self.loop(); }
        }).catch(function () { self.placeholder.innerHTML = '<p>Camera unavailable</p>'; });
    };

    this.captureBackground = function () {
        var tc = document.createElement('canvas');
        tc.width = this.video.videoWidth || 640;
        tc.height = this.video.videoHeight || 480;
        var tctx = tc.getContext('2d');
        tctx.drawImage(this.video, 0, 0);
        this.background = tctx.getImageData(0, 0, tc.width, tc.height);
        this.app.showToast('Background captured', 'info');
    };

    this.loop = function () {
        if (!this.active) return;
        this.resizeCanvases();
        this.ctx.drawImage(this.video, 0, 0, this.canvas.width, this.canvas.height);
        if (!this.background) { requestAnimationFrame(this.loop.bind(this)); return; }

        try {
            var current = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
            var cd = current.data, bg = this.background.data;
            var diff = new Uint8ClampedArray(cd.length);
            var w = this.canvas.width, h = this.canvas.height;
            var bw = this.background.width, bh = this.background.height;
            var sx = bw / w, sy = bh / h;
            var motionPixels = 0;

            for (var y = 0; y < h; y += 2) {
                for (var x = 0; x < w; x += 2) {
                    var idx = (y * w + x) * 4;
                    var bidx = (Math.floor(y * sy) * bw + Math.floor(x * sx)) * 4;
                    var d = Math.abs(cd[idx] - bg[bidx]) + Math.abs(cd[idx + 1] - bg[bidx + 1]) + Math.abs(cd[idx + 2] - bg[bidx + 2]);
                    if (d > this.motionThreshold * 3) {
                        diff[idx] = 255; diff[idx + 1] = 255; diff[idx + 2] = 255; diff[idx + 3] = 255;
                        motionPixels++;
                    }
                }
            }

            if (this.showDiff) this.diffCtx.putImageData(new ImageData(diff, w, h), 0, 0);

            var ratio = motionPixels / ((w / 2) * (h / 2));
            if (ratio > this.motionAreaThreshold) {
                this.motionEl.textContent = 'Motion Detected!';
                this.motionEl.className = 'status-on';
                if (this.motionCooldown <= 0) { this.captureSnapshot(); this.motionCooldown = 30; }
            } else {
                this.motionEl.textContent = 'No Motion';
                this.motionEl.className = 'status-off';
            }
            if (this.motionCooldown > 0) this.motionCooldown--;
            this.areaEl.textContent = (ratio * 100).toFixed(2) + '%';

            var lr = this.learningRate;
            for (var y = 0; y < h; y++) {
                for (var x = 0; x < w; x++) {
                    var idx = (y * w + x) * 4;
                    var bidx = (Math.floor(y * sy) * bw + Math.floor(x * sx)) * 4;
                    bg[bidx] = bg[bidx] * (1 - lr) + cd[idx] * lr;
                    bg[bidx + 1] = bg[bidx + 1] * (1 - lr) + cd[idx + 1] * lr;
                    bg[bidx + 2] = bg[bidx + 2] * (1 - lr) + cd[idx + 2] * lr;
                }
            }
        } catch (e) {}

        requestAnimationFrame(this.loop.bind(this));
    };

    this.captureSnapshot = function () {
        var link = document.createElement('a');
        link.download = 'motion-capture-' + Date.now() + '.png';
        link.href = this.canvas.toDataURL();
        link.click();
        this.captureCount++;
        this.capturesEl.textContent = this.captureCount;
        this.app.showToast('Captured #' + this.captureCount, 'success');
    };

    this.resizeCanvases = function () {
        var rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvas.width = rect.width;
        this.canvas.height = rect.height;
        this.diffCanvas.width = rect.width;
        this.diffCanvas.height = rect.height;
    };

    this.deactivate = function () { this.active = false; this.background = null; this.app.releaseCamera(this.video); };
});