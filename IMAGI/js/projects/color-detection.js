/* Color Detection — HSV & Contours */

CVLAB.register('color-detection', function (app) {
    this.app = app;
    this.active = false;
    this.targetColor = 'red';
    this.showMask = true;
    this.colorRanges = {
        red: { lower: [0, 100, 100], upper: [10, 255, 255] },
        green: { lower: [40, 50, 50], upper: [80, 255, 255] },
        blue: { lower: [100, 100, 70], upper: [130, 255, 255] },
        yellow: { lower: [20, 100, 100], upper: [35, 255, 255] },
        orange: { lower: [10, 100, 100], upper: [25, 255, 255] }
    };
    this.colorNames = { red: 'Red', green: 'Green', blue: 'Blue', yellow: 'Yellow', orange: 'Orange' };

    this.activate = function () {
        var self = this;
        this.active = true;
        this.video = document.getElementById('cd-video');
        this.canvas = document.getElementById('cd-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.placeholder = document.getElementById('cd-placeholder');
        this.colorBtns = document.querySelectorAll('#page-color-detection .color-btn');
        this.showMaskToggle = document.getElementById('cd-show-mask');
        this.targetEl = document.getElementById('cd-target');
        this.areaEl = document.getElementById('cd-area');
        this.contoursEl = document.getElementById('cd-contours');

        this.colorBtns.forEach(function (btn) {
            btn.addEventListener('click', function () {
                self.colorBtns.forEach(function (b) { b.classList.remove('active'); });
                btn.classList.add('active');
                self.targetColor = btn.dataset.color;
                self.targetEl.textContent = self.colorNames[self.targetColor];
            });
        });
        this.showMaskToggle.addEventListener('change', function () {
            self.showMask = self.showMaskToggle.checked;
        });

        this.app.getCamera(this.video).then(function () {
            self.placeholder.style.display = 'none';
            self.canvas.style.zIndex = '1';
            self.loop();
        }).catch(function () { self.placeholder.innerHTML = '<p>Camera unavailable</p>'; });
    };

    this.loop = function () {
        if (!this.active) return;
        this.resizeCanvas();
        this.ctx.drawImage(this.video, 0, 0, this.canvas.width, this.canvas.height);

        try {
            var imageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
            var data = imageData.data;
            var w = this.canvas.width, h = this.canvas.height;
            var mask = new Uint8Array(w * h);
            var range = this.colorRanges[this.targetColor] || this.colorRanges.red;
            var totalPixels = 0;

            for (var i = 0; i < data.length; i += 4) {
                var r = data[i], g = data[i + 1], b = data[i + 2];
                var hsv = this.rgbToHsv(r, g, b);
                var idx = i / 4;
                var inRange = this.inHsvRange(hsv, range);
                mask[idx] = inRange ? 255 : 0;
                if (inRange) totalPixels++;
            }

            if (this.showMask) {
                for (var i = 0; i < data.length; i += 4) {
                    if (mask[i / 4] === 255) { data[i] = Math.min(255, data[i] + 100); data[i + 1] = Math.max(0, data[i + 1] - 50); }
                }
                this.ctx.putImageData(imageData, 0, 0);
            }

            var contours = this.findContours(mask, w, h);
            this.ctx.strokeStyle = '#fff';
            this.ctx.lineWidth = 2;
            for (var j = 0; j < contours.length; j++) {
                this.ctx.strokeRect(contours[j].x, contours[j].y, contours[j].w, contours[j].h);
            }

            this.areaEl.textContent = ((totalPixels / (w * h)) * 100).toFixed(1) + '%';
            this.contoursEl.textContent = contours.length;
        } catch (e) {}

        requestAnimationFrame(this.loop.bind(this));
    };

    this.inHsvRange = function (hsv, range) {
        var h = hsv[0], s = hsv[1], v = hsv[2];
        var h1 = range.lower[0], s1 = range.lower[1], v1 = range.lower[2];
        var h2 = range.upper[0], s2 = range.upper[1], v2 = range.upper[2];
        if (this.targetColor === 'red') {
            return (h >= 0 || h <= 10) && s >= s1 && v >= v1;
        }
        return h >= h1 && h <= h2 && s >= s1 && v >= v1;
    };

    this.rgbToHsv = function (r, g, b) {
        r /= 255; g /= 255; b /= 255;
        var max = Math.max(r, g, b), min = Math.min(r, g, b);
        var h, s, v = max;
        var d = max - min;
        s = max === 0 ? 0 : d / max;
        if (max === min) { h = 0; }
        else {
            if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
            else if (max === g) h = (b - r) / d + 2;
            else h = (r - g) / d + 4;
            h /= 6;
        }
        return [h * 180, s * 255, v * 255];
    };

    this.findContours = function (mask, w, h) {
        var visited = new Uint8Array(w * h);
        var contours = [];
        var minArea = 200;

        for (var y = 0; y < h; y++) {
            for (var x = 0; x < w; x++) {
                var idx = y * w + x;
                if (mask[idx] === 255 && !visited[idx]) {
                    var stack = [[x, y]];
                    var minX = x, maxX = x, minY = y, maxY = y;
                    while (stack.length > 0) {
                        var p = stack.pop();
                        var cx = p[0], cy = p[1];
                        var cidx = cy * w + cx;
                        if (cx < 0 || cx >= w || cy < 0 || cy >= h) continue;
                        if (visited[cidx] || mask[cidx] !== 255) continue;
                        visited[cidx] = 1;
                        minX = Math.min(minX, cx); maxX = Math.max(maxX, cx);
                        minY = Math.min(minY, cy); maxY = Math.max(maxY, cy);
                        stack.push([cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1]);
                    }
                    var area = (maxX - minX) * (maxY - minY);
                    if (area >= minArea) contours.push({ x: minX, y: minY, w: maxX - minX, h: maxY - minY });
                }
            }
        }
        return contours;
    };

    this.resizeCanvas = function () {
        var rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvas.width = rect.width;
        this.canvas.height = rect.height;
    };

    this.deactivate = function () { this.active = false; this.app.releaseCamera(this.video); };
});