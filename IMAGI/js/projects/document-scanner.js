/* Document Scanner — Edge Detection & Perspective */

CVLAB.register('document-scanner', function (app) {
    this.app = app;
    this.active = false;
    this.scannedCanvas = null;
    this.corners = [];

    this.activate = function () {
        var self = this;
        this.active = true;
        this.video = document.getElementById('ds-video');
        this.canvas = document.getElementById('ds-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.placeholder = document.getElementById('ds-placeholder');
        this.scanBtn = document.getElementById('ds-scan');
        this.downloadBtn = document.getElementById('ds-download');
        this.statusEl = document.getElementById('ds-status');
        this.cornersEl = document.getElementById('ds-corners');
        this.qualityEl = document.getElementById('ds-quality');

        this.scanBtn.addEventListener('click', function () { self.scanDocument(); });
        this.downloadBtn.addEventListener('click', function () { self.downloadScan(); });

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
            var edges = this.cannyEdgeDetection(imageData, this.canvas.width, this.canvas.height);
            var corners = this.findDocumentCorners(edges, this.canvas.width, this.canvas.height);
            this.corners = corners;

            if (corners.length === 4) {
                this.cornersEl.textContent = '4';
                this.statusEl.textContent = 'Document Detected';
                this.qualityEl.textContent = this.assessQuality(corners);

                this.ctx.strokeStyle = '#00e676';
                this.ctx.lineWidth = 3;
                this.ctx.shadowColor = '#00e676';
                this.ctx.shadowBlur = 10;
                this.ctx.beginPath();
                this.ctx.moveTo(corners[0].x, corners[0].y);
                for (var i = 0; i < corners.length; i++) this.ctx.lineTo(corners[i].x, corners[i].y);
                this.ctx.closePath();
                this.ctx.stroke();
                this.ctx.shadowBlur = 0;

                for (var i = 0; i < corners.length; i++) {
                    this.ctx.fillStyle = '#a29bfe';
                    this.ctx.shadowColor = '#a29bfe';
                    this.ctx.shadowBlur = 6;
                    this.ctx.beginPath();
                    this.ctx.arc(corners[i].x, corners[i].y, 5, 0, Math.PI * 2);
                    this.ctx.fill();
                    this.ctx.shadowBlur = 0;
                }
            } else {
                this.cornersEl.textContent = String(corners.length);
                this.statusEl.textContent = 'Looking for document...';
                this.qualityEl.textContent = '\u2014';
            }
        } catch (e) {}

        requestAnimationFrame(this.loop.bind(this));
    };

    this.cannyEdgeDetection = function (imageData, w, h) {
        var data = imageData.data;
        var gray = new Float32Array(w * h);
        for (var i = 0; i < data.length; i += 4) gray[i / 4] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];

        var gx = new Float32Array(w * h), gy = new Float32Array(w * h);
        var sx = [-1,0,1,-2,0,2,-1,0,1], sy = [-1,-2,-1,0,0,0,1,2,1];
        for (var y = 1; y < h - 1; y++) {
            for (var x = 1; x < w - 1; x++) {
                var idx = y * w + x;
                gx[idx] = gray[(y-1)*w+(x+1)] - gray[(y-1)*w+(x-1)] + 2*gray[y*w+(x+1)] - 2*gray[y*w+(x-1)] + gray[(y+1)*w+(x+1)] - gray[(y+1)*w+(x-1)];
                gy[idx] = gray[(y+1)*w+(x-1)] - gray[(y-1)*w+(x-1)] + 2*gray[(y+1)*w+x] - 2*gray[(y-1)*w+x] + gray[(y+1)*w+(x+1)] - gray[(y-1)*w+(x+1)];
            }
        }

        var mag = new Float32Array(w * h), maxMag = 0;
        for (var i = 0; i < w * h; i++) { mag[i] = Math.sqrt(gx[i] * gx[i] + gy[i] * gy[i]); if (mag[i] > maxMag) maxMag = mag[i]; }

        var low = 0.05 * maxMag, high = 0.15 * maxMag;
        var edges = new Uint8Array(w * h);
        for (var y = 1; y < h - 1; y++) {
            for (var x = 1; x < w - 1; x++) {
                var idx = y * w + x;
                if (mag[idx] > high) edges[idx] = 255;
                else if (mag[idx] > low) {
                    for (var dy = -1; dy <= 1; dy++) {
                        for (var dx = -1; dx <= 1; dx++) {
                            if (mag[(y+dy)*w+(x+dx)] > high) { edges[idx] = 255; break; }
                        }
                        if (edges[idx] === 255) break;
                    }
                }
            }
        }
        return edges;
    };

    this.findDocumentCorners = function (edges, w, h) {
        var lines = [];
        for (var y = 10; y < h - 10; y += 2) {
            for (var x = 10; x < w - 10; x += 2) {
                if (edges[y * w + x] === 255) {
                    var dx = 0, dy = 0, count = 0;
                    for (var ky = -3; ky <= 3; ky++) {
                        for (var kx = -3; kx <= 3; kx++) {
                            if (ky === 0 && kx === 0) continue;
                            if (edges[(y+ky)*w+(x+kx)] === 255) { dx += kx; dy += ky; count++; }
                        }
                    }
                    if (count > 5) lines.push({ x: x, y: y });
                }
            }
        }
        if (lines.length < 10) return [];

        var cx = 0, cy = 0;
        for (var i = 0; i < lines.length; i++) { cx += lines[i].x; cy += lines[i].y; }
        cx /= lines.length; cy /= lines.length;

        var tl = { x: w, y: h }, tr = { x: 0, y: h }, bl = { x: w, y: 0 }, br = { x: 0, y: 0 };
        for (var i = 0; i < lines.length; i++) {
            var p = lines[i];
            var a = Math.atan2(p.y - cy, p.x - cx);
            if (a > -Math.PI && a < -Math.PI / 2) { if (p.x + p.y < tl.x + tl.y) tl = p; }
            else if (a >= -Math.PI / 2 && a < 0) { if (p.x - p.y > tr.x - tr.y) tr = p; }
            else if (a >= 0 && a < Math.PI / 2) { if (p.x + p.y > br.x + br.y) br = p; }
            else { if (p.x - p.y < bl.x - bl.y) bl = p; }
        }

        var result = [tl, tr, br, bl];
        var valid = true;
        for (var i = 0; i < result.length; i++) {
            if (result[i].x <= 10 || result[i].x >= w - 10 || result[i].y <= 10 || result[i].y >= h - 10) valid = false;
        }
        return valid ? result : [];
    };

    this.assessQuality = function (corners) {
        var area = 0;
        for (var i = 0; i < corners.length; i++) {
            var j = (i + 1) % corners.length;
            area += corners[i].x * corners[j].y - corners[j].x * corners[i].y;
        }
        area = Math.abs(area) / 2;
        var ratio = area / (this.canvas.width * this.canvas.height);
        if (ratio > 0.3) return 'Excellent';
        if (ratio > 0.15) return 'Good';
        return 'Fair';
    };

    this.scanDocument = function () {
        if (this.corners.length !== 4) { this.app.showToast('No document detected', 'warning'); return; }
        this.scannedCanvas = document.createElement('canvas');
        this.scannedCanvas.width = 800;
        this.scannedCanvas.height = Math.round(800 * 1.414);
        var sCtx = this.scannedCanvas.getContext('2d');

        var c = this.corners;
        var minX = Math.max(0, Math.min(c[0].x, c[1].x, c[2].x, c[3].x));
        var minY = Math.max(0, Math.min(c[0].y, c[1].y, c[2].y, c[3].y));
        var maxX = Math.min(this.canvas.width, Math.max(c[0].x, c[1].x, c[2].x, c[3].x));
        var maxY = Math.min(this.canvas.height, Math.max(c[0].y, c[1].y, c[2].y, c[3].y));
        var cw = maxX - minX, ch = maxY - minY;

        if (cw > 50 && ch > 50) {
            sCtx.drawImage(this.canvas, minX, minY, cw, ch, 0, 0, this.scannedCanvas.width, this.scannedCanvas.height);
            this.statusEl.textContent = 'Scanned!';
            this.app.showToast('Document scanned!', 'success');
        }
    };

    this.downloadScan = function () {
        if (!this.scannedCanvas) { this.app.showToast('Scan a document first', 'warning'); return; }
        var link = document.createElement('a');
        link.download = 'scanned-doc-' + Date.now() + '.png';
        link.href = this.scannedCanvas.toDataURL();
        link.click();
        this.app.showToast('Downloaded!', 'success');
    };

    this.resizeCanvas = function () {
        var rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvas.width = rect.width;
        this.canvas.height = rect.height;
    };

    this.deactivate = function () { this.active = false; this.scannedCanvas = null; this.corners = []; this.app.releaseCamera(this.video); };
});