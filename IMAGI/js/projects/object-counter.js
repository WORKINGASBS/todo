/* Object Counter — Thresholding & Contours */

CVLAB.register('object-counter', function (app) {
    this.app = app;
    this.active = false;
    this.count = 0;
    this.minArea = 500;
    this.autoCount = true;

    this.activate = function () {
        var self = this;
        this.active = true;
        this.video = document.getElementById('oc-video');
        this.canvas = document.getElementById('oc-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.placeholder = document.getElementById('oc-placeholder');
        this.countEl = document.getElementById('oc-count');
        this.minAreaEl = document.getElementById('oc-min');
        this.autoToggle = document.getElementById('oc-auto');
        this.resetBtn = document.getElementById('oc-reset');

        this.autoToggle.addEventListener('change', function () { self.autoCount = self.autoToggle.checked; });
        this.resetBtn.addEventListener('click', function () { self.count = 0; self.countEl.textContent = '0'; self.app.showToast('Count reset', 'info'); });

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
            var objects = this.detectObjects(imageData, this.canvas.width, this.canvas.height);

            for (var i = 0; i < objects.length; i++) {
                var o = objects[i];
                this.ctx.strokeStyle = '#00e676';
                this.ctx.lineWidth = 2;
                this.ctx.shadowColor = '#00e676';
                this.ctx.shadowBlur = 6;
                this.ctx.strokeRect(o.x, o.y, o.w, o.h);
                this.ctx.shadowBlur = 0;
                this.ctx.fillStyle = '#00e676';
                this.ctx.font = 'bold 14px Inter, sans-serif';
                this.ctx.fillText('#' + (i + 1), o.x + 4, o.y - 6);
            }

            if (this.autoCount) { this.count = objects.length; this.countEl.textContent = this.count; this.minAreaEl.textContent = this.minArea; }
        } catch (e) {}

        requestAnimationFrame(this.loop.bind(this));
    };

    this.detectObjects = function (imageData, w, h) {
        var data = imageData.data;
        var gray = new Float32Array(w * h);
        for (var i = 0; i < data.length; i += 4) gray[i / 4] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];

        var binary = new Uint8Array(w * h);
        var bs = 31, c = 10;
        for (var y = 0; y < h; y++) {
            for (var x = 0; x < w; x++) {
                var sum = 0, count = 0;
                for (var dy = -bs / 2; dy <= bs / 2; dy++) {
                    for (var dx = -bs / 2; dx <= bs / 2; dx++) {
                        var nx = x + dx, ny = y + dy;
                        if (nx >= 0 && nx < w && ny >= 0 && ny < h) { sum += gray[ny * w + nx]; count++; }
                    }
                }
                binary[y * w + x] = gray[y * w + x] < (sum / count - c) ? 255 : 0;
            }
        }

        var visited = new Uint8Array(w * h);
        var objects = [];
        var minArea = this.minArea;

        for (var y = 0; y < h; y++) {
            for (var x = 0; x < w; x++) {
                var idx = y * w + x;
                if (binary[idx] === 255 && !visited[idx]) {
                    var region = [];
                    var stack = [[x, y]];
                    while (stack.length > 0) {
                        var p = stack.pop();
                        var px = p[0], py = p[1];
                        if (px < 0 || px >= w || py < 0 || py >= h) continue;
                        var pi = py * w + px;
                        if (visited[pi] || binary[pi] !== 255) continue;
                        visited[pi] = 1;
                        region.push([px, py]);
                        stack.push([px - 1, py], [px + 1, py], [px, py - 1], [px, py + 1]);
                    }

                    if (region.length > minArea) {
                        var minX = w, maxX = 0, minY = h, maxY = 0;
                        for (var j = 0; j < region.length; j++) {
                            minX = Math.min(minX, region[j][0]); maxX = Math.max(maxX, region[j][0]);
                            minY = Math.min(minY, region[j][1]); maxY = Math.max(maxY, region[j][1]);
                        }
                        objects.push({ x: minX, y: minY, w: maxX - minX, h: maxY - minY });
                    }
                }
            }
        }

        var frameArea = w * h;
        return objects.filter(function (o) { var a = o.w * o.h; return a > minArea && a < frameArea * 0.5; });
    };

    this.resizeCanvas = function () {
        var rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvas.width = rect.width;
        this.canvas.height = rect.height;
    };

    this.deactivate = function () { this.active = false; this.app.releaseCamera(this.video); };
});