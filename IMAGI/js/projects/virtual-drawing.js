/* Virtual Drawing — Color Tracking & Canvas */

CVLAB.register('virtual-drawing', function (app) {
    this.app = app;
    this.active = false;
    this.penColor = '#ff4444';
    this.isDrawing = false;
    this.strokes = 0;
    this.prevPoint = null;
    this.canvasBuffer = null;
    this.colorMap = { red: '#ff4444', green: '#44ff44', blue: '#4488ff', yellow: '#ffff44', white: '#ffffff' };
    this.colorNames = { red: 'Red', green: 'Green', blue: 'Blue', yellow: 'Yellow', white: 'White' };

    this.activate = function () {
        var self = this;
        this.active = true;
        this.video = document.getElementById('vd-video');
        this.canvas = document.getElementById('vd-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.placeholder = document.getElementById('vd-placeholder');
        this.colorBtns = document.querySelectorAll('#page-virtual-drawing .color-btn');
        this.clearBtn = document.getElementById('vd-clear');
        this.saveBtn = document.getElementById('vd-save');
        this.colorEl = document.getElementById('vd-color');
        this.statusEl = document.getElementById('vd-status');
        this.strokesEl = document.getElementById('vd-strokes');

        this.colorBtns.forEach(function (btn) {
            btn.addEventListener('click', function () {
                self.colorBtns.forEach(function (b) { b.classList.remove('active'); });
                btn.classList.add('active');
                self.penColor = self.colorMap[btn.dataset.color] || '#ff4444';
                self.colorEl.textContent = self.colorNames[btn.dataset.color] || 'Red';
            });
        });

        this.clearBtn.addEventListener('click', function () {
            if (self.canvasBuffer) {
                self.ctx.clearRect(0, 0, self.canvas.width, self.canvas.height);
                var buf = self.canvasBuffer.getContext('2d');
                buf.clearRect(0, 0, self.canvasBuffer.width, self.canvasBuffer.height);
                self.strokes = 0;
                self.strokesEl.textContent = '0';
                self.app.showToast('Canvas cleared', 'info');
            }
        });
        this.saveBtn.addEventListener('click', function () { self.saveDrawing(); });

        this.app.getCamera(this.video).then(function () {
            self.placeholder.style.display = 'none';
            self.canvas.style.zIndex = '1';
            self.video.addEventListener('loadeddata', function () {
                self.canvasBuffer = document.createElement('canvas');
                self.canvasBuffer.width = self.video.videoWidth || 640;
                self.canvasBuffer.height = self.video.videoHeight || 480;
                self.loop();
            });
            if (self.video.readyState >= 2) {
                self.canvasBuffer = document.createElement('canvas');
                self.canvasBuffer.width = self.video.videoWidth || 640;
                self.canvasBuffer.height = self.video.videoHeight || 480;
                self.loop();
            }
        }).catch(function () { self.placeholder.innerHTML = '<p>Camera unavailable</p>'; });
    };

this.loop = function () {
        if (!this.active) return;
        this.resizeCanvas();
        this.ctx.drawImage(this.video, 0, 0, this.canvas.width, this.canvas.height);
        if (this.canvasBuffer) {
            this.ctx.drawImage(this.canvasBuffer, 0, 0, this.canvas.width, this.canvas.height);
        }

        var self = this;
        try {
            var imageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
            var data = imageData.data;
            var w = this.canvas.width, h = this.canvas.height;
            var ckeys = Object.keys(this.colorMap);
            var key = 'red';
            for (var ki = 0; ki < ckeys.length; ki++) {
                if (this.colorMap[ckeys[ki]] === this.penColor) { key = ckeys[ki]; break; }
            }
            var range = this.getColorRange(key);

            var totalX = 0, totalY = 0, totalPixels = 0;
            for (var y = 0; y < h; y += 2) {
                for (var x = 0; x < w; x += 2) {
                    var idx = (y * w + x) * 4;
                    var hsv = this.rgbToHsv(data[idx], data[idx + 1], data[idx + 2]);
                    if (this.inRange(hsv, range)) { totalX += x; totalY += y; totalPixels++; }
                }
            }

            if (totalPixels > 100) {
                var cx = totalX / totalPixels;
                var cy = totalY / totalPixels;
                this.isDrawing = true;
                this.statusEl.textContent = '\u270F Drawing';

                this.ctx.beginPath();
                this.ctx.arc(cx, cy, 6, 0, Math.PI * 2);
                this.ctx.strokeStyle = this.penColor;
                this.ctx.lineWidth = 2;
                this.ctx.stroke();
                this.ctx.fillStyle = this.penColor;
                this.ctx.globalAlpha = 0.3;
                this.ctx.beginPath();
                this.ctx.arc(cx, cy, 15, 0, Math.PI * 2);
                this.ctx.fill();
                this.ctx.globalAlpha = 1;

                var bufCtx = this.canvasBuffer.getContext('2d');
                var sx = this.canvasBuffer.width / w;
                var sy = this.canvasBuffer.height / h;
                var bx = cx * sx, by = cy * sy;

                if (this.prevPoint) {
                    bufCtx.strokeStyle = this.penColor;
                    bufCtx.lineWidth = 8;
                    bufCtx.lineCap = 'round';
                    bufCtx.lineJoin = 'round';
                    bufCtx.beginPath();
                    bufCtx.moveTo(this.prevPoint.x, this.prevPoint.y);
                    bufCtx.lineTo(bx, by);
                    bufCtx.stroke();
                }
                this.prevPoint = { x: bx, y: by };
            } else {
                if (this.isDrawing) { this.strokes++; this.strokesEl.textContent = this.strokes; }
                this.isDrawing = false;
                this.prevPoint = null;
                this.statusEl.textContent = '\u270F Idle';
            }
        } catch (e) {}

        requestAnimationFrame(this.loop.bind(this));
    };

    this.getColorRange = function (color) {
        var ranges = {
            red: { lower: [0, 100, 100], upper: [10, 255, 255] },
            green: { lower: [40, 50, 50], upper: [80, 255, 255] },
            blue: { lower: [100, 100, 70], upper: [130, 255, 255] },
            yellow: { lower: [20, 100, 100], upper: [35, 255, 255] },
            white: { lower: [0, 0, 200], upper: [180, 30, 255] }
        };
        return ranges[color] || ranges.red;
    };

    this.inRange = function (hsv, range) {
        var h = hsv[0], s = hsv[1], v = hsv[2];
        return h >= range.lower[0] && h <= range.upper[0] && s >= range.lower[1] && v >= range.lower[2];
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

    this.saveDrawing = function () {
        if (!this.canvasBuffer) return;
        var link = document.createElement('a');
        link.download = 'drawing-' + Date.now() + '.png';
        link.href = this.canvasBuffer.toDataURL();
        link.click();
        this.app.showToast('Drawing saved!', 'success');
    };

    this.resizeCanvas = function () {
        var rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvas.width = rect.width;
        this.canvas.height = rect.height;
    };

    this.deactivate = function () { this.active = false; this.canvasBuffer = null; this.prevPoint = null; this.app.releaseCamera(this.video); };
});