/* Cartoon Filter — Bilateral Filter & Edge Detection */

CVLAB.register('cartoon-filter', function (app) {
    this.app = app;
    this.active = false;
    this.intensity = 5;
    this.colorMode = true;

    this.activate = function () {
        var self = this;
        this.active = true;
        this.video = document.getElementById('cf-video');
        this.canvas = document.getElementById('cf-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.placeholder = document.getElementById('cf-placeholder');
        this.colorToggle = document.getElementById('cf-color');
        this.intensitySlider = document.getElementById('cf-intensity');
        this.effectEl = document.getElementById('cf-effect');
        this.intensityValEl = document.getElementById('cf-intensity-val');

        this.colorToggle.addEventListener('change', function () {
            self.colorMode = self.colorToggle.checked;
            self.effectEl.textContent = self.colorMode ? 'Cartoon' : 'Sketch';
        });
        this.intensitySlider.addEventListener('input', function () {
            self.intensity = parseInt(self.intensitySlider.value);
            self.intensityValEl.textContent = self.intensity + '/10';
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

            if (this.colorMode) {
                this.applyBilateralFilter(data, w, h);
                var edges = this.detectEdges(data, w, h);
                this.applyEdges(data, edges, w, h);
            } else {
                for (var i = 0; i < data.length; i += 4) {
                    var g = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
                    data[i] = g; data[i + 1] = g; data[i + 2] = g;
                }
                var edges = this.detectEdges(data, w, h);
                for (var i = 0; i < data.length; i += 4) {
                    var idx = i / 4;
                    data[i] = 255 - edges[idx];
                    data[i + 1] = 255 - edges[idx];
                    data[i + 2] = 255 - edges[idx];
                }
            }
            this.ctx.putImageData(imageData, 0, 0);
        } catch (e) {}

        requestAnimationFrame(this.loop.bind(this));
    };

    this.applyBilateralFilter = function (data, w, h) {
        var output = new Uint8ClampedArray(data);
        var s = this.intensity;
        var d = Math.max(3, Math.floor(s / 2) * 2 + 1);
        var ss = s * 2, sr = 30 + s * 10;

        for (var y = d; y < h - d; y += 2) {
            for (var x = d; x < w - d; x += 2) {
                var sumR = 0, sumG = 0, sumB = 0, tw = 0;
                for (var ky = -d; ky <= d; ky++) {
                    for (var kx = -d; kx <= d; kx++) {
                        var idx = ((y + ky) * w + (x + kx)) * 4;
                        var cidx = (y * w + x) * 4;
                        var sd = kx * kx + ky * ky;
                        var cd = (data[idx] - data[cidx]) * (data[idx] - data[cidx]) +
                                 (data[idx + 1] - data[cidx + 1]) * (data[idx + 1] - data[cidx + 1]) +
                                 (data[idx + 2] - data[cidx + 2]) * (data[idx + 2] - data[cidx + 2]);
                        var wt = Math.exp(-sd / (2 * ss * ss)) * Math.exp(-cd / (2 * sr * sr));
                        sumR += data[idx] * wt; sumG += data[idx + 1] * wt; sumB += data[idx + 2] * wt;
                        tw += wt;
                    }
                }
                var idx = (y * w + x) * 4;
                output[idx] = sumR / tw; output[idx + 1] = sumG / tw; output[idx + 2] = sumB / tw;
            }
        }
        for (var i = 0; i < data.length; i++) data[i] = output[i];
    };

    this.detectEdges = function (data, w, h) {
        var gray = new Uint8Array(w * h);
        for (var i = 0; i < data.length; i += 4) gray[i / 4] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        var edges = new Uint8Array(w * h);
        var t = 20 + (10 - this.intensity) * 5;

        for (var y = 1; y < h - 1; y++) {
            for (var x = 1; x < w - 1; x++) {
                var idx = y * w + x;
                var gx = gray[(y-1)*w+(x+1)] - gray[(y-1)*w+(x-1)] + 2*gray[y*w+(x+1)] - 2*gray[y*w+(x-1)] + gray[(y+1)*w+(x+1)] - gray[(y+1)*w+(x-1)];
                var gy = gray[(y+1)*w+(x-1)] - gray[(y-1)*w+(x-1)] + 2*gray[(y+1)*w+x] - 2*gray[(y-1)*w+x] + gray[(y+1)*w+(x+1)] - gray[(y-1)*w+(x+1)];
                edges[idx] = Math.sqrt(gx * gx + gy * gy) > t ? 255 : 0;
            }
        }
        return edges;
    };

    this.applyEdges = function (data, edges, w, h) {
        for (var y = 0; y < h; y++) {
            for (var x = 0; x < w; x++) {
                if (edges[y * w + x] === 255) {
                    var idx = (y * w + x) * 4;
                    data[idx] = 0; data[idx + 1] = 0; data[idx + 2] = 0;
                }
            }
        }
    };

    this.resizeCanvas = function () {
        var rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvas.width = rect.width;
        this.canvas.height = rect.height;
    };

    this.deactivate = function () { this.active = false; this.app.releaseCamera(this.video); };
});