/* QR Code Scanner — jsQR */

CVLAB.register('qr-scanner', function (app) {
    this.app = app;
    this.active = false;
    this.lastResult = '';
    this.history = [];
    this.scanCooldown = 0;

    this.activate = function () {
        var self = this;
        this.active = true;
        this.video = document.getElementById('qr-video');
        this.canvas = document.getElementById('qr-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.placeholder = document.getElementById('qr-placeholder');
        this.overlay = document.getElementById('qr-overlay');
        this.resultEl = document.getElementById('qr-result');
        this.statusEl = document.getElementById('qr-status');
        this.historyEl = document.getElementById('qr-history');
        this.clearBtn = document.getElementById('qr-clear');

        this.clearBtn.addEventListener('click', function () { self.history = []; self.historyEl.innerHTML = ''; self.app.showToast('History cleared', 'info'); });

        this.app.getCamera(this.video).then(function () {
            self.placeholder.style.display = 'none';
            self.overlay.style.display = 'block';
            self.canvas.style.zIndex = '1';
            self.loop();
        }).catch(function () { self.placeholder.innerHTML = '<p>Camera unavailable</p>'; });
    };

    this.loop = function () {
        if (!this.active) return;
        this.resizeCanvas();

        if (this.video.readyState >= 2) {
            this.ctx.drawImage(this.video, 0, 0, this.canvas.width, this.canvas.height);

            try {
                var imageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
                if (typeof jsQR !== 'undefined') {
                    var code = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: 'dontInvert' });

                    if (code && code.data !== this.lastResult && this.scanCooldown <= 0) {
                        this.lastResult = code.data;
                        this.resultEl.textContent = code.data;
                        this.statusEl.textContent = 'Decoded!';
                        this.statusEl.style.color = '#00e676';

                        if (code.location) {
                            var loc = code.location;
                            this.ctx.strokeStyle = '#6c5ce7';
                            this.ctx.lineWidth = 3;
                            this.ctx.shadowColor = '#6c5ce7';
                            this.ctx.shadowBlur = 10;
                            this.ctx.beginPath();
                            this.ctx.moveTo(loc.topLeftCorner.x, loc.topLeftCorner.y);
                            this.ctx.lineTo(loc.topRightCorner.x, loc.topRightCorner.y);
                            this.ctx.lineTo(loc.bottomRightCorner.x, loc.bottomRightCorner.y);
                            this.ctx.lineTo(loc.bottomLeftCorner.x, loc.bottomLeftCorner.y);
                            this.ctx.closePath();
                            this.ctx.stroke();
                            this.ctx.shadowBlur = 0;
                        }

                        this.addToHistory(code.data);
                        this.app.showToast('QR code scanned!', 'success');
                        this.scanCooldown = 60;
                        if (navigator.vibrate) navigator.vibrate(100);
                    } else if (code) {
                        this.statusEl.textContent = 'Detected (scanning)';
                        this.statusEl.style.color = '#ffd32a';
                    } else {
                        this.statusEl.textContent = 'Scanning...';
                        this.statusEl.style.color = '#9999b0';
                    }
                }
            } catch (e) {}

            if (this.scanCooldown > 0) this.scanCooldown--;
        }

        requestAnimationFrame(this.loop.bind(this));
    };

    this.addToHistory = function (data) {
        if (this.history.indexOf(data) !== -1) return;
        this.history.unshift(data);
        if (this.history.length > 10) this.history.pop();
        var item = document.createElement('div');
        item.className = 'qr-history-item';
        item.textContent = data;
        this.historyEl.insertBefore(item, this.historyEl.firstChild);
        if (this.historyEl.children.length > 10) this.historyEl.lastChild.remove();
    };

    this.resizeCanvas = function () {
        var rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvas.width = rect.width;
        this.canvas.height = rect.height;
    };

    this.deactivate = function () { this.active = false; this.overlay.style.display = 'none'; this.app.releaseCamera(this.video); };
});