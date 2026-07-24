/* Invisible Cloak — Background Capture & HSV Masking */

CVLAB.register('invisible-cloak', function (app) {
    this.app = app;
    this.active = false;
    this.backgroundImage = null;
    this.backgroundCaptured = false;

    this.activate = function () {
        var self = this;
        this.active = true;
        this.video = document.getElementById('ic-video');
        this.canvas = document.getElementById('ic-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.placeholder = document.getElementById('ic-placeholder');
        this.captureBgBtn = document.getElementById('ic-capture-bg');
        this.resetBtn = document.getElementById('ic-reset');
        this.bgStatusEl = document.getElementById('ic-bg-status');
        this.modeEl = document.getElementById('ic-mode');

        this.captureBgBtn.addEventListener('click', function () { self.captureBackground(); });
        this.resetBtn.addEventListener('click', function () {
            self.backgroundImage = null;
            self.backgroundCaptured = false;
            self.bgStatusEl.textContent = 'Not Captured';
            self.modeEl.textContent = 'Inactive';
            self.app.showToast('Background reset', 'info');
        });

        this.app.getCamera(this.video).then(function () {
            self.placeholder.style.display = 'none';
            self.canvas.style.zIndex = '1';
            self.loop();
        }).catch(function () { self.placeholder.innerHTML = '<p>Camera unavailable</p>'; });
    };

    this.captureBackground = function () {
        if (!this.video.videoWidth) { this.app.showToast('Wait for camera to initialize', 'warning'); return; }
        var tc = document.createElement('canvas');
        tc.width = this.video.videoWidth;
        tc.height = this.video.videoHeight;
        var tctx = tc.getContext('2d');
        tctx.drawImage(this.video, 0, 0);
        this.backgroundImage = tctx.getImageData(0, 0, tc.width, tc.height);
        this.backgroundCaptured = true;
        this.bgStatusEl.textContent = 'Captured';
        this.modeEl.textContent = 'Active';
        this.app.showToast('Background captured! Use a red cloth.', 'success');
    };

    this.loop = function () {
        if (!this.active) return;
        this.resizeCanvas();
        this.ctx.drawImage(this.video, 0, 0, this.canvas.width, this.canvas.height);

        if (this.backgroundCaptured && this.backgroundImage) {
            try {
                var currentData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
                var current = currentData.data;
                var bg = this.backgroundImage.data;
                var w = this.canvas.width, h = this.canvas.height;
                var bw = this.backgroundImage.width, bh = this.backgroundImage.height;
                var sx = bw / w, sy = bh / h;

                for (var y = 0; y < h; y++) {
                    for (var x = 0; x < w; x++) {
                        var idx = (y * w + x) * 4;
                        var r = current[idx], g = current[idx + 1], b = current[idx + 2];
                        var hsv = this.rgbToHsv(r, g, b);
                        var hue = hsv[0], sat = hsv[1], val = hsv[2];

                        if ((hue >= 0 && hue <= 15 || hue >= 165 && hue <= 180) && sat > 80 && val > 60) {
                            var bidx = (Math.floor(y * sy) * bw + Math.floor(x * sx)) * 4;
                            current[idx] = bg[bidx];
                            current[idx + 1] = bg[bidx + 1];
                            current[idx + 2] = bg[bidx + 2];
                        }
                    }
                }
                this.ctx.putImageData(currentData, 0, 0);
                this.modeEl.textContent = 'Active';
            } catch (e) {}
        }

        requestAnimationFrame(this.loop.bind(this));
    };

    this.rgbToHsv = function (r, g, b) {
        r /= 255; g /= 255; b /= 255;
        var max = Math.max(r, g, b), min = Math.min(r, g, b);
        var h, s, v = max, d = max - min;
        s = max === 0 ? 0 : d / max;
        if (max === min) h = 0;
        else {
            if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
            else if (max === g) h = (b - r) / d + 2;
            else h = (r - g) / d + 4;
            h /= 6;
        }
        return [h * 180, s * 255, v * 255];
    };

    this.resizeCanvas = function () {
        var rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvas.width = rect.width;
        this.canvas.height = rect.height;
    };

    this.deactivate = function () { this.active = false; this.backgroundImage = null; this.backgroundCaptured = false; this.app.releaseCamera(this.video); };
});